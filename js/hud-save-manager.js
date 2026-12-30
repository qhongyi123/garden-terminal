(function () {
  'use strict';

  const TRACKER_KEY = 'garden_mod_save_tracker_v1';
  const SLOT_INDEX_KEY = 'garden_mod_save_slots_v1';
  const SLOT_DATA_PREFIX = 'garden_mod_save_slot_';
  const SLOT_COUNT = 6;

  let activeModal = null;
  let checking = false;
  let promptedKey = '';
  let renderSeq = 0;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function emptySummary() {
    return {
      hasData: false,
      contactsCount: 0,
      groupsCount: 0,
      chatLogsCount: 0,
      hasForum: false,
      globalsCount: 0,
      keysCount: 0
    };
  }

  function createEmptyArchive(chatId, label) {
    return {
      format: 'garden-phone-save-v1',
      version: 1,
      exportedAt: new Date().toISOString(),
      meta: {
        sourceChatId: String(chatId || 'default'),
        label: String(label || ''),
        summary: emptySummary()
      },
      slots: { terminal: {}, forum: null, globals: {}, profileCard: null }
    };
  }

  function computeArchiveSummary(archive) {
    const out = emptySummary();
    if (!archive || typeof archive !== 'object' || !archive.slots || typeof archive.slots !== 'object') {
      return out;
    }
    const term = (archive.slots.terminal && typeof archive.slots.terminal === 'object') ? archive.slots.terminal : {};
    const termKeys = Object.keys(term);
    for (let i = 0; i < termKeys.length; i++) {
      const k = termKeys[i];
      if (k === 'state') {
        let st = term[k];
        if (typeof st === 'string') {
          try { st = JSON.parse(st); } catch (_) { st = null; }
        }
        if (st && typeof st === 'object') {
          if (Array.isArray(st.friends)) out.contactsCount = st.friends.length;
          if (Array.isArray(st.groups)) out.groupsCount = st.groups.length;
        }
      } else if (k.startsWith('chat_') || k.startsWith('gchat_')) {
        out.chatLogsCount++;
      }
    }
    out.hasForum = Boolean(archive.slots.forum && typeof archive.slots.forum === 'object');
    if (archive.slots.globals && typeof archive.slots.globals === 'object') {
      out.globalsCount = Object.keys(archive.slots.globals).length;
    }
    out.keysCount = termKeys.length + (out.hasForum ? 1 : 0) + (out.globalsCount > 0 ? 1 : 0);
    out.hasData = out.contactsCount > 0 || out.groupsCount > 0 || out.chatLogsCount > 0 || out.hasForum || out.globalsCount > 0;
    return out;
  }

  function createDefaultSlot(index) {
    return {
      id: 'slot-' + index,
      index,
      name: '',
      empty: true,
      updatedAt: '',
      sourceChatId: '',
      summary: emptySummary()
    };
  }

  function defaultSlotIndex() {
    const slots = [];
    for (let i = 1; i <= SLOT_COUNT; i++) slots.push(createDefaultSlot(i));
    return { version: 1, activeByChat: {}, slots };
  }

  function normalizeSlotIndex(raw) {
    const def = defaultSlotIndex();
    if (!raw || typeof raw !== 'object') return def;
    const byId = new Map();
    if (Array.isArray(raw.slots)) {
      raw.slots.forEach((s) => {
        if (s && s.id) byId.set(String(s.id), s);
      });
    }
    def.slots = def.slots.map((base) => {
      const prev = byId.get(base.id);
      if (!prev || typeof prev !== 'object') return base;
      return {
        id: base.id,
        index: base.index,
        name: String(prev.name || '').slice(0, 32),
        empty: prev.empty !== false,
        updatedAt: String(prev.updatedAt || ''),
        sourceChatId: String(prev.sourceChatId || ''),
        summary: Object.assign(emptySummary(), (prev.summary && typeof prev.summary === 'object') ? prev.summary : {})
      };
    });
    if (raw.activeByChat && typeof raw.activeByChat === 'object' && !Array.isArray(raw.activeByChat)) {
      def.activeByChat = Object.assign({}, raw.activeByChat);
    }
    return def;
  }

  function slotStorageKey(slotId) {
    const num = String(slotId || '').replace(/[^0-9]/g, '') || '1';
    return SLOT_DATA_PREFIX + num;
  }

  function getCurChatId(ctx) {
    return String((ctx && ctx.snapshot && ctx.snapshot.chatId) || 'default');
  }

  async function storageGet(ctx, key) {
    try {
      if (ctx && ctx.bridge) {
        const res = await ctx.bridge.request('storage:get', { key });
        if (res && res.value != null) return String(res.value);
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) return String(raw);
    } catch (_) {}
    return null;
  }

  async function storageSet(ctx, key, value) {
    const str = String(value == null ? '' : value);
    let hostRes = { ok: true };
    try {
      if (ctx && ctx.bridge) {
        hostRes = await ctx.bridge.request('storage:set', { key, value: str });
      }
    } catch (err) {
      hostRes = { ok: false, error: (err && err.message) || '存储写入失败' };
    }
    try { localStorage.setItem(key, str); } catch (_) {}
    return hostRes || { ok: true };
  }

  async function storageRemove(ctx, key) {
    try {
      if (ctx && ctx.bridge) {
        await ctx.bridge.request('storage:remove', { key });
      }
    } catch (_) {}
    try { localStorage.removeItem(key); } catch (_) {}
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
    const raw = await storageGet(ctx, TRACKER_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Object.assign(defaultTracker(), parsed, {
            perChat: (parsed.perChat && typeof parsed.perChat === 'object') ? parsed.perChat : {}
          });
        }
      } catch (_) {}
    }
    return defaultTracker();
  }

  async function writeTracker(ctx, tracker) {
    await storageSet(ctx, TRACKER_KEY, JSON.stringify(tracker));
  }

  async function readSlotIndex(ctx) {
    const raw = await storageGet(ctx, SLOT_INDEX_KEY);
    if (raw) {
      try { return normalizeSlotIndex(JSON.parse(raw)); } catch (_) {}
    }
    return defaultSlotIndex();
  }

  async function writeSlotIndex(ctx, idx) {
    return await storageSet(ctx, SLOT_INDEX_KEY, JSON.stringify(normalizeSlotIndex(idx)));
  }

  async function readSlotArchive(ctx, slotId) {
    const raw = await storageGet(ctx, slotStorageKey(slotId));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.format === 'garden-phone-save-v1' && parsed.slots) return parsed;
    } catch (_) {}
    return null;
  }

  async function writeSlotArchive(ctx, slotId, archive) {
    const key = slotStorageKey(slotId);
    let str = JSON.stringify(archive);
    if (str.length > 1450000 && archive && archive.slots && archive.slots.profileCard) {
      const lean = Object.assign({}, archive, {
        slots: Object.assign({}, archive.slots, { profileCard: null })
      });
      str = JSON.stringify(lean);
    }
    let res = await storageSet(ctx, key, str);
    if (res && res.ok === false && archive && archive.slots && archive.slots.profileCard) {
      const lean = Object.assign({}, archive, {
        slots: Object.assign({}, archive.slots, { profileCard: null })
      });
      res = await storageSet(ctx, key, JSON.stringify(lean));
    }
    return res;
  }

  async function removeSlotArchive(ctx, slotId) {
    await storageRemove(ctx, slotStorageKey(slotId));
  }

  function closeModal() {
    if (activeModal && activeModal.parentNode) activeModal.parentNode.removeChild(activeModal);
    activeModal = null;
  }

  function formatSummaryLine(sum) {
    if (!sum || !sum.hasData) return '空白存档（暂无数据）';
    const parts = [];
    if (sum.contactsCount) parts.push(sum.contactsCount + ' 名联系人');
    if (sum.groupsCount) parts.push(sum.groupsCount + ' 个群聊');
    if (sum.chatLogsCount) parts.push(sum.chatLogsCount + ' 段会话');
    if (sum.hasForum) parts.push('论坛记录');
    if (sum.globalsCount) parts.push(sum.globalsCount + ' 项应用数据');
    return parts.length ? parts.join(' · ') : (sum.keysCount + ' 项记录');
  }

  function formatShortTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    } catch (_) {
      return '';
    }
  }

  function downloadArchiveJson(archive, suffixLabel) {
    const now = new Date();
    const stamp = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '_' + pad2(now.getHours()) + pad2(now.getMinutes());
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

  async function syncLiveToSlot(ctx, curChatId, idx, slotId) {
    const slot = idx.slots.find((s) => s.id === slotId);
    if (!slot || !ctx || !ctx.bridge) return { ok: false };
    const label = slot.name || ('存档 ' + pad2(slot.index));
    const exp = await ctx.bridge.request('save:export', {
      chatId: curChatId,
      label,
      includeProfileCard: false
    }).catch(() => null);
    if (!exp || !exp.ok || !exp.archive) return { ok: false, error: (exp && exp.error) || '读取当前存档失败' };
    const sum = (exp.archive.meta && exp.archive.meta.summary) ? Object.assign(emptySummary(), exp.archive.meta.summary) : computeArchiveSummary(exp.archive);
    const wRes = await writeSlotArchive(ctx, slotId, exp.archive);
    if (wRes && wRes.ok === false) return wRes;
    slot.empty = false;
    slot.name = label;
    slot.summary = sum;
    slot.updatedAt = new Date().toISOString();
    slot.sourceChatId = curChatId;
    return { ok: true, slot, archive: exp.archive };
  }

  async function notifyReloadAfterSwitch(ctx, curChatId) {
    const isHost = Boolean(ctx && ctx.bridge && typeof ctx.bridge.isHostMode === 'function' && ctx.bridge.isHostMode());
    if (!isHost) {
      try { window.LPHudModules?.closeChat?.(); } catch (_) {}
      try { window.LPHudModules?.dispatchEvent?.('chat-context-changed', { chatId: curChatId }, ctx); } catch (_) {}
      if (ctx && typeof ctx.refreshSnapshot === 'function') {
        try { await ctx.refreshSnapshot(); } catch (_) {}
      }
    }
  }

  async function ensureSlotsReady(ctx, chatIdOpt) {
    const curChatId = String(chatIdOpt || getCurChatId(ctx));
    const idx = await readSlotIndex(ctx);
    let curSum = emptySummary();
    try {
      const r = await ctx.bridge.request('save:getSummary', { chatId: curChatId });
      if (r && r.ok) curSum = Object.assign(emptySummary(), r);
    } catch (_) {}

    let activeId = idx.activeByChat[curChatId] || '';
    if (activeId && !idx.slots.some((s) => s.id === activeId)) {
      activeId = '';
      delete idx.activeByChat[curChatId];
    }

    let dirty = false;
    if (!activeId) {
      const matched = idx.slots.find((s) => !s.empty && s.sourceChatId === curChatId);
      if (matched) {
        activeId = matched.id;
        idx.activeByChat[curChatId] = activeId;
        dirty = true;
      } else {
        const allEmpty = idx.slots.every((s) => s.empty);
        if (curSum.hasData || allEmpty) {
          const freeSlot = idx.slots.find((s) => s.empty);
          if (freeSlot) {
            activeId = freeSlot.id;
            idx.activeByChat[curChatId] = activeId;
            await syncLiveToSlot(ctx, curChatId, idx, activeId);
            dirty = true;
          }
        }
      }
    }

    if (activeId) {
      const activeSlot = idx.slots.find((s) => s.id === activeId);
      if (activeSlot) {
        const prevSumStr = JSON.stringify(activeSlot.summary);
        activeSlot.summary = curSum;
        if (curSum.hasData && activeSlot.empty) {
          activeSlot.empty = false;
          activeSlot.name = activeSlot.name || ('存档 ' + pad2(activeSlot.index));
          dirty = true;
        }
        if (JSON.stringify(activeSlot.summary) !== prevSumStr) dirty = true;
      }
    }

    if (dirty) await writeSlotIndex(ctx, idx);
    return { index: idx, activeSlotId: activeId, curSummary: curSum, curChatId };
  }

  async function switchToSlot(ctx, targetSlotId) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const { index: idx, activeSlotId: prevActiveId, curChatId } = await ensureSlotsReady(ctx);
    const target = idx.slots.find((s) => s.id === targetSlotId);
    if (!target) return { ok: false, error: '目标槽位不存在' };

    if (prevActiveId === targetSlotId && !target.empty) {
      await syncLiveToSlot(ctx, curChatId, idx, targetSlotId);
      await writeSlotIndex(ctx, idx);
      ctx.showToast?.('SAVE // 已同步最新进度到「' + target.name + '」');
      return { ok: true, syncedOnly: true, slotId: targetSlotId };
    }

    const backupIdx = JSON.parse(JSON.stringify(idx));
    if (prevActiveId && prevActiveId !== targetSlotId) {
      const syncRes = await syncLiveToSlot(ctx, curChatId, idx, prevActiveId);
      if (syncRes && syncRes.ok === false) {
        ctx.showToast?.('SAVE // 自动保存当前存档失败：' + (syncRes.error || '存储空间不足'));
        return { ok: false, error: syncRes.error || '自动保存当前存档失败' };
      }
    }

    if (!target.empty) {
      const arc = (await readSlotArchive(ctx, targetSlotId)) || createEmptyArchive(curChatId, target.name);
      idx.activeByChat[curChatId] = targetSlotId;
      target.updatedAt = new Date().toISOString();
      await writeSlotIndex(ctx, idx);

      const res = await ctx.bridge.request('save:import', {
        archive: arc,
        targetChatId: curChatId,
        mode: 'replace',
        includeProfileCard: Boolean(arc.slots && arc.slots.profileCard)
      });
      if (!res || !res.ok) {
        await writeSlotIndex(ctx, backupIdx);
        ctx.showToast?.('SAVE // 切换存档失败：' + ((res && res.error) || '未知错误'));
        return { ok: false, error: (res && res.error) || '切换存档失败' };
      }
      ctx.showToast?.('SAVE // 已切换至存档「' + target.name + '」');
      await notifyReloadAfterSwitch(ctx, curChatId);
      return { ok: true, slotId: targetSlotId };
    }

    // Switching into an empty slot -> create fresh blank save
    const newName = target.name || ('存档 ' + pad2(target.index));
    const emptyArc = createEmptyArchive(curChatId, newName);
    target.empty = false;
    target.name = newName;
    target.updatedAt = new Date().toISOString();
    target.sourceChatId = curChatId;
    target.summary = emptySummary();
    idx.activeByChat[curChatId] = targetSlotId;
    await writeSlotArchive(ctx, targetSlotId, emptyArc);
    await writeSlotIndex(ctx, idx);

    const res = await ctx.bridge.request('save:clearChat', { targetChatId: curChatId });
    if (!res || !res.ok) {
      await writeSlotIndex(ctx, backupIdx);
      ctx.showToast?.('SAVE // 新建空白存档失败：' + ((res && res.error) || '未知错误'));
      return { ok: false, error: (res && res.error) || '新建空白存档失败' };
    }
    ctx.showToast?.('SAVE // 已切换至新空白存档「' + newName + '」');
    await notifyReloadAfterSwitch(ctx, curChatId);
    return { ok: true, slotId: targetSlotId, createdFresh: true };
  }

  async function saveCurrentToSlot(ctx, targetSlotId) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const { index: idx, curChatId } = await ensureSlotsReady(ctx);
    const target = idx.slots.find((s) => s.id === targetSlotId);
    if (!target) return { ok: false, error: '目标槽位不存在' };
    const r = await syncLiveToSlot(ctx, curChatId, idx, targetSlotId);
    if (!r || r.ok === false) {
      ctx.showToast?.('SAVE // 存入副本失败：' + ((r && r.error) || '存储空间不足'));
      return { ok: false, error: (r && r.error) || '存入副本失败' };
    }
    await writeSlotIndex(ctx, idx);
    ctx.showToast?.('SAVE // 已将当前进度存入「' + target.name + '」');
    return { ok: true, slotId: targetSlotId };
  }

  async function renameSlot(ctx, slotId, newName) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const idx = await readSlotIndex(ctx);
    const slot = idx.slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, error: '槽位不存在' };
    const clean = String(newName || '').trim().slice(0, 32) || ('存档 ' + pad2(slot.index));
    slot.name = clean;
    await writeSlotIndex(ctx, idx);
    const arc = await readSlotArchive(ctx, slotId);
    if (arc) {
      if (!arc.meta || typeof arc.meta !== 'object') arc.meta = {};
      arc.meta.label = clean;
      await writeSlotArchive(ctx, slotId, arc);
    }
    ctx.showToast?.('SAVE // 存档已重命名为「' + clean + '」');
    return { ok: true, slotId, name: clean };
  }

  async function exportSlot(ctx, slotId) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const { index: idx, activeSlotId, curChatId } = await ensureSlotsReady(ctx);
    const slot = idx.slots.find((s) => s.id === slotId);
    if (!slot || slot.empty) {
      ctx.showToast?.('SAVE // 该槽位为空，无法导出');
      return { ok: false, error: '空槽位无法导出' };
    }
    const label = slot.name || ('存档 ' + pad2(slot.index));
    if (slotId === activeSlotId) {
      await syncLiveToSlot(ctx, curChatId, idx, slotId);
      await writeSlotIndex(ctx, idx);
      return await exportArchive(ctx, { chatId: curChatId, label, includeProfileCard: true });
    }
    const arc = await readSlotArchive(ctx, slotId);
    if (!arc) {
      ctx.showToast?.('SAVE // 未找到该槽位存档数据');
      return { ok: false, error: '存档数据缺失' };
    }
    if (!arc.meta || typeof arc.meta !== 'object') arc.meta = {};
    arc.meta.label = label;
    const filename = downloadArchiveJson(arc, label);
    ctx.showToast?.('SAVE // 已导出存档：' + filename);
    return { ok: true, filename, archive: arc };
  }

  async function importToSlot(ctx, targetSlotId, archive, opts) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    if (!archive || typeof archive !== 'object' || archive.format !== 'garden-phone-save-v1' || !archive.slots) {
      ctx.showToast?.('SAVE // 存档文件格式不合法');
      return { ok: false, error: '存档格式不合法' };
    }
    const { index: idx, activeSlotId: prevActiveId, curChatId } = await ensureSlotsReady(ctx);
    const target = idx.slots.find((s) => s.id === targetSlotId);
    if (!target) return { ok: false, error: '目标槽位不存在' };

    const clone = JSON.parse(JSON.stringify(archive));
    const sum = computeArchiveSummary(clone);
    if (!clone.meta || typeof clone.meta !== 'object') clone.meta = {};
    clone.meta.summary = sum;

    const importedLabel = String(clone.meta.label || '').trim().slice(0, 32);
    const finalName = target.empty
      ? (importedLabel || ('存档 ' + pad2(target.index)))
      : (target.name || importedLabel || ('存档 ' + pad2(target.index)));
    clone.meta.label = finalName;

    const shouldActivate = prevActiveId === targetSlotId || Boolean(opts && opts.switchNow);
    const backupIdx = JSON.parse(JSON.stringify(idx));

    if (shouldActivate && prevActiveId && prevActiveId !== targetSlotId) {
      await syncLiveToSlot(ctx, curChatId, idx, prevActiveId);
    }

    const wRes = await writeSlotArchive(ctx, targetSlotId, clone);
    if (wRes && wRes.ok === false) {
      ctx.showToast?.('SAVE // 写入槽位失败：' + (wRes.error || '存储空间不足'));
      return { ok: false, error: wRes.error || '写入槽位失败' };
    }

    target.empty = false;
    target.name = finalName;
    target.summary = sum;
    target.updatedAt = new Date().toISOString();
    target.sourceChatId = String(clone.meta.sourceChatId || curChatId);

    if (shouldActivate) {
      idx.activeByChat[curChatId] = targetSlotId;
      await writeSlotIndex(ctx, idx);
      const res = await ctx.bridge.request('save:import', {
        archive: clone,
        targetChatId: curChatId,
        mode: 'replace',
        includeProfileCard: Boolean(clone.slots && clone.slots.profileCard)
      });
      if (!res || !res.ok) {
        await writeSlotIndex(ctx, backupIdx);
        ctx.showToast?.('SAVE // 导入失败：' + ((res && res.error) || '未知错误'));
        return { ok: false, error: (res && res.error) || '导入失败' };
      }
      ctx.showToast?.('SAVE // 已导入并切换至「' + finalName + '」');
      await notifyReloadAfterSwitch(ctx, curChatId);
      return { ok: true, slotId: targetSlotId, switched: true };
    }

    await writeSlotIndex(ctx, idx);
    ctx.showToast?.('SAVE // 已导入至槽位「' + finalName + '」');
    return { ok: true, slotId: targetSlotId, switched: false };
  }

  async function clearSlot(ctx, slotId) {
    if (!ctx || !ctx.bridge) return { ok: false, error: '桥接未就绪' };
    const { index: idx, activeSlotId, curChatId } = await ensureSlotsReady(ctx);
    const slot = idx.slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, error: '槽位不存在' };
    const oldName = slot.name || ('存档 ' + pad2(slot.index));

    await removeSlotArchive(ctx, slotId);
    slot.name = '';
    slot.empty = true;
    slot.updatedAt = '';
    slot.sourceChatId = '';
    slot.summary = emptySummary();

    const wasActive = activeSlotId === slotId;
    if (wasActive) {
      delete idx.activeByChat[curChatId];
      await writeSlotIndex(ctx, idx);
      await ctx.bridge.request('save:clearChat', { targetChatId: curChatId });
      ctx.showToast?.('SAVE // 已清空当前存档「' + oldName + '」');
      await notifyReloadAfterSwitch(ctx, curChatId);
    } else {
      await writeSlotIndex(ctx, idx);
      ctx.showToast?.('SAVE // 已清空槽位「' + oldName + '」');
    }
    return { ok: true, slotId, wasActive };
  }

  function gotoSystemSaveTab(ctx) {
    if (window.LPHudViews && typeof window.LPHudViews.setSystemTab === 'function') {
      window.LPHudViews.setSystemTab('save');
    }
    if (ctx && typeof ctx.openSection === 'function') {
      ctx.openSection('system');
      return true;
    }
    return false;
  }

  function renderTab(container, ctx) {
    if (!container || !ctx || !ctx.bridge) return;
    const token = String(++renderSeq);
    if (container.dataset) container.dataset.svToken = token;

    const ui = {
      renamingSlotId: '',
      confirmClearSlotId: '',
      pendingImport: null,
      busy: false,
      state: null,
      tracker: null
    };

    const isStale = () => Boolean(container.dataset && container.dataset.svToken !== token);

    async function loadAndPaint() {
      const [st, tr] = await Promise.all([
        ensureSlotsReady(ctx),
        readTracker(ctx)
      ]);
      if (isStale()) return;
      ui.state = st;
      ui.tracker = tr;
      paint();
    }

    function paint() {
      if (isStale() || !ui.state) return;
      const { index: idx, activeSlotId } = ui.state;
      const activeSlot = idx.slots.find((s) => s.id === activeSlotId && !s.empty);
      const autoOn = !ui.tracker || ui.tracker.autoDetect !== false;

      const impHtml = ui.pendingImport
        ? ('<div class="sv-imp-card">' +
            '<div class="sv-imp-title">📥 待导入：' + esc(ui.pendingImport.fileName) + '</div>' +
            '<div class="sv-imp-meta">' + esc(formatSummaryLine(computeArchiveSummary(ui.pendingImport.archive))) + '</div>' +
            '<div class="sv-imp-row">' +
              '<label class="sv-imp-lbl">目标槽位</label>' +
              '<select class="sv-sel" id="sv-imp-target">' +
                idx.slots.map((s) => {
                  const lbl = pad2(s.index) + ' · ' + (s.empty ? '空槽位' : (s.name || ('存档 ' + pad2(s.index)))) + (s.id === activeSlotId ? '（当前）' : '');
                  return '<option value="' + esc(s.id) + '"' + (s.id === ui.pendingImport.targetSlotId ? ' selected' : '') + '>' + esc(lbl) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
            '<div class="sv-slot-acts">' +
              '<button type="button" class="sv-act is-primary" id="sv-imp-switch">✓ 导入并切换</button>' +
              '<button type="button" class="sv-act" id="sv-imp-only">仅存入槽位</button>' +
              '<button type="button" class="sv-act" id="sv-imp-cancel">取消</button>' +
            '</div>' +
          '</div>')
        : '';

      const slotsHtml = idx.slots.map((s) => {
        const isActive = s.id === activeSlotId && !s.empty;
        const idxBadge = pad2(s.index);

        if (s.empty) {
          return '<div class="sv-slot is-empty" data-sv-slot="' + esc(s.id) + '">' +
            '<div class="sv-slot-main" data-sv-switch="' + esc(s.id) + '" title="点击切换为此空槽并新建空白存档">' +
              '<div class="sv-slot-top">' +
                '<span class="sv-slot-idx">' + idxBadge + '</span>' +
                '<span class="sv-slot-name">空槽位</span>' +
                '<span class="sv-slot-badge is-empty">EMPTY</span>' +
              '</div>' +
              '<div class="sv-slot-meta">点击切换为全新空白存档，或存入当前进度 / 导入存档</div>' +
            '</div>' +
            '<div class="sv-slot-acts">' +
              '<button type="button" class="sv-act is-primary" data-sv-switch-btn="' + esc(s.id) + '">＋ 切换新建</button>' +
              '<button type="button" class="sv-act" data-sv-copy="' + esc(s.id) + '">📋 存为副本</button>' +
              '<button type="button" class="sv-act" data-sv-imp="' + esc(s.id) + '">📥 导入</button>' +
            '</div>' +
          '</div>';
        }

        const isRenaming = ui.renamingSlotId === s.id;
        const isConfirmClear = ui.confirmClearSlotId === s.id;
        const namePart = isRenaming
          ? ('<div class="sv-rename-row">' +
              '<input type="text" class="sv-rename-in" id="sv-rename-in" maxlength="32" value="' + esc(s.name || ('存档 ' + idxBadge)) + '">' +
              '<button type="button" class="sv-act is-primary" id="sv-rename-ok">✓</button>' +
              '<button type="button" class="sv-act" id="sv-rename-cancel">✕</button>' +
            '</div>')
          : ('<span class="sv-slot-name">' + esc(s.name || ('存档 ' + idxBadge)) + '</span>');

        const badgePart = isActive
          ? '<span class="sv-slot-badge is-cur">● 当前使用</span>'
          : ('<span class="sv-slot-badge">' + esc(formatShortTime(s.updatedAt) || '点击切换') + '</span>');

        const actsPart = isConfirmClear
          ? ('<div class="sv-confirm-bar">' +
              '<span>确定清空「' + esc(s.name || ('存档 ' + idxBadge)) + '」？</span>' +
              '<div class="sv-slot-acts">' +
                '<button type="button" class="sv-act is-danger" data-sv-clear-yes="' + esc(s.id) + '">确认清空</button>' +
                '<button type="button" class="sv-act" data-sv-clear-no="1">取消</button>' +
              '</div>' +
            '</div>')
          : ('<div class="sv-slot-acts">' +
              (!isActive ? '<button type="button" class="sv-act is-primary" data-sv-switch-btn="' + esc(s.id) + '">切换</button>' : '') +
              '<button type="button" class="sv-act" data-sv-rename="' + esc(s.id) + '">✎ 重命名</button>' +
              '<button type="button" class="sv-act" data-sv-exp="' + esc(s.id) + '">📤 导出</button>' +
              '<button type="button" class="sv-act" data-sv-imp="' + esc(s.id) + '">📥 导入</button>' +
              '<button type="button" class="sv-act is-danger" data-sv-clear="' + esc(s.id) + '">清空</button>' +
            '</div>');

        return '<div class="sv-slot' + (isActive ? ' is-active' : '') + '" data-sv-slot="' + esc(s.id) + '">' +
          '<div class="sv-slot-main"' + (isRenaming ? '' : (' data-sv-switch="' + esc(s.id) + '"')) + ' title="' + (isActive ? '当前正在使用此存档（点击同步最新进度）' : '点击切换到此存档') + '">' +
            '<div class="sv-slot-top">' +
              '<span class="sv-slot-idx">' + idxBadge + '</span>' +
              namePart +
              (isRenaming ? '' : badgePart) +
            '</div>' +
            '<div class="sv-slot-meta">' + esc(formatSummaryLine(s.summary)) + '</div>' +
          '</div>' +
          actsPart +
        '</div>';
      }).join('');

      container.innerHTML =
        '<div class="sv-topbar">' +
          '<div class="sv-top-info">' +
            '<span class="sv-cur-lbl">' + (activeSlot ? ('当前：' + esc(activeSlot.name || ('存档 ' + pad2(activeSlot.index)))) : '当前：未绑定槽位') + '</span>' +
            '<button type="button" class="sv-pill-btn' + (autoOn ? ' is-on' : '') + '" id="sv-toggle-auto" title="开启新开局或切换聊天时自动提醒换档">换局检测：' + (autoOn ? '开' : '关') + '</button>' +
          '</div>' +
          '<div class="sv-top-acts">' +
            '<button type="button" class="sv-act is-primary" id="sv-top-exp">📤 导出当前</button>' +
            '<button type="button" class="sv-act" id="sv-top-imp">📥 导入存档</button>' +
          '</div>' +
        '</div>' +
        impHtml +
        '<div class="sv-list">' + slotsHtml + '</div>';

      bindEvents();
    }

    function bindEvents() {
      const autoBtn = container.querySelector('#sv-toggle-auto');
      if (autoBtn) {
        autoBtn.onclick = async () => {
          if (!ui.tracker) return;
          ui.tracker.autoDetect = ui.tracker.autoDetect === false;
          await writeTracker(ctx, ui.tracker);
          paint();
          ctx.showToast?.('SAVE // 新开局换档检测：' + (ui.tracker.autoDetect ? '已开启' : '已关闭'));
        };
      }

      const topExp = container.querySelector('#sv-top-exp');
      if (topExp) {
        topExp.onclick = async () => {
          if (ui.busy || !ui.state) return;
          const aid = ui.state.activeSlotId;
          if (aid) await exportSlot(ctx, aid);
          else await exportArchive(ctx, { chatId: ui.state.curChatId, label: '当前存档' });
        };
      }

      const topImp = container.querySelector('#sv-top-imp');
      if (topImp) {
        topImp.onclick = () => {
          if (ui.busy || !ui.state) return;
          const firstEmpty = ui.state.index.slots.find((s) => s.empty);
          const defaultTarget = (firstEmpty && firstEmpty.id) || ui.state.activeSlotId || 'slot-1';
          pickArchiveFile((arc, fname) => {
            ui.pendingImport = { archive: arc, fileName: fname, targetSlotId: defaultTarget };
            paint();
          }, ctx);
        };
      }

      const impSel = container.querySelector('#sv-imp-target');
      if (impSel) {
        impSel.onchange = () => {
          if (ui.pendingImport) ui.pendingImport.targetSlotId = impSel.value;
        };
      }
      const impSwitch = container.querySelector('#sv-imp-switch');
      if (impSwitch) {
        impSwitch.onclick = async () => {
          if (ui.busy || !ui.pendingImport) return;
          ui.busy = true;
          const { targetSlotId, archive } = ui.pendingImport;
          ui.pendingImport = null;
          await importToSlot(ctx, targetSlotId, archive, { switchNow: true });
          ui.busy = false;
          await loadAndPaint();
        };
      }
      const impOnly = container.querySelector('#sv-imp-only');
      if (impOnly) {
        impOnly.onclick = async () => {
          if (ui.busy || !ui.pendingImport) return;
          ui.busy = true;
          const { targetSlotId, archive } = ui.pendingImport;
          ui.pendingImport = null;
          await importToSlot(ctx, targetSlotId, archive, { switchNow: false });
          ui.busy = false;
          await loadAndPaint();
        };
      }
      const impCancel = container.querySelector('#sv-imp-cancel');
      if (impCancel) {
        impCancel.onclick = () => { ui.pendingImport = null; paint(); };
      }

      const runSwitch = async (slotId) => {
        if (ui.busy || !slotId) return;
        ui.busy = true;
        ui.renamingSlotId = '';
        ui.confirmClearSlotId = '';
        await switchToSlot(ctx, slotId);
        ui.busy = false;
        await loadAndPaint();
      };

      container.querySelectorAll('[data-sv-switch]').forEach((el) => {
        el.onclick = () => runSwitch(el.getAttribute('data-sv-switch'));
      });
      container.querySelectorAll('[data-sv-switch-btn]').forEach((el) => {
        el.onclick = (e) => { e.stopPropagation(); runSwitch(el.getAttribute('data-sv-switch-btn')); };
      });
      container.querySelectorAll('[data-sv-copy]').forEach((el) => {
        el.onclick = async (e) => {
          e.stopPropagation();
          if (ui.busy) return;
          ui.busy = true;
          await saveCurrentToSlot(ctx, el.getAttribute('data-sv-copy'));
          ui.busy = false;
          await loadAndPaint();
        };
      });
      container.querySelectorAll('[data-sv-rename]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          ui.confirmClearSlotId = '';
          ui.renamingSlotId = el.getAttribute('data-sv-rename') || '';
          paint();
          const inp = container.querySelector('#sv-rename-in');
          if (inp) { inp.focus(); inp.select?.(); }
        };
      });

      const commitRename = async () => {
        const inp = container.querySelector('#sv-rename-in');
        const id = ui.renamingSlotId;
        if (!id || !inp) return;
        ui.busy = true;
        ui.renamingSlotId = '';
        await renameSlot(ctx, id, inp.value);
        ui.busy = false;
        await loadAndPaint();
      };
      const renOk = container.querySelector('#sv-rename-ok');
      if (renOk) renOk.onclick = (e) => { e.stopPropagation(); commitRename(); };
      const renCancel = container.querySelector('#sv-rename-cancel');
      if (renCancel) renCancel.onclick = (e) => { e.stopPropagation(); ui.renamingSlotId = ''; paint(); };
      const renIn = container.querySelector('#sv-rename-in');
      if (renIn) {
        renIn.onclick = (e) => e.stopPropagation();
        renIn.onkeydown = (e) => {
          if (e.key === 'Enter') { e.preventDefault(); commitRename(); }
          else if (e.key === 'Escape') { e.preventDefault(); ui.renamingSlotId = ''; paint(); }
        };
      }

      container.querySelectorAll('[data-sv-exp]').forEach((el) => {
        el.onclick = async (e) => {
          e.stopPropagation();
          if (ui.busy) return;
          await exportSlot(ctx, el.getAttribute('data-sv-exp'));
        };
      });
      container.querySelectorAll('[data-sv-imp]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          if (ui.busy) return;
          const sid = el.getAttribute('data-sv-imp') || 'slot-1';
          pickArchiveFile((arc, fname) => {
            ui.pendingImport = { archive: arc, fileName: fname, targetSlotId: sid };
            paint();
          }, ctx);
        };
      });
      container.querySelectorAll('[data-sv-clear]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          ui.renamingSlotId = '';
          ui.confirmClearSlotId = el.getAttribute('data-sv-clear') || '';
          paint();
        };
      });
      container.querySelectorAll('[data-sv-clear-yes]').forEach((el) => {
        el.onclick = async (e) => {
          e.stopPropagation();
          if (ui.busy) return;
          ui.busy = true;
          const sid = el.getAttribute('data-sv-clear-yes');
          ui.confirmClearSlotId = '';
          await clearSlot(ctx, sid);
          ui.busy = false;
          await loadAndPaint();
        };
      });
      container.querySelectorAll('[data-sv-clear-no]').forEach((el) => {
        el.onclick = (e) => { e.stopPropagation(); ui.confirmClearSlotId = ''; paint(); };
      });
    }

    container.innerHTML = '<div class="sv-loading">正在读取存档槽位…</div>';
    loadAndPaint();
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
    if (gotoSystemSaveTab(ctx)) return;
    const body = createMask('💾 小手机存档管理', '存档槽位位于主界面左侧 System → 存档');
    renderTab(body, ctx);
  }

  async function backupChatIntoSlot(ctx, chatId) {
    try {
      const idx = await readSlotIndex(ctx);
      let sid = idx.activeByChat[chatId] || '';
      if (!sid) {
        const matched = idx.slots.find((s) => !s.empty && s.sourceChatId === chatId);
        sid = matched ? matched.id : '';
      }
      if (!sid) {
        const freeSlot = idx.slots.find((s) => s.empty);
        if (freeSlot) sid = freeSlot.id;
      }
      if (sid) {
        await syncLiveToSlot(ctx, chatId, idx, sid);
        idx.activeByChat[chatId] = sid;
        await writeSlotIndex(ctx, idx);
      }
      return { idx, sid };
    } catch (_) {
      return { idx: null, sid: '' };
    }
  }

  function showSwitchPrompt(ctx, payload) {
    const { mode, curChatId, curFp, curPreview, prevChatId, oldSummary, tracker } = payload;
    const isSameChat = mode === 'same-chat-new-opening';
    const title = isSameChat ? '🔔 检测到当前聊天开启了新开局' : '🔔 检测到新开局 / 切换存档';
    const sub = isSameChat
      ? '当前聊天仍保留着旧开局的小手机联系人与数据，是否切换为全新存档？'
      : '已从上一聊天切换到新的开局存档，是否需要备份旧存档或切换槽位？';

    const body = createMask(title, sub);
    const commitTracker = async () => {
      tracker.lastChatId = curChatId;
      tracker.lastOpeningFp = curFp || '';
      tracker.lastOpeningPreview = curPreview || '';
      tracker.perChat[curChatId] = { openingFp: curFp || '', openingPreview: curPreview || '', updatedAt: Date.now() };
      await writeTracker(ctx, tracker);
    };

    body.innerHTML =
      '<div class="sm-loc-hint">' +
        '📍 <strong>存档位置说明：</strong>小手机的全部存档槽位（查看、切换、重命名与导入/导出）均位于主界面左侧 <strong>「System → 存档」</strong> 标签页中。' +
      '</div>' +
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
              '<button type="button" class="sm-btn" id="sm-p-goto-sys">📂 前往 System → 存档 管理并切换槽位</button>' +
              '<button type="button" class="sm-btn" id="sm-p-import">📥 导入其他存档文件 (.json)</button>' +
              '<button type="button" class="sm-btn" id="sm-p-keep">保留现有联系人与数据继续游玩</button>'
            : '<button type="button" class="sm-btn is-primary" id="sm-p-fresh">✨ 使用当前/全新空白存档</button>' +
              '<button type="button" class="sm-btn" id="sm-p-goto-sys">📂 前往 System → 存档 管理并切换槽位</button>' +
              '<button type="button" class="sm-btn" id="sm-p-inherit">🔁 将上一存档的联系人与数据继承到本局</button>' +
              '<button type="button" class="sm-btn" id="sm-p-import">📥 导入已有存档文件 (.json)</button>') +
        '</div>' +
      '</div>';

    body.querySelector('#sm-p-export').onclick = async () => {
      await exportArchive(ctx, { chatId: isSameChat ? curChatId : prevChatId, label: '旧开局备份' });
    };

    const gotoSysBtn = body.querySelector('#sm-p-goto-sys');
    if (gotoSysBtn) gotoSysBtn.onclick = async () => {
      await backupChatIntoSlot(ctx, isSameChat ? curChatId : prevChatId);
      await commitTracker();
      closeModal();
      gotoSystemSaveTab(ctx);
      ctx.showToast?.('SAVE // 已打开 System → 存档，可自由切换或管理槽位');
    };

    const freshBtn = body.querySelector('#sm-p-fresh');
    if (freshBtn) freshBtn.onclick = async () => {
      if (isSameChat) {
        const { idx } = await backupChatIntoSlot(ctx, curChatId);
        const freeSlot = idx && idx.slots ? idx.slots.find((s) => s.empty) : null;
        if (freeSlot) {
          await switchToSlot(ctx, freeSlot.id);
        } else {
          if (idx) {
            delete idx.activeByChat[curChatId];
            await writeSlotIndex(ctx, idx);
          }
          await ctx.bridge.request('save:clearChat', { targetChatId: curChatId });
          ctx.showToast?.('SAVE // 已清空旧开局数据，切换为全新存档');
        }
      } else {
        await backupChatIntoSlot(ctx, prevChatId);
        ctx.showToast?.('SAVE // 已切换至新开局存档（可在 System → 存档 查看旧档）');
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
      await backupChatIntoSlot(ctx, prevChatId);
      const exp = await ctx.bridge.request('save:export', { chatId: prevChatId });
      if (exp && exp.ok && exp.archive) {
        const idx = await readSlotIndex(ctx);
        const freeSlot = idx.slots.find((s) => s.empty);
        if (freeSlot) {
          await importToSlot(ctx, freeSlot.id, exp.archive, { switchNow: true });
        } else {
          await ctx.bridge.request('save:import', {
            archive: exp.archive,
            targetChatId: curChatId,
            mode: 'replace',
            includeProfileCard: true
          });
        }
      }
      await commitTracker();
      closeModal();
    };

    const impBtn = body.querySelector('#sm-p-import');
    if (impBtn) impBtn.onclick = () => {
      pickArchiveFile(async (arc) => {
        const idx = await readSlotIndex(ctx);
        const target = idx.slots.find((s) => s.empty) || idx.slots[0];
        const res = await importToSlot(ctx, target.id, arc, { switchNow: true });
        if (res && res.ok) {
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
    renderTab,
    exportArchive,
    exportSlot,
    importToSlot,
    switchToSlot,
    saveCurrentToSlot,
    renameSlot,
    clearSlot,
    ensureSlotsReady,
    checkOpeningChange,
    closeModal
  };
})();
