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
    const palettes = [
      ['#dcf2e3', '#236e43', '#9ad4b0'],
      ['#e2eef8', '#2a5f8f', '#a6cbe8'],
      ['#f9ebd8', '#8f5920', '#e4c298'],
      ['#ece6f8', '#5c4294', '#c2b2e8'],
      ['#fce6e1', '#9c4330', '#eab1a5'],
      ['#dff2ef', '#1f6c66', '#9fd5cd']
    ];
    const [bg, fg, ring] = palettes[hashCode(name) % palettes.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="' + bg + '"/>' +
      '<rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="' + ring + '" stroke-width="1.5" stroke-opacity="0.7"/>' +
      '<text x="32" y="41" text-anchor="middle" font-family="\'PingFang SC\', \'Noto Sans SC\', sans-serif" font-size="25" font-weight="700" fill="' + fg + '">' + esc(label) + '</text></svg>';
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
      syncConfig: { instantSyncEnabled: true, worldViewBook: '花园巡防官', charBook: '花园巡防官角色世界书' },
      discoveryConfig: {
        searchScope: { story: true, chats: true, worldbook: true },
        selectedWorldbooks: [],
        autoTriggers: {
          nearby: { enabled: false, timings: ['location_change'] },
          mayknow: { enabled: false, timings: ['every_3_floors'] },
          encounter: { enabled: false, timings: ['new_day'] }
        }
      },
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

  const FLOWER_MATCHERS = [
    { name: '雏菊', re: /日本|东京|大阪|京都|熊本|北海道|冲绳|横滨|名古屋|雏菊|Japan|Tokyo|Osaka|Kyoto|JPN/i },
    { name: '玫瑰', re: /美国|华盛顿|纽约|洛杉矶|旧金山|芝加哥|玫瑰|USA|United States|America|Washington|New York/i },
    { name: '洋甘菊', re: /俄国|俄罗斯|莫斯科|圣彼得堡|洋甘菊|Russia|Moscow|RUS/i },
    { name: '鸢尾花', re: /法国|巴黎|里昂|马赛|鸢尾花|鸢尾|France|Paris|Lyon|FRA/i },
    { name: '枫叶', re: /加拿大|渥太华|多伦多|温哥华|蒙特利尔|枫叶|Canada|Ottawa|Toronto|Vancouver|CAN/i }
  ];

  function inferFlowerName(text) {
    const s = String(text || '').trim();
    if (!s) return '';
    for (const item of FLOWER_MATCHERS) {
      if (item.re.test(s)) return item.name;
    }
    const m = s.match(/([^\s·•,，、]{1,4})区/);
    return m ? m[1] : '';
  }

  function formatIpAndFlower(person, pref) {
    const rawIp = String((pref && pref.location) || (person && (person.ip || person.location || person.region)) || '').trim();
    const rawFlower = String((pref && pref.area) || (person && person.flower) || '').trim();
    const cleanIp = rawIp.replace(/[·•\s]+/g, '').replace(/(?:雏菊|玫瑰|洋甘菊|鸢尾花|鸢尾|枫叶)区?/g, '').trim() || rawIp.replace(/[·•]+/g, '').trim();
    const flower = rawFlower.replace(/区$/, '') || inferFlowerName(rawIp + ' ' + String((person && person.region) || '')) || '未公开';
    const ipText = cleanIp || '未知';
    return 'IP：' + ipText + '，花区：' + flower;
  }

  function parseMinutesFromClock(clockObj) {
    const raw = typeof clockObj === 'string'
      ? clockObj
      : String((clockObj && (clockObj.time || clockObj.时间 || clockObj.text)) || '');
    const m = raw.match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/);
    if (m) {
      const h = Number(m[1]), min = Number(m[2]);
      if (h >= 0 && h <= 24 && min >= 0 && min < 60) return (h % 24) * 60 + min;
    }
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function isWithinActiveHours(activeHoursStr, nowMinutes) {
    const raw = String(activeHoursStr || '').trim();
    if (!raw) return true;
    const mins = typeof nowMinutes === 'number' ? nowMinutes : parseMinutesFromClock();
    const ranges = raw.split(/[,，;；/]+/).map((s) => s.trim()).filter(Boolean);
    let parsedAny = false;
    for (const seg of ranges) {
      const m = seg.match(/(\d{1,2})(?:\s*[:：]\s*(\d{1,2}))?\s*[-~～至到—]+\s*(\d{1,2})(?:\s*[:：]\s*(\d{1,2}))?/);
      if (!m) continue;
      parsedAny = true;
      const start = (Number(m[1]) % 24) * 60 + Number(m[2] || 0);
      const end = (Number(m[3]) === 24 ? 1440 : (Number(m[3]) % 24) * 60 + Number(m[4] || 0));
      if (start <= end) {
        if (mins >= start && mins <= end) return true;
      } else {
        if (mins >= start || mins <= end) return true;
      }
    }
    return !parsedAny;
  }

  function normalizePackItem(item) {
    if (!item) return null;
    if (typeof item === 'string') return { src: item, caption: '', meaning: '' };
    if (typeof item === 'object' && typeof item.src === 'string' && item.src) {
      return {
        src: item.src,
        caption: String(item.caption || '').trim(),
        meaning: String(item.meaning || '').trim()
      };
    }
    return null;
  }

  function hasCompleteMediaMeta(meta) {
    return Boolean(meta && String(meta.caption || '').trim() && String(meta.meaning || '').trim());
  }

  function formatMediaText(msg) {
    const raw = String((msg && msg.content) || '');
    const media = msg && msg.media && typeof msg.media === 'object' ? msg.media : null;
    const isImg = /^data:image\//i.test(raw) || /^https?:\/\/.+\.(?:png|jpe?g|webp|gif|svg)(?:\?.*)?$/i.test(raw);
    if (media && (media.caption || media.meaning)) {
      const parts = [];
      if (String(media.caption || '').trim()) parts.push('内容：' + String(media.caption).trim());
      if (String(media.meaning || '').trim()) parts.push('含义：' + String(media.meaning).trim());
      return '[' + (media.kind === 'sticker' ? '表情' : '图片') + '｜' + parts.join('｜') + ']';
    }
    if (isImg) return '[图片]';
    return raw;
  }

  function createStore(bridge) {
    let chatId = 'default';
    let rawChatId = 'default';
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
      const value = JSON.stringify(val);
      if (value.length > 1450000) {
        throw new Error('聊天记录存储空间已接近上限（1.5MB），请清理部分图片或旧消息');
      }
      const res = await bridge.request('storage:set', { key, value });
      if (res && res.ok === false) {
        throw new Error(res.error || '数据保存失败');
      }
      return res;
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
      rawChatId = String(newChatId || 'default');
      chatId = sanitizeChatId(rawChatId);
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
        // 刷新或切换存档后，原来的建档请求不会在这个 store 中继续。
        for (const p of [...Object.values(state.profiles), ...state.friends]) {
          if (p?.charGenStatus === 'loading') p.charGenStatus = p.characterProfile ? 'ready' : 'error';
        }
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
      if (!state.syncConfig.charBook || state.syncConfig.charBook === '花园巡防官角色世界书（扶她版 - 扶她改称伊菈）') {
        state.syncConfig.charBook = '花园巡防官角色世界书';
      }
      const dc = await readJson(makeKey(chatId, 'discovery_cfg'), null);
      if (dc && typeof dc === 'object') {
        if (dc.searchScope && typeof dc.searchScope === 'object') Object.assign(state.discoveryConfig.searchScope, dc.searchScope);
        if (Array.isArray(dc.selectedWorldbooks)) state.discoveryConfig.selectedWorldbooks = dc.selectedWorldbooks.map(String);
        if (dc.autoTriggers && typeof dc.autoTriggers === 'object') {
          ['nearby', 'mayknow', 'encounter'].forEach((m) => {
            const src = dc.autoTriggers[m];
            if (src && typeof src === 'object') {
              const timings = Array.isArray(src.timings)
                ? src.timings.map(String).filter(Boolean)
                : (src.timing ? [String(src.timing)] : state.discoveryConfig.autoTriggers[m].timings);
              state.discoveryConfig.autoTriggers[m] = { enabled: Boolean(src.enabled), timings };
            }
          });
        }
      }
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
      await writeJson(makeKey(chatId, 'discovery_cfg'), state.discoveryConfig);
      await writeJson(makeKey(chatId, 'momo_meta'), {
        momoTalkId: state.momoTalkId,
        momoSelectList: state.momoSelectList,
        momoSettings: state.momoSettings,
        momoStickers: state.momoStickers
      });
      await writeJson(makeKey(chatId, 'momo_talks'), state.momoTalks);
      await writeJson(makeKey(chatId, 'story_listener'), state.storyListener);
    }

    // A boundary belongs to the first user message of the next topic.
    async function restoreConversation(id, cid, isGroup) {
      if (cid !== chatId) return [];
      try {
        const data = await bridge.request('worldbook:readGardenChat', { terminalId: id, chatId: rawChatId, isGroup });
        if (!Array.isArray(data?.messages)) return [];
        for (const { end, summary } of data.memories || []) {
          if (data.messages[end]?.sender === 'user') data.messages[end].topicMemory = summary;
        }
        return data.messages;
      } catch (_) { return []; }
    }

    async function loadChat(tid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const ck = cid + '::' + tid;
      if (chatCache[ck]) return chatCache[ck];
      const list = await readJson(makeKey(cid, 'chat_' + tid), null) ?? await restoreConversation(tid, cid, false);
      chatCache[ck] ??= Array.isArray(list) ? list : [];
      return chatCache[ck];
    }

    async function appendChat(tid, sender, content, gameTime, cidOverride, media, boundary) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      const item = { at: Date.now(), sender, content: String(content || ''), time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), gameTime: gameTime || null };
      if (media && typeof media === 'object') {
        item.media = { kind: media.kind || 'image', caption: String(media.caption || '').trim(), meaning: String(media.meaning || '').trim() };
      }
      const anchor = list.at(-1);
      if (boundary?.memory && anchor && anchor === boundary.anchor && anchor.sender === 'user' && !anchor.topicMemory) {
        anchor.topicMemory = boundary.memory;
      }
      list.push(item);
      try {
        await writeJson(makeKey(cid, 'chat_' + tid), list);
      } catch (err) {
        list.pop();
        if (boundary?.memory && anchor === boundary.anchor) delete anchor.topicMemory;
        throw err;
      }
      return list;
    }

    async function clearChat(tid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      chatCache[cid + '::' + tid] = [];
      await writeJson(makeKey(cid, 'chat_' + tid), []);
    }

    async function removeChatStorage(tid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      clearTimeout(syncTimers[cid + '::chat::' + tid]);
      delete chatCache[cid + '::' + tid];
      try { await bridge.request('storage:remove', { key: makeKey(cid, 'chat_' + tid) }); } catch (_) {}
    }

    async function updateChatMessage(tid, idx, newContent, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      if (idx >= 0 && idx < list.length) {
        for (const m of list.slice(idx)) delete m.topicMemory;
        list[idx].content = String(newContent || '');
        await writeJson(makeKey(cid, 'chat_' + tid), list);
      }
      return list;
    }

    async function deleteChatMessage(tid, idx, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadChat(tid, cid);
      if (idx >= 0 && idx < list.length) {
        for (const m of list.slice(idx)) delete m.topicMemory;
        list.splice(idx, 1);
        await writeJson(makeKey(cid, 'chat_' + tid), list);
      }
      return list;
    }

    async function loadGroupChat(gid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const ck = cid + '::' + gid;
      if (groupChatCache[ck]) return groupChatCache[ck];
      const list = await readJson(makeKey(cid, 'group_' + gid), null) ?? await restoreConversation(gid, cid, true);
      groupChatCache[ck] ??= Array.isArray(list) ? list : [];
      return groupChatCache[ck];
    }

    async function appendGroupChat(gid, sender, content, senderLabel, gameTime, cidOverride, media, boundary) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      const item = { at: Date.now(), sender, senderLabel: senderLabel || sender, content: String(content || ''), time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), gameTime: gameTime || null };
      if (media && typeof media === 'object') {
        item.media = { kind: media.kind || 'image', caption: String(media.caption || '').trim(), meaning: String(media.meaning || '').trim() };
      }
      const anchor = list.at(-1);
      if (boundary?.memory && anchor && anchor === boundary.anchor && anchor.sender === 'user' && !anchor.topicMemory) {
        anchor.topicMemory = boundary.memory;
      }
      list.push(item);
      try {
        await writeJson(makeKey(cid, 'group_' + gid), list);
      } catch (err) {
        list.pop();
        if (boundary?.memory && anchor === boundary.anchor) delete anchor.topicMemory;
        throw err;
      }
      return list;
    }

    async function clearGroupChat(gid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      groupChatCache[cid + '::' + gid] = [];
      await writeJson(makeKey(cid, 'group_' + gid), []);
    }

    async function removeGroupStorage(gid, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      clearTimeout(syncTimers[cid + '::group::' + gid]);
      delete groupChatCache[cid + '::' + gid];
      try { await bridge.request('storage:remove', { key: makeKey(cid, 'group_' + gid) }); } catch (_) {}
    }

    async function updateGroupMessage(gid, idx, newContent, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      if (idx >= 0 && idx < list.length) {
        for (const m of list.slice(idx)) delete m.topicMemory;
        list[idx].content = String(newContent || '');
        await writeJson(makeKey(cid, 'group_' + gid), list);
      }
      return list;
    }

    async function deleteGroupMessage(gid, idx, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const list = await loadGroupChat(gid, cid);
      if (idx >= 0 && idx < list.length) {
        for (const m of list.slice(idx)) delete m.topicMemory;
        list.splice(idx, 1);
        await writeJson(makeKey(cid, 'group_' + gid), list);
      }
      return list;
    }

    async function syncChatToWorldbook(tid, contactName, cidOverride, isGroup) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const hostCid = (!cidOverride || cid === chatId) ? rawChatId : cidOverride;
      const msgs = isGroup ? await loadGroupChat(tid, cid) : await loadChat(tid, cid);
      if (!msgs.length) return bridge.request('worldbook:deleteGardenChat', { terminalId: tid, contactName, chatId: hostCid, isGroup });
      const res = await bridge.request('worldbook:syncGardenChat', {
        contactName,
        terminalId: tid,
        messages: msgs.map(m => ({ ...m, content: formatMediaText(m), media: undefined })),
        chatId: hostCid,
        isGroup: Boolean(isGroup)
      });
      if (cid === chatId) {
        const prefKey = (isGroup ? 'group:' : 'chat:') + tid;
        const p = (state.desk.prefs[prefKey] ||= {});
        p.lastSyncOk = Boolean(res && res.ok);
        if (res && res.ok) {
          p.lastSyncedAt = Date.now();
          p.lastSyncCount = msgs.length;
          if (res.worldbookName) p.lastSyncBook = res.worldbookName;
        }
        saveDesk().catch(() => {});
      }
      return res;
    }

    function scheduleSync(tid, contactName, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const tk = cid + '::chat::' + tid;
      clearTimeout(syncTimers[tk]);
      syncTimers[tk] = setTimeout(async () => {
        delete syncTimers[tk];
        try { await syncChatToWorldbook(tid, contactName, cidOverride, false); } catch (_) {}
      }, 500);
    }

    function scheduleGroupSync(gid, groupName, cidOverride) {
      const cid = sanitizeChatId(cidOverride || chatId);
      const tk = cid + '::group::' + gid;
      clearTimeout(syncTimers[tk]);
      syncTimers[tk] = setTimeout(async () => {
        delete syncTimers[tk];
        try { await syncChatToWorldbook(gid, groupName, cidOverride, true); } catch (_) {}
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
      getRawChatId: () => rawChatId,
      loadForChat,
      saveAll,
      loadChat,
      appendChat,
      clearChat,
      removeChatStorage,
      updateChatMessage,
      deleteChatMessage,
      loadGroupChat,
      appendGroupChat,
      clearGroupChat,
      removeGroupStorage,
      updateGroupMessage,
      deleteGroupMessage,
      syncChatToWorldbook,
      scheduleSync,
      scheduleGroupSync,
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
        try { await bridge.request('worldbook:clearGardenChats', { chatId: rawChatId }); } catch (_) {}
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
    inferFlowerName,
    formatIpAndFlower,
    parseMinutesFromClock,
    isWithinActiveHours,
    normalizePackItem,
    hasCompleteMediaMeta,
    formatMediaText,
    createStore,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms))
  };
})();
