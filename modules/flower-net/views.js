(function () {
  'use strict';

  const D = () => window.LPFlowerNetData;
  const esc = (v) => D().esc(v);
  const ico = (n, c) => D().ico(n, c);
  const fmt = (n) => (n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(n || 0));

  function renderQuoteBox(q, state, ui, postId) {
    if (!q) return '';
    const refAv = D().makeAvatar(q.author || '花');
    const kindLbl = q.type === 'video' ? '视频/直播' : q.type === 'rank' ? '封面打榜' : '动态';
    const isVid = q.type === 'video';
    const vidKey = isVid ? ('quote:' + (postId || '') + ':' + (q.refId || '')) : '';
    const vidOpen = Boolean(isVid && ui?.openVideos && ui.openVideos[vidKey]);
    const vidObj = isVid && q.refId ? state.videos.find((x) => x.id === q.refId) : null;
    const act = isVid ? ('vid:toggle:' + esc(vidKey)) : ('open-quote:' + esc(q.type) + ':' + esc(q.refId || ''));
    const maskMsg = (vidObj && vidObj.maskText) || D().pickMaskText('video', q.refId || q.title);
    return '<div class="fn-quote-wrap">' +
      '<div class="fn-quote-box" data-fn="' + act + '">' +
        '<div class="fn-quote-hdr"><img class="fn-av" style="width:18px;height:18px" src="' + esc(refAv) + '" alt=""><span>' + esc(q.author) + '</span><span class="fn-badge' + (isVid ? ' is-pink' : '') + '">' + kindLbl + '</span></div>' +
        (q.title ? '<div class="fn-quote-link">' + (isVid ? ico('play') : '') + '<span>' + esc(q.title) + '</span></div>' : '') +
        '<div class="fn-quote-txt">' + esc(q.excerpt || '') + '</div>' +
      '</div>' +
      (vidOpen ? '<div class="fn-inline-video">' +
        '<div class="fn-inline-video-stage">' +
          '<span class="fn-mask-badge">花映视频打码</span>' +
          '<div class="fn-inline-video-notice">' + esc(maskMsg) + '</div>' +
          (vidObj && vidObj.desc ? '<div class="fn-inline-video-sub">' + esc(vidObj.desc) + '</div>' : '') +
        '</div>' +
      '</div>' : '') +
    '</div>';
  }

  function renderVideoEmbed(v, keyPrefix, ui) {
    if (!v) return '';
    const vKey = keyPrefix + ':' + v.id;
    const isOpen = Boolean(ui?.openVideos && ui.openVideos[vKey]);
    const meta = v.isLive ? esc(v.liveViewers || '直播中') : esc(v.duration || '06:00');
    const isMasked = v.masked === false ? false : Boolean(v.maskText || v.masked === true || v.masked === undefined);
    const maskMsg = isMasked ? (v.maskText || D().pickMaskText('video', v.id || v.title)) : '';
    return '<div class="fn-media-links">' +
      '<div class="fn-media-item">' +
        '<button type="button" class="fn-media-link is-video' + (isOpen ? ' is-open' : '') + '" data-fn="vid:toggle:' + esc(vKey) + '">' +
          ico('play') +
          (v.isLive ? '<span class="fn-media-link-tag is-live">直播</span>' : '<span class="fn-media-link-tag">视频</span>') +
          '<span class="fn-media-link-txt">' + esc(v.title) + '</span>' +
          '<span class="fn-media-link-meta">' + (isOpen ? '收起 ▴' : meta) + '</span>' +
        '</button>' +
        (isOpen
          ? '<div class="fn-inline-video">' +
              '<div class="fn-inline-video-stage">' +
                '<span class="fn-mask-badge">' + (isMasked ? (v.isLive ? 'LIVE · 圣母随机打码' : '花映视频 · 圣母随机打码') : (v.isLive ? 'LIVE · 正在直播' : '花映视频')) + '</span>' +
                (maskMsg ? '<div class="fn-inline-video-notice">' + esc(maskMsg) + '</div>' : '') +
                (v.desc ? '<div class="fn-inline-video-sub">' + esc(v.desc) + '</div>' : '') +
              '</div>' +
              '<div class="fn-inline-video-foot">' +
                '<span>' + fmt(v.views) + ' 次观看 · ' + esc(v.time || '刚刚') + '</span>' +
                '<button type="button" class="fn-pill-btn' + (v.liked ? ' is-on' : '') + '" data-fn="vid:like:' + esc(v.id) + '">' + ico('heart') + '<span>' + fmt(v.likes) + '</span></button>' +
              '</div>' +
            '</div>'
          : '') +
      '</div>' +
    '</div>';
  }

  function renderPhotoLinks(p, postInfo, ui, scopePrefix) {
    const content = (postInfo && postInfo.content) || {};
    const photos = Array.isArray(content.photos) ? content.photos : [];
    if (!photos.length) return '';
    const prefix = scopePrefix || 'feed';
    return '<div class="fn-media-links">' +
      photos.map((raw, idx) => {
        const info = D().resolvePhotoItem(raw, idx, (content.text || '').slice(0, 18) || ('图片 ' + (idx + 1)));
        const pKey = prefix + ':' + p.id + ':' + idx;
        const isOpen = ui?.openPhotoKey === pKey;
        return '<div class="fn-media-item">' +
          '<button type="button" class="fn-media-link is-photo' + (isOpen ? ' is-open' : '') + '" data-fn="photo:toggle:' + esc(pKey) + '">' +
            ico('img') +
            '<span class="fn-media-link-tag">图片' + (photos.length > 1 ? ' ' + (idx + 1) + '/' + photos.length : '') + '</span>' +
            '<span class="fn-media-link-txt">' + esc(info.title) + '</span>' +
            '<span class="fn-media-link-meta">' + (isOpen ? '收起 ▴' : '查看') + '</span>' +
          '</button>' +
          (isOpen
            ? '<div class="fn-photo-bubble" role="note">' +
                '<div class="fn-photo-bubble-hdr">' +
                  '<strong>' + esc(info.title) + '</strong>' +
                  '<button type="button" class="fn-photo-bubble-x" data-fn="photo:close" aria-label="关闭气泡">×</button>' +
                '</div>' +
                (info.masked && info.maskText
                  ? '<div class="fn-photo-mask-note">🛡️ ' + esc(info.maskText) + '</div>'
                  : '') +
                '<div class="fn-photo-bubble-body">' + esc(info.description) + '</div>' +
              '</div>'
            : '') +
        '</div>';
      }).join('') +
    '</div>';
  }

  function renderRichText(text, state) {
    const raw = String(text == null ? '' : text);
    const re = /@([^\s@，。！？、：；,.!?()（）【】]+)/g;
    let out = '', last = 0, m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) out += esc(raw.slice(last, m.index));
      const nm = m[1];
      if (D().isBlogger(state, nm)) {
        out += '<button type="button" class="fn-mention is-blogger" data-fn="author:open:' + esc(nm) + '">@' + esc(nm) + '</button>';
      } else {
        out += '<span class="fn-mention">@' + esc(nm) + '</span>';
      }
      last = m.index + m[0].length;
    }
    if (last < raw.length) out += esc(raw.slice(last));
    return out;
  }

  function renderPostCard(rawPost, state, opts, ui, region) {
    const p = D().normalizePost(rawPost);
    if (!p) return '';
    const cfg = opts || {};
    const au = p.authorInfo;
    const pi = p.postInfo;
    const content = pi.content;
    const isVideo = content.type === 'video';
    const av = p.isMine && state.profile.avatar ? state.profile.avatar : D().makeAvatar(au.nickname);
    const poll = !isVideo ? content.poll : null;
    const totalVotes = poll ? poll.options.reduce((s, o) => s + (o.votes || 0), 0) : 0;
    const vid = isVideo && content.videoId ? state.videos.find((x) => x.id === content.videoId) : null;

    const cmtOpen = Boolean(ui?.openComments && ui.openComments[p.id]);
    const cmtDraft = (ui?.cmtDrafts && ui.cmtDrafts[p.id]) || '';
    const cmtList = Array.isArray(p.comments) ? p.comments : [];
    const activeReg = region || state?.profile?.region || '雏菊';
    const isFollowed = !p.isMine && D().isAuthorFollowed(state, au.nickname, activeReg);

    const rightActHtml = p.isMine
      ? '<button type="button" class="fn-pill-btn" data-fn="pin:' + esc(p.id) + '" title="主页置顶">' + ico('pin') + '</button>'
      : (cfg.inAuthorProfile
        ? ''
        : '<button type="button" class="fn-follow-btn' + (isFollowed ? ' is-followed' : '') + '" data-fn="follow:' + esc(au.nickname) + '">' +
            (isFollowed ? '已关注' : '+ 关注') +
          '</button>');

    return '<article class="fn-card fn-post">' +
      (p.repostedByMe ? '<div class="fn-repost-lbl">' + ico('repost') + '<span>你转发了这条动态</span></div>' : '') +
      '<div class="fn-post-hdr">' +
        '<button type="button" class="fn-av-btn" data-fn="' + (p.isMine ? 'tab:me' : ('author:open:' + esc(au.nickname))) + '" title="查看作者主页"><img class="fn-av" src="' + esc(av) + '" alt=""></button>' +
        '<div class="fn-post-meta">' +
          '<div class="fn-post-name"><button type="button" class="fn-author-btn" data-fn="' + (p.isMine ? 'tab:me' : ('author:open:' + esc(au.nickname))) + '">' + esc(au.nickname) + '</button>' +
            (au.affiliation ? '<span class="fn-badge">' + esc(au.affiliation) + '</span>' : '') +
            (au.region ? '<span class="fn-badge is-gold">' + esc(au.region) + '</span>' : '') +
            (p.pinned ? '<span class="fn-badge is-pink">置顶</span>' : '') +
          '</div>' +
          '<div class="fn-post-sub">' + esc(au.email) + ' · ' + esc(pi.publishedAt) + '</div>' +
        '</div>' +
        rightActHtml +
      '</div>' +
      (content.text ? '<div class="fn-post-body">' + renderRichText(content.text, state) + '</div>' : '') +
      (Array.isArray(pi.topics) && pi.topics.length ? '<div class="fn-tags">' + pi.topics.map((t) => '<span class="fn-tag">' + esc(t) + '</span>').join('') + '</div>' : '') +
      (poll ? '<div class="fn-poll">' + poll.options.map((o, oi) => {
        const pct = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0;
        const picked = poll.picked === oi;
        return '<button type="button" class="fn-poll-opt' + (picked ? ' is-picked' : '') + '" data-fn="vote:' + esc(p.id) + ':' + oi + '">' +
          (poll.picked >= 0 ? '<span class="fn-poll-fill" style="width:' + pct + '%"></span>' : '') +
          '<span>' + esc(o.label) + (picked ? ' ✓' : '') + '</span>' +
          (poll.picked >= 0 ? '<em>' + pct + '%</em>' : '') +
        '</button>';
      }).join('') + '<small style="color:var(--fn-soft);font-size:11px">共 ' + fmt(totalVotes) + ' 人参与投票</small></div>' : '') +
      (!isVideo ? renderPhotoLinks(p, pi, ui, cfg.scopePrefix || 'feed') : '') +
      (isVideo && vid ? renderVideoEmbed(vid, (cfg.scopePrefix || 'feed') + ':' + p.id, ui) : '') +
      renderQuoteBox(p.quote, state, ui, p.id) +
      '<div class="fn-acts">' +
        '<button type="button" class="fn-act' + (cmtOpen ? ' is-open' : '') + '" data-fn="reply:' + esc(p.id) + '">' + ico('reply') + '<span>' + fmt(p.commentCount) + '</span></button>' +
        '<button type="button" class="fn-act' + (p.repostedByMe ? ' is-reposted' : '') + '" data-fn="share:post:' + esc(p.id) + '" title="转发或引用转发">' + ico('repost') + '<span>' + fmt(p.reposts) + '</span></button>' +
        '<button type="button" class="fn-act' + (p.liked ? ' is-liked' : '') + '" data-fn="like:' + esc(p.id) + '">' + ico('heart') + '<span>' + fmt(p.likes) + '</span></button>' +
        '<button type="button" class="fn-act' + (p.saved ? ' is-saved' : '') + '" data-fn="save:' + esc(p.id) + '">' + ico('bookmark') + '</button>' +
        '<button type="button" class="fn-act" data-fn="tip:post:' + esc(p.id) + '" title="送花瓣应援（计入七三分成）">' + ico('gift') + '<span>打赏</span></button>' +
      '</div>' +
      (cmtOpen
        ? '<div class="fn-inline-cmts">' +
            '<div class="fn-inline-cmt-form">' +
              '<input class="fn-inline-cmt-in" data-fn-cmt-in="' + esc(p.id) + '" value="' + esc(cmtDraft) + '" placeholder="写下你的评论…">' +
              '<button type="button" class="fn-primary-btn" data-fn="cmt:send:' + esc(p.id) + '">发送</button>' +
            '</div>' +
            (cmtList.length
              ? '<div class="fn-inline-cmt-list">' + cmtList.map((c) => {
                  const whoHtml = D().isBlogger(state, c.author)
                    ? '<button type="button" class="fn-cmt-author is-blogger" data-fn="author:open:' + esc(c.author) + '">' + esc(c.author) + '</button>：'
                    : '<b>' + esc(c.author) + '：</b>';
                  return '<div class="fn-inline-cmt-item">' + whoHtml + '<span>' + renderRichText(c.text, state) + '</span></div>';
                }).join('') + '</div>'
              : '<div class="fn-inline-cmt-empty">还没有评论，快来抢沙发~</div>') +
          '</div>'
        : '') +
    '</article>';
  }

  function renderAuthorProfile(state, ui, region) {
    const prof = D().getAuthorProfile(state, ui.viewingAuthor, region);
    const isFollowed = D().isAuthorFollowed(state, prof.nickname, region);
    const av = D().makeAvatar(prof.nickname);
    const headerCard = '<section class="fn-card fn-author-card">' +
      '<div class="fn-author-head">' +
        '<img class="fn-av" style="width:52px;height:52px" src="' + esc(av) + '" alt="">' +
        '<div style="flex:1;min-width:0">' +
          '<div class="fn-post-name" style="font-size:16px"><span>' + esc(prof.nickname) + '</span>' +
            (prof.affiliation ? '<span class="fn-badge">' + esc(prof.affiliation) + '</span>' : '') +
            (prof.region ? '<span class="fn-badge is-gold">' + esc(prof.region) + '</span>' : '') +
          '</div>' +
          '<div class="fn-post-sub">' + esc(prof.email) + ' · 粉丝 ' + fmt(prof.followers) + ' · 动态 ' + prof.postCount + '</div>' +
          '<p style="font-size:12.5px;color:var(--fn-mid);margin-top:6px;line-height:1.55">' + esc(prof.bio) + '</p>' +
        '</div>' +
        '<button type="button" class="fn-follow-btn' + (isFollowed ? ' is-followed' : '') + '" data-fn="follow:' + esc(prof.nickname) + '">' +
          (isFollowed ? '已关注' : '+ 关注') +
        '</button>' +
      '</div>' +
    '</section>';
    const postsHtml = prof.posts.length
      ? prof.posts.map((p) => renderPostCard(p, state, { scopePrefix: 'author', inAuthorProfile: true }, ui, region)).join('')
      : '<div class="fn-card" style="text-align:center;color:var(--fn-soft);padding:28px">该作者暂时还没有历史动态~</div>';
    return headerCard + postsHtml;
  }

  function renderAuthorTabBar(ui) {
    const tabs = Array.isArray(ui.authorTabs) ? ui.authorTabs : [];
    if (!tabs.length) return '';
    return '<div class="fn-author-tabs" role="tablist" aria-label="花潮与作者页面切换">' +
      '<button type="button" class="fn-atab' + (!ui.viewingAuthor ? ' is-on' : '') + '" data-fn="author:close"><span>花潮</span></button>' +
      tabs.map((nm) => (
        '<div class="fn-atab' + (ui.viewingAuthor === nm ? ' is-on' : '') + '">' +
          '<button type="button" class="fn-atab-lbl" data-fn="author:open:' + esc(nm) + '">' + esc(nm) + '</button>' +
          '<button type="button" class="fn-atab-x" data-fn="author:tab-close:' + esc(nm) + '" aria-label="关闭 ' + esc(nm) + ' 标签">×</button>' +
        '</div>'
      )).join('') +
      (ui.viewingAuthor
        ? '<button type="button" class="fn-refresh-btn fn-atab-refresh' + (ui.refreshing ? ' is-busy' : '') + '" data-fn="author:refresh"' + (ui.refreshing ? ' disabled' : '') + ' title="刷新该博主最新动态">' +
            (ui.refreshing ? '⏳ 刷新中…' : '🔄 刷新动态') +
          '</button>'
        : '') +
    '</div>';
  }

  function renderHome(state, ui, region) {
    const followedList = D().getFollowedAuthorProfiles(state, region);
    const storiesHtml = '<section class="fn-card fn-stories" aria-label="已关注作者与发布">' +
      '<div class="fn-stories-scroll">' +
        followedList.map((au) => {
          const active = ui.viewingAuthor === au.nickname;
          return '<button type="button" class="fn-story-item' + (active ? ' is-active' : '') + '" data-fn="author:open:' + esc(au.nickname) + '" title="查看 ' + esc(au.nickname) + ' 的个人主页">' +
            '<span class="fn-story-ring' + (active ? '' : ' is-seen') + '"><img src="' + esc(D().makeAvatar(au.nickname)) + '" alt="">' +
              (au.isOfficial ? '<em class="fn-off-dot">官</em>' : '') +
            '</span>' +
            '<span>' + esc(au.nickname) + '</span>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<button type="button" class="fn-story-item fn-story-pub" data-fn="modal:publish:note"><span class="fn-story-ring" style="background:linear-gradient(135deg,var(--fn-blue),var(--fn-blue-deep))"><span style="width:100%;height:100%;border-radius:50%;background:#ffffff;display:grid;place-items:center;color:var(--fn-blue-deep)">' + ico('plus') + '</span></span><span>发布</span></button>' +
    '</section>';

    const showSamples = state.settings?.showSamplePosts !== false;
    const regionName = D().formatRegionName(region);
    const primaryFilters = [['all', '推荐'], ['following', '已关注']];
    const catFilters = [['region', '同花区 · ' + regionName], ['photo', '图文含图'], ['quote', '投票与视频']];
    const activeCat = catFilters.find(([k]) => k === ui.feedFilter);
    const filtered = state.posts.map((raw) => D().normalizePost(raw)).filter((p) => {
      if (!p) return false;
      if (!showSamples && p.isSample) return false;
      const c = p.postInfo.content;
      if (ui.feedFilter === 'following') return D().isAuthorFollowed(state, p.authorInfo.nickname, region) || p.isMine;
      if (ui.feedFilter === 'region') return p.authorInfo.region === regionName;
      if (ui.feedFilter === 'photo') return c.type === 'graphic' && c.photos && c.photos.length;
      if (ui.feedFilter === 'quote') return Boolean(c.poll || p.quote || c.type === 'video');
      return true;
    });

    const activeTrends = D().getTrendsForRegion ? D().getTrendsForRegion(state, region) : (state.trends || []);
    const rKey = D().resolveRegionKey ? D().resolveRegionKey(region) : 'daisy';
    const tMeta = state.trendsMeta && state.trendsMeta[rKey];
    const trendSub = tMeta && tMeta.lastRealAt
      ? (tMeta.lastWorldDate ? (tMeta.lastWorldDate + ' 更新') : '已同步热搜')
      : (regionName + '区 · 实时');
    const sideHtml = '<aside class="fn-side-col">' +
      '<section class="fn-card"><div class="fn-side-title"><span>花园实时热搜</span><small class="fn-trend-meta">' + esc(trendSub) + '</small></div>' +
        activeTrends.map((t) => '<div class="fn-trend-item is-static"><div><strong>' + esc(t.tag) + '</strong><small>' + esc(t.count) + '</small></div>' + (t.hot ? '<span class="fn-badge is-pink">热</span>' : '') + '</div>').join('') +
      '</section>' +
    '</aside>';

    const catPopHtml = ui.catMenuOpen
      ? ('<div class="fn-cat-pop">' +
          catFilters.map(([k, lbl]) => '<button type="button" class="fn-cat-opt' + (ui.feedFilter === k ? ' is-on' : '') + '" data-fn="flt:' + k + '">' + esc(lbl) + '</button>').join('') +
          (activeCat ? '<button type="button" class="fn-cat-opt is-clear" data-fn="flt:all">清除分类筛选</button>' : '') +
        '</div>')
      : '';

    const mainColHtml = ui.viewingAuthor
      ? renderAuthorProfile(state, ui, region)
      : ('<div class="fn-filter-bar">' +
          '<div class="fn-filter-left">' +
            primaryFilters.map(([k, lbl]) => '<button type="button" class="fn-chip' + (ui.feedFilter === k ? ' is-on' : '') + '" data-fn="flt:' + k + '">' + esc(lbl) + '</button>').join('') +
          '</div>' +
          '<div class="fn-filter-right">' +
            '<div class="fn-cat-wrap">' +
              '<button type="button" class="fn-chip' + (activeCat || ui.catMenuOpen ? ' is-on' : '') + '" data-fn="cat:toggle">' + esc(activeCat ? ('分类 · ' + activeCat[1]) : '分类 ▾') + '</button>' +
              catPopHtml +
            '</div>' +
            '<button type="button" class="fn-refresh-btn' + (ui.refreshing ? ' is-busy' : '') + '" data-fn="feed:refresh"' + (ui.refreshing ? ' disabled' : '') + ' title="调用 API 刷新当前花区动态（按现实时间≥10分钟或世界日期跨日自动顺带刷新热搜）">' +
              (ui.refreshing ? '⏳ 刷新中…' : '🔄 刷新动态') +
            '</button>' +
          '</div>' +
        '</div>' +
        (filtered.length ? filtered.map((p) => renderPostCard(p, state, null, ui, region)).join('') : '<div class="fn-card" style="text-align:center;color:var(--fn-soft);padding:28px">' + (!showSamples ? '已关闭示例帖子，点击右上「发布」发一条动态，或在设置中重新开启示例帖子~' : '当前筛选下还没有动态，试试切换筛选或点击右上「发布」发一条吧~') + '</div>'));

    return '<div class="fn-home-grid"><div class="fn-feed-col">' + storiesHtml + renderAuthorTabBar(ui) + mainColHtml + '</div>' + sideHtml + '</div>';
  }
  function renderMe(state, ui, region) {
    const p = state.profile;
    const myAv = p.avatar || D().makeAvatar(p.name);
    const totalTips = state.tips.reduce((s, t) => s + t.amount, 0);
    const playerSum = state.tips.reduce((s, t) => s + t.playerShare, 0);
    const hqSum = state.tips.reduce((s, t) => s + t.hqShare, 0);
    const myPosts = state.posts.filter((x) => x.isMine);
    const myVideos = state.videos.filter((x) => x.isMine);

    let subBody = '';
    if (ui.meTab === 'ledger') {
      subBody = '<div class="fn-kpi-grid">' +
        '<div class="fn-kpi"><small>打赏总额</small><b>' + totalTips + ' 币</b></div>' +
        '<div class="fn-kpi is-pink"><small>个人到手 (70%)</small><b>' + playerSum + ' 币</b></div>' +
        '<div class="fn-kpi"><small>总部抽成 (30%)</small><b>' + hqSum + ' 币</b></div>' +
        '<div class="fn-kpi"><small>可结算余额</small><b>' + (p.settledCoins || 0) + ' 币</b></div>' +
      '</div>' +
      '<div class="fn-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
        '<div style="font-size:12px;color:var(--fn-mid)">总部 30% 抽成固定用于维持生态穹顶与蜜露食堂巡防补贴。</div>' +
        '<div style="display:flex;gap:6px"><button type="button" class="fn-pill-btn" data-fn="me:sim-tip">+ 模拟粉丝打赏</button><button type="button" class="fn-primary-btn" data-fn="me:settle">结算提现</button></div>' +
      '</div>' +
      '<section class="fn-card" style="padding:6px 14px">' +
        state.tips.map((t) => '<div class="fn-rank-row"><div style="flex:1;min-width:0"><strong>' + esc(t.gift) + ' · ' + esc(t.sender) + '</strong><small style="display:block;font-size:11.5px;color:var(--fn-soft)">' + esc(t.source) + ' · ' + esc(t.time) + ' · ' + esc(t.note) + '</small></div>' +
          '<div style="text-align:right;white-space:nowrap"><strong style="color:#b53263">+' + t.playerShare + ' 币</strong><small style="display:block;font-size:11px;color:var(--fn-soft)">总 ' + t.amount + ' / 抽 ' + t.hqShare + '</small></div></div>').join('') +
      '</section>';
    } else if (ui.meTab === 'saved') {
      const savedPosts = state.posts.map((x) => D().normalizePost(x)).filter((x) => x && x.saved && (state.settings?.showSamplePosts !== false || !x.isSample));
      subBody = '<section class="fn-card"><div class="fn-side-title"><span>草稿箱 (' + state.drafts.length + ')</span></div>' +
        (state.drafts.length ? state.drafts.map((d, di) => '<div class="fn-rank-row"><div style="flex:1"><div>' + esc(d.text || '（无正文草稿）') + '</div><small style="color:var(--fn-soft)">' + esc(d.kind || '短动态') + '</small></div><button type="button" class="fn-primary-btn" data-fn="me:use-draft:' + di + '">继续编辑</button></div>').join('') : '<div style="color:var(--fn-soft);font-size:12.5px">暂无草稿，在首页写动态时可点击「存草稿」</div>') +
      '</section>' +
      '<section class="fn-card"><div class="fn-side-title"><span>我的收藏 (' + savedPosts.length + ')</span></div>' +
        (savedPosts.length ? savedPosts.map((x) => '<div class="fn-rank-row"><div style="flex:1"><strong>' + esc(x.authorInfo.nickname) + '</strong><div style="font-size:12.5px;color:var(--fn-mid)">' + esc(x.postInfo.content.text) + '</div></div><button type="button" class="fn-pill-btn" data-fn="save:' + esc(x.id) + '">取消</button></div>').join('') : '<div style="color:var(--fn-soft);font-size:12.5px">还没有收藏任何动态</div>') +
      '</section>';
    } else {
      const mediaItems = [
        ...myPosts.map((x) => D().normalizePost(x)).filter(Boolean).flatMap((x) => (x.postInfo.content.photos || []).map((raw, idx) => {
          const info = D().resolvePhotoItem(raw, idx, (x.postInfo.content.text || '').slice(0, 18) || '图片作品');
          const pKey = 'me:' + x.id + ':' + idx;
          return { kind: 'photo', key: pKey, title: info.title, desc: info.description, sub: x.postInfo.publishedAt || '刚刚' };
        })),
        ...myVideos.map((v) => ({
          kind: 'video', key: 'me:' + v.id, vid: v, title: v.title,
          maskText: v.maskText || D().pickMaskText('video', v.id || v.title),
          desc: v.desc || '', sub: fmt(v.views) + ' 次观看 · ' + (v.duration || '视频')
        }))
      ];
      subBody = '<div class="fn-filter-row">' +
        [['grid', '图片与视频 (' + mediaItems.length + ')'], ['list', '全部动态 (' + myPosts.length + ')']].map(([k, lbl]) => '<button type="button" class="fn-chip' + (ui.worksMode === k ? ' is-on' : '') + '" data-fn="me:wmode:' + k + '">' + lbl + '</button>').join('') +
      '</div>' +
      (ui.worksMode === 'grid'
        ? (mediaItems.length
            ? '<section class="fn-card" style="display:flex;flex-direction:column;gap:8px">' + mediaItems.map((g) => {
                if (g.kind === 'photo') {
                  const isOpen = ui?.openPhotoKey === g.key;
                  return '<div class="fn-media-item">' +
                    '<button type="button" class="fn-media-link is-photo' + (isOpen ? ' is-open' : '') + '" data-fn="photo:toggle:' + esc(g.key) + '">' + ico('img') + '<span class="fn-media-link-tag">图片</span><span class="fn-media-link-txt">' + esc(g.title) + '</span><span class="fn-media-link-meta">' + (isOpen ? '收起 ▴' : esc(g.sub)) + '</span></button>' +
                    (isOpen ? '<div class="fn-photo-bubble" role="note"><div class="fn-photo-bubble-hdr"><strong>' + esc(g.title) + '</strong><button type="button" class="fn-photo-bubble-x" data-fn="photo:close" aria-label="关闭气泡">×</button></div><div class="fn-photo-bubble-body">' + esc(g.desc) + '</div></div>' : '') +
                  '</div>';
                }
                const isOpen = Boolean(ui?.openVideos && ui.openVideos[g.key]);
                return '<div class="fn-media-item">' +
                  '<button type="button" class="fn-media-link is-video' + (isOpen ? ' is-open' : '') + '" data-fn="vid:toggle:' + esc(g.key) + '">' + ico('play') + '<span class="fn-media-link-tag">视频</span><span class="fn-media-link-txt">' + esc(g.title) + '</span><span class="fn-media-link-meta">' + (isOpen ? '收起 ▴' : esc(g.sub)) + '</span></button>' +
                  (isOpen ? '<div class="fn-inline-video"><div class="fn-inline-video-stage"><span class="fn-mask-badge">花映视频打码</span><div class="fn-inline-video-notice">' + esc(g.maskText) + '</div>' + (g.desc ? '<div class="fn-inline-video-sub">' + esc(g.desc) + '</div>' : '') + '</div></div>' : '') +
                '</div>';
              }).join('') + '</section>'
            : '<div class="fn-card" style="text-align:center;color:var(--fn-soft)">还没有带图/视频作品，去发布一条吧~</div>')
        : '<div class="fn-feed-col">' + (myPosts.length ? myPosts.map((x) => renderPostCard(x, state, { scopePrefix: 'me' }, ui)).join('') : '<div class="fn-card" style="text-align:center;color:var(--fn-soft)">还没有发布动态</div>') + '</div>');
    }

    return '<div style="display:flex;flex-direction:column;gap:12px">' +
      '<section class="fn-card">' +
        '<div class="fn-me-banner"><img class="fn-me-av" src="' + esc(myAv) + '" alt=""></div>' +
        '<div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
          '<div><div class="fn-post-name" style="font-size:16.5px"><span>' + esc(p.name) + '</span><span class="fn-badge">' + esc(p.badge) + '</span><span class="fn-badge is-pink">' + esc(region) + '</span></div>' +
            '<div class="fn-post-sub">@' + esc(p.handle) + ' · 粉丝 ' + fmt(p.followers) + '</div>' +
            '<p style="font-size:12.5px;color:var(--fn-mid);margin-top:6px">' + esc(p.bio) + '</p></div>' +
          '<button type="button" class="fn-pill-btn" data-fn="me:edit">' + (ui.editProfile ? '收起资料' : '编辑主页') + '</button>' +
        '</div>' +
        (ui.editProfile ? '<div class="fn-sub-box" style="margin-top:10px"><input id="fn-me-name" value="' + esc(p.name) + '" placeholder="巡防官名称"><input id="fn-me-bio" value="' + esc(p.bio) + '" placeholder="主页简介"><div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" class="fn-pill-btn" data-fn="me:av">换头像</button><button type="button" class="fn-primary-btn" data-fn="me:save-prof">保存</button></div></div>' : '') +
      '</section>' +
      '<div class="fn-filter-row">' +
        [['works', '作品墙'], ['saved', '草稿与收藏'], ['ledger', '收益与七三分成']].map(([k, lbl]) => '<button type="button" class="fn-chip' + (ui.meTab === k ? ' is-on' : '') + '" data-fn="me:tab:' + k + '">' + lbl + '</button>').join('') +
      '</div>' +
      subBody +
    '</div>';
  }

  function renderOverlay(state, ui) {
    if (ui.storyId) {
      const s = state.stories.find((x) => x.id === ui.storyId);
      if (s) {
        const stInfo = D().resolvePhotoItem(s.art, 0, s.caption);
        const stMask = s.maskText || D().pickMaskText('photo', s.id || s.author);
        return '<div class="fn-modal-bg" data-fn="modal:close"><div class="fn-story-viewer" style="height:min(76vh,540px);width:min(88vw,320px)" data-fn="noop">' +
          (stInfo.isRealImg
            ? '<img class="fn-story-bg" src="' + esc(stInfo.src) + '" alt=""><div class="fn-story-scrim"></div>'
            : '<div class="fn-mask-stage is-story"><span class="fn-mask-badge">24H 快拍画面</span><div class="fn-mask-notice">' + esc(stMask) + '</div></div>') +
          '<div style="position:absolute;inset:10px 12px auto 12px;display:flex;align-items:center;justify-content:space-between;color:#fff;z-index:3"><strong>' + esc(s.author) + ' · ' + esc(s.time) + '</strong><button type="button" class="fn-back" data-fn="modal:close">关闭</button></div>' +
          '<div class="fn-story-info" style="right:14px"><p>' + esc(s.caption) + '</p><button type="button" class="fn-pink-btn" data-fn="story:like:' + esc(s.id) + '" style="align-self:flex-start">' + ico('heart') + '<span>赞快拍 (' + s.likes + ')</span></button></div>' +
        '</div></div>';
      }
    }
    if (ui.modal === 'publish') {
      const m = ui.pub;
      const q = ui.quick;
      const myAv = state.profile.avatar || D().makeAvatar(state.profile.name);
      const modes = [['note', '花语动态'], ['story', '快拍 (24h)'], ['gallery', '花影图集'], ['video', '花映长视频']];
      const noteComposer = '<div class="fn-compose">' +
        '<div class="fn-compose-top"><img class="fn-av" src="' + esc(myAv) + '" alt="">' +
          '<textarea id="fn-quick-text" rows="3" maxlength="280" placeholder="在花之网发条花语动态… 支持 #话题 与连载续写">' + esc(q.text) + '</textarea></div>' +
        (q.showPoll ? '<div class="fn-sub-box"><div style="font-size:12px;font-weight:700;color:var(--fn-blue-deep)">互动投票选项</div>' +
          '<input id="fn-q-opt1" placeholder="选项 1" value="' + esc(q.opt1) + '">' +
          '<input id="fn-q-opt2" placeholder="选项 2" value="' + esc(q.opt2) + '"></div>' : '') +
        (q.threads.length ? '<div class="fn-sub-box">' + q.threads.map((t, i) => '<div style="display:flex;gap:6px"><input data-fn-qthread="' + i + '" placeholder="续写第 ' + (i + 2) + ' 条..." value="' + esc(t) + '"><button type="button" class="fn-pill-btn" data-fn="q:rm-thread:' + i + '">×</button></div>').join('') + '</div>' : '') +
        (q.photo ? '<div class="fn-sub-box"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><span style="font-size:12px;font-weight:700;color:var(--fn-blue-deep)">已选配图</span><button type="button" class="fn-pill-btn" data-fn="q:clr-img">移除配图</button></div><input id="fn-q-pdesc" placeholder="填写图片内容描述（点击弹窗内图片时显示）" value="' + esc(q.photoDesc || '') + '"></div>' : '') +
        '<div class="fn-compose-tools">' +
          '<div class="fn-icon-bar">' +
            '<button type="button" class="fn-pill-btn' + (q.photo ? ' is-on' : '') + '" data-fn="q:img">' + ico('img') + '<span>图片</span></button>' +
            '<button type="button" class="fn-pill-btn' + (q.showPoll ? ' is-on' : '') + '" data-fn="q:poll">' + ico('poll') + '<span>投票</span></button>' +
            '<button type="button" class="fn-pill-btn' + (q.threads.length ? ' is-on' : '') + '" data-fn="q:add-thread">' + ico('thread') + '<span>连载</span></button>' +
            '<select id="fn-q-policy" style="width:auto;padding:4px 8px;font-size:11.5px"><option value="all"' + (q.policy === 'all' ? ' selected' : '') + '>所有人可回复</option><option value="following"' + (q.policy === 'following' ? ' selected' : '') + '>仅关注可回复</option></select>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px">' +
            '<span class="fn-char-cnt">' + q.text.length + '/280</span>' +
            '<button type="button" class="fn-pill-btn" data-fn="q:draft">存草稿</button>' +
            '<button type="button" class="fn-primary-btn" data-fn="q:pub">发布</button>' +
          '</div>' +
        '</div>' +
      '</div>';
      const otherComposer = (m.mode === 'video' ? '<input id="fn-pub-title" placeholder="视频标题" value="' + esc(m.title) + '">' : '') +
        '<textarea id="fn-pub-body" rows="3" placeholder="写下想对全花园市民说的话… 支持 #话题">' + esc(m.body) + '</textarea>' +
        (m.mode === 'gallery' ? '<input id="fn-pub-pdesc" placeholder="填写图片内容描述（点击弹窗内图片时显示）" value="' + esc(m.photoDesc || '') + '">' : '') +
        (m.photo ? '<div class="fn-media-box"><img src="' + esc(m.photo) + '" alt="" style="max-height:130px"></div>' : '') +
        '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
          '<button type="button" class="fn-pill-btn" data-fn="pub:img">' + ico('img') + '<span>上传本地图片/封面</span></button>' +
          '<button type="button" class="fn-primary-btn" data-fn="pub:submit">立即发布并涨粉</button>' +
        '</div>';
      return '<div class="fn-modal-bg" data-fn="modal:close"><div class="fn-modal" data-fn="noop">' +
        '<div class="fn-side-title" style="margin:0"><span>发布新内容</span><button type="button" class="fn-pill-btn" data-fn="modal:close">关闭</button></div>' +
        '<div class="fn-filter-row">' + modes.map(([k, lbl]) => '<button type="button" class="fn-chip' + (m.mode === k ? ' is-on' : '') + '" data-fn="pub:mode:' + k + '">' + lbl + '</button>').join('') + '</div>' +
        (m.mode === 'note' ? noteComposer : otherComposer) +
      '</div></div>';
    }
    if (ui.shareTarget) {
      const t = ui.shareTarget;
      return '<div class="fn-modal-bg" data-fn="modal:close"><div class="fn-modal" data-fn="noop">' +
        '<div class="fn-side-title" style="margin:0"><span>花语转发与跨端分享</span><button type="button" class="fn-pill-btn" data-fn="modal:close">关闭</button></div>' +
        renderQuoteBox(t, state) +
        '<textarea id="fn-quote-note" rows="2" placeholder="写一句推荐语（引用转发到花之网首页）…">' + esc(ui.quoteNote) + '</textarea>' +
        '<div style="display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end">' +
          (t.type === 'post' ? '<button type="button" class="fn-pill-btn" data-fn="share:repost">' + ico('repost') + '<span>直接转发</span></button>' : '') +
          '<button type="button" class="fn-pill-btn" data-fn="share:copy">复制口令卡片</button>' +
          '<button type="button" class="fn-pill-btn" data-fn="share:terminal">分享到花园终端</button>' +
          '<button type="button" class="fn-primary-btn" data-fn="share:quote">发布引用转发</button>' +
        '</div>' +
      '</div></div>';
    }
    return '';
  }

  function renderSettings(state, region, forumCfg) {
    const cfg = forumCfg || {};
    const se = cfg.sendEdit || {};
    const allOn = Boolean(se.country && se.tagGuide && se.prompt);
    const flowers = cfg.flowers || {};
    const flKeys = Object.keys(flowers);
    const flBtns = flKeys.map((k) => {
      const f = flowers[k];
      return '<button type="button" class="fn-pill-btn' + (cfg.activeFlower === k ? ' is-on' : '') + '" data-fn="set:gf-fl:' + esc(k) + '">' + esc((f.emoji || '') + ' ' + (f.name || k)) + '</button>';
    }).join('');
    const showSamples = state.settings?.showSamplePosts !== false;
    return '<div style="display:flex;flex-direction:column;gap:12px">' +
      '<section class="fn-card" style="display:flex;flex-direction:column;gap:10px">' +
        '<div class="fn-side-title" style="margin:0"><span>花之网设置</span><span class="fn-badge">' + esc(region) + '</span></div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--fn-line)">' +
          '<div><strong style="display:block;font-size:13px">示例帖子显示</strong><small style="color:var(--fn-soft);font-size:11.5px">控制花潮与论坛是否展示预置示例帖子，关闭后仅显示真实/自建内容</small></div>' +
          '<button type="button" class="fn-pill-btn' + (showSamples ? ' is-on' : '') + '" data-fn="set:toggle-samples">' + (showSamples ? '已开启' : '已关闭') + '</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--fn-line)">' +
          '<div><strong style="display:block;font-size:13px">当前花区与 IP 属地</strong><small style="color:var(--fn-soft);font-size:11.5px">与世界地图、花园论坛共享当前所在花区（' + esc(region) + '）</small></div>' +
          '<button type="button" class="fn-pill-btn" data-fn="set:open-map">地图切区</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--fn-line)">' +
          '<div><strong style="display:block;font-size:13px">草稿箱管理</strong><small style="color:var(--fn-soft);font-size:11.5px">当前共有 ' + (state.drafts ? state.drafts.length : 0) + ' 条未发布草稿</small></div>' +
          '<button type="button" class="fn-pill-btn" data-fn="set:clear-drafts">清空草稿</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 0">' +
          '<div><strong style="display:block;font-size:13px">打赏分成规则</strong><small style="color:var(--fn-soft);font-size:11.5px">固定七三分成（70% 归巡防官 / 30% 归花园总部）</small></div>' +
          '<span class="fn-badge is-gold">70 / 30</span>' +
        '</div>' +
      '</section>' +
      '<section class="fn-card" style="display:flex;flex-direction:column;gap:10px">' +
        '<div class="fn-side-title" style="margin:0"><span>花园论坛设置</span><span class="fn-badge">发送前编辑</span></div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;padding:4px 0' + (flBtns ? ';border-bottom:1px solid var(--fn-line);padding-bottom:10px' : '') + '">' +
          '<div><strong style="display:block;font-size:13px">刷新前编辑开关</strong><small style="color:var(--fn-soft);font-size:11.5px">开启后点击论坛「↻ 刷新」时可先修改对应提示词段落</small></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
            '<button type="button" class="fn-pill-btn' + (allOn ? ' is-on' : '') + '" data-fn="set:gf-se:all">全部开关</button>' +
            '<button type="button" class="fn-pill-btn' + (se.country ? ' is-on' : '') + '" data-fn="set:gf-se:country">国家特色</button>' +
            '<button type="button" class="fn-pill-btn' + (se.tagGuide ? ' is-on' : '') + '" data-fn="set:gf-se:tagGuide">tag指导</button>' +
            '<button type="button" class="fn-pill-btn' + (se.prompt ? ' is-on' : '') + '" data-fn="set:gf-se:prompt">构建提示词</button>' +
          '</div>' +
        '</div>' +
        (flBtns ? ('<div style="display:flex;flex-direction:column;gap:8px;padding:4px 0">' +
          '<div><strong style="display:block;font-size:13px">论坛花区与主题色</strong><small style="color:var(--fn-soft);font-size:11.5px">切换后立即同步论坛板块与花之网论坛主题配色</small></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px">' + flBtns + '</div>' +
        '</div>') : '') +
      '</section>' +
    '</div>';
  }

  window.LPFlowerNetViews = { renderHome, renderMe, renderSettings, renderOverlay };
})();
