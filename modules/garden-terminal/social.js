(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;


  function normLookupName(raw) {
    return String(raw || '').replace(/[\s·•・()（）【】[\]「」『』《》<>:：]/g, '').toLowerCase();
  }

  function stripParenSuffix(raw) {
    return String(raw || '').replace(/[（(][^）)]*[）)]/g, '').trim();
  }

  function collectNamesFromEntriesAndText(entries, text, outSet) {
    const push = (val, minLen) => {
      const s = String(val || '').trim();
      if (!s || s.length < (minLen || 1) || s.length > 18) return;
      if (s.startsWith('/') || s.includes('(?:') || s.includes('|') || s.includes('<---')) return;
      if (/^(无|暂无|未公开|未知|未填写|玩家|主角|巡防官|止|人物|档案|角色|说明|指导|目录|总览|人物花名册)$/i.test(s)) return;
      outSet.add(s);
    };
    const scanText = (body) => {
      const t = String(body || '');
      if (!t) return;
      let m;
      const coreRe = /<([^<>\n/]{1,18})_(?:核心|档案)>/g;
      while ((m = coreRe.exec(t)) !== null) push(m[1], 1);
      const rosterRe = /(?:^|\n)\s*-\s*([^\n｜|（(]+)(?:[（(]([^）)\n]{1,12})[）)])?\s*[｜|]/g;
      while ((m = rosterRe.exec(t)) !== null) { push(m[1], 1); if (m[2]) push(m[2], 2); }
      const nameRe = /(?:^|\n)\s*[-*•]?\s*(?:名称|姓名|实名)\s*[:：]\s*([^\n｜|（(]+)/g;
      while ((m = nameRe.exec(t)) !== null) push(m[1], 1);
    };
    if (Array.isArray(entries)) {
      for (const e of entries) {
        if (!e || typeof e !== 'object') continue;
        const c = String(e.comment || e.name || '').trim();
        if (c && !c.startsWith('<---')) push(c.includes('-') ? c.split('-')[0].trim() : c, 1);
        const ks = Array.isArray(e.key) ? e.key : (Array.isArray(e.keys) ? e.keys : []);
        for (const k of ks) push(k, 1);
        scanText(e.content);
      }
    }
    if (text) scanText(text);
  }

  function matchExistingCharacter(person, registry, snapshot) {
    const p = person || {};
    const rawList = [
      p.realName, stripParenSuffix(p.realName),
      p.nickname, stripParenSuffix(p.nickname),
      ...(Array.isArray(p.aliases) ? p.aliases : [])
    ];
    const candidates = Array.from(new Set(
      rawList.map((x) => normLookupName(x)).filter((x) => x && x !== '未公开' && x !== '未知')
    ));
    if (!candidates.length) return { matched: false, source: '', archiveText: '' };

    const reg = registry && typeof registry === 'object' ? registry : {};
    const wbSet = new Set((Array.isArray(reg.worldbookNames) ? reg.worldbookNames : []).map(normLookupName).filter(Boolean));
    const varSet = new Set((Array.isArray(reg.variableNames) ? reg.variableNames : []).map(normLookupName).filter(Boolean));
    const archives = (reg.variableArchives && typeof reg.variableArchives === 'object') ? reg.variableArchives : {};

    const snapArchives = snapshot && snapshot.mvuStatus && snapshot.mvuStatus.phone && snapshot.mvuStatus.phone.characterArchives;
    const snapMap = {};
    if (snapArchives && typeof snapArchives === 'object') {
      for (const [k, v] of Object.entries(snapArchives)) {
        const nk = normLookupName(k);
        if (!nk) continue;
        varSet.add(nk);
        const txt = typeof v === 'string' ? v.trim() : (v && typeof v === 'object' ? String(v.档案 || v.archiveText || v.content || '').trim() : '');
        if (txt) snapMap[nk] = txt;
      }
    }

    for (const c of candidates) {
      if (wbSet.has(c)) {
        return { matched: true, source: 'worldbook', archiveText: archives[c] || snapMap[c] || '' };
      }
    }
    for (const c of candidates) {
      if (varSet.has(c)) {
        return { matched: true, source: 'variable', archiveText: archives[c] || snapMap[c] || '' };
      }
    }
    return { matched: false, source: '', archiveText: '' };
  }

  async function requestCharacterProfileGeneration(app, tid, opts) {
    const force = Boolean(opts && opts.force);
    if (!app || !app.store || !tid) return { ok: false, skipped: true };
    const store = app.store;
    const st = store.getState();
    const prof = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid);
    if (!prof) return { ok: false, skipped: true };
    if (prof.characterProfile && !force) return { ok: true, skipped: true };
    const pending = app.charGenIds;
    if (pending?.has(tid)) return { ok: false, busy: true };

    const isCurrent = () => app.ready !== false && app.store === store && store.getState() === st;
    if (!isCurrent()) return { ok: false, stale: true };
    const canHostApi = Boolean(
      app.bridge && typeof app.bridge.request === 'function' &&
      (!app.bridge.isHostMode || app.bridge.isHostMode())
    );

    pending?.add(tid);
    prof.charGenStatus = 'loading';
    st.profiles[tid] = prof;
    if (isCurrent()) app.rerender();

    try {
      const gCtx = await app.ensureGardenContext(true, {
        includeCharacterCreationGuide: true,
        terminalPart: 'discovery'
      });
      if (!isCurrent()) return { ok: false, stale: true };

      // 第一校验：角色世界书 + 世界书人物变量条目 已有角色屏蔽（带前端直读兜底，兼容未重导加载程序）
      let registry = (gCtx && gCtx.existingCharacters && typeof gCtx.existingCharacters === 'object')
        ? {
            worldbookNames: Array.isArray(gCtx.existingCharacters.worldbookNames) ? gCtx.existingCharacters.worldbookNames.slice() : [],
            variableNames: Array.isArray(gCtx.existingCharacters.variableNames) ? gCtx.existingCharacters.variableNames.slice() : [],
            variableArchives: Object.assign({}, gCtx.existingCharacters.variableArchives || {})
          }
        : { worldbookNames: [], variableNames: [], variableArchives: {} };

      if (!registry.worldbookNames.length) {
        const extraWbNames = new Set();
        collectNamesFromEntriesAndText(null, (gCtx && (gCtx.charBook || gCtx.combinedWorldBook)) || '', extraWbNames);
        if (app.bridge && typeof app.bridge.request === 'function') {
          const bookCandidates = Array.from(new Set([
            st.syncConfig && st.syncConfig.charBook,
            '花园巡防官角色世界书',
            '花园巡防官角色世界书（扶她版 - 扶她改称伊菈）'
          ].filter(Boolean)));
          for (const bName of bookCandidates) {
            try {
              const r = await app.bridge.request('worldbook:getLorebookEntries', { bookName: bName });
              const list = Array.isArray(r && r.entries) ? r.entries : (Array.isArray(r) ? r : []);
              if (list.length) collectNamesFromEntriesAndText(list, '', extraWbNames);
            } catch (_) {}
            if (!isCurrent()) return { ok: false, stale: true };
          }
        }
        registry.worldbookNames = Array.from(extraWbNames);
      }

      const hit = matchExistingCharacter(prof, registry, app.snapshot);
      if (hit.matched && !force) {
        prof.isExistingLoreChar = true;
        prof.existingLoreSource = hit.source;
        prof.charGenStatus = 'skipped';
        if (hit.archiveText && !prof.characterProfile) prof.characterProfile = hit.archiveText;
        await store.saveAll();
        return { ok: true, skipped: true, source: hit.source };
      }

      if (!canHostApi) {
        prof.charGenStatus = 'skipped';
        await store.saveAll();
        return { ok: true, skipped: true, offline: true };
      }

      const req = P().buildCharacterCreationPrompt(gCtx, prof);
      const res = await app.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
      if (!isCurrent()) return { ok: false, stale: true };

      const parsed = P().parseCharacterCreationResult(res && res.text, prof);
      if (parsed && parsed.archiveText) {
        prof.characterProfile = parsed.archiveText;
        prof.characterMeta = parsed.summary || {};
        prof.charGenStatus = 'ready';
        prof.charGenUpdatedAt = Date.now();
        const sm = parsed.summary || {};
        const fillEmpty = (key, val) => {
          const v = String(val || '').trim();
          if (!v || v === '未公开' || v === '无') return;
          if (!prof[key] || prof[key] === '未公开') prof[key] = v;
        };
        fillEmpty('sexType', sm.sexType);
        fillEmpty('identity', sm.identity);
        fillEmpty('organization', sm.organization);
        fillEmpty('region', sm.region);
        fillEmpty('activeHours', sm.activeHours);
        fillEmpty('personality', sm.personality);
        fillEmpty('interests', sm.interests);
        await store.saveAll();

        if (!isCurrent()) return { ok: false, stale: true };
        const archiveKey = String(sm.realName || prof.realName || prof.nickname || tid).trim();
        const mvuRes = await app.bridge.request('mvu:upsertCharacterArchive', {
          key: archiveKey,
          archiveText: parsed.archiveText
        }).catch(() => null);
        if (isCurrent() && mvuRes && mvuRes.mvuStatus && app.snapshot) {
          app.snapshot.mvuStatus = mvuRes.mvuStatus;
        }
        if (isCurrent()) {
          app.showToast('已生成 ' + (prof.nickname || prof.realName || tid) + (mvuRes && mvuRes.ok ? ' 的完整人物档案并写入变量' : ' 的完整人物档案'));
        }
        return { ok: true, archiveText: parsed.archiveText };
      }

      prof.charGenStatus = 'error';
      await store.saveAll();
      if (isCurrent()) app.showToast('人物档案生成失败，可在私聊页点击重试');
      return { ok: false };
    } catch (_) {
      if (isCurrent()) {
        prof.charGenStatus = 'error';
        await store.saveAll().catch(() => {});
        app.showToast('人物档案生成失败，可在私聊页点击重试');
      }
      return { ok: false };
    } finally {
      pending?.delete(tid);
      if (isCurrent()) app.rerender();
    }
  }

  function isFriend(st, tid) {
    return st.friends.some((f) => f.terminalId === tid);
  }

  function addFriend(st, p, app) {
    if (!p || !p.terminalId || isFriend(st, p.terminalId)) return;
    st.profiles[p.terminalId] = Object.assign({}, st.profiles[p.terminalId] || {}, p);
    st.desk.accepted = st.desk.accepted.filter(id => id !== p.terminalId);
    st.friends.push({
      terminalId: p.terminalId,
      nickname: p.nickname || p.realName || p.terminalId,
      realName: p.realName || '',
      avatar: p.avatar || S().generateAvatar(p.nickname || p.realName || p.terminalId),
      addedAt: new Date().toISOString()
    });
    if (app && app.bridge) {
      requestCharacterProfileGeneration(app, p.terminalId).catch(() => {});
    }
  }

  function renderDiscoverView(el, app) {
    window.GardenDiscovery.render(el, app, addFriend);
  }

  const doxOpenIds = new Set();
  const noteEditIds = new Set();
  const personMomentsIds = new Set();

  function renderPersonMomentsView(el, app, tid, p) {
    const st = app.store.getState();
    const esc = S().esc;
    const displayName = p.nickname || p.realName || '未知用户';
    const curAv = S().getActiveAvatar(p);
    const list = [];
    const seen = new Set();
    const pushItem = (m) => {
      if (!m || !m.content) return;
      const sig = String(m.content).trim() + '|' + String(m.time || '');
      if (seen.has(sig)) return;
      seen.add(sig);
      list.push(m);
    };
    (st.friendsMomentsCache || []).filter((m) => m && m.terminalId === tid).forEach(pushItem);
    (Array.isArray(p.moments) ? p.moments : []).forEach(pushItem);

    el.innerHTML = '<div class="gt-dossier-card">' +
      '<div class="gt-dossier-head">' +
        '<div class="gt-dossier-main">' +
          '<div class="gt-dossier-name"><span>' + esc(displayName) + ' 的朋友圈</span></div>' +
          '<div class="gt-dossier-meta">仅展示该人物的动态（共 ' + list.length + ' 条）</div>' +
        '</div>' +
        '<div class="gt-dossier-head-acts">' +
          '<button type="button" class="gt-mini-btn is-accent" id="gpm-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '刷新中…' : '刷新动态') + '</button>' +
          '<button type="button" class="gt-mini-btn" id="gpm-back">← 返回档案</button>' +
        '</div>' +
      '</div>' +
      '<div class="gt-dox-moments" style="margin-top:12px">' +
        (list.length
          ? list.map((m) => '<div class="gt-card gt-moment-mini"><div>' + S().formatRichText(m.content) + '</div><time>' + esc(m.time || '刚刚') + '</time></div>').join('')
          : '<div class="gt-empty">该人物暂时还没有发布朋友圈动态。</div>') +
      '</div></div>';

    el.querySelector('#gpm-back').onclick = () => { personMomentsIds.delete(tid); app.rerender(); };
    const refBtn = el.querySelector('#gpm-ref');
    if (refBtn) {
      refBtn.onclick = async () => {
        if (app.busy) return;
        app.busy = true;
        app.rerender();
        try {
          const gCtx = await app.ensureGardenContext(true, { terminalPart: 'moment' });
          const mOpts = P().buildApiOptions ? P().buildApiOptions(gCtx, { maxTokens: 1024, tier: 'light' }) : { maxTokens: 1024, tier: 'light' };
          const res = await app.bridge.request('api:call', { messages: P().buildRefreshMomentPrompt(gCtx, p), options: mOpts });
          const parsed = P().parseAIResponse(res && res.text);
          if (parsed && Array.isArray(parsed.moments) && parsed.moments.length) {
            p.moments = Array.isArray(p.moments) ? p.moments : [];
            for (const m of parsed.moments) {
              if (!m || !m.content) continue;
              p.moments.unshift({ content: m.content, time: m.time || '刚刚' });
              st.friendsMomentsCache.unshift({ createdAt: Date.now(), terminalId: tid, nickname: displayName, avatar: curAv, content: m.content, time: m.time || '刚刚' });
            }
            await app.store.saveAll();
            app.showToast('已更新 ' + parsed.moments.length + ' 条动态');
          } else {
            app.showToast('暂未生成新动态');
          }
        } catch (err) {
          app.showToast((err && err.message) || '刷新动态失败');
        } finally {
          app.busy = false;
          app.rerender();
        }
      };
    }
  }

  function renderProfileView(el, app, tid) {
    const st = app.store.getState();
    const esc = S().esc;
    const p = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid) || { terminalId: tid, nickname: tid };
    st.profiles[tid] = p;
    if (personMomentsIds.has(tid)) {
      renderPersonMomentsView(el, app, tid, p);
      return;
    }
    const added = isFriend(st, tid);
    const avs = S().getContactAvatars(p);
    const curAv = S().getActiveAvatar(p);
    const related = st.friends.filter((f) => f.terminalId !== tid).slice(0, 6);
    const isDoxOpen = doxOpenIds.has(tid);
    const isNoteEditing = noteEditIds.has(tid);
    const pref = (st.desk && st.desk.prefs && st.desk.prefs['chat:' + tid]) || {};

    const displayName = p.nickname || p.realName || '未知用户';
    const noteText = String(pref.note || '').trim();
    const activeHours = String(pref.activeHours || p.activeHours || '').trim();
    const fullMetaParts = [
      p.realName ? '实名 ' + p.realName : '',
      p.sexType || '',
      p.identity || '',
      activeHours ? '活跃时间 ' + activeHours : '活跃时间 全天',
      p.source ? (p.source === 'request' ? '陌生人来信' : p.source) : '',
      p.birthday ? '生日 ' + p.birthday : ''
    ].filter(Boolean);
    const archiveStatusLabel = p.charGenStatus === 'loading'
      ? '档案生成中…'
      : (p.isExistingLoreChar
        ? (p.existingLoreSource === 'worldbook' ? '已有角色世界书设定（免生成）' : '已有变量人物档案（免生成）')
        : (p.characterProfile ? '已生成完整人物档案' : (added ? '待生成完整档案' : '初版公开档案（加好友后生成完整档案）')));

    el.innerHTML = '<div class="gt-dossier-card" data-tag="DOSSIER">' +
      '<div class="gt-dossier-head">' +
        '<div class="gt-dossier-main">' +
          '<div class="gt-dossier-name"><span>' + esc(noteText ? (noteText + '（' + displayName + '）') : displayName) + '</span>' +
          '<button type="button" class="gt-note-btn" id="gp-note-btn" title="设置好友备注">备注</button></div>' +
          (isNoteEditing
            ? '<div class="gt-note-ed"><input id="gp-note-in" maxlength="32" placeholder="输入备注名（留空清除）" value="' + esc(noteText) + '"><button type="button" class="gt-mini-btn is-accent" id="gp-note-ok">确定</button><button type="button" class="gt-mini-btn" id="gp-note-cancel">取消</button></div>'
            : '') +
          '<div class="gt-dossier-meta">' + esc(S().formatIpAndFlower(p, pref)) + '</div>' +
        '</div>' +
        '<div class="gt-dossier-head-acts">' +
          '<button type="button" class="gt-dox-btn' + (isDoxOpen ? ' is-open' : '') + '" id="gp-dox" aria-expanded="' + isDoxOpen + '">' + (isDoxOpen ? '收起开盒' : '开盒') + '</button>' +
          '<button type="button" class="gt-mini-btn" id="gp-back">← 返回</button>' +
        '</div>' +
      '</div>' +
      (p.bio ? '<div class="gt-dossier-quote">“' + esc(p.bio) + '”</div>' : '') +
      (p.description ? '<div class="gt-dossier-desc">' + S().formatRichText(p.description) + '</div>' : '<div class="gt-dossier-desc" style="opacity:.65">该用户暂未填写自我介绍。</div>') +
      '<div class="gt-dossier-actions">' +
      (added
        ? '<button type="button" class="ef-act-btn" id="gp-chat">发起私聊</button>'
        : '<button type="button" class="ef-act-btn" id="gp-add">+ 加为好友</button>') +
      '<button type="button" class="gt-mini-btn" id="gp-moments">朋友圈</button>' +
      '</div>' +
      '</div>' +
      '<div class="gt-dox-panel' + (isDoxOpen ? ' is-open' : '') + '" id="gp-dox-body"' + (isDoxOpen ? '' : ' hidden') + '>' +
        '<div class="gt-dossier-card gt-dox-inner">' +
          '<div class="gt-dox-hdr"><strong>完整人物档案（已开盒）</strong>' +
          '<span class="gt-dox-tags">' + esc([archiveStatusLabel, ...fullMetaParts].filter(Boolean).join(' · ')) + '</span></div>' +
          (p.characterProfile ? '<div class="gt-char-archive-box"><div class="gt-char-archive-hd">独立人物档案</div><div class="gt-char-archive-body">' + esc(p.characterProfile) + '</div></div>' : '') +
          '<div style="margin-top:8px">' + window.GardenDiscovery.details(Object.assign({}, p, { activeHours: activeHours || '全天活跃' })) + '</div>' +
          (added ? '<div class="gt-dossier-actions"><button type="button" class="gt-mini-btn is-danger is-spacer" id="gp-rm">删除好友</button></div>' : '') +
          (related.length ? '<div class="gt-related-box"><span>其他可互动人物</span><div class="gt-btn-row">' + related.map((r) => '<button type="button" class="gt-mini-btn" data-gp-jump="' + esc(r.terminalId) + '">' + esc(r.nickname || r.realName || '好友') + '</button>').join('') + '</div></div>' : '') +
        '</div>' +
      '</div>';

    const noteBtn = el.querySelector('#gp-note-btn');
    if (noteBtn) {
      noteBtn.onclick = () => {
        if (noteEditIds.has(tid)) noteEditIds.delete(tid);
        else noteEditIds.add(tid);
        app.rerender();
        const inp = el.querySelector('#gp-note-in');
        if (inp) inp.focus();
      };
    }
    const saveQuickNote = async () => {
      const val = (el.querySelector('#gp-note-in') || {}).value?.trim() || '';
      const targetPref = (st.desk.prefs['chat:' + tid] ||= {});
      targetPref.note = val;
      noteEditIds.delete(tid);
      await app.store.saveDesk();
      app.showToast(val ? ('备注已更新为：' + val) : '已清除备注');
      app.rerender();
    };
    const noteOk = el.querySelector('#gp-note-ok');
    if (noteOk) noteOk.onclick = saveQuickNote;
    const noteCancel = el.querySelector('#gp-note-cancel');
    if (noteCancel) noteCancel.onclick = () => { noteEditIds.delete(tid); app.rerender(); };
    const noteIn = el.querySelector('#gp-note-in');
    if (noteIn) noteIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); saveQuickNote(); } };

    const momBtn = el.querySelector('#gp-moments');
    if (momBtn) momBtn.onclick = () => { personMomentsIds.add(tid); app.rerender(); };

    const doxBtn = el.querySelector('#gp-dox');
    if (doxBtn) {
      doxBtn.onclick = () => {
        if (doxOpenIds.has(tid)) doxOpenIds.delete(tid);
        else doxOpenIds.add(tid);
        app.rerender();
      };
    }
    el.querySelector('#gp-back').onclick = () => { noteEditIds.delete(tid); personMomentsIds.delete(tid); app.openSubView(null); };
    const addB = el.querySelector('#gp-add');
    if (addB) addB.onclick = async () => { addFriend(st, p, app); await app.store.saveAll(); app.showToast('已加为好友'); app.rerender(); };
    const rmB = el.querySelector('#gp-rm');
    if (rmB) rmB.onclick = async () => { st.friends = st.friends.filter((f) => f.terminalId !== tid); await app.store.saveAll(); app.showToast('已移除好友'); app.rerender(); };
    const chatB = el.querySelector('#gp-chat');
    if (chatB) chatB.onclick = () => { app.openTab('contacts'); app.openSubView('chat:' + tid); };
    el.querySelectorAll('[data-gp-jump]').forEach((b) => { b.onclick = () => app.openSubView('profile:' + b.getAttribute('data-gp-jump')); });
  }

  function renderMomentsView(el, app, view) {
    window.GardenMoments.render(el, app, view, async () => {
      const store=app.store, st=store.getState();
      if (app.busy) return;
      if (!st.friends.length) { app.showToast('请先添加好友'); return; }
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext(true, { terminalPart: 'moment' });
        const mOpts = P().buildApiOptions ? P().buildApiOptions(gCtx, { maxTokens: 1024 }) : { maxTokens: 1024 };
        let addedCount = 0;
        for (const f of st.friends.slice(0, 4)) {
          if (!app.ready || store !== app.store || st !== store.getState()) return;
          const prof = st.profiles[f.terminalId] || f;
          const res = await app.bridge.request('api:call', { messages: P().buildRefreshMomentPrompt(gCtx, prof), options: mOpts });
          const parsed = P().parseAIResponse(res && res.text);
          if (parsed && Array.isArray(parsed.moments)) {
            for (const m of parsed.moments) {
              st.friendsMomentsCache.unshift({ createdAt: Date.now(), terminalId: f.terminalId, nickname: prof.nickname || prof.realName || f.terminalId, avatar: prof.avatar || f.avatar, content: m.content, time: m.time || '刚刚' });
              addedCount++;
            }
          }
        }
        if (!app.ready || store !== app.store || st !== store.getState()) return;
        await store.saveAll();
        app.showToast('新增 ' + addedCount + ' 条好友动态');
      } catch (err) {
        app.showToast((err && err.message) || '动态刷新失败');
      } finally {
        app.busy = false;
        app.rerender();
      }
    });
  }

  function renderMeView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const myName = st.userProfile.nickname || app.snapshot?.userName || '巡防官';
    const myAv = st.userProfile.avatarUrl || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#def3e5"/>' +
      '<path d="M40 67Q22 66 20 51Q36 52 40 64Q45 51 60 51Q58 66 40 67" fill="#50a87a"/>' +
      [0,72,144,216,288].map(angle => '<ellipse cx="40" cy="21" rx="11" ry="15" transform="rotate(' + angle + ' 40 35)" fill="#fffdf6"/>').join('') +
      '<circle cx="40" cy="35" r="10" fill="#ffbf51"/></svg>'
    );

    el.innerHTML = '<div class="gt-me-wrap">' +
      '<section class="gt-me-card">' +
        '<div class="gt-card-head"><h3>我的花园身份</h3><span class="gt-badge is-src">同步至终端名片</span></div>' +
        '<div class="gt-me-hero"><img id="me-av-img" src="' + esc(myAv) + '" alt="" title="点击上传本地头像" style="cursor:pointer"><div><strong>' + esc(myName) + '</strong>' +
          '<div class="gt-me-av-acts"><button type="button" class="gt-mini-btn is-accent" id="me-av-pick">上传本地头像</button><button type="button" class="gt-mini-btn" id="me-av-rst">恢复默认</button></div></div></div>' +
        '<div class="gt-field-grid">' +
          '<div class="gt-field-box is-wide">昵称<input id="me-nick" value="' + esc(st.userProfile.nickname || '') + '" placeholder="默认使用酒馆用户名"></div>' +
        '</div>' +
        '<div class="gt-me-foot"><button type="button" class="ef-act-btn" id="me-save-p">保存身份</button></div>' +
      '</section>' +
      '<section class="gt-me-card">' +
        '<div class="gt-card-head"><h3>备份与数据管理</h3></div>' +
        '<p class="gt-me-backup-note">本存档的所有好友、私聊、群聊与朋友圈均按聊天隔离存储，可随时导出备份。</p>' +
        '<div class="gt-dossier-actions" style="margin-top:0;padding-top:0;border-top:0">' +
          '<button type="button" class="gt-mini-btn" id="me-exp">导出 JSON 备份</button>' +
          '<label class="gt-mini-btn" style="cursor:pointer">导入备份<input type="file" id="me-imp" accept=".json" style="display:none"></label>' +
          '<button type="button" class="gt-mini-btn is-danger is-spacer" id="me-clr">清空本聊天数据</button>' +
        '</div>' +
      '</section>' +
    '</div>';

    const pickAvatar = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 256 });
        if (!src) return;
        st.userProfile.avatarUrl = src;
        await app.store.saveAll();
        app.onUserProfileUpdated();
        app.showToast('玩家头像已更新');
        app.rerender();
      } catch (err) {
        app.showToast((err && err.message) || '头像上传失败');
      }
    };
    const avPickBtn = el.querySelector('#me-av-pick');
    if (avPickBtn) avPickBtn.onclick = pickAvatar;
    const avHeroImg = el.querySelector('#me-av-img');
    if (avHeroImg) avHeroImg.onclick = pickAvatar;
    const avRstBtn = el.querySelector('#me-av-rst');
    if (avRstBtn) avRstBtn.onclick = async () => {
      st.userProfile.avatarUrl = '';
      await app.store.saveAll();
      app.onUserProfileUpdated();
      app.showToast('已恢复默认头像');
      app.rerender();
    };
    el.querySelector('#me-save-p').onclick = async () => {
      st.userProfile.nickname = el.querySelector('#me-nick').value.trim();
      await app.store.saveAll();
      app.onUserProfileUpdated();
      app.showToast('身份卡已更新');
      app.rerender();
    };
    el.querySelector('#me-exp').onclick = async () => {
      const json = await app.store.exportBundle();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'garden_terminal_' + app.store.getChatId() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    el.querySelector('#me-imp').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = async () => {
        try { await app.store.importBundle(String(fr.result || '')); app.showToast('备份已恢复'); app.rerender(); }
        catch (err) { app.showToast((err && err.message) || '导入失败'); }
      };
      fr.readAsText(f);
    };
    el.querySelector('#me-clr').onclick = async () => {
      await app.store.clearAllData();
      app.showToast('已清空本聊天终端数据与世界书同步条目');
      app.rerender();
    };
  }

  window.LPGardenSocial = {
    renderDiscoverView, renderProfileView, renderMomentsView, renderMeView,
    matchExistingCharacter, requestCharacterProfileGeneration
  };
})();
