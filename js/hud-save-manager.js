(function () {
  'use strict';

  const TRACKER_KEY = 'garden_mod_save_tracker_v1';
  let activeModal = null;
  let checking = false;
  let promptedKey = '';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function defaultTracker() {
    return {
      autoDetect: true,
      lastChatId: '',
      lastOpeningFp: '',
      lastOpeningPreview: '',
      perChat: {}
    };
  }

  async function readTracker(ctx) {
    try {
      if (ctx && ctx.bridge) {
        const res = await ctx.bridge.request('storage:get', { key: TRACKER_KEY });
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          if (parsed && typeof parsed === 'object') {
            return Object.assign(defaultTracker(), parsed, {
              perChat: (parsed.perChat && typeof parsed.perChat === 'object') ? parsed.perChat : {}
            });
          }
        }
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(TRACKER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Object.assign(defaultTracker(), parsed, {
            perChat: (parsed.perChat && typeof parsed.perChat === 'object') ? parsed.perChat : {}
          });
        }
      }
    } catch (_) {}
    return defaultTracker();
  }

  async function writeTracker(ctx, tracker) {
    const val = JSON.stringify(tracker);
    try { localStorage.setItem(TRACKER_KEY, val); } catch (_) {}
    try {
      if (ctx && ctx.bridge) {
        await ctx.bridge.request('storage:set', { key: TRACKER_KEY, value: val });
      }
    } catch (_) {}
  }

  function closeModal() {
    if (activeModal && activeModal.parentNode) activeModal.parentNode.removeChild(activeModal);
    activeModal = null;
  }

  function formatSummaryLine(sum) {
    if (!sum || !sum.hasData) return '暂无存档数据（空白存档）';
    const parts = [];
    if (sum.contactsCount) parts.push(sum.contactsCount + ' 名联系人');
    if (sum.groupsCount) parts.push(sum.groupsCount + ' 个群聊');
    if (sum.chatLogsCount) parts.push(sum.chatLogsCount + ' 段会话');
    if (sum.hasForum) parts.push('论坛记录');
    if (sum.globalsCount) parts.push(sum.globalsCount + ' 项应用数据');
    return parts.length ? parts.join(' · ') : (sum.keysCount + ' 项记录');
  }

  function downloadArchiveJson(archive, suffixLabel) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes());
    const safeTag = String(suffixLabel || (archive.meta && archive.meta.label) || '').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24);
    const filename = 'garden-phone-save_' + stamp + (safeTag ? ('_' + safeTag) : '') + '.json';
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 800);
    return filename;
  }

  async function exportArchive(ctx, opts) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const res = await ctx.bridge.request('save:export', opts || {});
    if (!res || !res.ok || !res.archive) {
      ctx.showToast?.('SAVE // 导出失败：' + ((res && res.error) || '请更新远程HUD壳脚本'));
      return { ok: false, error: (res && res.error) || '导出失败' };
    }
    const filename = downloadArchiveJson(res.archive, opts && opts.label);
    ctx.showToast?.('SAVE // 已导出存档：' + filename);
    return { ok: true, filename, archive: res.archive };
  }

  function pickArchiveFile(onLoaded, ctx) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (input.parentNode) input.parentNode.removeChild(input);
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!parsed || parsed.format !== 'garden-phone-save-v1' || !parsed.slots) {
            ctx && ctx.showToast?.('SAVE // 文件格式不合法，请选择小手机导出的存档 JSON');
            return;
          }
          onLoaded(parsed, file.name);
        } catch (_) {
          ctx && ctx.showToast?.('SAVE // JSON 解析失败，文件可能已损坏');
        }
      };
      reader.readAsText(file, 'utf-8');
    };
    document.body.appendChild(input);
    input.click();
  }

  async function performImport(ctx, archive, targetChatId) {
    const res = await ctx.bridge.request('save:import', {
      archive,
      targetChatId: targetChatId || (ctx.snapshot && ctx.snapshot.chatId) || undefined,
      mode: 'replace',
      includeProfileCard: true
    });
    if (!res || !res.ok) {
      ctx.showToast?.('SAVE // 导入失败：' + ((res && res.error) || '未知错误'));
      return false;
    }
    ctx.showToast?.('SAVE // 存档已导入（共写入 ' + (res.importedKeysCount || 0) + ' 项）');
    return true;
  }

  function createMask(title, subtitle) {
    closeModal();
    const mask = document.createElement('div');
    mask.className = 'sm-mask';
    mask.innerHTML =
      '<div class="sm-dlg" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="sm-hdr">' +
          '<div><div class="sm-kicker">GARDEN PHONE SAVE</div><h3 class="sm-title">' + esc(title) + '</h3>' +
          (subtitle ? '<div class="sm-sub">' + esc(subtitle) + '</div>' : '') + '</div>' +
          '<button type="button" class="sm-close" id="sm-close-x" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="sm-body" id="sm-body"></div>' +
      '</div>';
    mask.addEventListener('click', (e) => { if (e.target === mask) closeModal(); });
    mask.querySelector('#sm-close-x').onclick = closeModal;
    document.body.appendChild(mask);
    activeModal = mask;
    return mask.querySelector('#sm-body');
  }

  async function open(ctx) {
    if (!ctx || !ctx.bridge) return;
    const curChatId = String((ctx.snapshot && ctx.snapshot.chatId) || 'default');
    const tracker = await readTracker(ctx);
    let curSum = { hasData: false, keysCount: 0, contactsCount: 0, groupsCount: 0, chatLogsCount: 0, hasForum: false, globalsCount: 0 };
    let prevSum = null;
    try {
      const r = await ctx.bridge.request('save:getSummary', { chatId: curChatId });
      if (r && r.ok) curSum = r;
    } catch (_) {}
    if (tracker.lastChatId && tracker.lastChatId !== curChatId) {
      try {
        const rPrev = await ctx.bridge.request('save:getSummary', { chatId: tracker.lastChatId });
        if (rPrev && rPrev.ok && rPrev.hasData) prevSum = rPrev;
      } catch (_) {}
    }

    let pendingArchive = null;
    let pendingFileName = '';

    const body = createMask('💾 小手机存档管理', '按聊天存档自动隔离 · 支持导出备份与跨开局导入');

    function paint() {
      const prevRow = prevSum
        ? '<div class="sm-card sm-card-warn">' +
            '<div class="sm-card-t">上一聊天存档（' + esc(tracker.lastChatId) + '）</div>' +
            '<div class="sm-card-meta">' + esc(formatSummaryLine(prevSum)) + '</div>' +
            '<div class="sm-btn-row">' +
              '<button type="button" class="sm-btn is-primary" id="sm-exp-prev">📦 导出上一存档 (.json)</button>' +
              '<button type="button" class="sm-btn" id="sm-copy-prev">🔁 继承到当前聊天</button>' +
            '</div>' +
          '</div>'
        : '';

      const importPreview = pendingArchive
        ? '<div class="sm-card sm-card-ok">' +
            '<div class="sm-card-t">待导入存档：' + esc(pendingFileName) + '</div>' +
            '<div class="sm-card-meta">来源：' + esc((pendingArchive.meta && pendingArchive.meta.sourceChatId) || '未知') +
              ' · 导出时间：' + esc(String((pendingArchive.meta && pendingArchive.meta.exportedAt) || pendingArchive.exportedAt || '').slice(0, 16).replace('T', ' ')) +
              '<br>内容：' + esc(formatSummaryLine(pendingArchive.meta && pendingArchive.meta.summary)) + '</div>' +
            '<div class="sm-btn-row">' +
              '<button type="button" class="sm-btn is-primary" id="sm-confirm-imp">✓ 确认覆盖导入当前存档</button>' +
              '<button type="button" class="sm-btn" id="sm-cancel-imp">取消</button>' +
            '</div>' +
          '</div>'
        : '';

      body.innerHTML =
        '<div class="sm-card">' +
          '<div class="sm-card-t">当前聊天存档：' + esc(curChatId) + '</div>' +
          '<div class="sm-card-meta">' + esc(formatSummaryLine(curSum)) + '</div>' +
          '<div class="sm-input-row">' +
            '<input type="text" class="sm-in" id="sm-exp-label" placeholder="可选：给本次导出存档起个备注名（如：东京测试局）">' +
          '</div>' +
          '<div class="sm-btn-row">' +
            '<button type="button" class="sm-btn is-primary" id="sm-exp-cur">📤 导出当前存档 (.json)</button>' +
            '<button type="button" class="sm-btn" id="sm-pick-imp">📥 选择存档文件导入</button>' +
            '<button type="button" class="sm-btn is-danger" id="sm-clear-cur">🧹 清空当前存档</button>' +
          '</div>' +
        '</div>' +
        importPreview +
        prevRow +
        '<div class="sm-card">' +
          '<div class="sm-toggle-row">' +
            '<div><div class="sm-card-t">🔍 新开局切换存档检测</div><div class="sm-card-meta">开启新开局或切换聊天时自动询问是否切换存档，并推荐导出旧存档备份。</div></div>' +
            '<button type="button" class="sm-btn ' + (tracker.autoDetect !== false ? 'is-primary' : '') + '" id="sm-toggle-auto">' + (tracker.autoDetect !== false ? '已开启' : '已关闭') + '</button>' +
          '</div>' +
        '</div>';

      const expBtn = body.querySelector('#sm-exp-cur');
      if (expBtn) expBtn.onclick = async () => {
        const lbl = (body.querySelector('#sm-exp-label') && body.querySelector('#sm-exp-label').value) || '';
        await exportArchive(ctx, { chatId: curChatId, label: lbl });
      };
      const pickBtn = body.querySelector('#sm-pick-imp');
      if (pickBtn) pickBtn.onclick = () => {
        pickArchiveFile((arc, fname) => {
          pendingArchive = arc;
          pendingFileName = fname;
          paint();
        }, ctx);
      };
      const confImp = body.querySelector('#sm-confirm-imp');
      if (confImp) confImp.onclick = async () => {
        if (!pendingArchive) return;
        const ok = await performImport(ctx, pendingArchive, curChatId);
        if (ok) {
          pendingArchive = null;
          closeModal();
        }
      };
      const cancelImp = body.querySelector('#sm-cancel-imp');
      if (cancelImp) cancelImp.onclick = () => { pendingArchive = null; paint(); };

      const clrBtn = body.querySelector('#sm-clear-cur');
      if (clrBtn) clrBtn.onclick = async () => {
        if (!curSum.hasData) {
          ctx.showToast?.('SAVE // 当前存档已是空白');
          return;
        }
        const ok = typeof window.confirm === 'function'
          ? window.confirm('确定清空当前聊天的小手机存档吗？（联系人、聊天记录、论坛与各应用进度都会清空；建议先点击“导出当前存档”备份）')
          : true;
        if (!ok) return;
        const r = await ctx.bridge.request('save:clearChat', { targetChatId: curChatId });
        if (r && r.ok) {
          ctx.showToast?.('SAVE // 已清空当前小手机存档');
          closeModal();
        }
      };

      const expPrev = body.querySelector('#sm-exp-prev');
      if (expPrev) expPrev.onclick = () => exportArchive(ctx, { chatId: tracker.lastChatId, label: '旧存档备份' });

      const copyPrev = body.querySelector('#sm-copy-prev');
      if (copyPrev) copyPrev.onclick = async () => {
        const exp = await ctx.bridge.request('save:export', { chatId: tracker.lastChatId });
        if (exp && exp.ok && exp.archive) {
          const ok = await performImport(ctx, exp.archive, curChatId);
          if (ok) closeModal();
        }
      };

      const autoBtn = body.querySelector('#sm-toggle-auto');
      if (autoBtn) autoBtn.onclick = async () => {
        tracker.autoDetect = tracker.autoDetect === false;
        await writeTracker(ctx, tracker);
        paint();
        ctx.showToast?.('SAVE // 新开局切换检测：' + (tracker.autoDetect ? '已开启' : '已关闭'));
      };
    }

    paint();
  }

  function showSwitchPrompt(ctx, payload) {
    const { mode, curChatId, curFp, curPreview, prevChatId, oldSummary, tracker } = payload;
    const isSameChat = mode === 'same-chat-new-opening';
    const title = isSameChat ? '🔔 检测到当前聊天开启了新开局' : '🔔 检测到新开局 / 切换存档';
    const sub = isSameChat
      ? '当前聊天仍保留着旧开局的小手机联系人与数据，是否切换为全新存档？'
      : '已从上一聊天切换到新的开局存档，是否需要备份旧存档或迁移数据？';

    const body = createMask(title, sub);
    const commitTracker = async () => {
      tracker.lastChatId = curChatId;
      tracker.lastOpeningFp = curFp || '';
      tracker.lastOpeningPreview = curPreview || '';
      tracker.perChat[curChatId] = { openingFp: curFp || '', openingPreview: curPreview || '', updatedAt: Date.now() };
      await writeTracker(ctx, tracker);
    };

    body.innerHTML =
      '<div class="sm-card sm-card-warn">' +
        '<div class="sm-card-t">' + (isSameChat ? '当前残留旧开局数据' : ('上一存档：' + esc(prevChatId))) + '</div>' +
        '<div class="sm-card-meta">' + esc(formatSummaryLine(oldSummary)) + '</div>' +
        '<div class="sm-recommend">💡 推荐先导出旧存档备份（.json），避免换开局后丢失联系人与聊天记录：</div>' +
        '<div class="sm-btn-row">' +
          '<button type="button" class="sm-btn is-primary" id="sm-p-export">📦 推荐：先导出旧存档 (.json)</button>' +
        '</div>' +
      '</div>' +
      '<div class="sm-card">' +
        '<div class="sm-card-t">请选择本次新开局的小手机存档处理方式</div>' +
        '<div class="sm-btn-col">' +
          (isSameChat
            ? '<button type="button" class="sm-btn is-primary" id="sm-p-fresh">🧹 清空旧数据，切换为全新空白存档</button>' +
              '<button type="button" class="sm-btn" id="sm-p-import">📥 导入其他存档文件 (.json)</button>' +
              '<button type="button" class="sm-btn" id="sm-p-keep">保留现有联系人与数据继续游玩</button>'
            : '<button type="button" class="sm-btn is-primary" id="sm-p-fresh">✨ 使用当前/全新空白存档</button>' +
              '<button type="button" class="sm-btn" id="sm-p-inherit">🔁 将上一存档的联系人与数据继承到本局</button>' +
              '<button type="button" class="sm-btn" id="sm-p-import">📥 导入已有存档文件 (.json)</button>') +
        '</div>' +
      '</div>';

    body.querySelector('#sm-p-export').onclick = async () => {
      await exportArchive(ctx, { chatId: isSameChat ? curChatId : prevChatId, label: '旧开局备份' });
    };

    const freshBtn = body.querySelector('#sm-p-fresh');
    if (freshBtn) freshBtn.onclick = async () => {
      if (isSameChat) {
        await ctx.bridge.request('save:clearChat', { targetChatId: curChatId });
        ctx.showToast?.('SAVE // 已清空旧开局数据，切换为全新存档');
      } else {
        ctx.showToast?.('SAVE // 已切换至新开局存档');
      }
      await commitTracker();
      closeModal();
    };

    const keepBtn = body.querySelector('#sm-p-keep');
    if (keepBtn) keepBtn.onclick = async () => {
      await commitTracker();
      closeModal();
      ctx.showToast?.('SAVE // 已保留当前小手机数据');
    };

    const inheritBtn = body.querySelector('#sm-p-inherit');
    if (inheritBtn) inheritBtn.onclick = async () => {
      const exp = await ctx.bridge.request('save:export', { chatId: prevChatId });
      if (exp && exp.ok && exp.archive) {
        await performImport(ctx, exp.archive, curChatId);
      }
      await commitTracker();
      closeModal();
    };

    const impBtn = body.querySelector('#sm-p-import');
    if (impBtn) impBtn.onclick = () => {
      pickArchiveFile(async (arc) => {
        const ok = await performImport(ctx, arc, curChatId);
        if (ok) {
          await commitTracker();
          closeModal();
        }
      }, ctx);
    };
  }

  async function checkOpeningChange(ctx) {
    if (checking || !ctx || !ctx.bridge || !ctx.snapshot) return { triggered: false };
    const curChatId = String(ctx.snapshot.chatId || '').trim();
    if (!curChatId || curChatId === 'default' || curChatId === 'preview-chat') return { triggered: false };
    checking = true;
    try {
      const tracker = await readTracker(ctx);
      const curFp = String(ctx.snapshot.openingFingerprint || '').trim();
      const curPreview = String(ctx.snapshot.openingPreview || '').trim();
      const prevRec = tracker.perChat && tracker.perChat[curChatId];

      if (tracker.autoDetect === false) {
        tracker.lastChatId = curChatId;
        if (curFp) tracker.perChat[curChatId] = { openingFp: curFp, openingPreview: curPreview, updatedAt: Date.now() };
        await writeTracker(ctx, tracker);
        return { triggered: false, reason: 'disabled' };
      }

      // Case A: Same chat reloaded with a DIFFERENT opening fingerprint while old data exists
      if (curFp && prevRec && prevRec.openingFp && prevRec.openingFp !== curFp) {
        const sig = 'same|' + curChatId + '|' + prevRec.openingFp + '->' + curFp;
        if (promptedKey !== sig) {
          const curSum = await ctx.bridge.request('save:getSummary', { chatId: curChatId }).catch(() => null);
          if (curSum && curSum.ok && curSum.hasData) {
            promptedKey = sig;
            showSwitchPrompt(ctx, {
              mode: 'same-chat-new-opening',
              curChatId, curFp, curPreview,
              prevChatId: curChatId,
              oldSummary: curSum,
              tracker
            });
            return { triggered: true, mode: 'same-chat-new-opening' };
          }
        }
      }

      // Case B: Switched to a different chatId while previous chat had save data
      if (tracker.lastChatId && tracker.lastChatId !== curChatId) {
        const sig = 'switch|' + tracker.lastChatId + '->' + curChatId;
        if (promptedKey !== sig) {
          const prevSum = await ctx.bridge.request('save:getSummary', { chatId: tracker.lastChatId }).catch(() => null);
          if (prevSum && prevSum.ok && prevSum.hasData) {
            promptedKey = sig;
            showSwitchPrompt(ctx, {
              mode: 'chat-switched',
              curChatId, curFp, curPreview,
              prevChatId: tracker.lastChatId,
              oldSummary: prevSum,
              tracker
            });
            return { triggered: true, mode: 'chat-switched' };
          }
        }
      }

      // No prompt needed -> silently update tracker baseline
      tracker.lastChatId = curChatId;
      if (curFp) {
        tracker.lastOpeningFp = curFp;
        tracker.lastOpeningPreview = curPreview;
        tracker.perChat[curChatId] = { openingFp: curFp, openingPreview: curPreview, updatedAt: Date.now() };
      }
      await writeTracker(ctx, tracker);
      return { triggered: false };
    } finally {
      checking = false;
    }
  }

  window.LPHudSaveManager = {
    open,
    exportArchive,
    checkOpeningChange,
    closeModal
  };
})();
