(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;


  function isFriend(st, tid) {
    return st.friends.some((f) => f.terminalId === tid);
  }

  function addFriend(st, p) {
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
        '<img class="gt-dossier-av" src="' + esc(curAv) + '" alt="">' +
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
      p.identity || '',
      activeHours ? '活跃时间 ' + activeHours : '活跃时间 全天',
      p.source ? (p.source === 'request' ? '陌生人来信' : p.source) : '',
      p.birthday ? '生日 ' + p.birthday : ''
    ].filter(Boolean);

    el.innerHTML = '<div class="gt-dossier-card" data-tag="DOSSIER">' +
      '<div class="gt-dossier-head">' +
        '<img class="gt-dossier-av" src="' + esc(curAv) + '" alt="">' +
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
          (fullMetaParts.length ? '<span class="gt-dox-tags">' + esc(fullMetaParts.join(' · ')) + '</span>' : '') + '</div>' +
          '<div style="margin-top:8px">' + window.GardenDiscovery.details(Object.assign({}, p, { activeHours: activeHours || '全天活跃（可下方自定义）' })) + '</div>' +
          '<div class="gt-avatar-strip"><span>头像差分</span>' +
          avs.map((src, i) => '<img class="gt-av-opt' + (src === curAv ? ' is-cur' : '') + '" src="' + esc(src) + '" data-gp-av="' + i + '" alt="">').join('') +
          '<button type="button" class="gt-mini-btn" id="gp-add-av">+ 新增</button></div>' +
          '<div class="gt-field-grid"><div class="gt-field-box">别名（空格分隔，便于搜索）<input id="gp-aliases" value="' + esc((p.aliases || []).join(' ')) + '" placeholder="如: 小风 温室组长"></div>' +
          '<div class="gt-field-box">生日 / 纪念日<input id="gp-bday" value="' + esc(p.birthday || '') + '" placeholder="如: 05/12"></div></div>' +
          '<div class="gt-dossier-actions">' +
          '<button type="button" class="gt-mini-btn" id="gp-save-meta">保存档案</button>' +
          '<button type="button" class="gt-mini-btn" id="gp-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '补全中…' : 'AI 补全档案') + '</button>' +
          (added ? '<button type="button" class="gt-mini-btn is-danger is-spacer" id="gp-rm">删除好友</button>' : '') + '</div>' +
          (related.length ? '<div class="gt-related-box"><span>其他可互动人物</span><div class="gt-btn-row">' + related.map((r) => '<button type="button" class="gt-mini-btn" data-gp-jump="' + esc(r.terminalId) + '">' + esc(r.nickname || r.realName || '好友') + '</button>').join('') + '</div></div>' : '') +
        '</div>' +
        '<div id="gp-rel-slot"></div>' +
      '</div>';

    window.GardenContacts.bindProfile(el, app, tid, p);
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
    if (addB) addB.onclick = async () => { addFriend(st, p); await app.store.saveAll(); app.showToast('已加为好友'); app.rerender(); };
    const rmB = el.querySelector('#gp-rm');
    if (rmB) rmB.onclick = async () => { st.friends = st.friends.filter((f) => f.terminalId !== tid); await app.store.saveAll(); app.showToast('已移除好友'); app.rerender(); };
    const chatB = el.querySelector('#gp-chat');
    if (chatB) chatB.onclick = () => { app.openTab('contacts'); app.openSubView('chat:' + tid); };
    el.querySelector('#gp-save-meta').onclick = async () => {
      p.aliases = el.querySelector('#gp-aliases').value.trim().split(/[\s,，]+/).filter(Boolean);
      p.birthday = el.querySelector('#gp-bday').value.trim();
      await app.store.saveAll();
      app.showToast('备注与别名已保存');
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
        app.showToast('已新增差分头像');
        app.rerender();
      } catch (err) { app.showToast(err.message || '头像读取失败'); }
    };
    el.querySelectorAll('[data-gp-jump]').forEach((b) => { b.onclick = () => app.openSubView('profile:' + b.getAttribute('data-gp-jump')); });
    el.querySelector('#gp-ref').onclick = async () => {
      if (app.busy) return;
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext(true, { terminalPart: 'discovery' });
        const pOpts = P().buildApiOptions ? P().buildApiOptions(gCtx, { maxTokens: 2048 }) : { maxTokens: 2048 };
        const res = await app.bridge.request('api:call', { messages: P().buildProfilePrompt(gCtx, tid, p.nickname || p.realName), options: pOpts });
        const parsed = P().parseAIResponse(res && res.text);
        if (parsed) {
          st.profiles[tid] = Object.assign({}, p, parsed, { terminalId: tid, avatar: p.avatar || S().generateAvatar(parsed.nickname || tid) });
          await app.store.saveAll();
          app.showToast('档案已更新');
        }
      } catch (err) {
        app.showToast((err && err.message) || '档案刷新失败');
      } finally {
        app.busy = false;
        app.rerender();
      }
    };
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

  window.LPGardenSocial = { renderDiscoverView, renderProfileView, renderMomentsView, renderMeView };
})();
