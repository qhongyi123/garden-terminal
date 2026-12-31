(function () {
  'use strict';

  const D = () => window.LPPollenDateData;
  const esc = (v) => D().esc(v);
  const ico = (n, c) => D().ico(n, c);
  const typeCls = (t) => (t === '伊菈' ? 'is-ira' : 'is-eve');

  function renderJoinChatBtn(state, ui, person, idleLabel, withIcon) {
    const inChat = state.chats.some((c) => c.id === person.id);
    const isThisGen = Boolean(ui && ui.charGenId === person.id);
    const isLocked = Boolean(ui && ui.charGenId && ui.charGenId !== person.id && !inChat);
    const label = isThisGen ? '档案生成中…' : (inChat ? '去私聊' : idleLabel);
    const cls = 'pd-primary-btn' + (isThisGen ? ' is-loading' : (isLocked ? ' is-busy-locked' : ''));
    const aria = isLocked ? ' aria-disabled="true"' : '';
    const inner = withIcon ? (ico('chat') + '<span>' + esc(label) + '</span>') : esc(label);
    return '<button type="button" class="' + cls + '" data-pd="friend:add:' + esc(person.id) + '"' + aria + '>' + inner + '</button>';
  }

  function renderPollination(state, ui, region) {
    const shortlistCnt = state.shortlistIds.length;
    const myPrefs = Array.isArray(state.profile?.myPrefs) ? state.profile.myPrefs : [];

    const topTabs = '<div class="pd-top-tabs" role="tablist" aria-label="传粉栏目">' +
      '<button type="button" role="tab" aria-selected="' + (ui.sub === 'recommend' ? 'true' : 'false') + '" class="pd-top-tab' + (ui.sub === 'recommend' ? ' is-on' : '') + '" data-pd="sub:recommend">传粉大厅</button>' +
      '<button type="button" role="tab" aria-selected="' + (ui.sub === 'encounter' ? 'true' : 'false') + '" class="pd-top-tab' + (ui.sub === 'encounter' ? ' is-on' : '') + '" data-pd="sub:encounter">盲盒偶遇 (' + state.deckIds.length + ')</button>' +
    '</div>';

    const isBusy = Boolean(ui.refreshing);
    const isRecBusy = isBusy && ui.refreshMode === 'recommend';
    const isDeckRefreshBusy = isBusy && ui.refreshMode === 'deck-refresh';
    const isDeckAppendBusy = isBusy && ui.refreshMode === 'deck-append';
    const refreshBtnHtml = '<button type="button" class="pd-primary-btn' + (isRecBusy ? ' is-loading' : '') + '" data-pd="refresh"' + (isBusy ? ' disabled aria-busy="true"' : '') + '>' + ico('refresh') + '<span>' + (isRecBusy ? '生成中…' : '换一批') + '</span></button>';
    const deckRefreshBtnHtml = '<button type="button" class="pd-primary-btn' + (isDeckRefreshBusy ? ' is-loading' : '') + '" data-pd="deck:refresh"' + (isBusy ? ' disabled aria-busy="true"' : '') + '>' + ico('refresh') + '<span>' + (isDeckRefreshBusy ? '生成中…' : '换一批') + '</span></button>';
    const deckAppendBtnHtml = '<button type="button" class="pd-pill-btn' + (isDeckAppendBusy ? ' is-loading' : '') + '" data-pd="deck:append"' + (isBusy ? ' disabled aria-busy="true"' : '') + '>' + ico('plus') + '<span>' + (isDeckAppendBusy ? '追加中…' : '加一批') + '</span></button>';

    if (ui.sub === 'encounter') {
      const deckProfiles = state.deckIds.map((id) => state.profiles.find((p) => p.id === id)).filter(Boolean);
      const topCards = deckProfiles.slice(0, 3);
      if (!topCards.length) {
        return topTabs + '<div class="pd-card" style="text-align:center;padding:34px 18px;margin-top:6px;display:flex;flex-direction:column;align-items:center;gap:10px">' +
          '<div style="width:48px;height:48px;border-radius:16px;background:var(--pd-rose-soft);color:var(--pd-rose-deep);display:grid;place-items:center">' + ico('cards') + '</div>' +
          '<strong style="font-size:15px">盲盒堆里暂时没有卡片啦</strong>' +
          '<p style="font-size:12.5px;color:var(--pd-mid)">盲盒全随机无分类限制，点击下方「换一批」即可随机生成 6~10 张人物盲盒~</p>' +
          deckRefreshBtnHtml +
        '</div>';
      }
      const stackHtml = topCards.slice().reverse().map((p, rIdx) => {
        const idxFromTop = topCards.length - 1 - rIdx;
        const cls = idxFromTop === 0 ? 'is-top' : idxFromTop === 1 ? 'is-back-1' : 'is-back-2';
        const nm = p.revealed ? p.realName : (p.nickname || p.alias);
        const sexType = p.sexType || p.constitution || '伊芙';
        const isFlipped = idxFromTop === 0 && Boolean(ui.deckFlipped);
        const bPhotos = Array.isArray(p.bodyPhotos) ? p.bodyPhotos : [];
        const frontHtml =
          '<div class="pd-velvet-id">' +
            '<div class="pd-velvet-name-row"><strong>' + esc(nm) + '</strong><span class="pd-badge ' + typeCls(sexType) + '">' + esc(sexType) + '</span></div>' +
          '</div>' +
          '<div class="pd-velvet-sensory">' +
            '<div><span>外形</span><b>' + esc(p.appearance || '暂无外形描述') + '</b></div>' +
          '</div>' +
          '<blockquote class="pd-velvet-quote">“' + esc(p.personalRequest || p.quote || '') + '”</blockquote>' +
          ((p.tags && p.tags.length)
            ? '<div class="pd-tag-row">' + p.tags.map((t) => '<span class="pd-velvet-tag">' + esc(t) + '</span>').join('') + '</div>'
            : '') +
          '<div class="pd-velvet-foot"><span>' + (bPhotos.length ? ('含 ' + bPhotos.length + ' 张关键部位照片') : '无关键部位照片') + '</span><span class="pd-velvet-flip-tip">' + ico('flip') + ' 轻点卡片翻看身体关键部位照片</span></div>';

        const backHtml =
          '<div class="pd-velvet-top">' +
            '<span class="pd-velvet-intent">身体关键部位照片 · ' + esc(nm) + '</span>' +
            '<span class="pd-badge ' + typeCls(sexType) + '">' + esc(sexType) + '</span>' +
          '</div>' +
          (bPhotos.length
            ? bPhotos.map((bp) => '<div class="pd-velvet-back-sec"><small>' + esc(bp.part) + '</small><p>' + esc(bp.description) + '</p></div>').join('')
            : '<div class="pd-velvet-back-sec"><small>关键部位照片</small><p>该角色暂未上传关键部位照片描述。</p></div>') +
          '<div class="pd-velvet-foot"><span>' + esc(sexType) + '</span><span class="pd-velvet-flip-tip">' + ico('flip') + ' 轻点翻回正面</span></div>';

        return '<article class="pd-swipe-card pd-velvet-card is-tone-' + esc(p.tone || 'rose') + ' ' + cls + (isFlipped ? ' is-flipped' : '') + '"' + (idxFromTop === 0 ? ' data-pd-swipe="1"' : '') + '>' +
          (idxFromTop === 0 ? '<span class="pd-stamp pd-stamp-like">左滑喜欢 · 入备选</span><span class="pd-stamp pd-stamp-pass">右滑划走</span>' : '') +
          '<div class="pd-velvet-inner">' + (isFlipped ? backHtml : frontHtml) + '</div>' +
        '</article>';
      }).join('');

      return topTabs + '<div class="pd-deck-wrap">' +
        '<div class="pd-deck-hint"><span>← <b>左滑</b>心动入备选</span><span>·</span><span><b>轻点</b>翻转看关键部位照片</span><span>·</span><span><b>右滑</b>划走 →</span>' + (state.settings.leftSwipeAutoFriend ? '<span class="pd-badge is-gold">左滑自动加好友</span>' : '') + '</div>' +
        '<div class="pd-deck-stack">' + stackHtml + '</div>' +
        '<div class="pd-deck-ctrls">' +
          deckRefreshBtnHtml +
          deckAppendBtnHtml +
        '</div>' +
      '</div>';
    }

    const baseFilters = [['伊菈', '伊菈'], ['伊芙', '伊芙'], ['all', '无要求']];
    const paceFilters = D().PACE_FILTERS || ['单人', '多人', '仅口交', '仅手交', '仅肛交', '仅性交'];
    const venueFilters = D().VENUE_FILTERS || ['娱乐区', '宿舍区', '野战', '面谈'];
    const availParts = D().getAvailableBodyParts ? D().getAvailableBodyParts(state.settings) : ['小穴', '菊穴', '阴茎', '乳房'];
    const isAllParts = ui.bodyPartsFlt === null;
    const selectedParts = isAllParts ? availParts : ui.bodyPartsFlt.filter((p) => availParts.includes(p));
    const activeFltCount = (ui.flt && ui.flt !== 'all' ? 1 : 0)
      + (ui.paceFlt && ui.paceFlt !== 'all' ? 1 : 0)
      + (ui.venueFlt && ui.venueFlt !== 'all' ? 1 : 0)
      + (!isAllParts ? 1 : 0);

    const genCfgVal = state.settings?.generateCount;
    const isAutoGen = genCfgVal === 'auto' || genCfgVal == null || genCfgVal === '';
    const genCountNum = isAutoGen ? 6 : Math.max(1, Math.min(12, Number(genCfgVal) || 6));

    const pool = state.recommendIds.map((id) => state.profiles.find((p) => p.id === id)).filter(Boolean);
    const list = pool.filter((p) => {
      if (ui.flt === '伊菈' || ui.flt === '伊芙') { if (p.constitution !== ui.flt) return false; }
      if (ui.paceFlt && ui.paceFlt !== 'all') {
        const paceHit = p.pace === ui.paceFlt
          || (p.tags || []).includes(ui.paceFlt)
          || String(p.pref || '').includes(ui.paceFlt);
        if (!paceHit) return false;
      }
      if (ui.venueFlt && ui.venueFlt !== 'all') {
        const venueHit = p.venueKey === ui.venueFlt
          || (p.tags || []).includes(ui.venueFlt)
          || String(p.pref || '').includes(ui.venueFlt);
        if (!venueHit) return false;
      }
      return true;
    });

    const customPrefVal = String(state.settings?.customPreference || '');
    const actionBar = '<div class="pd-action-bar">' +
      '<div class="pd-action-left">' +
        '<button type="button" class="pd-pill-btn pd-cat-toggle' + (ui.filterOpen || activeFltCount ? ' is-on' : '') + '" data-pd="filter:toggle" aria-expanded="' + (ui.filterOpen ? 'true' : 'false') + '">' +
          ico('sliders') +
          '<span>分类' + (activeFltCount ? (' (' + activeFltCount + ')') : '') + '</span>' +
          '<span class="pd-cat-arrow">' + (ui.filterOpen ? '▴' : '▾') + '</span>' +
        '</button>' +
        '<input id="pd-custom-pref" class="pd-pref-input" type="text" value="' + esc(customPrefVal) + '" placeholder="输入自定义偏好（自动保留）…">' +
      '</div>' +
      '<div class="pd-action-right">' +
        refreshBtnHtml +
        '<button type="button" class="pd-pill-btn pd-gear-btn' + (ui.genCfgOpen ? ' is-on' : '') + '" data-pd="gencfg:toggle" title="设置每次生成的档案数量" aria-label="设置每次生成的档案数量">' +
          ico('gear') +
          '<span class="pd-gear-lbl">' + (isAutoGen ? '6-8' : (genCountNum + '个')) + '</span>' +
        '</button>' +
      '</div>' +
    '</div>';

    const genCfgBox = ui.genCfgOpen
      ? ('<div class="pd-gencfg-panel">' +
          '<div class="pd-gencfg-hd"><strong>每次生成档案数量</strong><small>仅作用于传粉大厅（盲盒偶遇固定随机 6~10 张）</small></div>' +
          '<div class="pd-filter-row" style="flex-wrap:wrap">' +
            '<button type="button" class="pd-chip' + (isAutoGen ? ' is-on' : '') + '" data-pd="gencfg:auto">默认随机 (6~8个)</button>' +
            [2, 4, 6, 8, 10].map((n) => '<button type="button" class="pd-chip' + (!isAutoGen && genCountNum === n ? ' is-on' : '') + '" data-pd="gencfg:set:' + n + '">' + n + ' 个</button>').join('') +
            '<div class="pd-stepper">' +
              '<button type="button" class="pd-step-btn" data-pd="gencfg:step:dec" aria-label="减少">−</button>' +
              '<span class="pd-step-val">' + (isAutoGen ? '6~8' : genCountNum) + '</span>' +
              '<button type="button" class="pd-step-btn" data-pd="gencfg:step:inc" aria-label="增加">+</button>' +
            '</div>' +
          '</div>' +
        '</div>')
      : '';

    const filterBox = ui.filterOpen
      ? ('<div class="pd-filter-panel">' +
          '<div class="pd-filter-row"><span class="pd-flt-lbl">性型</span>' + baseFilters.map(([k, lbl]) => '<button type="button" class="pd-chip' + ((ui.flt || 'all') === k ? ' is-on' : '') + '" data-pd="flt:' + esc(k) + '">' + esc(lbl) + '</button>').join('') + '</div>' +
          '<div class="pd-filter-row"><span class="pd-flt-lbl">偏好</span>' + paceFilters.map((k) => '<button type="button" class="pd-chip' + (ui.paceFlt === k ? ' is-on' : '') + '" data-pd="pace:' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div>' +
          '<div class="pd-filter-row"><span class="pd-flt-lbl">场地</span>' + venueFilters.map((k) => '<button type="button" class="pd-chip' + (ui.venueFlt === k ? ' is-on' : '') + '" data-pd="venue:' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div>' +
          '<div class="pd-filter-row" style="flex-wrap:wrap"><span class="pd-flt-lbl">偏好部位</span>' +
            '<button type="button" class="pd-chip' + (isAllParts ? ' is-on' : '') + '" data-pd="bpart:all">无特定偏好</button>' +
            availParts.map((part) => '<button type="button" class="pd-chip' + (selectedParts.includes(part) ? ' is-on' : '') + '" data-pd="bpart:tog:' + esc(part) + '">' + esc(part) + '</button>').join('') +
          '</div>' +
        '</div>')
      : '';

    return topTabs + actionBar + genCfgBox + filterBox +
      (list.length ? '<div class="pd-rec-list">' + list.map((p) => {
        const inShort = state.shortlistIds.includes(p.id);
        const inChat = state.chats.some((c) => c.id === p.id);
        const nm = p.revealed ? p.realName : (p.nickname || p.alias);
        const sexType = p.sexType || p.constitution || '伊芙';
        const bPhotos = Array.isArray(p.bodyPhotos) ? p.bodyPhotos : [];
        return '<article class="pd-sensory-card">' +
          '<div class="pd-sensory-body">' +
            '<div class="pd-sensory-hdr">' +
              '<img class="pd-av" src="' + esc(D().makeAvatar(nm)) + '" alt="">' +
              '<div class="pd-sensory-id">' +
                '<div class="pd-sensory-name"><strong>' + esc(nm) + '</strong><span class="pd-badge ' + typeCls(sexType) + '">' + esc(sexType) + '</span></div>' +
                (p.revealed && p.realName ? '<div class="pd-sensory-sub">实名：' + esc(p.realName) + '</div>' : '') +
              '</div>' +
            '</div>' +
            '<div class="pd-sensory-box">' +
              '<div class="pd-sensory-kv"><span>外形</span><p>' + esc(p.appearance || '暂无外形描述') + '</p></div>' +
            '</div>' +
            (bPhotos.length
              ? '<div class="pd-bphoto-list is-compact"><div class="pd-bphoto-title">关键部位照片</div>' + bPhotos.map((bp) => '<div class="pd-bphoto-item"><span>' + esc(bp.part) + '</span><p>' + esc(bp.description) + '</p></div>').join('') + '</div>'
              : '') +
            '<p class="pd-rec-quote">“' + esc(p.personalRequest || p.quote || '') + '”</p>' +
            ((p.tags && p.tags.length) ? '<div class="pd-tag-row">' + p.tags.map((t) => '<span class="pd-badge">' + esc(t) + '</span>').join('') + '</div>' : '') +
            '<div class="pd-rec-acts">' +
              '<button type="button" class="pd-pill-btn" data-pd="detail:open:' + esc(p.id) + '">看详情</button>' +
              '<div style="display:flex;gap:5px">' +
                '<button type="button" class="pd-pill-btn' + (inShort ? ' is-on' : '') + '" data-pd="' + (inShort ? 'shortlist:rm:' : 'shortlist:add:') + esc(p.id) + '">' + ico('heart') + '<span>' + (inShort ? '已备选' : '入备选') + '</span></button>' +
                renderJoinChatBtn(state, ui, p, '直接撩', false) +
              '</div>' +
            '</div>' +
          '</div>' +
        '</article>';
      }).join('') + '</div>' : '<div class="pd-card" style="text-align:center;padding:30px;color:var(--pd-soft)">当前列表为空，点击右上「换一批」生成新的人物档案吧~</div>');
  }

  function renderChat(state, ui) {
    if (!state.chats.length) {
      return '<div class="pd-card" style="text-align:center;padding:34px 18px;display:flex;flex-direction:column;align-items:center;gap:10px">' +
        '<strong>还没有开启的私聊会话</strong><p style="font-size:12.5px;color:var(--pd-mid)">去「传粉」推荐栏或偶遇卡片堆里左滑喜欢、加一位巡防官好友吧~</p>' +
        '<button type="button" class="pd-primary-btn" data-pd="tab:pollination">去传粉大厅挑人</button></div>';
    }
    const active = state.chats.find((c) => c.id === ui.chatId) || state.chats[0];
    const partner = state.profiles.find((p) => p.id === active.id);
    const pName = D().displayName(partner, active);
    const listHtml = state.chats.map((c) => {
      const p = state.profiles.find((x) => x.id === c.id);
      if (!p) return '';
      const nm = D().displayName(p, c);
      const lastMsg = c.messages[c.messages.length - 1];
      return '<button type="button" class="pd-thread-item' + (c.id === active.id ? ' is-on' : '') + '" data-pd="chat:open:' + esc(c.id) + '">' +
        '<div style="flex:1;min-width:0">' +
          '<div style="display:flex;align-items:center;gap:4px"><strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(nm) + '</strong>' + (c.unread ? '<span class="pd-badge" style="padding:0 5px">' + c.unread + '</span>' : '') + '</div>' +
          '<small style="display:block;font-size:11px;color:var(--pd-soft);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (lastMsg ? esc(lastMsg.invite ? '【约见邀请】' : lastMsg.text) : '已开启私聊') + '</small>' +
        '</div>' +
      '</button>';
    }).join('');

    const msgsHtml = active.messages.length ? active.messages.map((m) => {
      if (m.invite) {
        const iv = m.invite;
        return '<div class="pd-invite-card">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><strong style="color:var(--pd-rose-deep);font-size:13px">花粉 · 约见邀请</strong><span class="pd-badge ' + (iv.status === '已确认赴约' ? 'is-green' : 'is-gold') + '">' + esc(iv.status) + '</span></div>' +
          '<div style="font-size:12.5px;font-weight:700">' + esc(iv.venue) + '</div>' +
          '<div style="font-size:12px;color:var(--pd-mid)">时间：' + esc(iv.time) + '</div>' +
          (iv.note ? '<div style="font-size:11.5px;color:var(--pd-soft)">附带私信：' + esc(iv.note) + '</div>' : '') +
          (iv.status === '已确认赴约' && iv.dateId ? '<div style="display:flex;justify-content:flex-end;margin-top:2px"><button type="button" class="pd-gold-btn" data-pd="date:push:' + esc(iv.dateId) + '">' + ico('send') + '<span>推送约见剧情到酒馆</span></button></div>' : '') +
        '</div>';
      }
      return '<div class="pd-msg' + (m.from === 'me' ? ' is-me' : '') + '">' + esc(m.text) + '</div>';
    }).join('') : '<div style="margin:auto;text-align:center;font-size:12px;color:var(--pd-soft);padding:18px 12px">已开启私聊，发一条消息开始对话吧~</div>';

    const isMaskLoading = Boolean(ui && ui.charGenId === active.id);
    const isMaskError = Boolean(!isMaskLoading && partner && !partner.characterProfile && partner.charGenStatus === 'error');
    const isMasked = isMaskLoading || isMaskError;
    const maskHtml = isMaskLoading
      ? '<div class="pd-chat-mask" role="status"><div class="pd-chat-mask-card">' + ico('refresh') + '<strong>正在生成该人物</strong></div></div>'
      : (isMaskError
          ? '<div class="pd-chat-mask" role="alert"><div class="pd-chat-mask-card"><strong>人物生成失败，请重试</strong><button type="button" class="pd-primary-btn" data-pd="chargen:retry:' + esc(active.id) + '">重新生成</button></div></div>'
          : '');

    return '<div class="pd-chat-shell">' +
      '<aside class="pd-thread-list" aria-label="花粉私聊列表">' + listHtml + '</aside>' +
      '<section class="pd-chat-pane' + (isMasked ? ' is-masked' : '') + '">' +
        '<header class="pd-chat-hdr">' +
          '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
            '<div><div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap"><strong style="font-size:14px">' + esc(pName) + '</strong>' +
              (partner ? '<span class="pd-badge ' + typeCls(partner.sexType || partner.constitution) + '">' + esc(partner.sexType || partner.constitution) + '</span>' : '') +
              '<span class="pd-badge' + (active.revealed ? ' is-green' : ' is-gold') + '">' + (active.revealed ? '已互透真名' : '匿名保护中') + '</span>' +
            '</div></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            (partner && partner.characterProfile ? '<button type="button" class="pd-pill-btn" data-pd="detail:open:' + esc(active.id) + '">独立档案</button>' : '') +
            (!active.revealed ? '<button type="button" class="pd-pill-btn" data-pd="chat:reveal:' + esc(active.id) + '">' + ico('shield') + '<span>互透真名</span></button>' : '') +
            '<button type="button" class="pd-gold-btn" data-pd="invite:open:' + esc(active.id) + '">' + ico('calendar') + '<span>发起约见</span></button>' +
          '</div>' +
        '</header>' +
        '<div class="pd-chat-msgs" id="pd-chat-msgs">' + msgsHtml + '</div>' +
        '<div class="pd-chat-in"><input id="pd-chat-input" placeholder="匿名私信聊几句，或点击右上角发起约见…"><button type="button" class="pd-primary-btn" data-pd="chat:send">' + ico('send') + '<span>发送</span></button></div>' +
        maskHtml +
      '</section>' +
    '</div>';
  }

  function renderProfile(state, ui, region) {
    const p = state.profile;
    const s = state.settings;
    let subHtml = '';
    if (ui.meTab === 'dates') {
      subHtml = '<section class="pd-card" style="padding:8px 14px">' +
        (state.dates.length ? state.dates.map((d) => {
          const partner = state.profiles.find((x) => x.id === d.personId);
          const chat = state.chats.find((c) => c.id === d.personId);
          const nm = D().displayName(partner, chat);
          return '<div class="pd-row" style="flex-wrap:wrap">' +
            '<div style="flex:1;min-width:190px"><strong>' + esc(d.venue) + '</strong>' +
              '<div style="font-size:12px;color:var(--pd-mid)">同行：' + esc(nm) + '（' + esc(partner?.constitution || '伊芙') + '）· ' + esc(d.time) + '</div>' +
              ((d.note || d.boundary) ? '<div style="font-size:11.5px;color:var(--pd-soft)">' + esc(d.note ? ('附带私信：' + d.note) : ('默契边界：' + d.boundary)) + '</div>' : '') +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px"><span class="pd-badge is-green">' + esc(d.status) + '</span><button type="button" class="pd-gold-btn" data-pd="date:push:' + esc(d.id) + '">推送剧情到酒馆</button><button type="button" class="pd-pill-btn" data-pd="date:cancel:' + esc(d.id) + '">取消</button></div>' +
          '</div>';
        }).join('') : '<div style="text-align:center;padding:24px;color:var(--pd-soft)">还没有预约的约见行程，去私聊页发起约见吧~</div>') +
      '</section>';
    } else if (ui.meTab === 'settings') {
      const items = [
        ['anonDefault', '匿名花瓣代号保护', '默认只向未揭面对象展示昵称与属地，双方同意后才显示实名。'],
        ['sameRegionFirst', '同花区优先推荐', '「换一批」推荐池优先排列与当前共享属地一致的成员。'],
        ['leftSwipeAutoFriend', '偶遇左滑自动加好友', '开启后在偶遇卡片堆左滑喜欢，除放入备选栏外，自动加好友开启私聊。'],
        ['bodyPartFoot', '关键部位照片：开启「脚」', '单独开启后，分类的「偏好部位」与档案生成将包含脚部照片文字描述。'],
        ['bodyPartArmpit', '关键部位照片：开启「腋下」', '单独开启后，分类的「偏好部位」与档案生成将包含腋下照片文字描述。'],
        ['bodyPartMouth', '关键部位照片：开启「嘴巴」', '单独开启后，分类的「偏好部位」与档案生成将包含嘴巴照片文字描述。']
      ];
      subHtml = '<section class="pd-card" style="padding:6px 14px">' + items.map(([k, title, desc]) =>
        '<div class="pd-row"><div><strong style="font-size:13.5px">' + title + '</strong><small style="display:block;font-size:11.5px;color:var(--pd-soft)">' + desc + '</small></div>' +
        '<button type="button" class="pd-switch' + (s[k] ? ' is-on' : '') + '" data-pd="prof:tog:' + k + '">' + (s[k] ? '已开启' : '已关闭') + '</button></div>'
      ).join('') + '</section>';
    } else {
      const shortlist = state.shortlistIds.map((id) => state.profiles.find((x) => x.id === id)).filter(Boolean);
      subHtml = '<section class="pd-card" style="padding:6px 14px">' +
        (shortlist.length ? shortlist.map((x) => {
          const nm = x.revealed ? x.realName : x.alias;
          return '<div class="pd-row" style="flex-wrap:wrap">' +
            '<div style="display:flex;align-items:center;gap:9px;flex:1;min-width:180px"><img class="pd-av" src="' + esc(D().makeAvatar(nm)) + '" alt=""><div><strong>' + esc(nm) + '</strong> <span class="pd-badge ' + typeCls(x.constitution) + '">' + esc(x.constitution) + '</span><small style="display:block;font-size:11.5px;color:var(--pd-soft)">' + esc(x.role) + ' · ' + esc(x.dist) + '</small></div></div>' +
            '<div style="display:flex;gap:6px"><button type="button" class="pd-pill-btn" data-pd="detail:open:' + esc(x.id) + '">资料</button>' + renderJoinChatBtn(state, ui, x, '加好友私聊', false) + '<button type="button" class="pd-pill-btn" data-pd="shortlist:rm:' + esc(x.id) + '">移出</button></div>' +
          '</div>';
        }).join('') : '<div style="text-align:center;padding:24px;color:var(--pd-soft)">备选栏还是空的，去「传粉 · 偶遇」左滑喜欢放几张心动卡片进来吧~</div>') +
      '</section>';
    }

    return '<div style="display:flex;flex-direction:column;gap:12px">' +
      '<section class="pd-card">' +
        '<div class="pd-me-hero"><img class="pd-me-av" src="' + esc(p.avatar || D().makeAvatar(p.name)) + '" alt=""></div>' +
        '<div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
          '<div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><strong style="font-size:16.5px">' + esc(p.name) + '</strong><span class="pd-badge ' + typeCls(p.constitution) + '">自身：' + esc(p.constitution) + '</span><span class="pd-badge is-gold">代号：' + esc(p.alias) + '</span><span class="pd-badge">' + esc(region) + '</span></div>' +
            '<div style="font-size:12px;color:var(--pd-soft);margin-top:3px">偏好倾向：' + esc(p.seeking) + ' · ' + (p.freeTonight ? '今晚可约见' : '仅线下留号') + '</div>' +
            '<p style="font-size:12.5px;color:var(--pd-mid);margin-top:6px">' + esc(p.bio) + '</p></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="pd-pill-btn' + (p.freeTonight ? ' is-on' : '') + '" data-pd="prof:free">' + (p.freeTonight ? '今晚有空 ✓' : '设为有空') + '</button><button type="button" class="pd-pill-btn" data-pd="prof:edit">' + (ui.editProfile ? '收起' : '编辑名片') + '</button></div>' +
        '</div>' +
        (ui.editProfile ? '<div style="margin-top:11px;display:flex;flex-direction:column;gap:7px;padding-top:10px;border-top:1px solid var(--pd-line)">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px"><input id="pd-me-name" value="' + esc(p.name) + '" placeholder="真实昵称"><input id="pd-me-alias" value="' + esc(p.alias) + '" placeholder="花瓣匿名代号"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px"><select id="pd-me-const"><option value="伊芙"' + (p.constitution === '伊芙' ? ' selected' : '') + '>自身：伊芙</option><option value="伊菈"' + (p.constitution === '伊菈' ? ' selected' : '') + '>自身：伊菈</option></select><select id="pd-me-seek"><option value="不限（伊芙 / 伊菈）"' + (p.seeking.includes('不限') ? ' selected' : '') + '>偏好：不限</option><option value="偏好 伊菈"' + (p.seeking === '偏好 伊菈' ? ' selected' : '') + '>偏好 伊菈</option><option value="偏好 伊芙"' + (p.seeking === '偏好 伊芙' ? ' selected' : '') + '>偏好 伊芙</option></select></div>' +
          '<input id="pd-me-bio" value="' + esc(p.bio) + '" placeholder="交友签名">' +
          '<div style="display:flex;justify-content:flex-end;gap:6px"><button type="button" class="pd-pill-btn" data-pd="prof:av">换头像</button><button type="button" class="pd-primary-btn" data-pd="prof:save">保存名片</button></div>' +
        '</div>' : '') +
      '</section>' +
      '<div class="pd-filter-row">' +
        [['shortlist', '备选栏 (' + state.shortlistIds.length + ')'], ['dates', '乐园行程单 (' + state.dates.length + ')'], ['settings', '隐私与匹配设置']].map(([k, lbl]) => '<button type="button" class="pd-chip' + (ui.meTab === k ? ' is-on' : '') + '" data-pd="prof:tab:' + k + '">' + lbl + '</button>').join('') +
      '</div>' +
      subHtml +
    '</div>';
  }

  function renderOverlay(state, ui) {
    if (ui.busyModalText) {
      return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal pd-alert-modal" data-pd="noop" role="alertdialog" aria-modal="true">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="font-size:15px;color:var(--pd-rose-deep)">人物生成中</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
        '<p style="font-size:13px;line-height:1.6;color:var(--pd-ink)">' + esc(ui.busyModalText) + '</p>' +
        '<div style="display:flex;justify-content:flex-end"><button type="button" class="pd-primary-btn" data-pd="modal:close">知道了</button></div>' +
      '</div></div>';
    }
    if (ui.signalOpen) {
      const sd = ui.signalDraft || {};
      const intents = D().INTENT_PRESETS || [];
      const venues = D().VENUE_FILTERS || [];
      return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal" data-pd="noop">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="font-size:15px;color:var(--pd-rose-deep)">发布今晚匿名邀约信号</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
        '<p style="font-size:12px;color:var(--pd-mid)">发出的信号会以你的匿名代号（' + esc(state.profile.alias) + '）置顶在「此刻大厅」，并即时推送给同频在线的巡防官。</p>' +
        '<div style="font-size:12px;font-weight:700;color:var(--pd-rose-deep)">此刻意图</div>' +
        '<div class="pd-filter-row" style="flex-wrap:wrap">' + intents.map((it, idx) => '<button type="button" class="pd-chip' + (sd.intent === it ? ' is-on' : '') + '" data-pd="signal:intent:' + idx + '">' + esc(it) + '</button>').join('') + '</div>' +
        '<div style="font-size:12px;font-weight:700;color:var(--pd-rose-deep)">偏好场地</div>' +
        '<div class="pd-filter-row" style="flex-wrap:wrap">' + venues.map((vn, idx) => '<button type="button" class="pd-chip' + (sd.venue === vn ? ' is-on' : '') + '" data-pd="signal:venue:' + idx + '">' + esc(vn) + '</button>').join('') + '</div>' +
        '<textarea id="pd-sig-text" rows="2" maxlength="100" placeholder="写一句勾人的今晚邀约（例如：刚下夜班，已开好乐园夜樱温泉房，缺个贴贴搭档…）">' + esc(sd.text || '') + '</textarea>' +
        '<div style="display:flex;justify-content:flex-end;gap:7px"><button type="button" class="pd-pill-btn" data-pd="modal:close">取消</button><button type="button" class="pd-gold-btn" data-pd="signal:send">' + ico('send') + '<span>发出匿名信号</span></button></div>' +
      '</div></div>';
    }
    if (ui.detailId) {
      const p = state.profiles.find((x) => x.id === ui.detailId);
      if (p) {
        const chat = state.chats.find((c) => c.id === p.id);
        const nm = D().displayName(p, chat);
        const sexType = p.sexType || p.constitution || '伊芙';
        const inShort = state.shortlistIds.includes(p.id);
        const bPhotos = Array.isArray(p.bodyPhotos) ? p.bodyPhotos : [];
        const isRev = Boolean(p.revealed || (chat && chat.revealed));
        let archivePreview = String(p.characterProfile || '').trim();
        if (archivePreview && !isRev && p.realName && p.realName !== (p.nickname || p.alias)) {
          archivePreview = archivePreview.split(p.realName).join('未透真名');
        }
        return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal" data-pd="noop">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="font-size:15px;color:var(--pd-rose-deep)">人物档案详情</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
          '<div class="pd-sensory-hdr"><img class="pd-av" src="' + esc(D().makeAvatar(nm)) + '" alt=""><div class="pd-sensory-id"><div class="pd-sensory-name"><strong>' + esc(nm) + '</strong><span class="pd-badge ' + typeCls(sexType) + '">' + esc(sexType) + '</span></div>' + (isRev && p.realName ? '<div class="pd-sensory-sub">实名：' + esc(p.realName) + '</div>' : '') + '</div></div>' +
          '<div class="pd-sensory-box"><div class="pd-sensory-kv"><span>外形</span><p>' + esc(p.appearance || '暂无外形描述') + '</p></div></div>' +
          (bPhotos.length
            ? '<div class="pd-bphoto-list">' + bPhotos.map((bp) => '<div class="pd-bphoto-item"><span>' + esc(bp.part) + '</span><p>' + esc(bp.description) + '</p></div>').join('') + '</div>'
            : '') +
          '<p style="font-size:13px;line-height:1.6;color:var(--pd-ink)">“' + esc(p.personalRequest || p.quote || '') + '”</p>' +
          ((p.tags && p.tags.length) ? '<div class="pd-tag-row">' + p.tags.map((t) => '<span class="pd-badge">' + esc(t) + '</span>').join('') + '</div>' : '') +
          (archivePreview
            ? '<div class="pd-archive-box"><div class="pd-archive-hd"><strong>独立人物档案</strong>' + (!isRev ? '<small>互透真名后解锁实名</small>' : '') + '</div><div class="pd-archive-body">' + esc(archivePreview) + '</div></div>'
            : '') +
          '<div style="display:flex;justify-content:flex-end;gap:7px;flex-wrap:wrap">' +
            '<button type="button" class="pd-pill-btn' + (inShort ? ' is-on' : '') + '" data-pd="' + (inShort ? 'shortlist:rm:' : 'shortlist:add:') + esc(p.id) + '">' + ico('heart') + '<span>' + (inShort ? '已在备选栏' : '收入备选栏') + '</span></button>' +
            renderJoinChatBtn(state, ui, p, '直接加好友开聊', true) +
          '</div>' +
        '</div></div>';
      }
    }
    if (ui.shortlistOpen) {
      const shortlist = state.shortlistIds.map((id) => state.profiles.find((x) => x.id === id)).filter(Boolean);
      return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal" data-pd="noop">' +
        '<div style="display:flex;align-items:center;justify-content:space-between"><strong style="font-size:15px;color:var(--pd-rose-deep)">备选栏 (' + shortlist.length + ')</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
        (shortlist.length ? shortlist.map((x) => {
          const nm = x.revealed ? x.realName : x.alias;
          return '<div class="pd-row" style="flex-wrap:wrap">' +
            '<div style="display:flex;align-items:center;gap:8px;flex:1;min-width:170px"><img class="pd-av" src="' + esc(D().makeAvatar(nm)) + '" alt=""><div><strong>' + esc(nm) + '</strong> <span class="pd-badge ' + typeCls(x.constitution) + '">' + esc(x.constitution) + '</span><small style="display:block;font-size:11px;color:var(--pd-soft)">' + esc(x.region) + ' · ' + esc(x.role) + '</small></div></div>' +
            '<div style="display:flex;gap:5px">' + renderJoinChatBtn(state, ui, x, '加好友', false) + '<button type="button" class="pd-pill-btn" data-pd="shortlist:rm:' + esc(x.id) + '">移除</button></div>' +
          '</div>';
        }).join('') : '<div style="text-align:center;padding:24px;color:var(--pd-soft)">备选栏暂无对象，去偶遇左滑喜欢放几张进来吧~</div>') +
      '</div></div>';
    }
    if (ui.inviteForId) {
      const partner = state.profiles.find((x) => x.id === ui.inviteForId);
      const chat = state.chats.find((c) => c.id === ui.inviteForId);
      const iv = ui.invite || {};
      const BASE_ADDR = D().BASE_ADDR || {};
      const lv1Obj = iv.level1 ? BASE_ADDR[iv.level1] : null;
      const lv2Obj = (lv1Obj && iv.level2 && lv1Obj.zones) ? lv1Obj.zones[iv.level2] : null;
      const previewAddr = D().buildInviteAddrText ? D().buildInviteAddrText(iv) : '';
      const addrHtml =
        '<div class="pd-iv-addr-box">' +
          '<div class="pd-filter-row" style="flex-wrap:wrap">' +
            Object.keys(BASE_ADDR).map((k) => '<button type="button" class="pd-chip' + (iv.level1 === k ? ' is-on' : '') + '" data-pd="invite:addr1:' + esc(k) + '">' + esc(k) + '</button>').join('') +
          '</div>' +
          (lv1Obj
            ? ('<div class="pd-filter-row" style="flex-wrap:wrap">' +
                Object.keys(lv1Obj.zones).map((z) => '<button type="button" class="pd-chip' + (iv.level2 === z ? ' is-on' : '') + '" data-pd="invite:addr2:' + esc(z) + '">' + esc(z) + '</button>').join('') +
              '</div>')
            : '') +
          (lv2Obj && lv2Obj.spots && lv2Obj.spots.length
            ? ('<div class="pd-filter-row" style="flex-wrap:wrap">' +
                lv2Obj.spots.map((sp) => '<button type="button" class="pd-chip' + (iv.level3 === sp ? ' is-on' : '') + '" data-pd="invite:addr3:' + esc(sp) + '">' + esc(sp) + '</button>').join('') +
              '</div>')
            : '') +
          (lv1Obj && (iv.level1 === '地表' || (lv2Obj && lv2Obj.needDetail))
            ? ('<input id="pd-iv-detail" maxlength="40" value="' + esc(iv.level3 || '') + '" placeholder="' + (iv.level1 === '地表' ? '具体地点（选填，默认地表接待处，如商圈/酒店等）' : '具体地点或房号（点选上方地点或手动补充）') + '">')
            : '') +
          '<div class="pd-iv-preview"><span>已选地点：</span><strong>' + esc(previewAddr || '请先点击地表或地下选择约见地点') + '</strong></div>' +
        '</div>';

      return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal" data-pd="noop">' +
        '<div style="display:flex;align-items:center;justify-content:space-between"><strong style="font-size:15px;color:var(--pd-rose-deep)">发起约见</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
        '<div style="font-size:12.5px;color:var(--pd-mid)">邀约对象：<b>' + esc(D().displayName(partner, chat)) + '</b>（' + esc(partner?.sexType || partner?.constitution || '伊芙') + '）</div>' +
        '<div style="font-size:12px;font-weight:700;color:var(--pd-rose-deep)">约见地点</div>' +
        addrHtml +
        '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="font-size:12px;font-weight:700;color:var(--pd-rose-deep)">约见时段</span><small style="font-size:11px;color:var(--pd-soft)">不能早于当前时间：' + esc(iv.minDisplay || '') + '</small></div>' +
        '<div class="pd-iv-dt-row">' +
          '<input type="date" id="pd-iv-date" min="' + esc(iv.minDateStr || '') + '" value="' + esc(iv.dateStr || '') + '">' +
          '<input type="time" id="pd-iv-time"' + (iv.dateStr === iv.minDateStr && iv.minTimeStr ? (' min="' + esc(iv.minTimeStr) + '"') : '') + ' value="' + esc(iv.timeStr || '') + '">' +
        '</div>' +
        '<div class="pd-filter-row" style="flex-wrap:wrap">' +
          [['30', '+30分钟'], ['60', '+1小时'], ['120', '+2小时'], ['1440', '+1天']].map(([mins, lbl]) => '<button type="button" class="pd-chip" data-pd="invite:shift:' + mins + '">' + lbl + '</button>').join('') +
        '</div>' +
        '<textarea id="pd-iv-note" rows="2" placeholder="附带一句私信">' + esc(iv.note || '') + '</textarea>' +
        '<div style="display:flex;justify-content:flex-end;gap:7px"><button type="button" class="pd-pill-btn" data-pd="modal:close">取消</button><button type="button" class="pd-gold-btn" data-pd="invite:send">' + ico('send') + '<span>约炮！！！</span></button></div>' +
      '</div></div>';
    }
    if (ui.tavernPreview) {
      return '<div class="pd-modal-bg" data-pd="modal:close"><div class="pd-modal" data-pd="noop">' +
        '<div style="display:flex;align-items:center;justify-content:space-between"><strong style="font-size:15px;color:var(--pd-rose-deep)">推送约见剧情到酒馆（预留接口）</strong><button type="button" class="pd-pill-btn" data-pd="modal:close">关闭</button></div>' +
        '<p style="font-size:12px;color:var(--pd-mid)">已生成标准花粉约见剧情触发指令。接入酒馆宿主后点击「立即推送」将自动发出剧情开场；当前沙盒支持预览与一键复制：</p>' +
        '<textarea readonly rows="4" style="font-size:12px;line-height:1.5">' + esc(ui.tavernPreview) + '</textarea>' +
        '<div style="display:flex;justify-content:flex-end;gap:7px;flex-wrap:wrap"><button type="button" class="pd-pill-btn" data-pd="tavern:copy">复制指令</button><button type="button" class="pd-gold-btn" data-pd="tavern:exec">' + ico('send') + '<span>立即推送到酒馆</span></button></div>' +
      '</div></div>';
    }
    return '';
  }

  function renderShortlist(state, ui) {
    const shortlist = state.shortlistIds.map((id) => state.profiles.find((x) => x.id === id)).filter(Boolean);
    return '<div style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="pd-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
        '<div><strong style="font-size:15px;color:var(--pd-rose-deep)">备选栏 (' + shortlist.length + ')</strong><small style="display:block;font-size:12px;color:var(--pd-soft);margin-top:2px">点击「加私聊」可开启私聊，也可以一直留在备选区慢慢挑选</small></div>' +
        '<button type="button" class="pd-pill-btn" data-pd="tab:pollination">去传粉大厅</button>' +
      '</div>' +
      (shortlist.length
        ? '<div class="pd-shortlist-grid">' + shortlist.map((x) => {
            const nm = x.revealed ? x.realName : (x.nickname || x.alias);
            const sexType = x.sexType || x.constitution || '伊芙';
            const reqTxt = x.personalRequest || x.quote || '';
            return '<article class="pd-short-card">' +
              '<div class="pd-short-hdr">' +
                '<img class="pd-av" src="' + esc(D().makeAvatar(nm)) + '" alt="">' +
                '<div class="pd-short-id">' +
                  '<div class="pd-short-name"><strong>' + esc(nm) + '</strong><span class="pd-badge ' + typeCls(sexType) + '">' + esc(sexType) + '</span></div>' +
                '</div>' +
              '</div>' +
              (x.appearance ? '<div class="pd-short-app"><span>外形</span><p>' + esc(x.appearance) + '</p></div>' : '') +
              (reqTxt ? '<p class="pd-short-quote">“' + esc(reqTxt) + '”</p>' : '') +
              ((x.tags && x.tags.length) ? '<div class="pd-tag-row">' + x.tags.slice(0, 2).map((t) => '<span class="pd-badge">' + esc(t) + '</span>').join('') + '</div>' : '') +
              '<div class="pd-short-acts">' +
                '<button type="button" class="pd-pill-btn" data-pd="detail:open:' + esc(x.id) + '">看详情</button>' +
                '<button type="button" class="pd-pill-btn" data-pd="shortlist:rm:' + esc(x.id) + '">移出</button>' +
                renderJoinChatBtn(state, ui, x, '加私聊', false) +
              '</div>' +
            '</article>';
          }).join('') + '</div>'
        : '<div class="pd-card" style="text-align:center;padding:36px 16px;color:var(--pd-soft)">备选栏还是空的，去「传粉大厅」或「盲盒偶遇」收几位心动对象进来吧~</div>') +
    '</div>';
  }

  window.LPPollenDateViews = { renderPollination, renderShortlist, renderChat, renderProfile, renderOverlay };
})();
