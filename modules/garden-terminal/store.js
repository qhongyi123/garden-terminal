(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRichText(text) {
    if (window.LPMomoUtils && typeof window.LPMomoUtils.renderMomoRichText === 'function') {
      return window.LPMomoUtils.renderMomoRichText(text);
    }
    const safe = esc(text || '');
    return safe
      .replace(/\|\|(.+?)\|\|/g, '<span class="gt-spoiler" data-spoiler="1" title="点击显示/隐藏">$1</span>')
      .replace(/\n/g, '<br>');
  }

  function getContactAvatars(prof) {
    if (!prof || typeof prof !== 'object') return [generateAvatar('G')];
    const list = Array.isArray(prof.avatars) ? prof.avatars.filter(Boolean) : [];
    if (list.length) return list;
    const base = prof.avatar || generateAvatar(prof.nickname || prof.realName || prof.terminalId || 'G');
    return [base];
  }

  function getActiveAvatar(prof) {
    const list = getContactAvatars(prof);
    const idx = Math.max(0, Math.min(list.length - 1, Number(prof && prof.avatarIndex) || 0));
    return list[idx] || list[0];
  }

  function setContactAvatarIndex(prof, idx) {
    if (!prof || typeof prof !== 'object') return;
    const list = getContactAvatars(prof);
    const safeIdx = Math.max(0, Math.min(list.length - 1, Number(idx) || 0));
    prof.avatars = list;
    prof.avatarIndex = safeIdx;
    prof.avatar = list[safeIdx];
  }

  function hashCode(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function generateAvatar(name) {
    const label = String(name || 'G').trim().slice(0, 1).toUpperCase() || 'G';
    const hues = [48, 156, 198, 34, 172, 214, 12];
    const hue = hues[hashCode(name) % hues.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="8" fill="#181c20"/>' +
      '<rect x="3" y="3" width="58" height="58" rx="6" fill="none" stroke="hsl(' + hue + ',78%,58%)" stroke-width="2" stroke-opacity="0.72"/>' +
      '<text x="32" y="40" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="800" fill="hsl(' + hue + ',88%,72%)">' + esc(label) + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function generateUniqueTerminalId(person, existingIds) {
    const used = new Set(existingIds || []);
    const raw = person && person.terminalId ? String(person.terminalId).trim() : '';
    if (/^G-\d{6}-[A-Z]$/.test(raw) && !used.has(raw)) return raw;
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    for (let n = 0; n < 30; n++) {
      const seed = hashCode((person && (person.nickname || person.realName) || 'X') + ':' + Date.now() + ':' + n);
      const id = 'G-' + String(100000 + (seed % 900000)) + '-' + letters[seed % letters.length];
      if (!used.has(id)) return id;
    }
    return 'G-' + String(Math.floor(100000 + Math.random() * 900000)) + '-Z';
  }

  function createDefaultState() {
    return {
      friends: [],
      nearbyPeople: [],
      mayKnowPeople: [],
      searchResults: [],
      searchQuery: '',
      profiles: {},
      friendsMomentsCache: [],
      userProfile: { nickname: '', bio: '', avatarUrl: '' },
      userMoments: [],
      groups: [],
      pinnedContacts: [],
      pinnedGroups: [],
      desk: { prefs: {}, collections: [], requests: [], accepted: [], packs: [], labels: [], allowRequests: true },
      chatSettings: { shortMaxLen: 10, longMinLen: 50, shortDelay: 2, mediumDelayMin: 5, mediumDelayMax: 10, longDelay: 20 },
      groupChatSettings: { shortMaxLen: 10, longMinLen: 50, shortDelay: 2, mediumDelayMin: 5, mediumDelayMax: 10, longDelay: 15 },
      syncConfig: { instantSyncEnabled: true, worldViewBook: '花园巡防官', charBook: '花园巡防官角色世界书（扶她版 - 扶她改称伊菈）' },
      momoTalks: [],
      momoTalkId: 1,
      momoSelectList: [],
      momoSettings: { theme: 'garden', zoom: 1, draggable: true },
      momoStickers: [],
      storyListener: {
        enabled: true,
        intakeMode: 'confirm',
        autoAddToChat: true,
        autoAddToStudio: true,
        filterDeceased: true,
        scanDepth: 16,
        ignoredNames: [],
        aliveOverrideNames: [],
        pendingInbox: [],
        detected: [],
        lastSignature: ''
      },
      contactFilter: { query: '', source: 'all', sortBy: 'default', sortAsc: true }
    };
  }

  function legacyId(cid) {
    return String(cid || 'default').replace(/[^a-zA-Z0-9_\-:.]/g, '_').slice(0, 64) || 'default';
  }

  function sanitizeChatId(cid) {
    const raw = String(cid || 'default');
    if (legacyId(raw) === raw) return raw;
    let a=2166136261, b=5381;
    for(let i=0;i<raw.length;i++){
      a=Math.imul(a ^ raw.charCodeAt(i),16777619);
      b=Math.imul(b,33) ^ raw.charCodeAt(i);
    }
    return 'cid_' + (a>>>0).toString(16) + '_' + (b>>>0).toString(16);
  }

  function makeKey(chatId, suffix) {
    return 'garden_terminal_' + sanitizeChatId(chatId) + '_' + suffix;
  }

  function createStore(bridge) {
    let chatId = 'default';
    let oldPrefix = '', newPrefix = '';
    let state = createDefaultState();
    const chatCache = Object.create(null);
    const groupChatCache = Object.create(null);
    const syncTimers = Object.create(null);

    async function readJson(key, fallback) {
      try {
        const res = await bridge.request('storage:get', { key });
        if (res && res.value) return JSON.parse(res.value);
        // Read pre-upgrade records without rewriting the original shared legacy keys.
        if (oldPrefix && key.startsWith(newPrefix) && key !== newPrefix + 'desk') {
          const old = await bridge.request('storage:get', { key: oldPrefix + key.slice(newPrefix.length) });
          if (old?.value) return JSON.parse(old.value);
        }
      } catch (_) {}
      return fallback;
    }

    async function writeJson(key, val) {
      try {
        await bridge.request('storage:set', { key, value: JSON.stringify(val) });
      } catch (_) {}
    }

    let deskWrites = Promise.resolve();
    function saveDesk() {
      const key = makeKey(chatId, 'desk');
      const value = JSON.stringify(state.desk);
      if (value.length > 1450000) return Promise.reject(Error('联络存储空间不足，请移除部分自定义表情或收藏'));
      const job = deskWrites.then(async () => {
        const result = await bridge.request('storage:set', {key, value});
        if (result?.ok === false) throw Error(result.error || '联络数据保存失败');
      });
      deskWrites = job.catch(() => {});
      return job;
    }

    async function loadForChat(newChatId) {
      chatId = sanitizeChatId(newChatId);
      newPrefix = makeKey(chatId, '');
      oldPrefix = legacyId(newChatId) === chatId ? '' : makeKey(legacyId(newChatId), '');
      state = createDefaultState();
      Object.keys(chatCache).forEach((k) => delete chatCache[k]);
      Object.keys(groupChatCache).forEach((k) => delete groupChatCache[k]);

      const data = await readJson(makeKey(chatId, 'data'), null);
      if (data && typeof data === 'object') {
        ['friends', 'nearbyPeople', 'mayKnowPeople', 'friendsMomentsCache', 'groups', 'pinnedContacts', 'pinnedGroups'].forEach((k) => {
          if (Array.isArray(data[k])) state[k] = data[k];
        });
        if (data.profiles && typeof data.profiles === 'object') state.profiles = data.profiles;
      }
      await deskWrites;
      Object.assign(state.desk, await readJson(makeKey(chatId, 'desk'), null) || {});
      await userWrites;
      const user = await readJson(makeKey(chatId, 'user'), null);
      if (user) {
        if (user.userProfile) Object.assign(state.userProfile, user.userProfile);
        if (Array.isArray(user.userMoments)) state.userMoments = user.userMoments;
      }
      const cs = await readJson(makeKey(chatId, 'chat_settings'), null);
      if (cs) Object.assign(state.chatSettings, cs);
      const gs = await readJson(makeKey(chatId, 'group_settings'), null);
      if (gs) Object.assign(state.groupChatSettings, gs);
      const sc = await readJson(makeKey(chatId, 'sync_cfg'), null);
      if (sc) Object.assign(state.syncConfig, sc);
      const momoMeta = await readJson(makeKey(chatId, 'momo_meta'), null);
      if (momoMeta && typeof momoMeta === 'object') {
        if (typeof momoMeta.momoTalkId === 'number') state.momoTalkId = momoMeta.momoTalkId;
        if (Array.isArray(momoMeta.momoSelectList)) state.momoSelectList = momoMeta.momoSelectList;
        if (momoMeta.momoSettings && typeof momoMeta.momoSettings === 'object') Object.assign(state.momoSettings, momoMeta.momoSettings);
        if (Array.isArray(momoMeta.momoStickers)) state.momoStickers = momoMeta.momoStickers;
      }
      const momoTalks = await readJson(makeKey(chatId, 'momo_talks'), null);
      if (Array.isArray(momoTalks)) state.momoTalks = momoTalks;
      const sl = await readJson(makeKey(chatId, 'story_listener'), null);
      if (sl && typeof sl === 'object') {
        Object.assign(state.storyListener, sl);
        if (state.storyListener.intakeMode !== 'auto' && state.storyListener.intakeMode !== 'confirm') state.storyListener.intakeMode = 'confirm';
        if (typeof state.storyListener.filterDeceased !== 'boolean') state.storyListener.filterDeceased = true;
        if (!Array.isArray(state.storyListener.ignoredNames)) state.storyListener.ignoredNames = [];
        if (!Array.isArray(state.storyListener.aliveOverrideNames)) state.storyListener.aliveOverrideNames = [];
        if (!Array.isArray(state.storyListener.pendingInbox)) state.storyListener.pendingInbox = [];
        if (!Array.isArray(state.storyListener.detected)) state.storyListener.detected = [];
      }
      return state;
    }

    // Serialize profile and photo writes together so a late save cannot undo a post.
    let userWrites = Promise.resolve();
    function saveUser() {
      const key=makeKey(chatId,'user');
      const value=JSON.stringify({userProfile:state.userProfile,userMoments:state.userMoments});
      if(value.length>1450000)return Promise.reject(Error('朋友圈空间不足，请换用更小的图片或纯文字'));
      const job=userWrites.then(async()=>{
        const result=await bridge.request('storage:set',{key,value});
        if(result?.ok===false)throw Error(result.error||'朋友圈保存失败');
      });
      userWrites=job.catch(()=>{});
      return job;
    }

    async function saveAll() {
      await saveDesk();
      await writeJson(makeKey(chatId, 'data'), {
        friends: state.friends,
        nearbyPeople: state.nearbyPeople,
        mayKnowPeople: state.mayKnowPeople,
        profiles: state.profiles,
        friendsMomentsCache: state.friendsMomentsCache,
        groups: state.groups,
        pinnedContacts: state.pinnedContacts,
        pinnedGroups: state.pinnedGroups
      });
      await saveUser();
      await writeJson(makeKey(chatId, 'chat_settings'), state.chatSettings);
      await writeJson(makeKey(chatId, 'group_settings'), state.groupChatSettings);
      await writeJson(makeKey(chatId, 'sync_cfg'), state.syncConfig);
      await writeJson(makeKey(chatId, 'momo_meta'), {
        momoTalkId: state.momoTalkId,
        momoSelectList: state.momoSelectList,
        momoSettings: state.momoSettings,
        momoStickers: state.momoStickers
      });
      await writeJson(makeKey(chatId, 'momo_talks'), state.momoTalks);
      await writeJson(makeKey(chatId, 'story_listener'), state.storyListener);
    }

    async function loadChat(tid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const ck = cid + '::' + tid;
      if (chatCache[ck]) return chatCache[ck];
      const list = await readJson(makeKey(cid, 'chat_' + tid), []);
      chatCache[ck] = Array.isArray(list) ? list : [];
      return chatCache[ck];
    }

    async function appendChat(tid, sender, content, gameTime, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      list.push({ at: Date.now(), sender, content: String(content || ''), time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), gameTime: gameTime || null });
      await writeJson(makeKey(cid, 'chat_' + tid), list);
      return list;
    }

    async function clearChat(tid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      chatCache[cid + '::' + tid] = [];
      await writeJson(makeKey(cid, 'chat_' + tid), []);
    }

    async function updateChatMessage(tid, idx, newContent, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      if (idx >= 0 && idx < list.length) {
        list[idx].content = String(newContent || '');
        await writeJson(makeKey(cid, 'chat_' + tid), list);
      }
      return list;
    }

    async function deleteChatMessage(tid, idx, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      if (idx >= 0 && idx < list.length) {
        list.splice(idx, 1);
        await writeJson(makeKey(cid, 'chat_' + tid), list);
      }
      return list;
    }

    async function loadGroupChat(gid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const ck = cid + '::' + gid;
      if (groupChatCache[ck]) return groupChatCache[ck];
      const list = await readJson(makeKey(cid, 'group_' + gid), []);
      groupChatCache[ck] = Array.isArray(list) ? list : [];
      return groupChatCache[ck];
    }

    async function appendGroupChat(gid, sender, content, senderLabel, gameTime, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      list.push({ at: Date.now(), sender, senderLabel: senderLabel || sender, content: String(content || ''), time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), gameTime: gameTime || null });
      await writeJson(makeKey(cid, 'group_' + gid), list);
      return list;
    }

    async function updateGroupMessage(gid, idx, newContent, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      if (idx >= 0 && idx < list.length) {
        list[idx].content = String(newContent || '');
        await writeJson(makeKey(cid, 'group_' + gid), list);
      }
      return list;
    }

    async function deleteGroupMessage(gid, idx, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      if (idx >= 0 && idx < list.length) {
        list.splice(idx, 1);
        await writeJson(makeKey(cid, 'group_' + gid), list);
      }
      return list;
    }

    function scheduleSync(tid, contactName, cidOverride) {
      if (!state.syncConfig.instantSyncEnabled) return;
      const cid = sanitizeChatId(cidOverride || chatId);
      const tk = cid + '::' + tid;
      clearTimeout(syncTimers[tk]);
      syncTimers[tk] = setTimeout(async () => {
        delete syncTimers[tk];
        const msgs = await loadChat(tid, cid);
        if (!msgs.length) return;
        try { await bridge.request('worldbook:syncGardenChat', { contactName, terminalId: tid, messages: msgs, chatId: cid }); } catch (_) {}
      }, 500);
    }

    function getDelayMs(text, isGroup) {
      const cfg = isGroup ? state.groupChatSettings : state.chatSettings;
      const len = String(text || '').length;
      if (len <= (cfg.shortMaxLen || 10)) return Math.max(0.2, Number(cfg.shortDelay) || 1) * 1000;
      if (len >= (cfg.longMinLen || 50)) return Math.max(0.5, Number(cfg.longDelay) || 8) * 1000;
      const mn = Number(cfg.mediumDelayMin) || 3;
      const mx = Math.max(mn, Number(cfg.mediumDelayMax) || 6);
      return (mn + Math.random() * (mx - mn)) * 1000;
    }

    return {
      saveDesk,
      saveUser,
      getState: () => state,
      getChatId: () => chatId,
      loadForChat,
      saveAll,
      loadChat,
      appendChat,
      clearChat,
      updateChatMessage,
      deleteChatMessage,
      loadGroupChat,
      appendGroupChat,
      updateGroupMessage,
      deleteGroupMessage,
      scheduleSync,
      getDelayMs,
      async exportBundle() {
        const chats = {};
        for (const f of state.friends) chats[f.terminalId] = await loadChat(f.terminalId);
        for (const tid of state.desk.accepted) chats[tid] = await loadChat(tid);
        const groupChats = {};
        for (const g of state.groups) groupChats[g.groupId] = await loadGroupChat(g.groupId);
        return JSON.stringify({ version: '3.0', chatId, exportedAt: new Date().toISOString(), state, chats, groupChats }, null, 2);
      },
      async importBundle(jsonText) {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== 'object' || !parsed.state) throw new Error('无效的花园终端备份文件');
        const def = createDefaultState();
        state = Object.assign(def, parsed.state);
        state.desk = Object.assign(createDefaultState().desk, parsed.state.desk || {});
        state.momoSettings = Object.assign(createDefaultState().momoSettings, state.momoSettings || {});
        state.storyListener = Object.assign(createDefaultState().storyListener, state.storyListener || {});
        await saveAll();
        if (parsed.chats) {
          for (const tid of Object.keys(parsed.chats)) {
            chatCache[chatId + '::' + tid] = parsed.chats[tid];
            await writeJson(makeKey(chatId, 'chat_' + tid), parsed.chats[tid]);
          }
        }
        if (parsed.groupChats) {
          for (const gid of Object.keys(parsed.groupChats)) {
            groupChatCache[chatId + '::' + gid] = parsed.groupChats[gid];
            await writeJson(makeKey(chatId, 'group_' + gid), parsed.groupChats[gid]);
          }
        }
      },
      async clearAllData() {
        for (const tid of state.desk.accepted) await clearChat(tid);
        for (const f of state.friends) await clearChat(f.terminalId);
        for (const g of state.groups) {
          groupChatCache[chatId + '::' + g.groupId] = [];
          await writeJson(makeKey(chatId, 'group_' + g.groupId), []);
        }
        try { await bridge.request('storage:remove', { key: makeKey(chatId, 'momo_talks') }); } catch (_) {}
        try { await bridge.request('storage:remove', { key: makeKey(chatId, 'momo_meta') }); } catch (_) {}
        try { await bridge.request('storage:remove', { key: makeKey(chatId, 'story_listener') }); } catch (_) {}
        state = createDefaultState();
        await saveAll();
        try { await bridge.request('worldbook:clearGardenChats', { chatId }); } catch (_) {}
      }
    };
  }

  window.LPGardenStore = {
    esc,
    formatRichText,
    generateAvatar,
    getContactAvatars,
    getActiveAvatar,
    setContactAvatarIndex,
    generateUniqueTerminalId,
    createStore,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms))
  };
})();
