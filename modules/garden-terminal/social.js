(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;
  const STU = () => window.LPMomoStudio;

  let momentDraftImg = '';

  function isFriend(st, tid) {
    return st.friends.some((f) => f.terminalId === tid);
  }

  function addFriend(st, p) {
    if (!p || !p.terminalId || isFriend(st, p.terminalId)) return;
    st.profiles[p.terminalId] = Object.assign({}, st.profiles[p.terminalId] || {}, p);
    st.friends.push({
      terminalId: p.terminalId,
      nickname: p.nickname || p.realName || p.terminalId,
      realName: p.realName || '',
      avatar: p.avatar || S().generateAvatar(p.nickname || p.realName || p.terminalId),
      addedAt: new Date().toISOString()
    });
  }

  function renderDiscoverView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const mode = app.discoverMode || 'story';
    const sl = st.storyListener || { detected: [] };
    const detectedList = Array.isArray(sl.detected) ? sl.detected : [];
    const list = mode === 'search' ? st.searchResults : (mode === 'mayknow' ? st.mayKnowPeople : st.nearbyPeople);

    const overrideSet = new Set((sl.aliveOverrideNames || []).map((n) => L().normalizeName(n)));
    const aliveList = [];
    const deadList = [];
    detectedList.forEach((c) => {
      const eff = overrideSet.has(L().normalizeName(c.name)) ? 'alive' : (c.vitalStatus || 'alive');
      if (eff === 'deceased') deadList.push(c);
      else aliveList.push(Object.assign({}, c, { _effVital: eff }));
    });
    const activeCardsHtml = aliveList.length ? aliveList.map((c, i) => {
      const norm = L().normalizeName(c.name);
      const friendHit = st.friends.find((f) => L().normalizeName(f.nickname) === norm || L().normalizeName(f.realName) === norm);
      const av = friendHit ? S().getActiveAvatar(st.profiles[friendHit.terminalId] || friendHit) : S().generateAvatar(c.name);
      const sub = [c.identity, c.mood ? ('心情:' + c.mood) : '', c.favorability ? ('好感:' + c.favorability) : '', c.excerpt || c.bio].filter(Boolean).join(' · ');
      return '<div class="gt-card gt-row" data-tag="LIVE-' + String(i + 1).padStart(2, '0') + '"' + (friendHit ? (' data-prof="' + esc(friendHit.terminalId) + '"') : '') + '>' +
        '<img class="gt-av" src="' + esc(av) + '" alt="">' +
        '<div class="gt-row-main"><div class="gt-row-title">' + esc(c.name) +
        '<span class="gt-badge is-src">' + esc(c.source || 'story') + '</span>' +
        (c._effVital === 'memory' ? '<span class="gt-badge is-mem">回忆/过往</span>' : '') +
        (friendHit ? '<span class="gt-badge is-pin">已在聊天栏</span>' : '') + '</div>' +
        '<div class="gt-row-sub">' + esc(sub || '正文监听捕获') + '</div></div>' +
        '<button type="button" class="gt-mini-btn" data-add-live="' + esc(c.name) + '">' + (friendHit ? '去私聊' : '+ 聊天栏') + '</button></div>';
    }).join('') : '<div class="gt-empty">暂未监听到存活的正文可互动人物；推进剧情或点击「↻ 扫描正文 / ✦ AI深扫」即可扫描。</div>';

    const deadBinHtml = deadList.length ? (
      '<details class="gt-dead-bin"><summary>† 已拦截的已故 / 疑似亡者 (' + deadList.length + ') · 点开核实或救回误判</summary>' +
      deadList.map((c) =>
        '<div class="gt-card is-deceased gt-row" style="margin-top:6px"><img class="gt-av" src="' + esc(S().generateAvatar(c.name)) + '" alt="">' +
        '<div class="gt-row-main"><div class="gt-row-title">' + esc(c.name) + '<span class="gt-badge is-dead">† 已拦截</span></div>' +
        '<div class="gt-row-sub">' + esc([c.vitalReason, c.excerpt].filter(Boolean).join(' · ') || '判定已故/阵亡') + '</div></div>' +
        '<button type="button" class="gt-mini-btn is-accent" data-rescue-dead="' + esc(c.name) + '">确认存活</button></div>'
      ).join('') + '</details>'
    ) : '';
    const storyCardsHtml = activeCardsHtml + deadBinHtml;

    el.innerHTML = '<div class="gt-composer">' +
      '<input class="ef-dark-in" id="gd-q" value="' + esc(st.searchQuery || '') + '" placeholder="搜终端ID / 昵称 / 实名...">' +
      '<button type="button" class="ef-act-btn" id="gd-go" ' + (app.busy ? 'disabled' : '') + '>搜索</button></div>' +
      '<div class="gt-toolbar"><div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn' + (mode === 'story' ? ' is-accent' : '') + '" id="gd-t-story">正文监听(' + detectedList.length + ')</button>' +
      '<button type="button" class="gt-mini-btn' + (mode === 'nearby' ? ' is-accent' : '') + '" id="gd-t-near">附近的人</button>' +
      '<button type="button" class="gt-mini-btn' + (mode === 'mayknow' ? ' is-accent' : '') + '" id="gd-t-may">可能认识</button>' +
      (st.searchResults.length ? '<button type="button" class="gt-mini-btn' + (mode === 'search' ? ' is-accent' : '') + '" id="gd-t-srch">搜索结果</button>' : '') +
      '</div><div class="gt-btn-row">' +
      (mode === 'story' ? '<button type="button" class="gt-mini-btn" id="gd-ai-live"' + (app.busy ? ' disabled' : '') + '>✦ AI深扫</button>' : '') +
      '<button type="button" class="ef-act-btn" id="gd-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '扫描中...' : (mode === 'story' ? '↻ 扫描正文' : '↻ 刷新信号')) + '</button></div></div>' +
      (mode === 'story' ? storyCardsHtml : (list.length ? list.map((p, i) => {
        const added = isFriend(st, p.terminalId);
        const sub = [p.distance, p.reason, p.matchReason, p.bio].filter(Boolean).join(' · ');
        return '<div class="gt-card gt-row" data-tag="DIS-' + String(i + 1).padStart(2, '0') + '" data-prof="' + esc(p.terminalId) + '">' +
          '<img class="gt-av" src="' + esc(p.avatar || S().generateAvatar(p.nickname || p.terminalId)) + '" alt="">' +
          '<div class="gt-row-main"><div class="gt-row-title">' + esc(p.nickname || p.realName || p.terminalId) +
          (p.fromWorldBook ? '<span class="gt-badge is-pin">世界书</span>' : '') +
          (p.identity ? '<span class="gt-badge">' + esc(p.identity) + '</span>' : '') + '</div>' +
          '<div class="gt-row-sub">' + esc(sub || p.terminalId) + '</div></div>' +
          '<button type="button" class="gt-mini-btn" data-addf="' + esc(p.terminalId) + '" ' + (added ? 'disabled' : '') + '>' + (added ? '已添加' : '+ 好友') + '</button></div>';
      }).join('') : '<div class="gt-empty">点击「↻ 刷新信号」或输入关键词搜寻花园终端角色。</div>'));

    el.querySelector('#gd-t-story').onclick = () => { app.discoverMode = 'story'; app.rerender(); };
    el.querySelector('#gd-t-near').onclick = () => { app.discoverMode = 'nearby'; app.rerender(); };
    el.querySelector('#gd-t-may').onclick = () => { app.discoverMode = 'mayknow'; app.rerender(); };
    const srchTab = el.querySelector('#gd-t-srch');
    if (srchTab) srchTab.onclick = () => { app.discoverMode = 'search'; app.rerender(); };
    const aiLiveBtn = el.querySelector('#gd-ai-live');
    if (aiLiveBtn) aiLiveBtn.onclick = () => L().aiDeepScanStory(app);
    el.querySelectorAll('[data-add-live]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const nm = b.getAttribute('data-add-live');
        const norm = L().normalizeName(nm);
        const hit = st.friends.find((f) => L().normalizeName(f.nickname) === norm || L().normalizeName(f.realName) === norm);
        if (hit) {
          app.openSubView('chat:' + hit.terminalId);
          return;
        }
        L().approvePending(app.store, nm);
        await app.store.saveAll();
        app.showToast('CONTACTS // 已加入聊天栏：' + nm);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-rescue-dead]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const nm = b.getAttribute('data-rescue-dead');
        L().confirmAliveAndAdd(app.store, nm);
        await app.store.saveAll();
        app.showToast('LISTENER // 已确认存活并加入聊天栏：' + nm);
        app.rerender();
      };
    });

    const runScan = async (kind, query) => {
      if (app.busy) return;
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext();
        const msgs = kind === 'search' ? P().buildSearchPrompt(gCtx, query) : (kind === 'mayknow' ? P().buildMayKnowPrompt(gCtx) : P().buildNearbyPrompt(gCtx));
        const res = await app.bridge.request('api:call', { messages: msgs, options: { maxTokens: 3000 } });
        const parsed = P().parseAIResponse(res && res.text);
        const arr = kind === 'search' ? (parsed && parsed.results) : (parsed && parsed.people);
        if (!Array.isArray(arr)) throw new Error('返回格式无法解析');
        const usedIds = Object.keys(st.profiles);
        const mapped = arr.map((p) => {
          const tid = S().generateUniqueTerminalId(p, usedIds);
          usedIds.push(tid);
          const item = Object.assign({}, p, { terminalId: tid, avatar: p.avatar || S().generateAvatar(p.nickname || p.realName || tid) });
          st.profiles[tid] = Object.assign({}, st.profiles[tid] || {}, item);
          return item;
        });
        if (kind === 'search') { st.searchResults = mapped; app.discoverMode = 'search'; }
        else if (kind === 'mayknow') st.mayKnowPeople = mapped;
        else st.nearbyPeople = mapped;
        await app.store.saveAll();
        app.showToast('SCAN // 发现 ' + mapped.length + ' 个终端信号');
      } catch (err) {
        app.showToast('SCAN // ' + ((err && err.message) || '扫描失败'));
      } finally {
        app.busy = false;
        app.rerender();
      }
    };

    el.querySelector('#gd-ref').onclick = async () => {
      if (mode === 'story') { await L().scanNow(app, { silent: false }); app.rerender(); }
      else runScan(mode === 'mayknow' ? 'mayknow' : 'nearby');
    };
    const doSearch = () => {
      const q = el.querySelector('#gd-q').value.trim();
      if (!q) return;
      st.searchQuery = q;
      runScan('search', q);
    };
    el.querySelector('#gd-go').onclick = doSearch;
    el.querySelector('#gd-q').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };

    el.querySelectorAll('[data-prof]').forEach((row) => {
      row.onclick = (e) => { if (!e.target.closest('button')) app.openSubView('profile:' + row.getAttribute('data-prof')); };
    });
    el.querySelectorAll('[data-addf]').forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const tid = btn.getAttribute('data-addf');
        const p = st.profiles[tid] || list.find((x) => x.terminalId === tid);
        addFriend(st, p);
        await app.store.saveAll();
        app.showToast('CONTACTS // 已添加为好友');
        app.rerender();
      };
    });
  }

  function renderProfileView(el, app, tid) {
    const st = app.store.getState();
    const esc = S().esc;
    const p = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid) || { terminalId: tid, nickname: tid };
    st.profiles[tid] = p;
    const added = isFriend(st, tid);
    const moments = Array.isArray(p.moments) ? p.moments : [];
    const avs = S().getContactAvatars(p);
    const curAv = S().getActiveAvatar(p);
    const related = st.friends.filter((f) => f.terminalId !== tid).slice(0, 6);

    el.innerHTML = '<div class="gt-card is-dark" data-tag="DOSSIER">' +
      '<div class="gt-row" style="cursor:default"><img class="gt-av" style="width:46px;height:46px" src="' + esc(curAv) + '" alt="">' +
      '<div class="gt-row-main"><div class="gt-row-title">' + esc(p.nickname || p.realName || tid) + '<span class="gt-badge">' + esc(p.identity || '未知身份') + '</span>' +
      (p.source ? '<span class="gt-badge is-src">' + esc(p.source) + '</span>' : '') + '</div>' +
      '<div class="gt-row-sub">' + esc(tid) + (p.realName ? ' · 实名: ' + esc(p.realName) : '') + (p.region ? ' · ' + esc(p.region) : '') + (p.birthday ? ' · 🎂 ' + esc(p.birthday) : '') + '</div></div>' +
      '<button type="button" class="gt-mini-btn" id="gp-back">← 返回</button></div>' +
      (p.bio ? '<div style="margin-top:8px;font-size:11px;color:var(--ef-accent)">“' + esc(p.bio) + '”</div>' : '') +
      (p.excerpt ? '<div style="margin-top:5px;font-size:10px;opacity:0.75">正文摘录：' + esc(p.excerpt) + '</div>' : '') +
      (p.description ? '<div style="margin-top:6px;font-size:11px;line-height:1.5;opacity:0.9">' + S().formatRichText(p.description) + '</div>' : '') +
      '<div class="gt-avatar-strip" style="margin-top:8px"><span style="font-size:10px;opacity:0.75">头像差分：</span>' +
      avs.map((src, i) => '<img class="gt-av-opt' + (src === curAv ? ' is-cur' : '') + '" src="' + esc(src) + '" data-gp-av="' + i + '" alt="">').join('') +
      '<button type="button" class="gt-mini-btn" id="gp-add-av">+ 差分</button></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">别名（空格分隔，便于搜索）<input class="ef-dark-in" id="gp-aliases" value="' + esc((p.aliases || []).join(' ')) + '" placeholder="如: 小风 温室姐"></div>' +
      '<div class="gt-field-box">生日 / 纪念日<input class="ef-dark-in" id="gp-bday" value="' + esc(p.birthday || '') + '" placeholder="如: 05/12"></div></div>' +
      '<div class="gt-btn-row" style="margin-top:9px">' +
      (added
        ? '<button type="button" class="ef-act-btn" id="gp-chat">发起私聊</button><button type="button" class="gt-mini-btn is-danger" id="gp-rm">删除好友</button>'
        : '<button type="button" class="ef-act-btn" id="gp-add">+ 加为好友</button>') +
      '<button type="button" class="gt-mini-btn is-accent" id="gp-studio">▶ 加入剧场</button>' +
      '<button type="button" class="gt-mini-btn" id="gp-save-meta">保存备注</button>' +
      '<button type="button" class="gt-mini-btn" id="gp-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '生成中...' : '↻ AI补全档案') + '</button></div>' +
      (related.length ? '<div style="margin-top:8px;font-size:10px;opacity:0.75">其他可互动角色：</div><div class="gt-btn-row" style="margin-top:4px">' + related.map((r) => '<button type="button" class="gt-mini-btn" data-gp-jump="' + esc(r.terminalId) + '">' + esc(r.nickname || r.terminalId) + '</button>').join('') + '</div>' : '') +
      '</div>' +
      (moments.length ? moments.map((m, i) => '<div class="gt-card" data-tag="MOM-' + String(i + 1).padStart(2, '0') + '"><div style="font-size:11px;line-height:1.45">' + S().formatRichText(m.content) + '</div><div style="font-size:9px;opacity:0.65;margin-top:4px">' + esc(m.time || '') + '</div></div>').join('') : '');

    el.querySelector('#gp-back').onclick = () => app.openSubView(null);
    const addB = el.querySelector('#gp-add');
    if (addB) addB.onclick = async () => { addFriend(st, p); await app.store.saveAll(); app.showToast('CONTACTS // 已加为好友'); app.rerender(); };
    const rmB = el.querySelector('#gp-rm');
    if (rmB) rmB.onclick = async () => { st.friends = st.friends.filter((f) => f.terminalId !== tid); await app.store.saveAll(); app.showToast('CONTACTS // 已移除好友'); app.rerender(); };
    const chatB = el.querySelector('#gp-chat');
    if (chatB) chatB.onclick = () => app.openSubView('chat:' + tid);
    el.querySelector('#gp-studio').onclick = async () => {
      L().addContactToStudio(app.store, tid);
      STU().selectCandidate({ id: tid, name: p.nickname || p.realName || tid, avatar: S().getActiveAvatar(p) });
      await app.store.saveAll();
      app.openTab('studio');
    };
    el.querySelector('#gp-save-meta').onclick = async () => {
      p.aliases = el.querySelector('#gp-aliases').value.trim().split(/[\s,，]+/).filter(Boolean);
      p.birthday = el.querySelector('#gp-bday').value.trim();
      await app.store.saveAll();
      app.showToast('DOSSIER // 备注与别名已保存');
      app.rerender();
    };
    el.querySelectorAll('[data-gp-av]').forEach((img) => {
      img.onclick = async () => {
        S().setContactAvatarIndex(p, Number(img.getAttribute('data-gp-av')));
        const fr = st.friends.find((f) => f.terminalId === tid);
        if (fr) fr.avatar = p.avatar;
        await app.store.saveAll();
        app.rerender();
      };
    });
    el.querySelector('#gp-add-av').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 192 });
        if (!src) return;
        p.avatars = S().getContactAvatars(p);
        p.avatars.push(src);
        S().setContactAvatarIndex(p, p.avatars.length - 1);
        const fr = st.friends.find((f) => f.terminalId === tid);
        if (fr) fr.avatar = p.avatar;
        await app.store.saveAll();
        app.showToast('AVATAR // 已新增差分头像');
        app.rerender();
      } catch (err) { app.showToast(err.message || '头像读取失败'); }
    };
    el.querySelectorAll('[data-gp-jump]').forEach((b) => { b.onclick = () => app.openSubView('profile:' + b.getAttribute('data-gp-jump')); });
    el.querySelector('#gp-ref').onclick = async () => {
      if (app.busy) return;
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext();
        const res = await app.bridge.request('api:call', { messages: P().buildProfilePrompt(gCtx, tid, p.nickname || p.realName), options: { maxTokens: 2048 } });
        const parsed = P().parseAIResponse(res && res.text);
        if (parsed) {
          st.profiles[tid] = Object.assign({}, p, parsed, { terminalId: tid, avatar: p.avatar || S().generateAvatar(parsed.nickname || tid) });
          await app.store.saveAll();
          app.showToast('DOSSIER // 档案已更新');
        }
      } catch (err) {
        app.showToast('DOSSIER // ' + ((err && err.message) || '刷新失败'));
      } finally {
        app.busy = false;
        app.rerender();
      }
    };
  }

  function renderMomentsView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const myName = st.userProfile.nickname || (app.gardenCtx && app.gardenCtx.userName) || '我';
    const feed = [].concat(st.userMoments.map((m) => Object.assign({ nickname: myName, isUser: true }, m)), st.friendsMomentsCache || []);

    el.innerHTML = '<div class="gt-composer"><button type="button" class="gt-mini-btn" id="gm-img" title="添加配图">' + (momentDraftImg ? '🖼✓' : '🖼') + '</button>' +
      '<input class="ef-dark-in" id="gm-in" placeholder="发表花园动态（支持 **粗体** ||剧透||）...">' +
      '<button type="button" class="ef-act-btn" id="gm-post">发表</button></div>' +
      '<div class="gt-toolbar"><span class="gt-badge">MOMENTS // ' + feed.length + ' 条动态</span>' +
      '<button type="button" class="ef-act-btn" id="gm-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '刷新中...' : '↻ 刷新好友动态') + '</button></div>' +
      (feed.length ? feed.slice(0, 40).map((m, i) =>
        '<div class="gt-card" data-tag="MOM-' + String(i + 1).padStart(2, '0') + '">' +
        '<div class="gt-row" style="cursor:default"><img class="gt-av" style="width:28px;height:28px" src="' + esc(m.avatar || S().generateAvatar(m.nickname || 'G')) + '" alt="">' +
        '<div class="gt-row-main"><div class="gt-row-title">' + esc(m.nickname || '未知') + (m.isUser ? '<span class="gt-badge is-pin">我</span>' : '') + '</div>' +
        '<div style="font-size:11px;line-height:1.45;margin-top:3px">' + S().formatRichText(m.content) + '</div>' +
        (m.image ? '<img class="mt-img-msg" style="margin-top:5px" src="' + esc(m.image) + '" alt="">' : '') +
        '<div style="font-size:9px;opacity:0.62;margin-top:3px">' + esc(m.time || '刚刚') + '</div></div></div></div>'
      ).join('') : '<div class="gt-empty">暂无动态，发表一条或刷新好友动态吧。</div>');

    el.querySelector('#gm-img').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 480 });
        momentDraftImg = src || '';
        app.rerender();
      } catch (err) { app.showToast(err.message || '配图读取失败'); }
    };
    const doPost = async () => {
      const txt = el.querySelector('#gm-in').value.trim();
      if (!txt && !momentDraftImg) return;
      st.userMoments.unshift({ content: txt || '分享了一张图片', image: momentDraftImg || '', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
      momentDraftImg = '';
      await app.store.saveAll();
      app.showToast('MOMENTS // 动态已发表');
      app.rerender();
    };
    el.querySelector('#gm-post').onclick = doPost;
    el.querySelector('#gm-in').onkeydown = (e) => { if (e.key === 'Enter') doPost(); };
    el.querySelector('#gm-ref').onclick = async () => {
      if (app.busy) return;
      if (!st.friends.length) { app.showToast('请先添加好友'); return; }
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext();
        let addedCount = 0;
        for (const f of st.friends.slice(0, 4)) {
          const prof = st.profiles[f.terminalId] || f;
          const res = await app.bridge.request('api:call', { messages: P().buildRefreshMomentPrompt(gCtx, prof), options: { maxTokens: 1024 } });
          const parsed = P().parseAIResponse(res && res.text);
          if (parsed && Array.isArray(parsed.moments)) {
            for (const m of parsed.moments) {
              st.friendsMomentsCache.unshift({ terminalId: f.terminalId, nickname: prof.nickname || prof.realName || f.terminalId, avatar: prof.avatar || f.avatar, content: m.content, time: m.time || '刚刚' });
              addedCount++;
            }
          }
        }
        await app.store.saveAll();
        app.showToast('MOMENTS // 新增 ' + addedCount + ' 条好友动态');
      } catch (err) {
        app.showToast('MOMENTS // ' + ((err && err.message) || '刷新失败'));
      } finally {
        app.busy = false;
        app.rerender();
      }
    };
  }

  function renderMeView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const cs = st.chatSettings;
    const sc = st.syncConfig;
    const sl = st.storyListener || (st.storyListener = { enabled: true, intakeMode: 'confirm', autoAddToChat: true, autoAddToStudio: true, filterDeceased: true, scanDepth: 16, ignoredNames: [], aliveOverrideNames: [], pendingInbox: [], detected: [] });
    const wbName = (app.gardenCtx && app.gardenCtx.worldbookName) || '待写入/自动绑定';
    const ignored = Array.isArray(sl.ignoredNames) ? sl.ignoredNames : [];
    const aliveOv = Array.isArray(sl.aliveOverrideNames) ? sl.aliveOverrideNames : [];
    const isConfirm = sl.intakeMode !== 'auto';

    el.innerHTML = '<div class="gt-card is-dark" data-tag="ME-01"><div style="font-size:11px;font-weight:800">我的花园身份（同步至左下角身份卡）</div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">昵称<input class="ef-dark-in" id="me-nick" value="' + esc(st.userProfile.nickname || '') + '" placeholder="默认使用酒馆用户名"></div>' +
      '<div class="gt-field-box">签名<input class="ef-dark-in" id="me-bio" value="' + esc(st.userProfile.bio || '') + '" placeholder="一句话签名"></div></div>' +
      '<div class="gt-field-box" style="margin-top:6px">头像 URL<input class="ef-dark-in" id="me-av" value="' + esc(st.userProfile.avatarUrl || '') + '" placeholder="留空使用默认头像"></div>' +
      '<button type="button" class="ef-act-btn" id="me-save-p" style="margin-top:7px">✓ 保存身份</button></div>' +
      '<div class="gt-card is-dark" data-tag="LISTEN-02"><div class="gt-toolbar"><span style="font-size:11px;font-weight:800">酒馆角色卡正文监听 & 防误加死人（零 Token）</span>' +
      '<button type="button" class="gt-mini-btn is-accent" id="me-scan-now">↻ 立即扫描</button></div>' +
      '<div class="gt-btn-row" style="margin-top:6px"><span style="font-size:10px;opacity:0.78">入栏模式：</span>' +
      '<button type="button" class="gt-mini-btn' + (isConfirm ? ' is-accent' : '') + '" id="me-sl-m-confirm">待确认收件条（最稳·默认）</button>' +
      '<button type="button" class="gt-mini-btn' + (!isConfirm ? ' is-accent' : '') + '" id="me-sl-m-auto">自动入栏（严滤亡者）</button></div>' +
      '<div class="gt-btn-row" style="margin-top:6px">' +
      '<label style="font-size:10px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="me-sl-on"' + (sl.enabled ? ' checked' : '') + '> 启用监听</label>' +
      '<label style="font-size:10px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="me-sl-dead"' + (sl.filterDeceased !== false ? ' checked' : '') + '> 严滤已故/阵亡</label>' +
      '<label style="font-size:10px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="me-sl-chat"' + (sl.autoAddToChat ? ' checked' : '') + '> 自动入聊天栏</label>' +
      '<label style="font-size:10px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="me-sl-stu"' + (sl.autoAddToStudio ? ' checked' : '') + '> 同步剧场候选</label></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">扫描最近楼层数<input class="ef-dark-in" id="me-sl-depth" type="number" min="4" max="40" value="' + esc(sl.scanDepth || 16) + '"></div>' +
      '<div class="gt-field-box" style="justify-content:flex-end"><button type="button" class="ef-act-btn" id="me-sl-save">✓ 保存监听设置</button></div></div>' +
      (aliveOv.length ? '<div style="margin-top:7px;font-size:10px;opacity:0.78">已确认存活白名单（点击取消）：</div><div class="gt-btn-row" style="margin-top:4px">' + aliveOv.map((nm) => '<button type="button" class="gt-mini-btn" data-sl-unov="' + esc(nm) + '">✓ ' + esc(nm) + ' ×</button>').join('') + '</div>' : '') +
      (ignored.length ? '<div style="margin-top:7px;font-size:10px;opacity:0.78">已忽略人物（点击恢复监听）：</div><div class="gt-btn-row" style="margin-top:4px">' + ignored.map((nm) => '<button type="button" class="gt-mini-btn" data-sl-unig="' + esc(nm) + '">+ 恢复 ' + esc(nm) + '</button>').join('') + '</div>' : '') +
      '</div>' +
      '<div class="gt-card" data-tag="SYNC-03"><div class="gt-toolbar"><span style="font-size:11px;font-weight:800">世界书读取与聊天同步（' + esc(wbName) + '）</span>' +
      '<label style="font-size:10px;font-weight:800;display:flex;align-items:center;gap:4px"><input type="checkbox" id="me-sync-on" ' + (sc.instantSyncEnabled ? 'checked' : '') + '> 即时同步</label></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">世界观书名<input class="ef-dark-in" id="me-wb1" value="' + esc(sc.worldViewBook || '') + '"></div>' +
      '<div class="gt-field-box">角色参考书名<input class="ef-dark-in" id="me-wb2" value="' + esc(sc.charBook || '') + '"></div></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">短消息延迟(秒)<input class="ef-dark-in" id="me-d1" type="number" step="0.5" value="' + esc(cs.shortDelay) + '"></div>' +
      '<div class="gt-field-box">长消息延迟(秒)<input class="ef-dark-in" id="me-d2" type="number" step="1" value="' + esc(cs.longDelay) + '"></div></div>' +
      '<button type="button" class="ef-act-btn" id="me-save-s" style="margin-top:7px">✓ 保存终端配置</button></div>' +
      '<div class="gt-card is-dark" data-tag="DATA-04"><div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn" id="me-exp">导出 JSON 备份</button>' +
      '<label class="gt-mini-btn" style="cursor:pointer">导入备份<input type="file" id="me-imp" accept=".json" style="display:none"></label>' +
      '<button type="button" class="gt-mini-btn is-danger" id="me-clr">清空本聊天数据</button></div></div>';

    el.querySelector('#me-scan-now').onclick = async () => { await L().scanNow(app, { silent: false }); app.rerender(); };
    el.querySelector('#me-sl-m-confirm').onclick = async () => { sl.intakeMode = 'confirm'; await app.store.saveAll(); app.showToast('LISTENER // 已切换为待确认收件条'); app.rerender(); };
    el.querySelector('#me-sl-m-auto').onclick = async () => { sl.intakeMode = 'auto'; await app.store.saveAll(); app.showToast('LISTENER // 已切换为自动入栏（严滤亡者）'); app.rerender(); };
    el.querySelector('#me-sl-save').onclick = async () => {
      sl.enabled = Boolean(el.querySelector('#me-sl-on').checked);
      sl.filterDeceased = Boolean(el.querySelector('#me-sl-dead').checked);
      sl.autoAddToChat = Boolean(el.querySelector('#me-sl-chat').checked);
      sl.autoAddToStudio = Boolean(el.querySelector('#me-sl-stu').checked);
      sl.scanDepth = Math.max(4, Math.min(40, parseInt(el.querySelector('#me-sl-depth').value, 10) || 16));
      await app.store.saveAll();
      app.showToast('LISTENER // 正文监听设置已保存');
      if (sl.enabled) await L().scanNow(app, { silent: true });
      app.rerender();
    };
    el.querySelectorAll('[data-sl-unov]').forEach((b) => {
      b.onclick = async () => {
        L().removeAliveOverride(app.store, b.getAttribute('data-sl-unov'));
        await app.store.saveAll();
        app.rerender();
      };
    });
    el.querySelectorAll('[data-sl-unig]').forEach((b) => {
      b.onclick = async () => {
        L().restoreIgnoredName(app.store, b.getAttribute('data-sl-unig'));
        await app.store.saveAll();
        await L().scanNow(app, { silent: false });
        app.rerender();
      };
    });

    el.querySelector('#me-save-p').onclick = async () => {
      st.userProfile.nickname = el.querySelector('#me-nick').value.trim();
      st.userProfile.bio = el.querySelector('#me-bio').value.trim();
      st.userProfile.avatarUrl = el.querySelector('#me-av').value.trim();
      await app.store.saveAll();
      app.onUserProfileUpdated();
      app.showToast('PROFILE // 身份卡已更新');
    };
    el.querySelector('#me-save-s').onclick = async () => {
      sc.instantSyncEnabled = Boolean(el.querySelector('#me-sync-on').checked);
      sc.worldViewBook = el.querySelector('#me-wb1').value.trim() || '花园巡防官';
      sc.charBook = el.querySelector('#me-wb2').value.trim();
      cs.shortDelay = Math.max(0.2, parseFloat(el.querySelector('#me-d1').value) || 2);
      cs.longDelay = Math.max(0.5, parseFloat(el.querySelector('#me-d2').value) || 20);
      await app.store.saveAll();
      app.gardenCtx = null;
      app.showToast('CONFIG // 同步与延迟配置已保存');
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
        try { await app.store.importBundle(String(fr.result || '')); app.showToast('IMPORT // 备份已恢复'); app.rerender(); }
        catch (err) { app.showToast('IMPORT // ' + ((err && err.message) || '导入失败')); }
      };
      fr.readAsText(f);
    };
    el.querySelector('#me-clr').onclick = async () => {
      await app.store.clearAllData();
      app.showToast('RESET // 已清空本聊天终端数据与世界书同步条目');
      app.rerender();
    };
  }

  window.LPGardenSocial = { renderDiscoverView, renderProfileView, renderMomentsView, renderMeView };
})();
