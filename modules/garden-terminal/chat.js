(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;

  const chatUi = {
    showFilter: false,
    avatarPickTid: null,
    chatStickerOpen: false,
    packEditor: null,
    photoDraft: null,
    searchOpen: false,
    searchQuery: '',
    ctxPopoverOpen: false,
    lastError: null
  };

  function getChatContextConfig(st) {
    if (!st.chatContextConfig || typeof st.chatContextConfig !== 'object') {
      st.chatContextConfig = { includeRecentFloors: false, recentFloorsCount: 5 };
    }
    st.chatContextConfig.includeRecentFloors = Boolean(st.chatContextConfig.includeRecentFloors);
    const n = parseInt(st.chatContextConfig.recentFloorsCount, 10);
    st.chatContextConfig.recentFloorsCount = Number.isFinite(n) ? Math.max(1, Math.min(30, n)) : 5;
    return st.chatContextConfig;
  }

  function renderCtxPopoverHtml(st, prefix) {
    if (!chatUi.ctxPopoverOpen) return '';
    const cfg = getChatContextConfig(st);
    return '<div class="gt-ctx-pop" id="' + prefix + '-ctx-pop">' +
      '<div class="gt-ctx-pop-row">' +
      '<label class="gt-ctx-pop-lbl"><input type="checkbox" id="' + prefix + '-ctx-en"' + (cfg.includeRecentFloors ? ' checked' : '') + '> 附带最近剧情楼层</label>' +
      '<label class="gt-ctx-pop-num">最近 <input type="number" id="' + prefix + '-ctx-num" min="1" max="30" value="' + cfg.recentFloorsCount + '"> 楼</label>' +
      '</div>' +
      '<div class="gt-ctx-pop-hint">开启后，最近楼层将插入在人物提示词之后、系统提示词之前。</div>' +
      '</div>';
  }

  function bindCtxPopover(el, app, st, prefix) {
    const gearBtn = el.querySelector('#' + prefix + '-ctx-gear');
    if (gearBtn) {
      gearBtn.onclick = () => {
        chatUi.ctxPopoverOpen = !chatUi.ctxPopoverOpen;
        app.rerender();
      };
    }
    const enEl = el.querySelector('#' + prefix + '-ctx-en');
    const numEl = el.querySelector('#' + prefix + '-ctx-num');
    const cfg = getChatContextConfig(st);
    if (enEl) {
      enEl.onchange = async () => {
        cfg.includeRecentFloors = Boolean(enEl.checked);
        await app.store.saveAll().catch(() => {});
        app.rerender();
      };
    }
    if (numEl) {
      numEl.onchange = async () => {
        const v = parseInt(numEl.value, 10);
        cfg.recentFloorsCount = Number.isFinite(v) ? Math.max(1, Math.min(30, v)) : 5;
        numEl.value = String(cfg.recentFloorsCount);
        await app.store.saveAll().catch(() => {});
      };
    }
  }

  const SOURCE_LABELS = {
    mvu: 'MVU',
    story: '正文',
    'story+wb': '正文·世界书',
    card: '角色卡',
    custom: '自定义',
    group: '群聊'
  };

  function downloadText(filename, text) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (_) {}
  }

  async function renderContactsView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    const cf = st.contactFilter || (st.contactFilter = { query: '', source: 'all', sortBy: 'default', sortAsc: true });
    if (cf.source === 'story') cf.source = 'all';
    const pinnedSet = new Set(st.pinnedContacts);
    const pinnedGSet = new Set(st.pinnedGroups);
    const items = [];
    for (const g of st.groups) {
      const msgs = await app.store.loadGroupChat(g.groupId);
      const last = msgs.length ? ((msgs[msgs.length - 1].sender === 'user' ? '我' : msgs[msgs.length - 1].senderLabel) + ': ' + (M().isImageContent(msgs[msgs.length - 1].content) ? '[图片]' : msgs[msgs.length - 1].content)) : (g.members.length + ' 位成员');
      items.push({ kind: 'group', id: g.groupId, name: g.groupName, avatar: g.avatar || S().generateAvatar(g.groupName), avatars: [g.avatar || S().generateAvatar(g.groupName)], sub: last, pinned: pinnedGSet.has(g.groupId), tag: 'GRP', source: 'group', searchText: (g.groupName + ' ' + g.groupId).toLowerCase() });
    }
    for (const f of st.friends) {
      const prof = st.profiles[f.terminalId] || f;
      const msgs = await app.store.loadChat(f.terminalId);
      const lastMsg = msgs.length ? msgs[msgs.length - 1] : null;
      const last = lastMsg ? (M().isImageContent(lastMsg.content) ? '[图片/贴图]' : lastMsg.content) : (prof.bio || prof.excerpt || prof.identity || f.terminalId);
      const avs = [];
      const src = prof.source || f.source || (prof.fromWorldBook ? 'story+wb' : 'manual');
      const aliases = Array.isArray(prof.aliases) ? prof.aliases.join(' ') : '';
      items.push({
        kind: 'contact', id: f.terminalId,
        name: prof.nickname || prof.realName || f.terminalId,
        avatar: '', avatars: avs,
        sub: last, pinned: pinnedSet.has(f.terminalId),
        tag: prof.identity || 'NODE', source: src,
        vitalStatus: prof.vitalStatus || f.vitalStatus || 'alive',
        vitalReason: prof.vitalReason || f.vitalReason || '',
        searchText: [prof.nickname, prof.realName, f.terminalId, prof.identity, prof.region, aliases, SOURCE_LABELS[src] || ''].filter(Boolean).join(' ').toLowerCase()
      });
    }

    const q = String(cf.query || '').trim().toLowerCase();
    const filtered = items.filter((it) => {
      if (cf.source === 'group' && it.kind !== 'group') return false;
      if (cf.source === 'custom' && it.source !== 'custom') return false;
      if (cf.source === 'contact' && it.kind !== 'contact') return false;
      if (q && !it.searchText.includes(q)) return false;
      return true;
    });
    filtered.sort((a, b) => {
      if (a.pinned !== b.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      let cmp = 0;
      if (cf.sortBy === 'name') cmp = a.name.localeCompare(b.name, 'zh-CN');
      else if (cf.sortBy === 'source') cmp = (a.source || '').localeCompare(b.source || '');
      return cf.sortAsc ? cmp : -cmp;
    });

    const searchBar =
      '<div class="gt-search-bar">' +
      '<input class="ef-dark-in" id="gt-contact-search" value="' + esc(cf.query || '') + '" placeholder="搜索好友、群聊、别名或 ID">' +
      '<button type="button" class="gt-mini-btn' + (chatUi.showFilter ? ' is-accent' : '') + '" id="gt-flt-btn">筛选</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-sort-dir" title="切换升降序">' + (cf.sortAsc ? '↑' : '↓') + '</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-new-grp">+ 建群</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-edit-toggle">' + (app.editMode ? '完成' : '管理') + '</button></div>';

    const filterPop = chatUi.showFilter ? (
      '<div class="gt-filter-pop">' +
      '<div class="gt-btn-row"><span style="font-size:10px;opacity:0.75">来源：</span>' +
      [['all', '全部'], ['contact', '私聊好友'], ['group', '群聊'], ['custom', '自定义']].map(([k, lbl]) =>
        '<button type="button" class="gt-mini-btn' + (cf.source === k ? ' is-accent' : '') + '" data-flt-src="' + k + '">' + lbl + '</button>'
      ).join('') + '</div>' +
      '<div class="gt-btn-row" style="margin-top:5px"><span style="font-size:10px;opacity:0.75">排序：</span>' +
      [['default', '默认'], ['name', '名字'], ['source', '来源']].map(([k, lbl]) =>
        '<button type="button" class="gt-mini-btn' + (cf.sortBy === k ? ' is-accent' : '') + '" data-flt-sort="' + k + '">' + lbl + '</button>'
      ).join('') + '</div></div>'
    ) : '';

    const listHtml = filtered.length ? filtered.map((it, idx) => {
      const showAvStrip = it.kind === 'contact' && chatUi.avatarPickTid === it.id;
      const isDead = it.vitalStatus === 'deceased';
      const srcBadge = SOURCE_LABELS[it.source] ? '<span class="gt-badge is-src">' + esc(SOURCE_LABELS[it.source]) + '</span>' : '';
      const deadBadge = isDead ? '<span class="gt-badge is-dead" title="' + esc(it.vitalReason || '已故/失联') + '">† 已故/失联</span>' : '';
      return '<div class="gt-card gt-row-wrap' + (isDead ? ' is-deceased' : '') + '" data-tag="' + (it.kind === 'group' ? 'GRP-' : 'COM-') + String(idx + 1).padStart(2, '0') + '">' +
        '<div class="gt-row" data-kind="' + it.kind + '" data-id="' + esc(it.id) + '">' +
        '<div class="gt-row-main"><div class="gt-row-title">' + esc(it.name) +
        (it.pinned ? '<span class="gt-badge is-pin">置顶</span>' : '') +
        deadBadge + srcBadge + '<span class="gt-badge">' + esc(it.tag) + '</span></div>' +
        '<div class="gt-row-sub">' + esc(it.sub) + '</div></div>' +
        (app.editMode
          ? '<div class="gt-btn-row">' +
            (isDead ? '<button type="button" class="gt-mini-btn is-accent" data-revive="' + esc(it.name) + '">确认存活</button>' : '') +
            '<button type="button" class="gt-mini-btn" data-pin="' + it.kind + ':' + esc(it.id) + '">' + (it.pinned ? '取消置顶' : '置顶') + '</button>' +
            '<button type="button" class="gt-mini-btn is-danger" data-del="' + it.kind + ':' + esc(it.id) + '">删除</button></div>'
          : '') +
        '</div>' +
        (showAvStrip ? ('<div class="gt-avatar-strip">' +
          it.avatars.map((src, ai) => '<img class="gt-av-opt' + (src === it.avatar ? ' is-cur' : '') + '" src="' + esc(src) + '" data-setav="' + esc(it.id) + ':' + ai + '" alt="">').join('') +
          '<button type="button" class="gt-mini-btn" data-addav="' + esc(it.id) + '">+ 差分</button></div>') : '') +
        '</div>';
    }).join('') : (items.length
      ? '<div class="gt-empty">没有匹配的好友或群聊，请调整搜索或筛选条件。</div>'
      : '<div class="gt-empty">还没有好友，去「发现」添加第一位好友吧。<br><button type="button" class="gt-mini-btn is-accent" id="gt-go-discover">前往发现 →</button></div>');

    el.innerHTML = searchBar + filterPop + listHtml;
    bindContactsEvents(el, app, st, cf);
  }

  function bindContactsEvents(el, app, st, cf) {
    el.querySelectorAll('[data-revive]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const nm = b.getAttribute('data-revive');
        L().confirmAliveAndAdd(app.store, nm);
        await app.store.saveAll();
        app.showToast('LISTENER // 已确认存活并加入免误杀白名单：' + nm);
        app.rerender();
      };
    });
    const discover = el.querySelector('#gt-go-discover');
    if (discover) discover.onclick = () => app.openTab('discover');
    const srchIn = el.querySelector('#gt-contact-search');
    if (srchIn) srchIn.oninput = () => { cf.query = srchIn.value; app.rerender(); const n = el.querySelector('#gt-contact-search'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
    el.querySelector('#gt-flt-btn').onclick = () => { chatUi.showFilter = !chatUi.showFilter; app.rerender(); };
    el.querySelector('#gt-sort-dir').onclick = () => { cf.sortAsc = !cf.sortAsc; app.rerender(); };
    el.querySelector('#gt-new-grp').onclick = () => app.openSubView('create-group');
    el.querySelector('#gt-edit-toggle').onclick = () => { app.editMode = !app.editMode; app.rerender(); };
    el.querySelectorAll('[data-flt-src]').forEach((b) => { b.onclick = () => { cf.source = b.getAttribute('data-flt-src'); app.rerender(); }; });
    el.querySelectorAll('[data-flt-sort]').forEach((b) => { b.onclick = () => { cf.sortBy = b.getAttribute('data-flt-sort'); app.rerender(); }; });

    el.querySelectorAll('[data-avpick]').forEach((box) => {
      box.onclick = (e) => {
        const tid = box.getAttribute('data-avpick');
        if (!tid) return;
        e.stopPropagation();
        chatUi.avatarPickTid = chatUi.avatarPickTid === tid ? null : tid;
        app.rerender();
      };
    });
    el.querySelectorAll('[data-setav]').forEach((img) => {
      img.onclick = async (e) => {
        e.stopPropagation();
        const [tid, idxStr] = img.getAttribute('data-setav').split(':');
        const prof = st.profiles[tid];
        if (prof) {
          S().setContactAvatarIndex(prof, Number(idxStr));
          const fr = st.friends.find((f) => f.terminalId === tid);
          if (fr) fr.avatar = prof.avatar;
          const sc = (st.momoSelectList || []).find((x) => x.id === tid);
          if (sc) sc.avatar = prof.avatar;
          await app.store.saveAll();
          app.rerender();
        }
      };
    });
    el.querySelectorAll('[data-addav]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const tid = b.getAttribute('data-addav');
        const prof = st.profiles[tid];
        if (!prof) return;
        try {
          const src = await M().pickLocalImage({ maxSize: 192 });
          if (!src) return;
          prof.avatars = S().getContactAvatars(prof);
          prof.avatars.push(src);
          S().setContactAvatarIndex(prof, prof.avatars.length - 1);
          const fr = st.friends.find((f) => f.terminalId === tid);
          if (fr) fr.avatar = prof.avatar;
          await app.store.saveAll();
          app.showToast('AVATAR // 已添加差分头像');
          app.rerender();
        } catch (err) { app.showToast(err.message || '头像添加失败'); }
      };
    });
    el.querySelectorAll('.gt-row[data-id]').forEach((row) => {
      row.onclick = (e) => {
        if (app.editMode || e.target.closest('button') || e.target.closest('[data-avpick]')) return;
        const kind = row.getAttribute('data-kind');
        const id = row.getAttribute('data-id');
        app.openSubView(kind === 'group' ? ('group:' + id) : ('chat:' + id));
      };
    });

    el.querySelectorAll('[data-pin]').forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const [kind, id] = btn.getAttribute('data-pin').split(':');
        const arr = kind === 'group' ? st.pinnedGroups : st.pinnedContacts;
        const i = arr.indexOf(id);
        if (i >= 0) arr.splice(i, 1); else arr.push(id);
        await app.store.saveAll();
        app.rerender();
      };
    });

    el.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const [kind, id] = btn.getAttribute('data-del').split(':');
        if (kind === 'group') {
          const grp = st.groups.find((g) => g.groupId === id);
          st.groups = st.groups.filter((g) => g.groupId !== id);
          st.pinnedGroups = st.pinnedGroups.filter((g) => g !== id);
          await app.store.removeGroupStorage(id);
          if (grp) {
            try { await app.bridge.request('worldbook:deleteGardenChat', { terminalId: id, contactName: grp.groupName, chatId: app.store.getRawChatId(), isGroup: true }); } catch (_) {}
          }
        } else {
          const prof = st.profiles[id] || st.friends.find((f) => f.terminalId === id);
          const cname = (prof && (prof.nickname || prof.realName)) || id;
          st.friends = st.friends.filter((f) => f.terminalId !== id);
          st.pinnedContacts = st.pinnedContacts.filter((c) => c !== id);
          await app.store.removeChatStorage(id);
          try { await app.bridge.request('worldbook:deleteGardenChat', { terminalId: id, contactName: cname, chatId: app.store.getRawChatId() }); } catch (_) {}
        }
        await app.store.saveAll();
        app.showToast('已从联络列表移除');
        app.rerender();
      };
    });
  }

  const CHAT_SVG = {
    smile: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 4 4 3.5-3.5L21 17"/><circle cx="9" cy="9" r="1.3"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    compress: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    sidebar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><polyline points="13 9 16 12 13 15"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    spin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>'
  };

  function renderCreateGroupView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    el.innerHTML = '<div class="gt-panel-card"><div class="gt-card-head"><h3>发起群聊</h3><button type="button" class="gt-mini-btn" id="cg-back">← 返回</button></div>' +
      '<div class="gt-field-box">群聊名称<input id="cg-name" placeholder="输入群聊名称..."></div>' +
      '<div style="font-size:12px;color:var(--ink-soft);margin:12px 0 6px;font-weight:600">勾选群成员（至少 1 位好友）：</div>' +
      '<div style="display:flex;flex-direction:column;gap:7px;max-height:190px;overflow-y:auto;padding:4px 0">' +
      (st.friends.length ? st.friends.map((f) => '<label class="gt-toggle-lbl"><input type="checkbox" class="cg-mem" value="' + esc(f.terminalId) + '"> ' + esc(f.nickname || f.realName || f.terminalId) + '</label>').join('') : '<div class="gt-empty">请先在「发现」添加好友</div>') +
      '</div><div class="gt-me-foot"><button type="button" class="ef-act-btn" id="cg-ok">创建群聊</button></div></div>';
    el.querySelector('#cg-back').onclick = () => app.openSubView(null);
    el.querySelector('#cg-ok').onclick = async () => {
      const name = el.querySelector('#cg-name').value.trim();
      const members = Array.from(el.querySelectorAll('.cg-mem:checked')).map((c) => c.value);
      if (!name || !members.length) { app.showToast('请填写群名并至少选择 1 位好友'); return; }
      const gid = 'GRP-' + Date.now().toString(36).toUpperCase();
      st.groups.push({ groupId: gid, groupName: name, members, avatar: S().generateAvatar(name), createdAt: new Date().toISOString() });
      await app.store.saveAll();
      app.showToast('群聊已创建');
      app.openSubView('group:' + gid);
    };
  }

  function renderSyncMetaHtml(st, key) {
    const p = st && st.desk && st.desk.prefs && st.desk.prefs[key];
    if (!p || !p.lastSyncedAt) return '<div class="gc-sync-meta">世界书归档：尚未归档</div>';
    const t = new Date(p.lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    return '<div class="gc-sync-meta">世界书归档：' + (p.lastSyncOk ? ('已同步 ' + t + '（' + (p.lastSyncCount || 0) + '条）') : '上次同步未就绪') + '</div>';
  }

  function renderErrorBarHtml(key) {
    if (!chatUi.lastError || chatUi.lastError.key !== key) return '';
    return '<div class="gc-err-bar"><span>' + S().esc(chatUi.lastError.message) + '</span>' +
      '<div style="display:flex;gap:6px;flex-shrink:0">' +
      '<button type="button" class="gt-mini-btn is-accent" id="gc-err-retry">重试</button>' +
      '<button type="button" class="gt-mini-btn" id="gc-err-dismiss">×</button></div></div>';
  }

  function renderChatSearchBarHtml() {
    if (!chatUi.searchOpen) return '';
    return '<div class="gc-chat-search"><input id="gc-chat-q" placeholder="搜索本会话历史消息或图片内容…" value="' + S().esc(chatUi.searchQuery) + '">' +
      '<button type="button" class="gt-mini-btn" id="gc-chat-q-clr">关闭</button></div>';
  }

  function matchesSearch(m, q) {
    if (!q) return true;
    const text = (S().formatMediaText(m) + ' ' + String(m.senderLabel || '')).toLowerCase();
    return text.includes(q);
  }

  function getUserAvatar(st, app) {
    const up = st && st.userProfile;
    if (up && up.avatarUrl) return up.avatarUrl;
    if (app && app.gardenCtx && app.gardenCtx.userAvatarUrl) return app.gardenCtx.userAvatarUrl;
    if (app && app.snapshot && app.snapshot.persona && app.snapshot.persona.avatarUrl) return app.snapshot.persona.avatarUrl;
    const uname = (up && up.nickname) || (app && app.snapshot && app.snapshot.userName) || '我';
    return S().generateAvatar(uname);
  }

  function renderChatBubbleHtml(m, idx, isGroup, peerAv, userAv) {
    const esc = S().esc;
    const isUser = m.sender === 'user';
    const isImg = M().isImageContent(m.content);
    const meta = m && m.media;
    const tip = meta && (meta.caption || meta.meaning)
      ? ('内容：' + (meta.caption || '无') + '｜含义：' + (meta.meaning || '无'))
      : '';
    const bubbleHtml = '<div class="gt-msg-line"><div class="gt-bubble' + (isImg ? ' is-img' : '') + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' +
      (isImg
        ? ('<img class="mt-img-msg" src="' + esc(m.content) + '" alt="' + esc(tip || '图片') + '">' +
          (meta && meta.caption ? '<div class="gt-media-cap">' + esc(meta.caption) + (meta.meaning ? ' · ' + esc(meta.meaning) : '') + '</div>' : ''))
        : S().formatRichText(m.content)) +
      '</div><span class="gt-msg-acts">' +
      '<button type="button" class="mt-act" data-keep="' + idx + '" title="收藏消息">☆</button>' +
      (!isImg ? '<button type="button" class="mt-act" data-cm-edit="' + idx + '" title="编辑消息">✎</button>' : '') +
      '<button type="button" class="mt-act is-del" data-cm-del="' + idx + '" title="删除消息">×</button></span></div>';
    const colHtml = '<div class="gt-msg-col">' +
      (isGroup && !isUser ? '<div class="gt-msg-who">' + esc(m.senderLabel || m.sender) + '</div>' : '') +
      bubbleHtml + '</div>';
    return '<div class="gt-msg ' + (isUser ? 'is-user' : 'is-peer') + '"><div class="gt-msg-row">' +
      colHtml +
      '</div></div>';
  }

  function renderPackEditorHtml() {
    const ed = chatUi.packEditor;
    if (!ed) return '';
    const esc = S().esc;
    return '<div class="gc-media-form" id="gc-pack-form">' +
      '<div class="gc-media-form-top"><img src="' + esc(ed.src) + '" alt="">' +
      '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">' +
      '<input id="gc-pk-cap" maxlength="80" placeholder="图片内容（必填：画面里有什么）" value="' + esc(ed.caption) + '">' +
      '<input id="gc-pk-mean" maxlength="80" placeholder="图片含义（必填：想表达什么意思）" value="' + esc(ed.meaning) + '">' +
      '</div></div>' +
      '<div class="gc-media-form-acts"><button type="button" class="gt-mini-btn" id="gc-pk-cancel">取消</button>' +
      '<button type="button" class="gt-mini-btn is-accent" id="gc-pk-save">保存表情信息</button></div></div>';
  }

  function renderPhotoDraftHtml() {
    const pd = chatUi.photoDraft;
    if (!pd) return '';
    const esc = S().esc;
    return '<div class="gc-media-form" id="gc-photo-form">' +
      '<div class="gc-media-form-top"><img src="' + esc(pd.src) + '" alt="">' +
      '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">' +
      '<input id="gc-ph-cap" maxlength="80" placeholder="图片内容（必填：画面里有什么）" value="' + esc(pd.caption) + '">' +
      '<input id="gc-ph-mean" maxlength="80" placeholder="图片含义（必填：发这张图想表达什么）" value="' + esc(pd.meaning) + '">' +
      '</div></div>' +
      '<div class="gc-media-form-acts"><button type="button" class="gt-mini-btn" id="gc-ph-cancel">取消</button>' +
      '<button type="button" class="gt-mini-btn is-accent" id="gc-ph-send">发送图片</button></div></div>';
  }

  function renderChatStickerPop(st) {
    if (!chatUi.chatStickerOpen) return '';
    const esc = S().esc;
    return '<div class="mt-sticker-pop is-chat">' +
      renderPackEditorHtml() +
      '<div class="mt-stk-grid">' +
      st.desk.packs.map((raw, i) => {
        const item = S().normalizePackItem(raw);
        if (!item) return '';
        const ok = S().hasCompleteMediaMeta(item);
        const title = ok ? ('内容：' + item.caption + '｜含义：' + item.meaning) : '未填写内容与含义（点击补全后才可发送）';
        return '<div class="gc-pack"><button type="button" class="mt-stk-btn" data-pack-idx="' + i + '" title="' + esc(title) + '"><img src="' + esc(item.src) + '" alt="">' +
          (ok ? '' : '<span class="gc-pack-miss">需补全</span>') + '</button>' +
          '<button type="button" data-edit-pack="' + i + '" title="编辑内容与含义">✎</button>' +
          '<button type="button" data-drop-pack="' + i + '" title="移除表情">×</button></div>';
      }).join('') +
      M().BUILTIN_STICKERS.map((stk, i) =>
        '<button type="button" class="mt-stk-btn" data-builtin-stk="' + i + '" title="' + esc(stk.caption + '｜' + stk.meaning) + '"><img src="' + esc(stk.src) + '" alt=""></button>'
      ).join('') +
      '</div><div class="mt-stk-tabs"><span style="font-size:10px;opacity:0.75">表情库（需含内容与含义方可发送）</span><button type="button" class="gt-mini-btn" data-pack-add>＋ 导入表情</button><button type="button" class="gt-mini-btn" id="chat-stk-close">×</button></div></div>';
  }

  function bindMediaControls(el, app, st, onSendMedia) {
    const add = el.querySelector('[data-pack-add]');
    if (add) {
      add.onclick = async () => {
        try {
          const src = await M().pickLocalImage({ maxSize: 210 });
          if (!src || app.store.getState() !== st) return;
          if (!M().isImageContent(src)) throw new Error('请选择 PNG、JPG、WebP 或 GIF 图片');
          chatUi.packEditor = { mode: 'add', src, caption: '', meaning: '' };
          app.rerender();
        } catch (err) { app.showToast(err.message || '图片读取失败'); }
      };
    }
    el.querySelectorAll('[data-edit-pack]').forEach((b) => {
      b.onclick = (ev) => {
        ev.stopPropagation();
        const idx = Number(b.getAttribute('data-edit-pack'));
        const item = S().normalizePackItem(st.desk.packs[idx]);
        if (!item) return;
        chatUi.packEditor = { mode: 'edit', index: idx, src: item.src, caption: item.caption, meaning: item.meaning };
        app.rerender();
      };
    });
    const pkCancel = el.querySelector('#gc-pk-cancel');
    if (pkCancel) pkCancel.onclick = () => { chatUi.packEditor = null; app.rerender(); };
    const pkSave = el.querySelector('#gc-pk-save');
    if (pkSave) {
      pkSave.onclick = async () => {
        const cap = (el.querySelector('#gc-pk-cap') || {}).value?.trim() || '';
        const mean = (el.querySelector('#gc-pk-mean') || {}).value?.trim() || '';
        if (!cap || !mean) { app.showToast('请同时填写「图片内容」与「图片含义」'); return; }
        const ed = chatUi.packEditor;
        if (!ed) return;
        const nextItem = { src: ed.src, caption: cap, meaning: mean };
        if (ed.mode === 'edit' && ed.index >= 0 && ed.index < st.desk.packs.length) {
          st.desk.packs[ed.index] = nextItem;
        } else {
          st.desk.packs.unshift(nextItem);
        }
        try {
          await app.store.saveDesk();
          chatUi.packEditor = null;
          app.showToast('表情已保存，可点击发送');
          app.rerender();
        } catch (err) {
          if (ed.mode === 'add') st.desk.packs.shift();
          app.showToast(err.message || '表情保存失败');
        }
      };
    }
    el.querySelectorAll('[data-pack-idx]').forEach((b) => {
      b.onclick = async () => {
        const idx = Number(b.getAttribute('data-pack-idx'));
        const item = S().normalizePackItem(st.desk.packs[idx]);
        if (!item) return;
        if (!S().hasCompleteMediaMeta(item)) {
          chatUi.packEditor = { mode: 'edit', index: idx, src: item.src, caption: item.caption, meaning: item.meaning };
          app.showToast('发送前请先填写该表情的「图片内容」与「图片含义」');
          app.rerender();
          return;
        }
        chatUi.chatStickerOpen = false;
        chatUi.packEditor = null;
        await onSendMedia(item.src, { kind: 'sticker', caption: item.caption, meaning: item.meaning });
      };
    });
    el.querySelectorAll('[data-builtin-stk]').forEach((b) => {
      b.onclick = async () => {
        const stk = M().BUILTIN_STICKERS[Number(b.getAttribute('data-builtin-stk'))];
        if (!stk) return;
        chatUi.chatStickerOpen = false;
        chatUi.packEditor = null;
        await onSendMedia(stk.src, { kind: 'sticker', caption: stk.caption, meaning: stk.meaning });
      };
    });
    const phCancel = el.querySelector('#gc-ph-cancel');
    if (phCancel) phCancel.onclick = () => { chatUi.photoDraft = null; app.rerender(); };
    const phSend = el.querySelector('#gc-ph-send');
    if (phSend) {
      phSend.onclick = async () => {
        const cap = (el.querySelector('#gc-ph-cap') || {}).value?.trim() || '';
        const mean = (el.querySelector('#gc-ph-mean') || {}).value?.trim() || '';
        if (!cap || !mean) { app.showToast('请同时填写「图片内容」与「图片含义」'); return; }
        const pd = chatUi.photoDraft;
        if (!pd) return;
        chatUi.photoDraft = null;
        await onSendMedia(pd.src, { kind: 'image', caption: cap, meaning: mean });
      };
    }
  }

  // 在首次异步读取前锁定发送，覆盖按钮、回车、图片、重试和重新生成。
  function guardSend(app, store, send) {
    return async (...args) => {
      if (app.busy || app.store !== store || app.ready === false) return;
      app.busy = true;
      try {
        await send(...args);
      } finally {
        app.busy = false;
        app.rerender({ afterSend: true });
      }
    };
  }

  async function renderPrivateChat(el, app, tid) {
    const store = app.store;
    const st = store.getState();
    const esc = S().esc;
    const chatKey = 'chat:' + tid;
    const prof = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid) || { terminalId: tid, nickname: tid };
    const cname = prof.nickname || prof.realName || tid;
    const cav = S().getActiveAvatar(prof);
    const uav = getUserAvatar(st, app);
    const isFull = Boolean(window.GardenContacts && window.GardenContacts.isChatFull && window.GardenContacts.isChatFull(app));
    const msgs = await app.store.loadChat(tid);
    const q = chatUi.searchOpen ? chatUi.searchQuery.trim().toLowerCase() : '';
    const shownMsgs = msgs.map((m, i) => ({ m, i })).filter(({ m }) => matchesSearch(m, q));

    const deadBanner = prof.vitalStatus === 'deceased'
      ? '<div class="gt-dead-notice"><span>† 该联系人已在最新剧情中判定失联/已故（' + esc(prof.vitalReason || '已故') + '）· 历史记录已保留</span><button type="button" class="gt-mini-btn is-accent" id="pc-revive">确认存活</button></div>'
      : '';

    const prefForHdr = st.desk && st.desk.prefs ? st.desk.prefs[chatKey] : null;
    const isCharGenLoading = Boolean(prof.charGenStatus === 'loading' || (app.isCharacterProfileLoading && app.isCharacterProfileLoading(tid)));
    const isCharGenError = Boolean(!isCharGenLoading && !prof.characterProfile && prof.charGenStatus === 'error');
    const isCharGenMasked = isCharGenLoading || isCharGenError;
    const charGenMaskHtml = isCharGenLoading
      ? '<div class="gt-chat-mask" role="status"><div class="gt-chat-mask-card">' + CHAT_SVG.spin + '<strong>正在生成该人物档案</strong><small>正在完善完整人物设定并同步变量，请稍候…</small></div></div>'
      : (isCharGenError
        ? '<div class="gt-chat-mask" role="alert"><div class="gt-chat-mask-card"><strong>人物档案生成失败，请重试</strong><div class="gt-chat-mask-acts"><button type="button" class="ef-act-btn" id="pc-chargen-retry">重新生成</button><button type="button" class="gt-mini-btn" id="pc-chargen-skip">跳过直接聊天</button></div></div></div>'
        : '');

    el.innerHTML = '<div class="gt-chat-wrap">' +
      '<div class="gt-chat-hdr"><div class="gc-hdr-who"><button type="button" class="gt-mini-btn gc-back-btn" id="pc-back" aria-label="返回联络">' + CHAT_SVG.back + '</button>' +
      '<div style="min-width:0">' +
      '<div class="gt-chat-hdr-name">' + esc(cname) + '</div>' +
      '<div class="gt-chat-hdr-sub">' + esc(S().formatIpAndFlower(prof, prefForHdr)) + '</div></div></div>' +
      '<div class="gt-btn-row">' +
      (isFull ? '<button type="button" class="gt-mini-btn" id="pc-sidebar" title="展开侧边栏">' + CHAT_SVG.sidebar + ' 展开侧边栏</button>' : '') +
      '<button type="button" class="gt-mini-btn" id="pc-full" title="' + (isFull ? '退出全屏' : '全屏聊天') + '">' + (isFull ? CHAT_SVG.compress : CHAT_SVG.expand) + '</button>' +
      '<details class="gc-more-pop"><summary class="gt-mini-btn" aria-label="更多会话操作" title="更多操作">' + CHAT_SVG.more + '</summary>' +
      '<div class="gc-more-list">' +
      '<button type="button" class="gc-more-item" id="pc-prof">人物档案</button>' +
      '<button type="button" class="gc-more-item" id="pc-srch">搜索聊天记录</button>' +
      '<hr class="gc-more-sep">' +
      renderSyncMetaHtml(st, chatKey) +
      '<button type="button" class="gc-more-item" id="pc-regen">重生成最新回复</button>' +
      '<button type="button" class="gc-more-item" id="pc-sync">立即归档至世界书</button>' +
      '<button type="button" class="gc-more-item" id="pc-exp">导出 TXT 记录</button>' +
      '<button type="button" class="gc-more-item" id="pc-png">导出长图 PNG</button>' +
      '<hr class="gc-more-sep"><button type="button" class="gc-more-item is-danger" id="pc-clr">清空聊天记录</button>' +
      '</div></details></div></div>' +
      '<div class="gt-chat-stage' + (isCharGenMasked ? ' is-masked' : '') + '">' +
      renderChatSearchBarHtml() +
      deadBanner +
      '<div class="gt-chat-msgs" id="pc-msgs">' + (shownMsgs.length ? shownMsgs.map(({ m, i }) => renderChatBubbleHtml(m, i, false, cav, uav)).join('') : (q ? '<div class="gt-empty">没有匹配该关键词的历史消息</div>' : '')) + '</div>' +
      '<div class="gt-typing" id="pc-typing">● ' + esc(cname) + ' 正在输入…</div>' +
      renderErrorBarHtml(chatKey) +
      renderPhotoDraftHtml() +
      renderCtxPopoverHtml(st, 'pc') +
      '<div class="gt-composer"><button type="button" class="gt-mini-btn" id="pc-img" title="发送图片"' + (isCharGenMasked ? ' disabled' : '') + '>' + CHAT_SVG.image + '</button>' +
      '<input id="pc-in" placeholder="发消息…" ' + (app.busy || isCharGenMasked ? 'disabled' : '') + '>' +
      '<button type="button" class="gt-mini-btn' + (getChatContextConfig(st).includeRecentFloors ? ' is-accent' : '') + '" id="pc-ctx-gear" title="' + (getChatContextConfig(st).includeRecentFloors ? ('已附带最近 ' + getChatContextConfig(st).recentFloorsCount + ' 楼') : '楼层附带设置') + '"' + (isCharGenMasked ? ' disabled' : '') + '>' + CHAT_SVG.gear + '</button>' +
      '<button type="button" class="ef-act-btn" id="pc-send" ' + (app.busy || isCharGenMasked ? 'disabled' : '') + '>' + (app.busy ? '发送中' : '发送') + '</button></div>' +
      charGenMaskHtml +
      '</div></div>';

    window.GardenContacts.bindChat(el, app, chatKey, msgs, cname);
    bindCtxPopover(el, app, st, 'pc');
    const cgRetry = el.querySelector('#pc-chargen-retry');
    if (cgRetry) {
      cgRetry.onclick = () => {
        if (window.LPGardenSocial && typeof window.LPGardenSocial.requestCharacterProfileGeneration === 'function') {
          window.LPGardenSocial.requestCharacterProfileGeneration(app, tid, { force: true });
        }
      };
    }
    const cgSkip = el.querySelector('#pc-chargen-skip');
    if (cgSkip) {
      cgSkip.onclick = async () => {
        prof.charGenStatus = 'skipped';
        await app.store.saveAll().catch(() => {});
        app.rerender();
      };
    }
    const box = el.querySelector('#pc-msgs');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#pc-back').onclick = () => { chatUi.chatStickerOpen = false; chatUi.packEditor = null; chatUi.photoDraft = null; chatUi.searchOpen = false; app.openSubView(null); };
    const pcFullBtn = el.querySelector('#pc-full');
    if (pcFullBtn) pcFullBtn.onclick = () => window.GardenContacts.setChatFull(app, !isFull);
    const pcSideBtn = el.querySelector('#pc-sidebar');
    if (pcSideBtn) pcSideBtn.onclick = () => window.GardenContacts.setChatFull(app, false);
    el.querySelector('#pc-srch').onclick = () => { chatUi.searchOpen = !chatUi.searchOpen; if (!chatUi.searchOpen) chatUi.searchQuery = ''; app.rerender(); };
    const srchIn = el.querySelector('#gc-chat-q');
    if (srchIn) {
      srchIn.oninput = () => { chatUi.searchQuery = srchIn.value; app.rerender(); const n = document.getElementById('gc-chat-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
    }
    const srchClr = el.querySelector('#gc-chat-q-clr');
    if (srchClr) srchClr.onclick = () => { chatUi.searchOpen = false; chatUi.searchQuery = ''; app.rerender(); };
    const pcRev = el.querySelector('#pc-revive');
    if (pcRev) pcRev.onclick = async () => {
      L().confirmAliveAndAdd(app.store, cname);
      await app.store.saveAll();
      app.showToast('已恢复存活状态：' + cname);
      app.rerender();
    };
    el.querySelector('#pc-prof').onclick = () => app.openSubView('profile:' + tid);
    el.querySelector('#pc-png').onclick = async () => {
      if (!msgs.length) { app.showToast('没有可导出的记录'); return; }
      const talks = msgs.map((m) => ({ type: m.sender === 'user' ? 1 : 0, Name: m.sender === 'user' ? '玩家' : cname, Avatar: m.sender === 'user' ? '' : cav, flag: 2, content: m.content }));
      M().recalcAllFlags(talks);
      await M().exportTalksToPng(talks, { theme: (st.momoSettings && st.momoSettings.theme) || 'garden', title: cname + ' · 花园终端' });
      app.showToast('已导出长图 PNG');
    };
    el.querySelector('#pc-sync').onclick = async () => {
      try {
        const r = await app.store.syncChatToWorldbook(tid, cname, app.store.getRawChatId(), false);
        app.showToast(r && r.ok ? '已归档至世界书' : (r && r.empty ? '暂无聊天记录可归档' : '同步未就绪（请确认已在酒馆中运行）'));
        app.rerender();
      } catch (err) { app.showToast('归档失败：' + (err.message || '未知错误')); }
    };
    el.querySelector('#pc-exp').onclick = async () => {
      const all = await app.store.loadChat(tid);
      downloadText('花园终端_' + cname + '.txt', all.map((m) => '[' + (m.time || '') + '] ' + (m.sender === 'user' ? '我' : cname) + ': ' + S().formatMediaText(m)).join('\n'));
    };
    el.querySelector('#pc-clr').onclick = async () => {
      await app.store.clearChat(tid);
      try { await app.bridge.request('worldbook:deleteGardenChat', { terminalId: tid, contactName: cname, chatId: app.store.getRawChatId() }); } catch (_) {}
      chatUi.lastError = null;
      app.showToast('已清空聊天记录');
      app.rerender();
    };
    const pcStk = el.querySelector('#pc-stk');
    if (pcStk) pcStk.onclick = () => { chatUi.chatStickerOpen = !chatUi.chatStickerOpen; chatUi.packEditor = null; app.rerender(); };
    const stkClose = el.querySelector('#chat-stk-close');
    if (stkClose) stkClose.onclick = () => { chatUi.chatStickerOpen = false; chatUi.packEditor = null; app.rerender(); };
    el.querySelector('#pc-img').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 512 });
        if (!src) return;
        chatUi.photoDraft = { src, caption: '', meaning: '' };
        app.rerender();
      } catch (err) { app.showToast(err.message || '图片读取失败'); }
    };
    el.querySelectorAll('[data-cm-del]').forEach((b) => {
      b.onclick = async () => {
        await app.store.deleteChatMessage(tid, Number(b.getAttribute('data-cm-del')));
        app.store.scheduleSync(tid, cname, app.store.getRawChatId());
        app.rerender();
      };
    });
    el.querySelectorAll('[data-cm-edit]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.getAttribute('data-cm-edit'));
        const cur = msgs[idx];
        const bubble = b.closest('.gt-msg-line') && b.closest('.gt-msg-line').querySelector('.gt-bubble');
        if (!cur || !bubble) return;
        const ta = document.createElement('textarea');
        ta.className = 'mt-inline-ed';
        ta.value = cur.content;
        bubble.innerHTML = '';
        bubble.appendChild(ta);
        ta.focus();
        ta.onblur = async () => {
          try {
            await app.store.updateChatMessage(tid, idx, ta.value);
            app.store.scheduleSync(tid, cname, app.store.getRawChatId());
          } catch (err) { app.showToast(err.message || '保存失败'); }
          app.rerender();
        };
      };
    });

    const requestPeerReply = async (promptMsgText, originCid, originRawCid) => {
      if (app.store !== store || app.ready === false) return;
      chatUi.lastError = null;
      if (app.isViewing(chatKey, originCid)) app.rerender();
      try {
        const ctxCfg = getChatContextConfig(st);
        const gCtx = await app.ensureGardenContext(true, {
          terminalPart: 'chat',
          includeRecentFloors: ctxCfg.includeRecentFloors,
          recentFloorsCount: ctxCfg.recentFloorsCount
        });
        let fullProf = st.profiles[tid] || prof;
        if (!fullProf.description) {
          try {
            const pCtx = await app.ensureGardenContext(true, { terminalPart: 'discovery' });
            const pOpts = P().buildApiOptions ? P().buildApiOptions(pCtx, { maxTokens: 2048, tier: 'light' }) : { maxTokens: 2048, tier: 'light' };
            const pr = await app.bridge.request('api:call', { messages: P().buildProfilePrompt(pCtx, tid, cname), options: pOpts });
            const parsed = P().parseAIResponse(pr && pr.text);
            if (parsed) { fullProf = Object.assign({}, fullProf, parsed, { terminalId: tid, avatar: fullProf.avatar || S().generateAvatar(parsed.nickname || cname) }); st.profiles[tid] = fullProf; await store.saveAll(); }
          } catch (_) {}
        }
        const hist = await store.loadChat(tid, originCid);
        const anchor = hist.at(-1);
        const pref = st.desk && st.desk.prefs ? st.desk.prefs[chatKey] : null;
        const cOpts = P().buildApiOptions ? P().buildApiOptions(gCtx, { maxTokens: 800, temperature: 0.85, tier: 'light' }) : { maxTokens: 800, temperature: 0.85, tier: 'light' };
        const res = await app.bridge.request('api:call', { messages: P().buildChatPrompt(gCtx, fullProf, hist, promptMsgText, pref), options: cOpts });
        const turn = P().parseChatTurn(res?.text, hist);
        const boundary = { anchor, memory: turn.memory };
        for (const line of turn.lines) {
          const typ = app.isViewing(chatKey, originCid) && document.getElementById('pc-typing');
          if (typ) typ.classList.add('is-show');
          await S().sleep(store.getDelayMs(line, false));
          await store.appendChat(tid, 'contact', line, gCtx && gCtx.worldTime, originCid, null, boundary);
          if (app.isViewing(chatKey, originCid)) app.rerender();
        }
      } catch (err) {
        if (app.store === store) chatUi.lastError = { key: chatKey, message: '回复失败：' + ((err && err.message) || '接口错误'), retryText: promptMsgText };
      } finally {
        store.scheduleSync(tid, cname, originRawCid);
      }
    };

    const shouldReplyByActiveHours = (gCtx) => {
      const pPref = st.desk && st.desk.prefs ? st.desk.prefs[chatKey] : null;
      const activeHours = String((pPref && pPref.activeHours) || (prof && prof.activeHours) || '').trim();
      if (!activeHours) return true;
      const nowMins = S().parseMinutesFromClock((gCtx && gCtx.worldTime) || (app.snapshot && (app.snapshot.gardenClock || app.snapshot.worldTime)));
      if (S().isWithinActiveHours(activeHours, nowMins)) return true;
      // 非活跃时间段回复概率下降 70%（仅 30% 概率触发 API 请求）
      if (Math.random() < 0.3) return true;
      app.showToast(cname + ' 当前不在活跃时间（' + activeHours + '），暂时未回复');
      return false;
    };

    bindMediaControls(el, app, st, guardSend(app, store, async (src, media) => {
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const gCtx = await app.ensureGardenContext(true);
      try {
        await store.appendChat(tid, 'user', src, gCtx && gCtx.worldTime, originCid, media);
        store.scheduleSync(tid, cname, originRawCid);
      } catch (err) { app.showToast(err.message || '图片保存失败'); return; }
      if (!shouldReplyByActiveHours(gCtx)) return;
      const desc = S().formatMediaText({ content: src, media });
      await requestPeerReply(desc, originCid, originRawCid);
    }));

    const errRetry = el.querySelector('#gc-err-retry');
    if (errRetry) errRetry.onclick = guardSend(app, store, async () => {
      const retryText = chatUi.lastError && chatUi.lastError.retryText;
      if (retryText) await requestPeerReply(retryText, store.getChatId(), store.getRawChatId());
    });
    const errDismiss = el.querySelector('#gc-err-dismiss');
    if (errDismiss) errDismiss.onclick = () => { chatUi.lastError = null; app.rerender(); };

    el.querySelector('#pc-regen').onclick = guardSend(app, store, async () => {
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const list = await store.loadChat(tid, originCid);
      while (list.length && list[list.length - 1].sender !== 'user') {
        await store.deleteChatMessage(tid, list.length - 1, originCid);
      }
      const lastUser = list[list.length - 1];
      if (!lastUser) { app.showToast('没有可重新生成的对话'); return; }
      await requestPeerReply(S().formatMediaText(lastUser), originCid, originRawCid);
    });

    const doSend = guardSend(app, store, async () => {
      const inp = el.querySelector('#pc-in');
      const text = inp ? inp.value.trim() : '';
      if (!text) return;
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const gCtx = await app.ensureGardenContext(true);
      try {
        await store.appendChat(tid, 'user', text, gCtx && gCtx.worldTime, originCid);
        store.scheduleSync(tid, cname, originRawCid);
      } catch (err) { app.showToast(err.message || '消息保存失败'); return; }
      if (app.store === store) window.GardenContacts.clearDraft(app, chatKey);
      if (!shouldReplyByActiveHours(gCtx)) return;
      await requestPeerReply(text, originCid, originRawCid);
    });
    el.querySelector('#pc-send').onclick = doSend;
    el.querySelector('#pc-in').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); doSend(); } };
  }

  async function renderGroupChat(el, app, gid) {
    const store = app.store;
    const st = store.getState();
    const esc = S().esc;
    const chatKey = 'group:' + gid;
    const grp = st.groups.find((g) => g.groupId === gid);
    if (!grp) { app.openSubView(null); return; }
    const uav = getUserAvatar(st, app);
    const isFull = Boolean(window.GardenContacts && window.GardenContacts.isChatFull && window.GardenContacts.isChatFull(app));
    const msgs = await app.store.loadGroupChat(gid);
    const q = chatUi.searchOpen ? chatUi.searchQuery.trim().toLowerCase() : '';
    const shownMsgs = msgs.map((m, i) => ({ m, i })).filter(({ m }) => matchesSearch(m, q));

    el.innerHTML = '<div class="gt-chat-wrap">' +
      '<div class="gt-chat-hdr"><div class="gc-hdr-who"><button type="button" class="gt-mini-btn gc-back-btn" id="gc-back" aria-label="返回联络">' + CHAT_SVG.back + '</button>' +
      '<div style="min-width:0">' +
      '<div class="gt-chat-hdr-name">' + esc(grp.groupName) + '</div>' +
      '<div class="gt-chat-hdr-sub">' + grp.members.length + ' 位成员</div></div></div>' +
      '<div class="gt-btn-row">' +
      (isFull ? '<button type="button" class="gt-mini-btn" id="gc-sidebar" title="展开侧边栏">' + CHAT_SVG.sidebar + ' 展开侧边栏</button>' : '') +
      '<button type="button" class="gt-mini-btn" id="gc-full" title="' + (isFull ? '退出全屏' : '全屏聊天') + '">' + (isFull ? CHAT_SVG.compress : CHAT_SVG.expand) + '</button>' +
      '<details class="gc-more-pop"><summary class="gt-mini-btn" aria-label="更多群聊操作" title="更多操作">' + CHAT_SVG.more + '</summary>' +
      '<div class="gc-more-list">' +
      '<button type="button" class="gc-more-item" id="gc-cfg">群聊设置</button>' +
      '<button type="button" class="gc-more-item" id="gc-srch">搜索群聊记录</button>' +
      '<hr class="gc-more-sep">' +
      renderSyncMetaHtml(st, chatKey) +
      '<button type="button" class="gc-more-item" id="gc-regen">重生成最新回复</button>' +
      '<button type="button" class="gc-more-item" id="gc-sync">立即归档至世界书</button>' +
      '<button type="button" class="gc-more-item" id="gc-exp">导出 TXT 记录</button>' +
      '<button type="button" class="gc-more-item" id="gc-png">导出长图 PNG</button>' +
      '<hr class="gc-more-sep"><button type="button" class="gc-more-item is-danger" id="gc-clr">清空群聊记录</button>' +
      '</div></details></div></div>' +
      renderChatSearchBarHtml() +
      '<div class="gt-chat-msgs" id="gc-msgs">' + (shownMsgs.length ? shownMsgs.map(({ m, i }) => {
        const mp = st.profiles[m.sender] || st.friends.find((f) => f.terminalId === m.sender);
        const mav = mp ? S().getActiveAvatar(mp) : S().generateAvatar(m.senderLabel || m.sender || 'G');
        return renderChatBubbleHtml(m, i, true, mav, uav);
      }).join('') : '<div class="gt-empty">' + (q ? '没有匹配该关键词的群聊消息' : '在群里发条消息打个招呼吧…') + '</div>') + '</div>' +
      '<div class="gt-typing" id="gc-typing">● 群成员正在回复…</div>' +
      renderErrorBarHtml(chatKey) +
      renderPhotoDraftHtml() +
      renderCtxPopoverHtml(st, 'gc') +
      '<div class="gt-composer"><button type="button" class="gt-mini-btn" id="gc-img" title="发送图片">' + CHAT_SVG.image + '</button>' +
      '<input id="gc-in" placeholder="发送群消息…" ' + (app.busy ? 'disabled' : '') + '>' +
      '<button type="button" class="gt-mini-btn' + (getChatContextConfig(st).includeRecentFloors ? ' is-accent' : '') + '" id="gc-ctx-gear" title="' + (getChatContextConfig(st).includeRecentFloors ? ('已附带最近 ' + getChatContextConfig(st).recentFloorsCount + ' 楼') : '楼层附带设置') + '">' + CHAT_SVG.gear + '</button>' +
      '<button type="button" class="ef-act-btn" id="gc-send" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '发送中' : '发送') + '</button></div></div>';

    window.GardenContacts.bindChat(el, app, chatKey, msgs, grp.groupName);
    bindCtxPopover(el, app, st, 'gc');
    const box = el.querySelector('#gc-msgs');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#gc-back').onclick = () => { chatUi.chatStickerOpen = false; chatUi.packEditor = null; chatUi.photoDraft = null; chatUi.searchOpen = false; app.openSubView(null); };
    const gcFullBtn = el.querySelector('#gc-full');
    if (gcFullBtn) gcFullBtn.onclick = () => window.GardenContacts.setChatFull(app, !isFull);
    const gcSideBtn = el.querySelector('#gc-sidebar');
    if (gcSideBtn) gcSideBtn.onclick = () => window.GardenContacts.setChatFull(app, false);
    el.querySelector('#gc-srch').onclick = () => { chatUi.searchOpen = !chatUi.searchOpen; if (!chatUi.searchOpen) chatUi.searchQuery = ''; app.rerender(); };
    const srchIn = el.querySelector('#gc-chat-q');
    if (srchIn) {
      srchIn.oninput = () => { chatUi.searchQuery = srchIn.value; app.rerender(); const n = document.getElementById('gc-chat-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
    }
    const srchClr = el.querySelector('#gc-chat-q-clr');
    if (srchClr) srchClr.onclick = () => { chatUi.searchOpen = false; chatUi.searchQuery = ''; app.rerender(); };
    el.querySelector('#gc-cfg').onclick = () => app.openSubView('group-cfg:' + gid);
    const buildGroupTalks = () => msgs.map((m) => {
      const mp = st.profiles[m.sender] || st.friends.find((f) => f.terminalId === m.sender);
      const label = m.sender === 'user' ? '玩家' : (m.senderLabel || (mp && mp.nickname) || m.sender);
      return {
        type: m.sender === 'user' ? 1 : (m.sender === 'system' ? 4 : 0),
        Name: label,
        Avatar: m.sender === 'user' || m.sender === 'system' ? '' : (mp ? S().getActiveAvatar(mp) : S().generateAvatar(label)),
        flag: 2,
        content: m.content
      };
    });
    el.querySelector('#gc-sync').onclick = async () => {
      try {
        const r = await app.store.syncChatToWorldbook(gid, grp.groupName, app.store.getRawChatId(), true);
        app.showToast(r && r.ok ? '群聊已归档至世界书' : (r && r.empty ? '暂无群聊记录可归档' : '同步未就绪（请确认已在酒馆中运行）'));
        app.rerender();
      } catch (err) { app.showToast('归档失败：' + (err.message || '未知错误')); }
    };
    el.querySelector('#gc-exp').onclick = async () => {
      const all = await app.store.loadGroupChat(gid);
      downloadText('花园终端群聊_' + grp.groupName + '.txt', all.map((m) => '[' + (m.time || '') + '] ' + (m.sender === 'user' ? '我' : (m.senderLabel || m.sender)) + ': ' + S().formatMediaText(m)).join('\n'));
    };
    el.querySelector('#gc-clr').onclick = async () => {
      await app.store.clearGroupChat(gid);
      try { await app.bridge.request('worldbook:deleteGardenChat', { terminalId: gid, contactName: grp.groupName, chatId: app.store.getRawChatId(), isGroup: true }); } catch (_) {}
      chatUi.lastError = null;
      app.showToast('已清空群聊记录');
      app.rerender();
    };
    el.querySelector('#gc-png').onclick = async () => {
      if (!msgs.length) { app.showToast('没有可导出的记录'); return; }
      const talks = buildGroupTalks();
      M().recalcAllFlags(talks);
      await M().exportTalksToPng(talks, { theme: (st.momoSettings && st.momoSettings.theme) || 'garden', title: grp.groupName + ' · 群聊' });
      app.showToast('已导出长图 PNG');
    };
    const gcStk = el.querySelector('#gc-stk');
    if (gcStk) gcStk.onclick = () => { chatUi.chatStickerOpen = !chatUi.chatStickerOpen; chatUi.packEditor = null; app.rerender(); };
    const gcStkCl = el.querySelector('#chat-stk-close');
    if (gcStkCl) gcStkCl.onclick = () => { chatUi.chatStickerOpen = false; chatUi.packEditor = null; app.rerender(); };
    el.querySelector('#gc-img').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 512 });
        if (!src) return;
        chatUi.photoDraft = { src, caption: '', meaning: '' };
        app.rerender();
      } catch (err) { app.showToast(err.message || '图片读取失败'); }
    };
    el.querySelectorAll('[data-cm-del]').forEach((b) => {
      b.onclick = async () => {
        await app.store.deleteGroupMessage(gid, Number(b.getAttribute('data-cm-del')));
        app.store.scheduleGroupSync(gid, grp.groupName, app.store.getRawChatId());
        app.rerender();
      };
    });
    el.querySelectorAll('[data-cm-edit]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.getAttribute('data-cm-edit'));
        const cur = msgs[idx];
        const bubble = b.closest('.gt-msg-line') && b.closest('.gt-msg-line').querySelector('.gt-bubble');
        if (!cur || !bubble) return;
        const ta = document.createElement('textarea');
        ta.className = 'mt-inline-ed';
        ta.value = cur.content;
        bubble.innerHTML = '';
        bubble.appendChild(ta);
        ta.focus();
        ta.onblur = async () => {
          try {
            await app.store.updateGroupMessage(gid, idx, ta.value);
            app.store.scheduleGroupSync(gid, grp.groupName, app.store.getRawChatId());
          } catch (err) { app.showToast(err.message || '保存失败'); }
          app.rerender();
        };
      };
    });

    const requestGroupReply = async (promptMsgText, originCid, originRawCid) => {
      if (app.store !== store || app.ready === false) return;
      chatUi.lastError = null;
      if (app.isViewing(chatKey, originCid)) app.rerender();
      try {
        const ctxCfg = getChatContextConfig(st);
        const gCtx = await app.ensureGardenContext(true, {
          terminalPart: 'group',
          includeRecentFloors: ctxCfg.includeRecentFloors,
          recentFloorsCount: ctxCfg.recentFloorsCount
        });
        const members = grp.members.map((id) => st.profiles[id] || st.friends.find((f) => f.terminalId === id) || { terminalId: id, nickname: id });
        const hist = await store.loadGroupChat(gid, originCid);
        const anchor = hist.at(-1);
        const gOpts = P().buildApiOptions ? P().buildApiOptions(gCtx, { maxTokens: 1200, temperature: 0.85, tier: 'light' }) : { maxTokens: 1200, temperature: 0.85, tier: 'light' };
        const res = await app.bridge.request('api:call', { messages: P().buildGroupChatPrompt(gCtx, grp, members, hist, promptMsgText), options: gOpts });
        const turn = P().parseChatTurn(res?.text, hist);
        const boundary = { anchor, memory: turn.memory };
        const replies = turn.lines.map(line => P().parseGroupReplyLine(line, members)).filter(Boolean);
        if (!replies.length) throw Error('没有有效的群成员回复');
        for (const parsed of replies) {
          const typ = app.isViewing(chatKey, originCid) && document.getElementById('gc-typing');
          if (typ) typ.classList.add('is-show');
          await S().sleep(store.getDelayMs(parsed.content, true));
          await store.appendGroupChat(gid, parsed.sender, parsed.content, parsed.senderLabel, gCtx && gCtx.worldTime, originCid, null, boundary);
          if (app.isViewing(chatKey, originCid)) app.rerender();
        }
      } catch (err) {
        if (app.store === store) chatUi.lastError = { key: chatKey, message: '群消息回复失败：' + ((err && err.message) || '接口错误'), retryText: promptMsgText };
      } finally {
        store.scheduleGroupSync(gid, grp.groupName, originRawCid);
      }
    };

    bindMediaControls(el, app, st, guardSend(app, store, async (src, media) => {
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const gCtx = await app.ensureGardenContext(true);
      try {
        await store.appendGroupChat(gid, 'user', src, '我', gCtx && gCtx.worldTime, originCid, media);
        store.scheduleGroupSync(gid, grp.groupName, originRawCid);
      } catch (err) { app.showToast(err.message || '图片保存失败'); return; }
      const desc = S().formatMediaText({ content: src, media });
      await requestGroupReply(desc, originCid, originRawCid);
    }));

    const errRetry = el.querySelector('#gc-err-retry');
    if (errRetry) errRetry.onclick = guardSend(app, store, async () => {
      const retryText = chatUi.lastError && chatUi.lastError.retryText;
      if (retryText) await requestGroupReply(retryText, store.getChatId(), store.getRawChatId());
    });
    const errDismiss = el.querySelector('#gc-err-dismiss');
    if (errDismiss) errDismiss.onclick = () => { chatUi.lastError = null; app.rerender(); };

    el.querySelector('#gc-regen').onclick = guardSend(app, store, async () => {
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const list = await store.loadGroupChat(gid, originCid);
      while (list.length && list[list.length - 1].sender !== 'user') {
        await store.deleteGroupMessage(gid, list.length - 1, originCid);
      }
      const lastUser = list[list.length - 1];
      if (!lastUser) { app.showToast('没有可重新生成的群聊回复'); return; }
      await requestGroupReply(S().formatMediaText(lastUser), originCid, originRawCid);
    });

    const doSend = guardSend(app, store, async () => {
      const inp = el.querySelector('#gc-in');
      const text = inp ? inp.value.trim() : '';
      if (!text) return;
      const originCid = store.getChatId();
      const originRawCid = store.getRawChatId();
      const gCtx = await app.ensureGardenContext(true);
      try {
        await store.appendGroupChat(gid, 'user', text, '我', gCtx && gCtx.worldTime, originCid);
        store.scheduleGroupSync(gid, grp.groupName, originRawCid);
      } catch (err) { app.showToast(err.message || '群消息保存失败'); return; }
      if (app.store === store) window.GardenContacts.clearDraft(app, chatKey);
      await requestGroupReply(text, originCid, originRawCid);
    });
    el.querySelector('#gc-send').onclick = doSend;
    el.querySelector('#gc-in').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); doSend(); } };
  }

  function renderGroupSettings(el, app, gid) {
    const st = app.store.getState();
    const esc = S().esc;
    const grp = st.groups.find((g) => g.groupId === gid);
    if (!grp) { app.openSubView(null); return; }
    const addable = st.friends.filter((f) => !grp.members.includes(f.terminalId));

    el.innerHTML = '<div class="gt-panel-card"><div class="gt-card-head"><h3>群聊设置</h3><button type="button" class="gt-mini-btn" id="gs-back">← 返回群聊</button></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">群名称<input id="gs-name" value="' + esc(grp.groupName) + '"></div>' +
      '<div class="gt-field-box">群头像 URL<input id="gs-av" value="' + esc(grp.avatar && !grp.avatar.startsWith('data:image/svg') ? grp.avatar : '') + '" placeholder="留空自动生成"></div></div>' +
      '<div style="margin:12px 0 6px;font-size:12px;color:var(--ink-soft);font-weight:600">当前成员 (' + grp.members.length + ')</div>' +
      '<div class="gt-btn-row">' + grp.members.map((mid) => {
        const mp = st.profiles[mid] || st.friends.find((f) => f.terminalId === mid);
        return '<button type="button" class="gt-mini-btn is-danger" data-rm="' + esc(mid) + '">' + esc((mp && (mp.nickname || mp.realName)) || mid) + ' ×</button>';
      }).join('') + '</div>' +
      (addable.length ? '<div style="margin:12px 0 6px;font-size:12px;color:var(--ink-soft);font-weight:600">邀请好友进群</div><div class="gt-btn-row">' + addable.map((f) => '<button type="button" class="gt-mini-btn" data-add="' + esc(f.terminalId) + '">+ ' + esc(f.nickname || f.realName || f.terminalId) + '</button>').join('') + '</div>' : '') +
      '<div class="gt-me-foot" style="justify-content:space-between"><button type="button" class="gt-mini-btn is-danger" id="gs-del">删除群聊</button><button type="button" class="ef-act-btn" id="gs-save">保存设置</button></div></div>';

    el.querySelector('#gs-back').onclick = () => app.openSubView('group:' + gid);
    el.querySelector('#gs-save').onclick = async () => {
      const n = el.querySelector('#gs-name').value.trim();
      const av = el.querySelector('#gs-av').value.trim();
      if (n) grp.groupName = n;
      grp.avatar = av || S().generateAvatar(grp.groupName);
      await app.store.saveAll();
      app.showToast('群设置已保存');
      app.openSubView('group:' + gid);
    };
    el.querySelectorAll('[data-rm]').forEach((b) => {
      b.onclick = async () => { grp.members = grp.members.filter((m) => m !== b.getAttribute('data-rm')); await app.store.saveAll(); app.rerender(); };
    });
    el.querySelectorAll('[data-add]').forEach((b) => {
      b.onclick = async () => { grp.members.push(b.getAttribute('data-add')); await app.store.saveAll(); app.rerender(); };
    });
    el.querySelector('#gs-del').onclick = async () => {
      st.groups = st.groups.filter((g) => g.groupId !== gid);
      st.pinnedGroups = st.pinnedGroups.filter((g) => g !== gid);
      await app.store.removeGroupStorage(gid);
      try { await app.bridge.request('worldbook:deleteGardenChat', { terminalId: gid, contactName: grp.groupName, chatId: app.store.getRawChatId(), isGroup: true }); } catch (_) {}
      await app.store.saveAll();
      app.showToast('群聊已删除');
      app.openSubView(null);
    };
  }

  window.LPGardenChat = {
    closeStickers() {
      chatUi.chatStickerOpen = false;
      chatUi.packEditor = null;
      chatUi.photoDraft = null;
      chatUi.searchOpen = false;
      chatUi.searchQuery = '';
    },
    renderContactsView, renderCreateGroupView, renderPrivateChat, renderGroupChat, renderGroupSettings
  };
})();
