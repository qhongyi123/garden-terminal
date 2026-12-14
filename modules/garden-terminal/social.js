(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;
  const STU = () => window.LPMomoStudio;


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
      (p.source ? '<span class="gt-badge is-src">' + esc(p.source === 'request' ? '陌生人来信' : p.source) + '</span>' : '') + '</div>' +
      '<div class="gt-row-sub">' + esc(tid) + (p.realName ? ' · 实名: ' + esc(p.realName) : '') + (p.region ? ' · ' + esc(p.region) : '') + (p.birthday ? ' · 🎂 ' + esc(p.birthday) : '') + '</div></div>' +
      '<button type="button" class="gt-mini-btn" id="gp-back">← 返回</button></div>' +
      (p.bio ? '<div style="margin-top:8px;font-size:11px;color:var(--ef-accent)">“' + esc(p.bio) + '”</div>' : '') +
      window.GardenDiscovery.details(p) +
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

    window.GardenContacts.bindProfile(el, app, tid, p);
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

  function renderMomentsView(el, app, view) {
    window.GardenMoments.render(el, app, view, async () => {
      const store=app.store, st=store.getState();
      if (app.busy) return;
      if (!st.friends.length) { app.showToast('请先添加好友'); return; }
      app.busy = true;
      app.rerender();
      try {
        const gCtx = await app.ensureGardenContext();
        let addedCount = 0;
        for (const f of st.friends.slice(0, 4)) {
          if (!app.ready || store !== app.store || st !== store.getState()) return;
          const prof = st.profiles[f.terminalId] || f;
          const res = await app.bridge.request('api:call', { messages: P().buildRefreshMomentPrompt(gCtx, prof), options: { maxTokens: 1024 } });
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
        app.showToast('MOMENTS // 新增 ' + addedCount + ' 条好友动态');
      } catch (err) {
        app.showToast('MOMENTS // ' + ((err && err.message) || '刷新失败'));
      } finally {
        app.busy = false;
        app.rerender();
      }
    });
  }

  function renderMeView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const cs = st.chatSettings;
    const sc = st.syncConfig;
    const wbName = (app.gardenCtx && app.gardenCtx.worldbookName) || '待写入/自动绑定';

    el.innerHTML = '<div class="gt-card is-dark" data-tag="ME-01"><div style="font-size:11px;font-weight:800">我的花园身份（同步至左下角身份卡）</div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">昵称<input class="ef-dark-in" id="me-nick" value="' + esc(st.userProfile.nickname || '') + '" placeholder="默认使用酒馆用户名"></div>' +
      '<div class="gt-field-box">签名<input class="ef-dark-in" id="me-bio" value="' + esc(st.userProfile.bio || '') + '" placeholder="一句话签名"></div></div>' +
      '<div class="gt-field-box" style="margin-top:6px">头像 URL<input class="ef-dark-in" id="me-av" value="' + esc(st.userProfile.avatarUrl || '') + '" placeholder="留空使用默认头像"></div>' +
      '<button type="button" class="ef-act-btn" id="me-save-p" style="margin-top:7px">✓ 保存身份</button></div>' +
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
