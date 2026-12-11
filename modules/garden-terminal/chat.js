(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const P = () => window.LPGardenPrompts;
  const M = () => window.LPMomoUtils;
  const L = () => window.LPGardenStoryListener;
  const STU = () => window.LPMomoStudio;

  const chatUi = {
    showFilter: false,
    avatarPickTid: null,
    chatStickerOpen: false
  };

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
    const sl = st.storyListener || { enabled: true, detected: [] };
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
      const avs = S().getContactAvatars(prof);
      const src = prof.source || f.source || (prof.fromWorldBook ? 'story+wb' : 'manual');
      const aliases = Array.isArray(prof.aliases) ? prof.aliases.join(' ') : '';
      items.push({
        kind: 'contact', id: f.terminalId,
        name: prof.nickname || prof.realName || f.terminalId,
        avatar: S().getActiveAvatar(prof), avatars: avs,
        sub: last, pinned: pinnedSet.has(f.terminalId),
        tag: prof.identity || 'NODE', source: src,
        vitalStatus: prof.vitalStatus || f.vitalStatus || 'alive',
        vitalReason: prof.vitalReason || f.vitalReason || '',
        searchText: [prof.nickname, prof.realName, f.terminalId, prof.identity, prof.region, aliases, SOURCE_LABELS[src] || ''].filter(Boolean).join(' ').toLowerCase()
      });
    }

    const q = String(cf.query || '').trim().toLowerCase();
    const filtered = items.filter((it) => {
      if (cf.source === 'story' && !['mvu', 'story', 'story+wb', 'card'].includes(it.source)) return false;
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

    const isConfirmMode = sl.intakeMode !== 'auto';
    const pendingList = Array.isArray(sl.pendingInbox) ? sl.pendingInbox : [];
    const listenerBar =
      '<div class="gt-listener-bar">' +
      '<div class="gt-btn-row">' +
      '<button type="button" class="gt-listen-pill' + (sl.enabled ? ' is-on' : '') + '" id="gt-listen-toggle" title="自动监听酒馆角色卡正文与MVU可互动人员">' +
      '<span class="gt-listen-dot"></span>监听 ' + (sl.enabled ? 'ON' : 'OFF') + ' (' + (sl.detected ? sl.detected.length : 0) + ')</button>' +
      '<button type="button" class="gt-mini-btn' + (isConfirmMode ? ' is-accent' : '') + '" id="gt-mode-toggle" title="点击切换：待确认收件条（最稳防误加死人）⇄ 自动入栏（严滤亡者）">' +
      (isConfirmMode ? '模式: 待确认' : '模式: 自动入栏') + '</button></div>' +
      '<div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn" id="gt-scan-now" title="立即扫描酒馆正文可互动人物">↻ 扫描</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-ai-scan" title="调用AI深度提取正文隐含人物"' + (app.busy ? ' disabled' : '') + '>' + (app.busy ? '…' : '✦ AI深扫') + '</button>' +
      '</div></div>';

    const inboxBar = pendingList.length ? (
      '<div class="gt-inbox-bar">' +
      '<div class="gt-toolbar"><span class="gt-badge is-pin">待确认人物 · ' + pendingList.length + '</span>' +
      '<button type="button" class="gt-mini-btn" id="gt-inbox-clear">全部忽略</button></div>' +
      pendingList.slice(0, 6).map((p) =>
        '<div class="gt-inbox-row">' +
        '<div class="gt-inbox-info"><div class="gt-row-title">' + esc(p.name) +
        '<span class="gt-badge is-src">' + esc(SOURCE_LABELS[p.source] || p.source || '正文') + '</span>' +
        (p.vitalStatus === 'memory' ? '<span class="gt-badge is-mem">回忆/过往</span>' : '') + '</div>' +
        '<div class="gt-row-sub">' + esc(p.excerpt || p.bio || p.identity || '正文监听捕获') + '</div></div>' +
        '<div class="gt-btn-row">' +
        '<button type="button" class="gt-mini-btn is-accent" data-inbox-ok="' + esc(p.name) + '">✓ 加聊天栏</button>' +
        '<button type="button" class="gt-mini-btn" data-inbox-no="' + esc(p.name) + '">× 忽略</button></div></div>'
      ).join('') + '</div>'
    ) : '';

    const searchBar =
      '<div class="gt-search-bar">' +
      '<input class="ef-dark-in" id="gt-contact-search" value="' + esc(cf.query || '') + '" placeholder="输入 / 搜人物/别名/ID/花区…">' +
      '<button type="button" class="gt-mini-btn' + (chatUi.showFilter ? ' is-accent' : '') + '" id="gt-flt-btn">筛选</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-sort-dir" title="切换升降序">' + (cf.sortAsc ? '↑' : '↓') + '</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-new-grp">+ 建群</button>' +
      '<button type="button" class="gt-mini-btn" id="gt-edit-toggle">' + (app.editMode ? '完成' : '管理') + '</button></div>';

    const filterPop = chatUi.showFilter ? (
      '<div class="gt-filter-pop">' +
      '<div class="gt-btn-row"><span style="font-size:10px;opacity:0.75">来源：</span>' +
      [['all', '全部'], ['story', '正文监听'], ['contact', '私聊好友'], ['group', '群聊'], ['custom', '自定义']].map(([k, lbl]) =>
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
        '<div class="gt-av-box" data-avpick="' + (it.kind === 'contact' ? esc(it.id) : '') + '" title="点击切换/添加差分头像">' +
        '<img class="gt-av" src="' + esc(it.avatar) + '" alt="">' +
        (it.kind === 'contact' ? '<span class="gt-av-plus">' + (it.avatars.length > 1 ? '+' : '⋯') + '</span>' : '') +
        '</div>' +
        '<div class="gt-row-main"><div class="gt-row-title">' + esc(it.name) +
        (it.pinned ? '<span class="gt-badge is-pin">置顶</span>' : '') +
        deadBadge + srcBadge + '<span class="gt-badge">' + esc(it.tag) + '</span></div>' +
        '<div class="gt-row-sub">' + esc(it.sub) + '</div></div>' +
        (app.editMode
          ? '<div class="gt-btn-row">' +
            (isDead ? '<button type="button" class="gt-mini-btn is-accent" data-revive="' + esc(it.name) + '">确认存活</button>' : '') +
            '<button type="button" class="gt-mini-btn" data-pin="' + it.kind + ':' + esc(it.id) + '">' + (it.pinned ? '取消置顶' : '置顶') + '</button>' +
            '<button type="button" class="gt-mini-btn is-danger" data-del="' + it.kind + ':' + esc(it.id) + '">删除</button></div>'
          : (it.kind === 'contact' ? '<button type="button" class="gt-mini-btn" data-to-stu="' + esc(it.id) + '" title="加入 Garden 剧场候选栏">▶ 剧场</button>' : '')) +
        '</div>' +
        (showAvStrip ? ('<div class="gt-avatar-strip">' +
          it.avatars.map((src, ai) => '<img class="gt-av-opt' + (src === it.avatar ? ' is-cur' : '') + '" src="' + esc(src) + '" data-setav="' + esc(it.id) + ':' + ai + '" alt="">').join('') +
          '<button type="button" class="gt-mini-btn" data-addav="' + esc(it.id) + '">+ 差分</button></div>') : '') +
        '</div>';
    }).join('') : '<div class="gt-empty">暂无匹配的联系人；正文监听会自动捕获出场人物，也可前往「发现」或「剧场」添加。</div>';

    el.innerHTML = listenerBar + inboxBar + searchBar + filterPop + listHtml;
    bindContactsEvents(el, app, st, cf, sl);
  }

  function bindContactsEvents(el, app, st, cf, sl) {
    el.querySelector('#gt-listen-toggle').onclick = async () => {
      sl.enabled = !sl.enabled;
      await app.store.saveAll();
      if (sl.enabled) await L().scanNow(app, { silent: false });
      else app.showToast('LISTENER // 已暂停自动正文监听');
      app.rerender();
    };
    const modeBtn = el.querySelector('#gt-mode-toggle');
    if (modeBtn) modeBtn.onclick = async () => {
      sl.intakeMode = sl.intakeMode === 'auto' ? 'confirm' : 'auto';
      await app.store.saveAll();
      app.showToast(sl.intakeMode === 'confirm' ? 'LISTENER // 已切为「待确认收件条」（最稳防误加）' : 'LISTENER // 已切为「自动入栏（严滤亡者）」');
      app.rerender();
    };
    const inboxClr = el.querySelector('#gt-inbox-clear');
    if (inboxClr) inboxClr.onclick = async () => {
      const names = (sl.pendingInbox || []).map((p) => p && p.name).filter(Boolean);
      names.forEach((n) => L().dismissPending(app.store, n, { ignore: true }));
      await app.store.saveAll();
      app.showToast('LISTENER // 已忽略全部待确认人物');
      app.rerender();
    };
    el.querySelectorAll('[data-inbox-ok]').forEach((b) => {
      b.onclick = async () => {
        const nm = b.getAttribute('data-inbox-ok');
        L().approvePending(app.store, nm);
        await app.store.saveAll();
        app.showToast('CONTACTS // 已加入聊天栏：' + nm);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-inbox-no]').forEach((b) => {
      b.onclick = async () => {
        const nm = b.getAttribute('data-inbox-no');
        L().dismissPending(app.store, nm, { ignore: true });
        await app.store.saveAll();
        app.showToast('LISTENER // 已忽略：' + nm);
        app.rerender();
      };
    });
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
    el.querySelector('#gt-scan-now').onclick = async () => {
      await L().scanNow(app, { silent: false });
      app.rerender();
    };
    el.querySelector('#gt-ai-scan').onclick = () => L().aiDeepScanStory(app);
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
    el.querySelectorAll('[data-to-stu]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const tid = b.getAttribute('data-to-stu');
        L().addContactToStudio(app.store, tid);
        const prof = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid);
        if (prof) STU().selectCandidate({ id: tid, name: prof.nickname || prof.realName || tid, avatar: S().getActiveAvatar(prof) });
        await app.store.saveAll();
        app.openTab('studio');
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
          st.groups = st.groups.filter((g) => g.groupId !== id);
          st.pinnedGroups = st.pinnedGroups.filter((g) => g !== id);
        } else {
          const prof = st.profiles[id] || st.friends.find((f) => f.terminalId === id);
          const cname = (prof && (prof.nickname || prof.realName)) || id;
          const fItem = st.friends.find((f) => f.terminalId === id);
          if (fItem && fItem.autoDetected) L().ignoreStoryName(app.store, cname);
          st.friends = st.friends.filter((f) => f.terminalId !== id);
          st.pinnedContacts = st.pinnedContacts.filter((c) => c !== id);
          try { await app.bridge.request('worldbook:deleteGardenChat', { contactName: cname, chatId: app.store.getChatId() }); } catch (_) {}
        }
        await app.store.saveAll();
        app.showToast('TERMINAL // 已删除（自动监听人物已加入忽略名单）');
        app.rerender();
      };
    });
  }

  function renderCreateGroupView(el, app) {
    const st = app.store.getState();
    const esc = S().esc;
    el.innerHTML = '<div class="gt-card is-dark" data-tag="GRP-NEW"><div class="gt-toolbar"><strong>发起群聊</strong><button type="button" class="gt-mini-btn" id="cg-back">← 返回</button></div>' +
      '<input class="ef-dark-in" id="cg-name" style="width:100%;max-width:none;margin:8px 0" placeholder="输入群聊名称...">' +
      '<div style="font-size:10px;opacity:0.75;margin-bottom:4px">勾选群成员（至少 1 位好友）：</div>' +
      '<div style="display:flex;flex-direction:column;gap:5px;max-height:160px;overflow-y:auto">' +
      (st.friends.length ? st.friends.map((f) => '<label style="display:flex;align-items:center;gap:6px;font-size:11px"><input type="checkbox" class="cg-mem" value="' + esc(f.terminalId) + '"> ' + esc(f.nickname || f.realName || f.terminalId) + '</label>').join('') : '<div class="gt-empty">请先在「发现」添加好友</div>') +
      '</div><button type="button" class="ef-act-btn" id="cg-ok" style="margin-top:8px">✓ 创建群聊</button></div>';
    el.querySelector('#cg-back').onclick = () => app.openSubView(null);
    el.querySelector('#cg-ok').onclick = async () => {
      const name = el.querySelector('#cg-name').value.trim();
      const members = Array.from(el.querySelectorAll('.cg-mem:checked')).map((c) => c.value);
      if (!name || !members.length) { app.showToast('请填写群名并至少选择 1 位好友'); return; }
      const gid = 'GRP-' + Date.now().toString(36).toUpperCase();
      st.groups.push({ groupId: gid, groupName: name, members, avatar: S().generateAvatar(name), createdAt: new Date().toISOString() });
      await app.store.saveAll();
      app.showToast('GROUP // 群聊已创建');
      app.openSubView('group:' + gid);
    };
  }

  function renderChatBubbleHtml(m, idx, isGroup) {
    const esc = S().esc;
    const isImg = M().isImageContent(m.content);
    return '<div class="gt-msg ' + (m.sender === 'user' ? 'is-user' : 'is-peer') + '">' +
      (isGroup && m.sender !== 'user' ? '<div class="gt-msg-who">' + esc(m.senderLabel || m.sender) + '</div>' : '') +
      '<div class="gt-msg-line"><div class="gt-bubble' + (isImg ? ' is-img' : '') + '">' +
      (isImg ? '<img class="mt-img-msg" src="' + esc(m.content) + '" alt="">' : S().formatRichText(m.content)) +
      '</div><span class="gt-msg-acts">' +
      (!isImg ? '<button type="button" class="mt-act" data-cm-edit="' + idx + '" title="编辑消息">✎</button>' : '') +
      '<button type="button" class="mt-act is-del" data-cm-del="' + idx + '" title="删除消息">×</button></span></div></div>';
  }

  function renderChatStickerPop() {
    if (!chatUi.chatStickerOpen) return '';
    const esc = S().esc;
    return '<div class="mt-sticker-pop is-chat">' +
      '<div class="mt-stk-grid">' +
      M().BUILTIN_STICKERS.map((stk) =>
        '<button type="button" class="mt-stk-btn" data-chat-stk="' + esc(stk.src) + '" title="' + esc(stk.label) + '"><img src="' + esc(stk.src) + '" alt=""></button>'
      ).join('') +
      '</div><div class="mt-stk-tabs"><span style="font-size:10px;opacity:0.75">内置离线贴图</span><button type="button" class="gt-mini-btn" id="chat-stk-close">×</button></div></div>';
  }

  async function renderPrivateChat(el, app, tid) {
    const st = app.store.getState();
    const esc = S().esc;
    const prof = st.profiles[tid] || st.friends.find((f) => f.terminalId === tid) || { terminalId: tid, nickname: tid };
    const cname = prof.nickname || prof.realName || tid;
    const cav = S().getActiveAvatar(prof);
    const msgs = await app.store.loadChat(tid);

    const deadBanner = prof.vitalStatus === 'deceased'
      ? '<div class="gt-dead-notice"><span>† 该联系人已在最新剧情中判定失联/已故（' + esc(prof.vitalReason || '已故') + '）· 历史记录已保留</span><button type="button" class="gt-mini-btn is-accent" id="pc-revive">确认存活</button></div>'
      : '';

    el.innerHTML = '<div class="gt-chat-wrap">' +
      '<div class="gt-chat-hdr"><div style="min-width:0"><div style="font-size:12px;font-weight:800">' + esc(cname) + '</div><div style="font-family:var(--font-mono);font-size:9px;opacity:0.65">' + esc(tid) + '</div></div>' +
      '<div class="gt-btn-row"><button type="button" class="gt-mini-btn" id="pc-prof">档案</button><button type="button" class="gt-mini-btn" id="pc-stu" title="载入 Garden 剧场">🎬</button><button type="button" class="gt-mini-btn" id="pc-png" title="导出长图 PNG">📷</button><button type="button" class="gt-mini-btn" id="pc-sync">同步</button><button type="button" class="gt-mini-btn" id="pc-exp">TXT</button><button type="button" class="gt-mini-btn is-danger" id="pc-clr">清空</button><button type="button" class="gt-mini-btn" id="pc-back">←</button></div></div>' +
      deadBanner +
      '<div class="gt-chat-msgs" id="pc-msgs">' + (msgs.length ? msgs.map((m, i) => renderChatBubbleHtml(m, i, false)).join('') : '<div class="gt-empty">发送第一条消息开始私聊…（支持富文本、贴图与图片）</div>') + '</div>' +
      '<div class="gt-typing" id="pc-typing">● ' + esc(cname) + ' 正在输入…</div>' +
      renderChatStickerPop() +
      '<div class="gt-composer"><button type="button" class="gt-mini-btn" id="pc-stk" title="发送贴图">☺</button><button type="button" class="gt-mini-btn" id="pc-img" title="发送图片">🖼</button>' +
      '<input class="ef-dark-in" id="pc-in" placeholder="输入消息（支持 **粗体** ||剧透||）Enter发送..." ' + (app.busy ? 'disabled' : '') + '>' +
      '<button type="button" class="ef-act-btn" id="pc-send" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '...' : '发送') + '</button></div></div>';

    const box = el.querySelector('#pc-msgs');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#pc-back').onclick = () => { chatUi.chatStickerOpen = false; app.openSubView(null); };
    const pcRev = el.querySelector('#pc-revive');
    if (pcRev) pcRev.onclick = async () => {
      L().confirmAliveAndAdd(app.store, cname);
      await app.store.saveAll();
      app.showToast('LISTENER // 已恢复存活状态：' + cname);
      app.rerender();
    };
    el.querySelector('#pc-prof').onclick = () => app.openSubView('profile:' + tid);
    el.querySelector('#pc-stu').onclick = () => {
      const talks = msgs.map((m) => ({ type: m.sender === 'user' ? 1 : 0, Name: m.sender === 'user' ? '玩家' : cname, Avatar: m.sender === 'user' ? '' : cav, content: m.content }));
      STU().importMessagesToStudio(app, talks, [{ id: tid, name: cname, avatar: cav }]);
      STU().selectCandidate({ id: tid, name: cname, avatar: cav });
      app.showToast('STUDIO // 已将私聊载入 Garden 剧场');
      app.openTab('studio');
    };
    el.querySelector('#pc-png').onclick = async () => {
      if (!msgs.length) { app.showToast('没有可导出的记录'); return; }
      const talks = msgs.map((m) => ({ type: m.sender === 'user' ? 1 : 0, Name: m.sender === 'user' ? '玩家' : cname, Avatar: m.sender === 'user' ? '' : cav, flag: 2, content: m.content }));
      M().recalcAllFlags(talks);
      await M().exportTalksToPng(talks, { theme: (st.momoSettings && st.momoSettings.theme) || 'garden', title: cname + ' · 花园终端' });
      app.showToast('CHAT // 已导出长图 PNG');
    };
    el.querySelector('#pc-sync').onclick = async () => {
      const r = await app.bridge.request('worldbook:syncGardenChat', { contactName: cname, terminalId: tid, messages: await app.store.loadChat(tid), chatId: app.store.getChatId() });
      app.showToast(r && r.ok ? 'SYNC // 已同步至世界书' : 'SYNC // 同步未就绪');
    };
    el.querySelector('#pc-exp').onclick = async () => {
      const all = await app.store.loadChat(tid);
      downloadText('花园终端_' + cname + '.txt', all.map((m) => '[' + (m.time || '') + '] ' + (m.sender === 'user' ? '我' : cname) + ': ' + (M().isImageContent(m.content) ? '[图片]' : m.content)).join('\n'));
    };
    el.querySelector('#pc-clr').onclick = async () => {
      await app.store.clearChat(tid);
      try { await app.bridge.request('worldbook:deleteGardenChat', { contactName: cname, chatId: app.store.getChatId() }); } catch (_) {}
      app.showToast('CHAT // 已清空记录');
      app.rerender();
    };
    el.querySelector('#pc-stk').onclick = () => { chatUi.chatStickerOpen = !chatUi.chatStickerOpen; app.rerender(); };
    const stkClose = el.querySelector('#chat-stk-close');
    if (stkClose) stkClose.onclick = () => { chatUi.chatStickerOpen = false; app.rerender(); };
    el.querySelectorAll('[data-chat-stk]').forEach((b) => {
      b.onclick = async () => {
        chatUi.chatStickerOpen = false;
        await app.store.appendChat(tid, 'user', b.getAttribute('data-chat-stk'), null, app.store.getChatId());
        app.rerender();
      };
    });
    el.querySelector('#pc-img').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 512 });
        if (!src) return;
        await app.store.appendChat(tid, 'user', src, null, app.store.getChatId());
        app.rerender();
      } catch (err) { app.showToast(err.message || '图片发送失败'); }
    };
    el.querySelectorAll('[data-cm-del]').forEach((b) => {
      b.onclick = async () => {
        await app.store.deleteChatMessage(tid, Number(b.getAttribute('data-cm-del')));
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
          await app.store.updateChatMessage(tid, idx, ta.value);
          app.rerender();
        };
      };
    });

    const doSend = async () => {
      if (app.busy) return;
      const inp = el.querySelector('#pc-in');
      const text = inp ? inp.value.trim() : '';
      if (!text) return;
      const originCid = app.store.getChatId();
      app.busy = true;
      const gCtx = await app.ensureGardenContext();
      await app.store.appendChat(tid, 'user', text, gCtx && gCtx.worldTime, originCid);
      app.rerender();
      try {
        let fullProf = st.profiles[tid] || prof;
        if (!fullProf.description) {
          try {
            const pr = await app.bridge.request('api:call', { messages: P().buildProfilePrompt(gCtx, tid, cname), options: { maxTokens: 2048 } });
            const parsed = P().parseAIResponse(pr && pr.text);
            if (parsed) { fullProf = Object.assign({}, fullProf, parsed, { terminalId: tid, avatar: fullProf.avatar || S().generateAvatar(parsed.nickname || cname) }); st.profiles[tid] = fullProf; await app.store.saveAll(); }
          } catch (_) {}
        }
        const hist = await app.store.loadChat(tid, originCid);
        const res = await app.bridge.request('api:call', { messages: P().buildChatPrompt(gCtx, fullProf, hist, text), options: { maxTokens: 800, temperature: 0.85 } });
        const lines = String((res && res.text) || '').trim().split('\n').map((l) => l.trim()).filter((l) => l && !/^[-—─━=*~_]{2,}$/.test(l));
        const replies = lines.length ? lines : ['（对方沉默了一会儿）'];
        for (const line of replies) {
          const typ = document.getElementById('pc-typing');
          if (typ) typ.classList.add('is-show');
          await S().sleep(app.store.getDelayMs(line, false));
          await app.store.appendChat(tid, 'contact', line, gCtx && gCtx.worldTime, originCid);
          if (app.isViewing('chat:' + tid, originCid)) app.rerender();
        }
        app.store.scheduleSync(tid, cname, originCid);
      } catch (err) {
        await app.store.appendChat(tid, 'contact', '（发送失败：' + ((err && err.message) || '接口错误') + '）', null, originCid);
      } finally {
        app.busy = false;
        if (app.isViewing('chat:' + tid, originCid)) app.rerender();
      }
    };
    el.querySelector('#pc-send').onclick = doSend;
    el.querySelector('#pc-in').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
  }

  async function renderGroupChat(el, app, gid) {
    const st = app.store.getState();
    const esc = S().esc;
    const grp = st.groups.find((g) => g.groupId === gid);
    if (!grp) { app.openSubView(null); return; }
    const msgs = await app.store.loadGroupChat(gid);

    el.innerHTML = '<div class="gt-chat-wrap">' +
      '<div class="gt-chat-hdr"><div><div style="font-size:12px;font-weight:800">' + esc(grp.groupName) + ' (' + grp.members.length + ')</div><div style="font-family:var(--font-mono);font-size:9px;opacity:0.65">' + esc(gid) + '</div></div>' +
      '<div class="gt-btn-row"><button type="button" class="gt-mini-btn" id="gc-stu" title="载入 Garden 剧场">🎬</button><button type="button" class="gt-mini-btn" id="gc-png" title="导出长图 PNG">📷</button><button type="button" class="gt-mini-btn" id="gc-cfg">群设置</button><button type="button" class="gt-mini-btn" id="gc-back">←</button></div></div>' +
      '<div class="gt-chat-msgs" id="gc-msgs">' + (msgs.length ? msgs.map((m, i) => renderChatBubbleHtml(m, i, true)).join('') : '<div class="gt-empty">在群里发条消息打个招呼吧…</div>') + '</div>' +
      '<div class="gt-typing" id="gc-typing">● 群成员正在回复…</div>' +
      renderChatStickerPop() +
      '<div class="gt-composer"><button type="button" class="gt-mini-btn" id="gc-stk" title="发送贴图">☺</button><button type="button" class="gt-mini-btn" id="gc-img" title="发送图片">🖼</button>' +
      '<input class="ef-dark-in" id="gc-in" placeholder="发送群消息..." ' + (app.busy ? 'disabled' : '') + '>' +
      '<button type="button" class="ef-act-btn" id="gc-send" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '...' : '发送') + '</button></div></div>';

    const box = el.querySelector('#gc-msgs');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#gc-back').onclick = () => { chatUi.chatStickerOpen = false; app.openSubView(null); };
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
    el.querySelector('#gc-stu').onclick = () => {
      const cands = grp.members.map((mid) => {
        const mp = st.profiles[mid] || st.friends.find((f) => f.terminalId === mid) || { terminalId: mid, nickname: mid };
        return { id: mid, name: mp.nickname || mp.realName || mid, avatar: S().getActiveAvatar(mp) };
      });
      STU().importMessagesToStudio(app, buildGroupTalks(), cands);
      app.showToast('STUDIO // 已将群聊载入 Garden 剧场');
      app.openTab('studio');
    };
    el.querySelector('#gc-png').onclick = async () => {
      if (!msgs.length) { app.showToast('没有可导出的记录'); return; }
      const talks = buildGroupTalks();
      M().recalcAllFlags(talks);
      await M().exportTalksToPng(talks, { theme: (st.momoSettings && st.momoSettings.theme) || 'garden', title: grp.groupName + ' · 群聊' });
      app.showToast('GROUP // 已导出长图 PNG');
    };
    el.querySelector('#gc-stk').onclick = () => { chatUi.chatStickerOpen = !chatUi.chatStickerOpen; app.rerender(); };
    const gcStkCl = el.querySelector('#chat-stk-close');
    if (gcStkCl) gcStkCl.onclick = () => { chatUi.chatStickerOpen = false; app.rerender(); };
    el.querySelectorAll('[data-chat-stk]').forEach((b) => {
      b.onclick = async () => {
        chatUi.chatStickerOpen = false;
        await app.store.appendGroupChat(gid, 'user', b.getAttribute('data-chat-stk'), '我', null, app.store.getChatId());
        app.rerender();
      };
    });
    el.querySelector('#gc-img').onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 512 });
        if (!src) return;
        await app.store.appendGroupChat(gid, 'user', src, '我', null, app.store.getChatId());
        app.rerender();
      } catch (err) { app.showToast(err.message || '图片发送失败'); }
    };
    el.querySelectorAll('[data-cm-del]').forEach((b) => {
      b.onclick = async () => {
        await app.store.deleteGroupMessage(gid, Number(b.getAttribute('data-cm-del')));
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
          await app.store.updateGroupMessage(gid, idx, ta.value);
          app.rerender();
        };
      };
    });

    const doSend = async () => {
      if (app.busy) return;
      const inp = el.querySelector('#gc-in');
      const text = inp ? inp.value.trim() : '';
      if (!text) return;
      const originCid = app.store.getChatId();
      app.busy = true;
      const gCtx = await app.ensureGardenContext();
      await app.store.appendGroupChat(gid, 'user', text, '我', gCtx && gCtx.worldTime, originCid);
      app.rerender();
      try {
        const members = grp.members.map((id) => st.profiles[id] || st.friends.find((f) => f.terminalId === id) || { terminalId: id, nickname: id });
        const hist = await app.store.loadGroupChat(gid, originCid);
        const res = await app.bridge.request('api:call', { messages: P().buildGroupChatPrompt(gCtx, grp, members, hist, text), options: { maxTokens: 1200, temperature: 0.85 } });
        const rawLines = String((res && res.text) || '').trim().split('\n').filter((l) => l.trim());
        for (const rl of rawLines) {
          const parsed = P().parseGroupReplyLine(rl, members);
          if (!parsed) continue;
          const typ = document.getElementById('gc-typing');
          if (typ) typ.classList.add('is-show');
          await S().sleep(app.store.getDelayMs(parsed.content, true));
          await app.store.appendGroupChat(gid, parsed.sender, parsed.content, parsed.senderLabel, gCtx && gCtx.worldTime, originCid);
          if (app.isViewing('group:' + gid, originCid)) app.rerender();
        }
      } catch (err) {
        await app.store.appendGroupChat(gid, 'system', '（群消息回复失败：' + ((err && err.message) || '接口错误') + '）', '系统', null, originCid);
      } finally {
        app.busy = false;
        if (app.isViewing('group:' + gid, originCid)) app.rerender();
      }
    };
    el.querySelector('#gc-send').onclick = doSend;
    el.querySelector('#gc-in').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
  }

  function renderGroupSettings(el, app, gid) {
    const st = app.store.getState();
    const esc = S().esc;
    const grp = st.groups.find((g) => g.groupId === gid);
    if (!grp) { app.openSubView(null); return; }
    const addable = st.friends.filter((f) => !grp.members.includes(f.terminalId));

    el.innerHTML = '<div class="gt-card is-dark" data-tag="GRP-CFG"><div class="gt-toolbar"><strong>群聊设置</strong><button type="button" class="gt-mini-btn" id="gs-back">← 返回群聊</button></div>' +
      '<div class="gt-field-grid"><div class="gt-field-box">群名称<input class="ef-dark-in" id="gs-name" value="' + esc(grp.groupName) + '"></div>' +
      '<div class="gt-field-box">群头像 URL<input class="ef-dark-in" id="gs-av" value="' + esc(grp.avatar && !grp.avatar.startsWith('data:image/svg') ? grp.avatar : '') + '" placeholder="留空自动生成"></div></div>' +
      '<div style="margin:8px 0 4px;font-size:10px;opacity:0.75">当前成员 (' + grp.members.length + ')：</div>' +
      '<div class="gt-btn-row">' + grp.members.map((mid) => {
        const mp = st.profiles[mid] || st.friends.find((f) => f.terminalId === mid);
        return '<button type="button" class="gt-mini-btn is-danger" data-rm="' + esc(mid) + '">' + esc((mp && (mp.nickname || mp.realName)) || mid) + ' ×</button>';
      }).join('') + '</div>' +
      (addable.length ? '<div style="margin:8px 0 4px;font-size:10px;opacity:0.75">邀请好友进群：</div><div class="gt-btn-row">' + addable.map((f) => '<button type="button" class="gt-mini-btn" data-add="' + esc(f.terminalId) + '">+ ' + esc(f.nickname || f.realName || f.terminalId) + '</button>').join('') + '</div>' : '') +
      '<div class="gt-btn-row" style="margin-top:10px"><button type="button" class="ef-act-btn" id="gs-save">✓ 保存</button><button type="button" class="gt-mini-btn is-danger" id="gs-del">删除群聊</button></div></div>';

    el.querySelector('#gs-back').onclick = () => app.openSubView('group:' + gid);
    el.querySelector('#gs-save').onclick = async () => {
      const n = el.querySelector('#gs-name').value.trim();
      const av = el.querySelector('#gs-av').value.trim();
      if (n) grp.groupName = n;
      grp.avatar = av || S().generateAvatar(grp.groupName);
      await app.store.saveAll();
      app.showToast('GROUP // 群设置已保存');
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
      await app.store.saveAll();
      app.showToast('GROUP // 群聊已删除');
      app.openSubView(null);
    };
  }

  window.LPGardenChat = { renderContactsView, renderCreateGroupView, renderPrivateChat, renderGroupChat, renderGroupSettings };
})();
