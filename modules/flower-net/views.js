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

    const rightActHtml = (p.isMine || cfg.inAuthorProfile)
      ? ''
      : '<button type="button" class="fn-follow-btn' + (isFollowed ? ' is-followed' : '') + '" data-fn="follow:' + esc(au.nickname) + '">' +
          (isFollowed ? '已关注' : '+ 关注') +
        '</button>';

    return '<article class="fn-card fn-post">' +
      (p.repostedByMe ? '<div class="fn-repost-lbl">' + ico('repost') + '<span>你转发了这条动态</span></div>' : '') +
      '<div class="fn-post-hdr">' +
        '<button type="button" class="fn-av-btn" data-fn="' + (p.isMine ? 'noop' : ('author:open:' + esc(au.nickname))) + '" title="查看作者主页"><img class="fn-av" src="' + esc(av) + '" alt=""></button>' +
        '<div class="fn-post-meta">' +
          '<div class="fn-post-name"><button type="button" class="fn-author-btn" data-fn="' + (p.isMine ? 'noop' : ('author:open:' + esc(au.nickname))) + '">' + esc(au.nickname) + '</button>' +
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
        '<button type="button" class="fn-act' + (p.liked ? ' is-liked' : '') + '" data-fn="like:' + esc(p.id) + '">' + ico('heart') + '<span>' + fmt(p.likes) + '</span></button>' +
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
    const storiesHtml = '<section class="fn-card fn-stories" aria-label="已关注作者">' +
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
        (filtered.length ? filtered.map((p) => renderPostCard(p, state, null, ui, region)).join('') : '<div class="fn-card" style="text-align:center;color:var(--fn-soft);padding:28px">当前筛选下还没有动态，试试切换筛选或点击「刷新动态」获取新内容吧~</div>'));

    return '<div class="fn-home-grid"><div class="fn-feed-col">' + storiesHtml + renderAuthorTabBar(ui) + mainColHtml + '</div>' + sideHtml + '</div>';
  }

  function renderOverlay() {
    return '';
  }

  window.LPFlowerNetViews = { renderHome, renderOverlay };
})();
