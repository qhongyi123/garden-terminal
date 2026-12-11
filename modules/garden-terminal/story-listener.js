(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;

  function normalizeName(name) {
    return String(name || '')
      .replace(/[\s"'`“”‘’「」『』【】\[\]()（）<>·•\-—:：,，。！？!?]+/g, '')
      .trim()
      .toLowerCase();
  }

  function findExistingTid(st, normName) {
    if (!normName || !st) return null;
    for (let i = 0; i < (st.friends || []).length; i++) {
      const f = st.friends[i];
      if (!f) continue;
      if (normalizeName(f.nickname) === normName || normalizeName(f.realName) === normName) {
        return f.terminalId;
      }
    }
    const keys = Object.keys(st.profiles || {});
    for (let i = 0; i < keys.length; i++) {
      const prof = st.profiles[keys[i]];
      if (!prof) continue;
      if (normalizeName(prof.nickname) === normName || normalizeName(prof.realName) === normName) {
        return prof.terminalId || keys[i];
      }
      if (Array.isArray(prof.aliases) && prof.aliases.some((a) => normalizeName(a) === normName)) {
        return prof.terminalId || keys[i];
      }
    }
    return null;
  }

  function ensureInSelectList(st, tid, prof) {
    if (!Array.isArray(st.momoSelectList)) st.momoSelectList = [];
    const name = (prof && (prof.nickname || prof.realName)) || tid;
    const avatar = S().getActiveAvatar(prof);
    const hit = st.momoSelectList.find((x) => x && (x.id === tid || normalizeName(x.name) === normalizeName(name)));
    if (hit) {
      hit.name = name;
      hit.avatar = avatar;
      return false;
    }
    st.momoSelectList.push({ id: tid, name, avatar });
    return true;
  }

  function ensureListenerState(st) {
    if (!st.storyListener || typeof st.storyListener !== 'object') {
      st.storyListener = {
        enabled: true, intakeMode: 'confirm', autoAddToChat: true, autoAddToStudio: true,
        filterDeceased: true, scanDepth: 16, ignoredNames: [], aliveOverrideNames: [],
        pendingInbox: [], detected: [], lastSignature: ''
      };
    }
    const sl = st.storyListener;
    if (sl.intakeMode !== 'auto' && sl.intakeMode !== 'confirm') sl.intakeMode = 'confirm';
    if (typeof sl.filterDeceased !== 'boolean') sl.filterDeceased = true;
    if (!Array.isArray(sl.ignoredNames)) sl.ignoredNames = [];
    if (!Array.isArray(sl.aliveOverrideNames)) sl.aliveOverrideNames = [];
    if (!Array.isArray(sl.pendingInbox)) sl.pendingInbox = [];
    if (!Array.isArray(sl.detected)) sl.detected = [];
    return sl;
  }

  function upsertProfileAndAdd(st, c, opts) {
    const cfg = opts || {};
    const norm = normalizeName(c.name);
    const usedIds = Object.keys(st.profiles || {});
    let tid = findExistingTid(st, norm);
    let prof = tid ? st.profiles[tid] : null;
    if (!tid) {
      tid = S().generateUniqueTerminalId({ nickname: c.name, realName: c.name }, usedIds);
      usedIds.push(tid);
    }
    if (!prof) {
      const av = S().generateAvatar(c.name);
      prof = {
        terminalId: tid,
        nickname: c.name,
        realName: c.name,
        identity: c.identity || '正文登场角色',
        bio: c.bio || c.excerpt || '',
        avatar: av,
        avatars: [av],
        avatarIndex: 0,
        source: c.source || 'story',
        excerpt: c.excerpt || '',
        mood: c.mood || '',
        favorability: c.favorability || '',
        vitalStatus: cfg.vitalStatus || 'alive',
        vitalReason: cfg.vitalReason || '',
        aliases: [],
        detectedAt: new Date().toISOString()
      };
      st.profiles[tid] = prof;
    }
    let addedFriend = false;
    let addedStudio = false;
    if (cfg.addToChat && !st.friends.some((f) => f && f.terminalId === tid)) {
      st.friends.push({
        terminalId: tid,
        nickname: prof.nickname || c.name,
        realName: prof.realName || c.name,
        avatar: S().getActiveAvatar(prof),
        source: prof.source || c.source || 'story',
        vitalStatus: prof.vitalStatus || 'alive',
        vitalReason: prof.vitalReason || '',
        autoDetected: true,
        addedAt: new Date().toISOString()
      });
      addedFriend = true;
    }
    if (cfg.addToStudio) {
      addedStudio = ensureInSelectList(st, tid, prof);
    }
    return { tid, prof, addedFriend, addedStudio };
  }

  function applyDetectedCharacters(store, scanResult) {
    const empty = { addedFriends: [], addedStudio: [], addedPending: [], blockedDeceased: [], newlyDeceased: [], updatedCount: 0, totalDetected: 0, changed: false };
    if (!store || !scanResult) return empty;
    const st = store.getState();
    const sl = ensureListenerState(st);
    const chars = Array.isArray(scanResult.characters) ? scanResult.characters : [];
    const prevSig = sl.lastSignature || '';
    const nextSig = String(scanResult.signature || '');
    sl.detected = chars.slice(0, 60);
    if (nextSig) sl.lastSignature = nextSig;

    const ignoredSet = new Set(sl.ignoredNames.map(normalizeName).filter(Boolean));
    const overrideSet = new Set(sl.aliveOverrideNames.map(normalizeName).filter(Boolean));
    const addedFriends = [];
    const addedStudio = [];
    const addedPending = [];
    const blockedDeceased = [];
    const newlyDeceased = [];
    let updatedCount = 0;
    let changed = prevSig !== nextSig;

    if (!sl.enabled) {
      return { addedFriends, addedStudio, addedPending, blockedDeceased, newlyDeceased, updatedCount, totalDetected: chars.length, changed };
    }

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (!c || !c.name) continue;
      const norm = normalizeName(c.name);
      if (!norm || ignoredSet.has(norm)) continue;

      const effectiveVital = overrideSet.has(norm) ? 'alive' : (c.vitalStatus || 'alive');
      const vitalReason = overrideSet.has(norm) ? '' : (c.vitalReason || '');
      const existingTid = findExistingTid(st, norm);
      const isAlreadyFriend = Boolean(existingTid && st.friends.some((f) => f && f.terminalId === existingTid));

      // Defense Layer 2: sync live telemetry & alive->deceased status for existing contacts (keep chat history!)
      if (existingTid && st.profiles[existingTid]) {
        const prof = st.profiles[existingTid];
        if (c.mood && prof.mood !== c.mood) { prof.mood = c.mood; updatedCount++; changed = true; }
        if (c.favorability && prof.favorability !== c.favorability) { prof.favorability = c.favorability; updatedCount++; changed = true; }
        if (c.excerpt && prof.excerpt !== c.excerpt) { prof.excerpt = c.excerpt; updatedCount++; changed = true; }
        if (effectiveVital === 'deceased' && sl.filterDeceased !== false && prof.vitalStatus !== 'deceased') {
          prof.vitalStatus = 'deceased';
          prof.vitalReason = vitalReason || '正文判定已故/失联';
          const fr = st.friends.find((f) => f && f.terminalId === existingTid);
          if (fr) { fr.vitalStatus = 'deceased'; fr.vitalReason = prof.vitalReason; }
          newlyDeceased.push(prof.nickname || c.name);
          changed = true;
        } else if (effectiveVital === 'alive' && prof.vitalStatus === 'deceased') {
          prof.vitalStatus = 'alive';
          prof.vitalReason = '';
          const fr = st.friends.find((f) => f && f.terminalId === existingTid);
          if (fr) { fr.vitalStatus = 'alive'; fr.vitalReason = ''; }
          changed = true;
        }
        if (isAlreadyFriend) continue;
      }

      // Defense Layer 1: hard-block deceased new characters (keep only in sl.detected collapsed bin)
      if (effectiveVital === 'deceased' && sl.filterDeceased !== false) {
        blockedDeceased.push(c.name);
        sl.pendingInbox = sl.pendingInbox.filter((p) => normalizeName(p && p.name) !== norm);
        continue;
      }

      // Defense Layer 3: Mode B ('confirm' default) or memory-only mention -> pendingInbox
      if (sl.intakeMode === 'confirm' || effectiveVital === 'memory') {
        const prevIdx = sl.pendingInbox.findIndex((p) => normalizeName(p && p.name) === norm);
        const item = {
          name: c.name,
          source: c.source || 'story',
          identity: c.identity || '正文登场角色',
          bio: c.bio || '',
          excerpt: c.excerpt || '',
          mood: c.mood || '',
          favorability: c.favorability || '',
          vitalStatus: effectiveVital,
          vitalReason
        };
        if (prevIdx < 0) {
          sl.pendingInbox.push(item);
          addedPending.push(c.name);
          changed = true;
        } else {
          sl.pendingInbox[prevIdx] = Object.assign({}, sl.pendingInbox[prevIdx], item);
        }
        continue;
      }

      // Mode A ('auto') + confirmed alive -> auto-add to chat list & studio candidate bar
      const res = upsertProfileAndAdd(st, c, {
        addToChat: Boolean(sl.autoAddToChat),
        addToStudio: Boolean(sl.autoAddToStudio),
        vitalStatus: 'alive',
        vitalReason: ''
      });
      if (res.addedFriend) { addedFriends.push(res.prof.nickname || c.name); changed = true; }
      if (res.addedStudio) { addedStudio.push(res.prof.nickname || c.name); changed = true; }
    }

    return { addedFriends, addedStudio, addedPending, blockedDeceased, newlyDeceased, updatedCount, totalDetected: chars.length, changed };
  }

  function addContactToStudio(store, tid) {
    if (!store || !tid) return false;
    const st = store.getState();
    const prof = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid);
    if (!prof) return false;
    return ensureInSelectList(st, tid, prof);
  }

  function ignoreStoryName(store, name) {
    if (!store || !name) return;
    const sl = ensureListenerState(store.getState());
    const norm = normalizeName(name);
    if (norm && !sl.ignoredNames.some((n) => normalizeName(n) === norm)) {
      sl.ignoredNames.push(String(name).trim());
    }
    sl.pendingInbox = sl.pendingInbox.filter((p) => normalizeName(p && p.name) !== norm);
  }

  function restoreIgnoredName(store, name) {
    if (!store || !name) return;
    const sl = ensureListenerState(store.getState());
    const norm = normalizeName(name);
    sl.ignoredNames = sl.ignoredNames.filter((n) => normalizeName(n) !== norm);
  }

  function approvePending(store, nameOrObj) {
    if (!store || !nameOrObj) return null;
    const st = store.getState();
    const sl = ensureListenerState(st);
    const name = typeof nameOrObj === 'string' ? nameOrObj : nameOrObj.name;
    const norm = normalizeName(name);
    const hit = sl.pendingInbox.find((p) => normalizeName(p && p.name) === norm) ||
      sl.detected.find((p) => normalizeName(p && p.name) === norm) ||
      (typeof nameOrObj === 'object' ? nameOrObj : { name });
    sl.pendingInbox = sl.pendingInbox.filter((p) => normalizeName(p && p.name) !== norm);
    sl.ignoredNames = sl.ignoredNames.filter((n) => normalizeName(n) !== norm);
    return upsertProfileAndAdd(st, hit, {
      addToChat: true,
      addToStudio: Boolean(sl.autoAddToStudio),
      vitalStatus: 'alive',
      vitalReason: ''
    });
  }

  function dismissPending(store, name, opts) {
    if (!store || !name) return;
    const sl = ensureListenerState(store.getState());
    const norm = normalizeName(name);
    sl.pendingInbox = sl.pendingInbox.filter((p) => normalizeName(p && p.name) !== norm);
    if (!opts || opts.ignore !== false) {
      ignoreStoryName(store, name);
    }
  }

  function confirmAliveAndAdd(store, nameOrObj) {
    if (!store || !nameOrObj) return null;
    const st = store.getState();
    const sl = ensureListenerState(st);
    const name = typeof nameOrObj === 'string' ? nameOrObj : nameOrObj.name;
    const norm = normalizeName(name);
    if (norm && !sl.aliveOverrideNames.some((n) => normalizeName(n) === norm)) {
      sl.aliveOverrideNames.push(String(name).trim());
    }
    const existingTid = findExistingTid(st, norm);
    if (existingTid && st.profiles[existingTid]) {
      st.profiles[existingTid].vitalStatus = 'alive';
      st.profiles[existingTid].vitalReason = '';
      const fr = st.friends.find((f) => f && f.terminalId === existingTid);
      if (fr) { fr.vitalStatus = 'alive'; fr.vitalReason = ''; }
    }
    return approvePending(store, nameOrObj);
  }

  function removeAliveOverride(store, name) {
    if (!store || !name) return;
    const sl = ensureListenerState(store.getState());
    const norm = normalizeName(name);
    sl.aliveOverrideNames = sl.aliveOverrideNames.filter((n) => normalizeName(n) !== norm);
  }

  async function scanNow(app, opts) {
    if (!app || !app.store || !app.bridge) return null;
    const cfg = opts || {};
    const st = app.store.getState();
    const sc = st.syncConfig || {};
    const sl = ensureListenerState(st);
    try {
      const res = await app.bridge.request('host:scanStoryCharacters', {
        worldViewBook: sc.worldViewBook,
        charBook: sc.charBook,
        limit: sl.scanDepth || 16
      });
      if (!res || !Array.isArray(res.characters)) return null;
      const out = applyDetectedCharacters(app.store, res);
      if (out.changed) await app.store.saveAll();
      if (!cfg.silent) {
        if (out.newlyDeceased.length) {
          app.showToast('LISTENER // 已标记失联/已故：' + out.newlyDeceased.slice(0, 2).join('、'));
        } else if (out.addedPending.length) {
          app.showToast('LISTENER // 发现 ' + out.addedPending.length + ' 位待确认人物（已拦截亡者 ' + out.blockedDeceased.length + ' 位）');
        } else if (out.addedFriends.length) {
          app.showToast('LISTENER // 自动收录：' + out.addedFriends.slice(0, 3).join('、') + '，已加入聊天栏');
        } else {
          app.showToast('LISTENER // 扫描完成：共 ' + out.totalDetected + ' 人（拦截已故 ' + out.blockedDeceased.length + ' 人）');
        }
      } else if (out.newlyDeceased.length) {
        app.showToast('LISTENER // 联系人已失联/已故：' + out.newlyDeceased.slice(0, 2).join('、'));
      } else if (out.addedFriends.length) {
        app.showToast('LISTENER // 自动收录：' + out.addedFriends.slice(0, 3).join('、'));
      }
      return out;
    } catch (err) {
      if (!cfg.silent) app.showToast('LISTENER // 扫描失败：' + ((err && err.message) || '接口错误'));
      return null;
    }
  }

  async function aiDeepScanStory(app) {
    if (!app || !app.store || !app.bridge || app.busy) return null;
    app.busy = true;
    app.rerender();
    try {
      const gCtx = await app.ensureGardenContext(true);
      const msgs = P().buildStoryExtractPrompt(gCtx);
      const res = await app.bridge.request('api:call', { messages: msgs, options: { maxTokens: 1600, temperature: 0.3 } });
      const parsed = P().parseAIResponse(res && res.text);
      const arr = parsed && Array.isArray(parsed.people) ? parsed.people : [];
      if (!arr.length) {
        app.showToast('AI SCAN // 最近正文中未发现新的可互动人物');
        return null;
      }
      const mapped = arr
        .filter((x) => x && x.name)
        .map((x) => ({
          name: String(x.name).trim(),
          source: 'story',
          identity: x.identity || 'AI正文提取',
          bio: x.bio || '',
          excerpt: x.excerpt || ''
        }));
      const out = applyDetectedCharacters(app.store, {
        signature: 'ai-scan-' + Date.now(),
        characters: mapped
      });
      if (out.changed) await app.store.saveAll();
      if (out.addedFriends.length) {
        app.showToast('AI SCAN // 新增 ' + out.addedFriends.length + ' 位人物到聊天栏：' + out.addedFriends.slice(0, 3).join('、'));
      } else {
        app.showToast('AI SCAN // 提取 ' + mapped.length + ' 位人物，均已在列表中');
      }
      return out;
    } catch (err) {
      app.showToast('AI SCAN // ' + ((err && err.message) || 'AI扫描失败'));
      return null;
    } finally {
      app.busy = false;
      app.rerender();
    }
  }

  window.LPGardenStoryListener = {
    normalizeName,
    applyDetectedCharacters,
    addContactToStudio,
    ignoreStoryName,
    restoreIgnoredName,
    approvePending,
    dismissPending,
    confirmAliveAndAdd,
    removeAliveOverride,
    scanNow,
    aiDeepScanStory
  };
})();
