(function () {
  'use strict';

  let importMask = null;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function closeImportModal() {
    if (importMask && importMask.parentNode) importMask.parentNode.removeChild(importMask);
    importMask = null;
  }

  function showImportError(onRetry) {
    if (!importMask) return;
    importMask.innerHTML =
      '<div class="ps-modal-card">' +
        '<div class="ps-hdr"><span class="ps-hdr-title">导入失败</span></div>' +
        '<div class="ps-body" style="text-align:center;gap:12px">' +
          '<div class="ps-err-dove">🕊️</div>' +
          '<div style="font-size:13px;line-height:1.6">非正常格式，你可能导入了错误的文件，请重新选择</div>' +
          '<div class="ps-btn-row"><button type="button" class="ps-btn ps-btn-pri" id="ps-err-ok">重新选择</button></div>' +
        '</div>' +
      '</div>';
    importMask.querySelector('#ps-err-ok').onclick = onRetry;
  }

  function openImportModal(ctx, onImported) {
    const D = window.LPHudPresetData;
    if (!D || typeof document === 'undefined' || !document.body) return;
    closeImportModal();

    let fileText = '';
    let fileName = '';
    importMask = document.createElement('div');
    importMask.className = 'ps-modal-mask';
    importMask.addEventListener('click', (e) => { if (e.target === importMask) closeImportModal(); });
    document.body.appendChild(importMask);

    function renderForm() {
      fileText = '';
      fileName = '';
      importMask.innerHTML =
        '<div class="ps-modal-card">' +
          '<div class="ps-hdr"><span class="ps-hdr-title">导入酒馆预设 (.json)</span><button type="button" class="ps-hdr-btn" id="ps-imp-x">关闭</button></div>' +
          '<div class="ps-body">' +
            '<div style="font-size:12px;color:#5b6d62">选择 SillyTavern 导出的预设 JSON 文件，或直接粘贴 JSON 内容：</div>' +
            '<input type="file" id="ps-imp-file" accept=".json,application/json" style="display:none">' +
            '<div class="ps-btn-row">' +
              '<button type="button" class="ps-btn ps-btn-sub" id="ps-imp-pick">📁 选择预设文件</button>' +
              '<span id="ps-imp-fname" style="flex:1;font-size:12px;align-self:center;color:#2e7d4f;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">未选择文件</span>' +
            '</div>' +
            '<input type="text" id="ps-imp-name" placeholder="预设名称（可选，默认取文件名）" style="padding:8px 10px;border-radius:10px;border:1px solid rgba(46,125,79,0.28);background:#fff;font-size:12.5px">' +
            '<textarea class="ps-paste-ta" id="ps-imp-paste" placeholder="也可以直接粘贴酒馆预设 JSON 文本..."></textarea>' +
            '<div class="ps-btn-row">' +
              '<button type="button" class="ps-btn ps-btn-sub" id="ps-imp-cancel">取消</button>' +
              '<button type="button" class="ps-btn ps-btn-pri" id="ps-imp-ok">确认导入</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      importMask.querySelector('#ps-imp-x').onclick = closeImportModal;
      importMask.querySelector('#ps-imp-cancel').onclick = closeImportModal;
      const fIn = importMask.querySelector('#ps-imp-file');
      importMask.querySelector('#ps-imp-pick').onclick = () => fIn.click();
      fIn.onchange = (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        fileName = f.name.replace(/\.json$/i, '');
        importMask.querySelector('#ps-imp-fname').textContent = f.name;
        const nameIn = importMask.querySelector('#ps-imp-name');
        if (nameIn && !nameIn.value.trim()) nameIn.value = fileName;
        const fr = new FileReader();
        fr.onload = (ev) => { fileText = String(ev.target.result || ''); };
        fr.readAsText(f, 'utf-8');
      };
      importMask.querySelector('#ps-imp-ok').onclick = async () => {
        const pasted = (importMask.querySelector('#ps-imp-paste').value || '').trim();
        const rawText = pasted || fileText;
        if (!rawText) { ctx.showToast('请先选择文件或粘贴 JSON'); return; }
        let raw;
        try { raw = JSON.parse(rawText); } catch (_) { showImportError(renderForm); return; }
        const data = D.normalizePresetData(raw);
        if (!D.isValidPresetData(data)) { showImportError(renderForm); return; }
        const customName = (importMask.querySelector('#ps-imp-name').value || '').trim();
        const finalName = customName || fileName || ('预设 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }));
        closeImportModal();
        await onImported({ name: finalName, data });
      };
    }

    renderForm();
  }

  let presetRenderSeq = 0;

  async function renderPresetPanel(body, ctx) {
    const mySeq = ++presetRenderSeq;
    const D = window.LPHudPresetData;
    if (!D) return;
    const state = await D.ensureBuiltins(ctx);
    if (mySeq !== presetRenderSeq) return;
    const presets = state.presets;
    const activeId = state.activePresetId;
    const stSettings = (ctx.snapshot && ctx.snapshot.settings) || {};
    const presetSource = (stSettings.presetSource === 'none' || stSettings.presetSource === 'follow' || stSettings.presetSource === 'custom')
      ? stSettings.presetSource
      : (stSettings.presetFollowHost ? 'follow' : 'custom');
    const followHost = presetSource === 'follow';
    const isNoPreset = presetSource === 'none';
    const protectOutgoing = Boolean(stSettings.protectOutgoingPrompt);
    const ttState = (stSettings.textTransform && typeof stSettings.textTransform === 'object')
      ? stSettings.textTransform
      : { enabled: false, mode: 'zwc' };
    const ttEnabled = Boolean(ttState.enabled);
    const ttMode = String(ttState.mode || 'zwc');
    const TT_ENCODE_MODES = [
      ['zwc', '敏感词断字'],
      ['base64', '转 Base64'],
      ['unicode', '转 Unicode']
    ];
    const TT_PHONETIC_MODES = [
      ['zhuyin', '台湾注音'],
      ['pinyin', '声调拼音'],
      ['ipa', '国际音标'],
      ['katakana', '片假名音译'],
      ['hangul', '韩文谚文'],
      ['numpinyin', '数字拼音']
    ];
    const TT_LANG_MODES = [
      ['es', '西班牙语'],
      ['de', '德语'],
      ['fr', '法语'],
      ['ja', '日语']
    ];

    const renderTtBar = (tag, label, list, cols) => (
      '<div class="ef-bar-row ef-tt-bar" data-tag="' + tag + '">' +
        '<span class="ef-bar-lbl ef-tt-lbl">' + label + '</span>' +
        '<div class="ef-tt-grid is-c' + cols + '">' +
          list.map(([id, lbl]) => '<button type="button" class="ef-tt-btn' + (ttMode === id ? ' is-on' : '') + '" data-tt-mode="' + id + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>'
    );

    const ttModePanel = ttEnabled
      ? (
        renderTtBar('TRT-01', '编码/断字', TT_ENCODE_MODES, 3) +
        renderTtBar('TRT-02', '注音', TT_PHONETIC_MODES, 3) +
        renderTtBar('TRT-03', '多语种词', TT_LANG_MODES, 4)
      )
      : '';

    const followBar =
      '<div class="ef-bar-row" data-tag="PRS-FLW">' +
        '<span class="ef-bar-lbl">预设来源</span>' +
        '<div class="ef-toggle">' +
          '<button type="button" id="ps-flw-on" class="' + (followHost ? 'is-on' : '') + '">跟随酒馆</button>' +
          '<button type="button" id="ps-flw-off" class="' + (presetSource === 'custom' ? 'is-on' : '') + '">独立预设</button>' +
          '<button type="button" id="ps-flw-none" class="' + (isNoPreset ? 'is-on' : '') + '">无预设</button>' +
        '</div>' +
      '</div>' +
      '<div class="ef-bar-row" data-tag="PRS-GRD">' +
        '<span class="ef-bar-lbl" title="开启后禁止任何第三方插件修改小手机发出的提示词；关闭时允许插件替换发送内容（返回内容始终原生保护）">发送内容保护</span>' +
        '<div class="ef-toggle">' +
          '<button type="button" id="ps-grd-off" class="' + (!protectOutgoing ? 'is-on' : '') + '">关闭</button>' +
          '<button type="button" id="ps-grd-on" class="' + (protectOutgoing ? 'is-on' : '') + '">开启</button>' +
        '</div>' +
      '</div>' +
      '<div class="ef-bar-row" data-tag="PRS-TRT">' +
        '<span class="ef-bar-lbl" title="小手机内置敏感词转换（发送前转换，返回后自动还原），支持断字、编码与多语种词汇">文本转换</span>' +
        '<div class="ef-toggle">' +
          '<button type="button" id="ps-tt-off" class="' + (!ttEnabled ? 'is-on' : '') + '">关闭</button>' +
          '<button type="button" id="ps-tt-on" class="' + (ttEnabled ? 'is-on' : '') + '">开启</button>' +
        '</div>' +
      '</div>' +
      ttModePanel;

    const bindFollowButtons = () => {
      const setSource = async (nextSource) => {
        const changed = nextSource !== presetSource;
        const nextFollow = nextSource === 'follow';
        if (!ctx.snapshot.settings) ctx.snapshot.settings = {};
        ctx.snapshot.settings.presetSource = nextSource;
        ctx.snapshot.settings.presetFollowHost = nextFollow;
        if (changed) {
          await ctx.bridge.request('settings:save', { presetSource: nextSource, presetFollowHost: nextFollow });
          const toastMap = {
            follow: 'PRESET // 已切换为：跟随酒馆当前预设',
            custom: 'PRESET // 已切换为：终端独立预设库',
            none: 'PRESET // 已切换为：无预设（仅发 APP 自身提示词）'
          };
          ctx.showToast(toastMap[nextSource] || 'PRESET // 已更新预设来源');
        }
        renderPresetPanel(body, ctx);
      };
      const setProtect = async (nextVal) => {
        const changed = nextVal !== protectOutgoing;
        if (!ctx.snapshot.settings) ctx.snapshot.settings = {};
        ctx.snapshot.settings.protectOutgoingPrompt = nextVal;
        if (changed) {
          await ctx.bridge.request('settings:save', { protectOutgoingPrompt: nextVal });
          ctx.showToast(nextVal ? 'PRESET // 发送内容保护：已开启（禁止插件改写发送提示词）' : 'PRESET // 发送内容保护：已关闭（允许插件处理发送内容）');
        }
        renderPresetPanel(body, ctx);
      };
      const setTextTransform = async (patch, toastMsg) => {
        const curTt = (ctx.snapshot && ctx.snapshot.settings && ctx.snapshot.settings.textTransform) || { enabled: ttEnabled, mode: ttMode };
        const nextTt = Object.assign({ enabled: Boolean(curTt.enabled), mode: curTt.mode || 'zwc' }, patch);
        if (!ctx.snapshot.settings) ctx.snapshot.settings = {};
        ctx.snapshot.settings.textTransform = nextTt;
        // 立刻更新按钮高亮，避免等待 RPC 期间画面闪回旧态
        body.querySelectorAll('[data-tt-mode]').forEach((b) => {
          b.classList.toggle('is-on', b.getAttribute('data-tt-mode') === nextTt.mode);
        });
        await ctx.bridge.request('settings:save', { textTransform: nextTt });
        // 兼容检查：若宿主仍是旧版远程HUD壳未识别该 mode，保持前端选中并提醒重导最新壳
        try {
          const latest = await ctx.bridge.request('settings:get', {});
          const savedMode = latest && latest.textTransform && latest.textTransform.mode;
          if (latest && (!latest.textTransform || (nextTt.enabled && savedMode !== nextTt.mode))) {
            ctx.snapshot.settings.textTransform = nextTt;
            ctx.showToast('TRANSFORM // 当前酒馆远程HUD壳版本较旧，请重导最新远程HUD壳以生效「' + (patch.mode || nextTt.mode) + '」');
            renderPresetPanel(body, ctx);
            return;
          }
        } catch (_) {}
        if (toastMsg) ctx.showToast(toastMsg);
        renderPresetPanel(body, ctx);
      };
      body.querySelector('#ps-flw-on').onclick = () => setSource('follow');
      body.querySelector('#ps-flw-off').onclick = () => setSource('custom');
      body.querySelector('#ps-flw-none').onclick = () => setSource('none');
      body.querySelector('#ps-grd-off').onclick = () => setProtect(false);
      body.querySelector('#ps-grd-on').onclick = () => setProtect(true);
      body.querySelector('#ps-tt-off').onclick = () => {
        if (ttEnabled) setTextTransform({ enabled: false }, 'TRANSFORM // 文本转换：已关闭');
      };
      body.querySelector('#ps-tt-on').onclick = () => {
        if (!ttEnabled) setTextTransform({ enabled: true }, 'TRANSFORM // 文本转换：已开启（发送转换 + 返回自动还原）');
      };
      body.querySelectorAll('[data-tt-mode]').forEach((btn) => {
        btn.onclick = () => {
          const nextMode = btn.getAttribute('data-tt-mode');
          if (!nextMode || nextMode === ttMode) return;
          setTextTransform({ enabled: true, mode: nextMode }, 'TRANSFORM // 已切换模式：' + btn.textContent.trim());
        };
      });
    };

    if (isNoPreset) {
      body.innerHTML = [
        followBar,
        '<div class="ef-bar-row" data-tag="ST-PS0"><span class="ef-bar-lbl">当前状态</span><span class="ef-bar-lbl" style="opacity:0.88">已关闭预设（仅发送各 APP 自身提示词）</span></div>'
      ].join('');
      bindFollowButtons();
      return;
    }

    if (followHost) {
      let hostInfo = null;
      let hostErr = '';
      try {
        hostInfo = await ctx.bridge.request('host:getFollowStatus', {});
      } catch (err) {
        const msg = (err && err.message) || '';
        hostErr = /未知 RPC/.test(msg) ? '请更新酒馆里的远程HUD壳脚本' : (msg || '读取酒馆预设失败');
      }
      if (mySeq !== presetRenderSeq) return;
      const pName = hostErr
        ? hostErr
        : ((hostInfo && hostInfo.presetName)
          ? hostInfo.presetName
          : ((hostInfo && hostInfo.connected) ? '酒馆当前激活预设（未命名）' : '离线预览模式'));
      body.innerHTML = [
        followBar,
        '<div class="ef-bar-row" data-tag="ST-PS1"><span class="ef-bar-lbl">酒馆当前预设</span><span class="ef-bar-lbl" style="opacity:0.92;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(pName) + '</span></div>'
      ].join('');
      bindFollowButtons();
      return;
    }

    const topBar =
      '<div class="ef-bar-row" data-tag="PRS-00">' +
        '<span class="ef-bar-lbl">终端独立预设库 (' + presets.length + ')</span>' +
        '<button type="button" class="ef-act-btn" id="ps-open-imp">＋ 导入预设</button>' +
      '</div>';

    const rows = presets.map((p, idx) => {
      const isAct = p.id === activeId;
      const isBuilt = D.isBuiltinName(p.name);
      const count = (p.data && Array.isArray(p.data.prompts)) ? p.data.prompts.length : 0;
      const actStyle = isAct ? 'background:var(--ef-accent);color:var(--ef-accent-ink);border-color:var(--ef-accent);font-weight:800' : '';
      return '<div class="ef-bar-row" data-tag="PRS-' + String(idx + 1).padStart(2, '0') + '" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px">' +
          '<span class="ef-bar-lbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (isAct ? '<span style="color:#16a34a;margin-right:4px;text-shadow:0 0 6px rgba(22,163,74,0.45)">●</span>' : '<span style="opacity:0.45;margin-right:4px">○</span>') + esc(p.name) + '</span>' +
          '<span style="font-size:10.5px;opacity:0.78;flex-shrink:0">' + (isBuilt ? '内置 · ' : '') + count + ' 条目</span>' +
        '</div>' +
        '<div style="display:flex;gap:6px">' +
          '<button type="button" class="ef-act-btn" data-ps-use="' + esc(p.id) + '" style="flex:1;' + actStyle + '">' + (isAct ? '✓ 启用中' : '设为启用') + '</button>' +
          '<button type="button" class="ef-act-btn" data-ps-edit="' + esc(p.id) + '">编辑</button>' +
          (isBuilt ? '' : '<button type="button" class="ef-act-btn" data-ps-del="' + esc(p.id) + '">删除</button>') +
        '</div>' +
      '</div>';
    }).join('');

    body.innerHTML = followBar + topBar + (rows || '<div class="ef-bar-row" data-tag="EMPTY"><span class="ef-bar-lbl">暂无预设，请点击上方导入</span></div>');
    bindFollowButtons();

    body.querySelector('#ps-open-imp').onclick = () => {
      openImportModal(ctx, async ({ name, data }) => {
        const next = presets.slice();
        const existingIdx = next.findIndex((x) => x.name === name);
        const rec = { id: existingIdx >= 0 ? next[existingIdx].id : D.genId('ps'), name, updatedAt: Date.now(), data };
        if (existingIdx >= 0) next[existingIdx] = rec;
        else next.push(rec);
        await D.savePresetState(ctx, next, rec.id);
        ctx.showToast('PRESET // 已导入并启用：' + name);
        renderPresetPanel(body, ctx);
      });
    };

    body.querySelectorAll('[data-ps-use]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-ps-use');
        const nextActive = (id === activeId) ? null : id;
        await D.savePresetState(ctx, presets, nextActive);
        ctx.showToast(nextActive ? 'PRESET // 已启用预设' : 'PRESET // 已取消启用');
        renderPresetPanel(body, ctx);
      };
    });

    body.querySelectorAll('[data-ps-edit]').forEach((b) => {
      b.onclick = () => {
        const target = presets.find((x) => x.id === b.getAttribute('data-ps-edit'));
        if (!target || !window.LPHudPresetEditor) return;
        window.LPHudPresetEditor.openEditor(target, ctx, async (updated) => {
          const next = presets.map((x) => (x.id === updated.id ? Object.assign({}, x, updated, { updatedAt: Date.now() }) : x));
          await D.savePresetState(ctx, next, activeId);
          ctx.showToast('PRESET // 已保存：' + updated.name);
          renderPresetPanel(body, ctx);
        });
      };
    });

    body.querySelectorAll('[data-ps-del]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-ps-del');
        const next = presets.filter((x) => x.id !== id);
        const nextAct = (activeId === id) ? (next[0] ? next[0].id : null) : activeId;
        await D.savePresetState(ctx, next, nextAct);
        ctx.showToast('PRESET // 已删除');
        renderPresetPanel(body, ctx);
      };
    });
  }

  window.LPHudPresetUI = { renderPresetPanel };
})();
