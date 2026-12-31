(function () {
  'use strict';

  const D = () => window.LPFlowerNetData;
  const V = () => window.LPFlowerNetViews;

  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' }
  ];

  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null, videoLoadTimer = null, cooldownTimer = null;
  let state = null;
  const COOLDOWN_MINUTES = 30;
  const COOLDOWN_MSG = '您刷的太多啦，角色们短时间内不会再发布动态的，请稍后再来吧~';

  const ui = {
    tab: 'tide',
    tideSub: 'blog',
    feedFilter: 'all',
    viewingAuthor: null,
    authorTabs: [],
    catMenuOpen: false,
    tagFilter: '',
    openComments: {},
    cmtDrafts: {},
    openPhotoKey: null,
    openVideos: {},
    meTab: 'works',
    worksMode: 'grid',
    editProfile: false,
    storyId: null,
    modal: null,
    refreshing: false,
    refreshError: null,
    cooldownPopup: null,
    shareTarget: null,
    quoteNote: '',
    detailPostId: null,
    quick: { text: '', showPoll: false, opt1: '', opt2: '', threads: [], photo: '', photoDesc: '', policy: 'all' },
    pub: { mode: 'note', title: '', body: '', photo: '', photoDesc: '' }
  };

  const orient = () => (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  const syncOrient = () => { const w = portalEl && portalEl.querySelector('.fn-win'); if (w) w.setAttribute('data-orientation', orient()); };
  const setFocus = (on) => { const s = typeof document !== 'undefined' && document.getElementById('ef-stage'); if (s && s.classList) s.classList.toggle('is-app-focus', Boolean(on)); };
  const toast = (msg) => { if (hudCtxRef && hudCtxRef.showToast) hudCtxRef.showToast(msg); };
  const currentRegion = () => (hudCtxRef?.globals?.get('worldRegion')?.flowerId) || (state && state.profile.region) || '雏菊区';
  const save = () => D().saveState(hudCtxRef, state);

  function extractTags(text) {
    return [...new Set((String(text || '').match(/#[^\s#]{1,20}/g) || []))];
  }

  function buildShareTarget(kind, id) {
    if (kind === 'post') {
      const raw = state.posts.find((x) => x.id === id);
      const p = D().normalizePost(raw);
      return p ? { type: 'post', refId: p.id, author: p.authorInfo.nickname, excerpt: p.postInfo.content.text } : null;
    }
    if (kind === 'video') {
      const v = state.videos.find((x) => x.id === id);
      return v ? { type: 'video', refId: v.id, author: v.author, title: v.title, excerpt: v.desc } : null;
    }
    return null;
  }

  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (videoLoadTimer) { clearTimeout(videoLoadTimer); videoLoadTimer = null; }
    if (cooldownTimer) { clearTimeout(cooldownTimer); cooldownTimer = null; }
    if (window.LPGardenForum && typeof window.LPGardenForum.unmountEmbedded === 'function') {
      window.LPGardenForum.unmountEmbedded();
    }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }

  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
        else teardown();
      }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) {
      hudCtxRef.openSection('home');
    }
  }

  function applyForumTheme(win, isForum) {
    if (!win) return;
    const keys = ['--fn-gf-primary', '--fn-gf-header', '--fn-gf-page', '--fn-gf-card', '--fn-gf-post', '--fn-gf-cmt', '--fn-gf-tag', '--fn-gf-btn', '--fn-gf-ink', '--fn-gf-soft'];
    if (!isForum) {
      win.classList.remove('is-forum-theme');
      keys.forEach((k) => win.style.removeProperty(k));
      return;
    }
    const active = window.LPGardenForum && typeof window.LPGardenForum.getActiveTheme === 'function'
      ? window.LPGardenForum.getActiveTheme(hudCtxRef)
      : null;
    const fi = (active && active.flower) || {
      primary: '#22a866', headerBg: '#243832', pageBg: 'linear-gradient(145deg, #dceae0 0%, #d1e3d7 100%)',
      cardBg: 'linear-gradient(145deg, #e5efe8, #ddeae1)', postBg: '#edf4ef', commentBg: '#e1ece4',
      tagBg: '#d4e9dc', buttonBg: '#238c58', textDark: '#23332d', textLight: '#546860'
    };
    win.classList.add('is-forum-theme');
    win.style.setProperty('--fn-gf-primary', fi.primary || '#22a866');
    win.style.setProperty('--fn-gf-header', fi.headerBg || '#243832');
    win.style.setProperty('--fn-gf-page', fi.pageBg || 'linear-gradient(145deg,#dceae0,#d1e3d7)');
    win.style.setProperty('--fn-gf-card', fi.cardBg || 'linear-gradient(145deg,#e5efe8,#ddeae1)');
    win.style.setProperty('--fn-gf-post', fi.postBg || '#edf4ef');
    win.style.setProperty('--fn-gf-cmt', fi.commentBg || '#e1ece4');
    win.style.setProperty('--fn-gf-tag', fi.tagBg || '#d4e9dc');
    win.style.setProperty('--fn-gf-btn', fi.buttonBg || '#238c58');
    win.style.setProperty('--fn-gf-ink', fi.textDark || '#23332d');
    win.style.setProperty('--fn-gf-soft', fi.textLight || '#546860');
  }

  function paint() {
    if (!portalEl || !state) return;
    const win = portalEl.querySelector('.fn-win');
    if (!win) return;
    const stageEl = win.querySelector('.fn-stage');
    const prevScroll = stageEl ? stageEl.scrollTop : 0;
    const prevFeedScroll = win.querySelector('.fn-feed-col')?.scrollTop || 0;
    const prevSideScroll = win.querySelector('.fn-side-col')?.scrollTop || 0;
    const region = currentRegion();
    const esc = D().esc, ico = D().ico;
    const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';
    const FORUM_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';

    const isTide = ui.tab === 'tide';
    const isForumTab = ui.tab === 'forum';
    const isBlogSplit = isTide;
    applyForumTheme(win, isForumTab);
    let bodyHtml = '';
    if (isForumTab) {
      bodyHtml = '<div class="fn-gf-host" id="fn-gf-host"></div>';
    } else if (isTide) {
      bodyHtml = V().renderHome(state, ui, region);
    } else if (ui.tab === 'settings') {
      const gfApi = window.LPGardenForum;
      const forumCfg = {
        sendEdit: (gfApi && typeof gfApi.getSendEditSettings === 'function') ? gfApi.getSendEditSettings() : { country: false, tagGuide: false, prompt: false },
        activeFlower: (gfApi && typeof gfApi.getActiveTheme === 'function') ? gfApi.getActiveTheme(hudCtxRef).flowerId : 'daisy',
        flowers: (window.LPGardenForumData && window.LPGardenForumData.FLOWERS) || {}
      };
      bodyHtml = V().renderSettings(state, region, forumCfg);
    } else {
      bodyHtml = V().renderMe(state, ui, region);
    }

    win.innerHTML =
      '<header class="fn-hdr">' +
        '<div class="fn-brand"><span class="fn-logo-box">' + ico('flower') + '</span><span>花之网</span><span class="fn-region-pill">' + esc(region) + '</span></div>' +
        '<div class="fn-hdr-acts">' +
          '<button type="button" class="fn-back" id="fn-back">' + ico('back') + '<span>返回</span></button>' +
        '</div>' +
      '</header>' +
      '<div class="fn-shell-body">' +
        '<nav class="fn-rail" aria-label="花之网主导航">' +
          '<div class="fn-rail-main">' +
            '<button type="button" class="fn-rail-hero' + (isTide ? ' is-on' : '') + '" data-fn="tab:tide">' + ico('flower') + '<span>花潮</span></button>' +
            '<button type="button" class="fn-rail-hero' + (isForumTab ? ' is-on' : '') + '" data-fn="tab:forum">' + FORUM_SVG + '<span>论坛</span></button>' +
          '</div>' +
          '<div class="fn-rail-foot">' +
            '<button type="button" class="fn-rail-ico' + (ui.tab === 'me' ? ' is-on' : '') + '" data-fn="tab:me" title="我的" aria-label="我的">' + ico('me') + '</button>' +
            '<button type="button" class="fn-rail-ico' + (ui.tab === 'settings' ? ' is-on' : '') + '" data-fn="tab:settings" title="设置" aria-label="设置">' + GEAR_SVG + '</button>' +
          '</div>' +
        '</nav>' +
        '<main class="fn-stage' + (isTide ? ' is-tide-shell' : '') + (isBlogSplit ? ' is-home-split' : '') + (isForumTab ? ' is-gf-host' : '') + '">' + bodyHtml + '</main>' +
      '</div>' +
      (ui.cooldownPopup && isTide
        ? ('<div class="fn-cool-pop" role="status" aria-live="polite">' +
            '<div class="fn-cool-pop-hd">' +
              '<span class="fn-cool-pop-title">⏳ 刷新冷却中</span>' +
              '<button type="button" class="fn-cool-pop-x" data-fn="cool:close" aria-label="关闭提示">×</button>' +
            '</div>' +
            '<div class="fn-cool-pop-msg">' + esc(ui.cooldownPopup.msg || COOLDOWN_MSG) + '</div>' +
          '</div>')
        : '') +
      (ui.refreshError && isTide
        ? ('<div class="fn-err-pop" role="alert" aria-live="polite">' +
            '<div class="fn-err-pop-hd">' +
              '<span class="fn-err-pop-title">⚠️ 刷新动态失败</span>' +
              '<button type="button" class="fn-err-pop-x" data-fn="err:close" aria-label="关闭提示">×</button>' +
            '</div>' +
            '<div class="fn-err-pop-msg">' + esc(ui.refreshError.msg || '请求失败，请检查提示词或重试') + '</div>' +
            '<div class="fn-err-pop-acts">' +
              '<button type="button" class="fn-err-btn is-primary" data-fn="err:retry">重试</button>' +
              '<button type="button" class="fn-err-btn" data-fn="err:prompts">查看提示词</button>' +
            '</div>' +
          '</div>')
        : '') +
      V().renderOverlay(state, ui);

    if (isForumTab) {
      const gfHost = win.querySelector('#fn-gf-host');
      if (gfHost && window.LPGardenForum && typeof window.LPGardenForum.mountEmbedded === 'function') {
        window.LPGardenForum.mountEmbedded(gfHost, hudCtxRef);
      }
    } else if (window.LPGardenForum && typeof window.LPGardenForum.unmountEmbedded === 'function') {
      window.LPGardenForum.unmountEmbedded();
    }

    const nextStage = win.querySelector('.fn-stage');
    if (nextStage && prevScroll && !isForumTab) nextStage.scrollTop = prevScroll;
    const nextFeed = win.querySelector('.fn-feed-col');
    if (nextFeed && prevFeedScroll) nextFeed.scrollTop = prevFeedScroll;
    const nextSide = win.querySelector('.fn-side-col');
    if (nextSide && prevSideScroll) nextSide.scrollTop = prevSideScroll;
    const backBtn = win.querySelector('#fn-back');
    if (backBtn) backBtn.onclick = closeBack;
  }

  function clearVideoLoading() {
    if (videoLoadTimer) { clearTimeout(videoLoadTimer); videoLoadTimer = null; }
  }

  function openVideo(vid) {
    const id = vid || state?.videos[0]?.id;
    if (!id) return;
    const post = state?.posts?.find((x) => (x.postInfo?.content?.videoId || x.videoId) === id);
    const key = post ? ('feed:' + post.id + ':' + id) : ('me:' + id);
    ui.openVideos[key] = true;
    paint();
  }

  function showCooldownPopup(msg) {
    if (cooldownTimer) { clearTimeout(cooldownTimer); cooldownTimer = null; }
    ui.cooldownPopup = { msg: msg || COOLDOWN_MSG, at: Date.now() };
    paint();
    cooldownTimer = setTimeout(() => {
      cooldownTimer = null;
      if (ui.cooldownPopup) {
        ui.cooldownPopup = null;
        paint();
      }
    }, 4500);
  }

  function resolveWorldDate(forumCtx) {
    const mvu = hudCtxRef?.snapshot?.mvuStatus;
    const raw = (mvu && (mvu.world?.date || mvu.世界?.日期))
      || hudCtxRef?.snapshot?.worldTime?.date
      || forumCtx?.worldTime?.date
      || '';
    return String(raw || '').trim();
  }

  function resolveGameMinutes(forumCtx, worldDate) {
    const P = window.LPFlowerNetPrompts;
    if (!P || typeof P.parseGameMinutes !== 'function') return null;
    const mvu = hudCtxRef?.snapshot?.mvuStatus;
    const timePart = (mvu && (mvu.world?.time || mvu.世界?.时间))
      || hudCtxRef?.snapshot?.worldTime?.time
      || forumCtx?.worldTime?.time
      || '';
    const dateStr = String(worldDate || '').trim();
    const combined = (dateStr && timePart && !/\d{1,2}:\d{2}/.test(dateStr))
      ? (dateStr + ' ' + String(timePart).trim())
      : (dateStr || String(timePart || '').trim());
    let mins = P.parseGameMinutes(combined);
    if (mins === null && hudCtxRef?.snapshot?.gardenClock) {
      const gc = hudCtxRef.snapshot.gardenClock;
      const gcStr = typeof gc === 'string' ? gc : [gc.date, gc.time].filter(Boolean).join(' ');
      mins = P.parseGameMinutes(gcStr);
    }
    return mins;
  }

  function getRegionAllBloggers(regionKey, regionName) {
    const B = window.LPFlowerNetBloggers;
    const names = [];
    if (B) {
      const off = B.OFFICIAL_ACCOUNTS && B.OFFICIAL_ACCOUNTS[regionKey];
      if (off && off.nickname) names.push(off.nickname);
      const builtins = B.BUILTIN_BLOGGERS || {};
      Object.values(builtins).forEach((b) => {
        if (b && b.nickname && b.region === regionName && !names.includes(b.nickname)) {
          names.push(b.nickname);
        }
      });
    }
    return names;
  }

  async function refreshFeed(targetAuthorName) {
    if (ui.refreshing || !state) return;
    ui.refreshError = null;
    ui.cooldownPopup = null;
    if (cooldownTimer) { clearTimeout(cooldownTimer); cooldownTimer = null; }
    const P = window.LPFlowerNetPrompts;
    if (!P) { toast('花潮 // 提示词模块未加载'); return; }
    if (!hudCtxRef?.bridge?.request) { toast('花潮 // 当前环境未连接 API 通道'); return; }

    ui.refreshing = true;
    paint();
    try {
      const region = currentRegion();
      const regionKey = P.resolveRegionKey(region);
      const regionName = D().formatRegionName(region);
      let forumCtx = null;
      try { forumCtx = await hudCtxRef.bridge.request('host:getForumContext', { mode: 'flower-net', regionKey }); } catch (_) {}
      const worldBook = (forumCtx && forumCtx.worldBook) || '';
      const flowerNetGuide = (forumCtx && forumCtx.flowerNetGuide) || '';
      const worldDate = resolveWorldDate(forumCtx);
      const currentGameMin = resolveGameMinutes(forumCtx, worldDate);
      const followedProfiles = D().getFollowedAuthorProfiles ? D().getFollowedAuthorProfiles(state, region) : [];

      const singleAuthor = String(targetAuthorName || '').trim();
      const targetAuthors = singleAuthor
        ? [singleAuthor]
        : (ui.feedFilter === 'following'
            ? followedProfiles.map((a) => a.nickname).filter(Boolean)
            : getRegionAllBloggers(regionKey, regionName));

      const lastMap = (state.authorLastPostMin && typeof state.authorLastPostMin === 'object')
        ? state.authorLastPostMin
        : {};
      const isInCooldown = (nick) => {
        if (currentGameMin === null || !nick) return false;
        const prev = lastMap[nick];
        if (prev == null || !Number.isFinite(Number(prev))) return false;
        const diff = currentGameMin - Number(prev);
        return diff >= 0 && diff < COOLDOWN_MINUTES;
      };

      if (currentGameMin !== null && targetAuthors.length > 0 && targetAuthors.every(isInCooldown)) {
        ui.refreshing = false;
        showCooldownPopup(COOLDOWN_MSG);
        return;
      }

      const cooldownAuthors = currentGameMin !== null ? targetAuthors.filter(isInCooldown) : [];
      const availableAuthors = targetAuthors.filter((n) => !cooldownAuthors.includes(n));
      const nowMs = Date.now();
      const trendCheck = singleAuthor
        ? { refresh: false, reason: 'author-profile' }
        : P.shouldRefreshTrends(state.trendsMeta && state.trendsMeta[regionKey], worldDate, nowMs);
      const currentTrends = D().getTrendsForRegion ? D().getTrendsForRegion(state, region) : (state.trends || []);
      const recentPosts = (state.posts || []).slice(0, 6).map((x) => {
        const np = D().normalizePost(x);
        return np ? np.postInfo.content.text : '';
      }).filter(Boolean);
      const targetAuthorProfile = singleAuthor && D().getAuthorProfile
        ? D().getAuthorProfile(state, singleAuthor, region)
        : (singleAuthor || null);

      const req = P.buildRefreshFeedPrompt({
        regionKey,
        regionName,
        filter: ui.feedFilter,
        targetAuthor: targetAuthorProfile,
        cooldownAuthors,
        availableAuthorCount: availableAuthors.length,
        followedAuthors: followedProfiles,
        currentTrends,
        includeTrends: trendCheck.refresh,
        worldDate,
        worldBook,
        flowerNetGuide,
        userName: state.profile.name,
        recentPosts
      });

      const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
      const parsed = P.parseJsonSafe(res && res.text);
      const rawPosts = Array.isArray(parsed && parsed.posts) ? parsed.posts : (Array.isArray(parsed) ? parsed : []);
      if (!rawPosts.length) throw new Error('未解析出有效花潮动态，请重试');

      const ts = Date.now().toString(36);
      const maxPosts = singleAuthor ? 2 : 5;
      const created = rawPosts.slice(0, maxPosts).map((item, idx) => {
        const au = item.authorInfo || {};
        const pi = item.postInfo || {};
        const ct = pi.content || {};
        const nick = singleAuthor || String(au.nickname || item.author || ('巡防官_' + (idx + 1))).trim().slice(0, 24);
        const isVid = ct.type === 'video' || Boolean(ct.video && ct.video.title);
        let videoId = null;
        if (isVid) {
          const vObj = ct.video || {};
          videoId = 'fnv-' + ts + '-' + idx;
          const vTitle = String(vObj.title || ct.text || '花潮短视频').slice(0, 60);
          const aiMask = String(vObj.maskText || '').trim();
          const vMasked = Boolean(aiMask);
          const vMaskText = aiMask;
          state.videos.unshift({
            id: videoId, isSample: false, category: '花潮视频',
            author: nick, handle: String(au.email || '').replace(/^@/, '') || ('fn_' + idx),
            isLive: Boolean(vObj.isLive),
            liveViewers: vObj.isLive ? String(vObj.liveViewers || '1,820 在线') : '',
            title: vTitle,
            duration: vObj.isLive ? '直播中' : String(vObj.duration || '04:15').slice(0, 12),
            views: Math.max(100, Number(item.views) || Math.floor(4000 + Math.random() * 24000)),
            likes: Math.max(10, Number(item.likes) || Math.floor(180 + Math.random() * 1400)),
            liked: false,
            time: String(pi.publishedAt || '刚刚').slice(0, 16),
            masked: vMasked,
            maskText: vMaskText,
            desc: String(vObj.desc || ct.text || '').slice(0, 320),
            superChats: [],
            comments: []
          });
        }
        const rawPhotos = !isVid && Array.isArray(ct.photos) ? ct.photos : [];
        const photos = rawPhotos.slice(0, 4).map((ph, pidx) => {
          if (ph && typeof ph === 'object') {
            const title = String(ph.title || ('配图 ' + (pidx + 1))).slice(0, 36);
            const aiMask = String(ph.maskText || '').trim();
            return {
              title,
              description: String(ph.description || ph.desc || ('画面记录了「' + title + '」的瞬间。')).slice(0, 300),
              masked: Boolean(aiMask),
              maskText: aiMask
            };
          }
          const resolved = D().resolvePhotoItem(ph, pidx, '动态配图');
          return {
            title: resolved.title,
            description: resolved.description,
            masked: false,
            maskText: ''
          };
        });
        const poll = !isVid && ct.poll && Array.isArray(ct.poll.options) && ct.poll.options.length >= 2
          ? {
              options: ct.poll.options.slice(0, 4).map((op) => ({
                label: String((op && op.label) || op || '选项').slice(0, 40),
                votes: Math.max(1, Number(op && op.votes) || Math.floor(30 + Math.random() * 320))
              })),
              picked: -1
            }
          : null;
        const cmts = Array.isArray(item.comments)
          ? item.comments.filter((c) => c && (c.text || c.content)).slice(0, 8).map((c) => ({
              author: String(c.author || '路过市民').slice(0, 24),
              text: String(c.text || c.content || '').slice(0, 260),
              liked: false
            }))
          : [];
        const likes = Math.max(5, Number(item.likes) || Math.floor(120 + Math.random() * 1800));
        return D().normalizePost({
          id: 'fn-' + ts + '-' + idx,
          isSample: false,
          isMine: false,
          pinned: false,
          following: D().isAuthorFollowed(state, nick, region),
          authorInfo: {
            nickname: nick,
            email: D().formatEmail(au.email || ('fn_' + ts.slice(-3) + idx)),
            region: D().formatRegionName(au.region || regionName),
            affiliation: String(au.affiliation || (regionName + '区 · 巡防官')).slice(0, 28)
          },
          postInfo: {
            publishedAt: String(pi.publishedAt || (idx === 0 ? '刚刚' : (idx * 4 + '分钟前'))).slice(0, 16),
            topics: Array.isArray(pi.topics) && pi.topics.length ? pi.topics.slice(0, 4).map((t) => String(t).startsWith('#') ? String(t) : ('#' + t)) : extractTags(ct.text || ''),
            content: {
              type: isVid ? 'video' : 'graphic',
              text: String(ct.text || item.text || '').trim().slice(0, 800),
              photos,
              poll,
              videoId
            }
          },
          likes,
          reposts: Math.max(0, Number(item.reposts) || Math.floor(likes * 0.14)),
          views: Math.max(likes * 5, Number(item.views) || likes * 14),
          commentCount: Math.max(cmts.length, Number(item.commentCount) || Math.round(likes * 0.25) + 24),
          liked: false,
          repostedByMe: false,
          saved: false,
          comments: cmts
        });
      }).filter(Boolean);

      // 若当前视图有 >=3 位可生成角色且 AI 本轮未主动给任何媒体打码，则随机保底抽 1 位角色的 1 个图片或视频打码
      if (!singleAuthor && availableAuthors.length >= 3) {
        const hasAnyMask = created.some((p) => {
          const c = p?.postInfo?.content;
          if (!c) return false;
          if (c.type === 'video' && c.videoId) {
            const v = state.videos.find((x) => x.id === c.videoId);
            return Boolean(v && v.masked && v.maskText);
          }
          return Array.isArray(c.photos) && c.photos.some((ph) => ph && ph.masked && ph.maskText);
        });
        if (!hasAnyMask) {
          const mediaCandidates = created.filter((p) => {
            const c = p?.postInfo?.content;
            return c && ((c.type === 'video' && c.videoId) || (Array.isArray(c.photos) && c.photos.length > 0));
          });
          if (mediaCandidates.length) {
            const picked = mediaCandidates[Math.floor(Math.random() * mediaCandidates.length)];
            const c = picked.postInfo.content;
            if (c.type === 'video' && c.videoId) {
              const v = state.videos.find((x) => x.id === c.videoId);
              if (v) { v.masked = true; v.maskText = D().pickMaskText('video', v.title); }
            } else if (Array.isArray(c.photos) && c.photos.length) {
              const ph = c.photos[0];
              if (ph && typeof ph === 'object') {
                ph.masked = true;
                ph.maskText = D().pickMaskText('photo', ph.title || '配图');
              }
            }
          }
        }
      }

      state.posts = created.concat(state.posts || []);
      if (currentGameMin !== null) {
        if (!state.authorLastPostMin || typeof state.authorLastPostMin !== 'object') state.authorLastPostMin = {};
        created.forEach((p) => {
          const n = p && p.authorInfo && p.authorInfo.nickname;
          if (n) state.authorLastPostMin[n] = currentGameMin;
        });
        if (singleAuthor) state.authorLastPostMin[singleAuthor] = currentGameMin;
      }
      let trendsUpdated = false;
      if (trendCheck.refresh && Array.isArray(parsed && parsed.trends) && parsed.trends.length) {
        D().setTrendsForRegion(state, region, parsed.trends, worldDate, nowMs);
        trendsUpdated = true;
      }
      await save();
      toast(singleAuthor
        ? ('花潮 // 已为「' + singleAuthor + '」刷新 ' + created.length + ' 条新动态')
        : ('花潮 // 已为「' + regionName + '区」刷新 ' + created.length + ' 条新动态' + (trendsUpdated ? '（并同步更新实时热搜）' : '')));
    } catch (err) {
      const msg = (err && err.message) || '刷新动态失败';
      ui.refreshError = { msg, at: Date.now() };
      toast('花潮 // 刷新动态失败：' + msg);
    } finally {
      ui.refreshing = false;
      paint();
    }
  }

  async function onWinClick(ev) {
    const node = ev.target.closest('[data-fn]');
    if (!node || !state) return;
    const act = node.getAttribute('data-fn');
    if (act === 'noop') return;
    const parts = act.split(':');
    const cmd = parts[0], a = parts[1], b = parts[2];

    if (cmd === 'cool' && a === 'close') {
      if (cooldownTimer) { clearTimeout(cooldownTimer); cooldownTimer = null; }
      ui.cooldownPopup = null;
      paint();
      return;
    }
    if (cmd === 'err') {
      if (a === 'close') { ui.refreshError = null; paint(); return; }
      if (a === 'retry') { ui.refreshError = null; refreshFeed(ui.viewingAuthor || undefined); return; }
      if (a === 'prompts') {
        const prevTab = ui.tab, prevSub = ui.tideSub, prevAuthor = ui.viewingAuthor;
        ui.refreshError = null;
        if (hudCtxRef && typeof hudCtxRef.openPromptInspector === 'function') {
          hudCtxRef.openPromptInspector({
            label: '花之网',
            route: 'fn:open',
            onReturn: () => {
              ui.tab = prevTab;
              ui.tideSub = prevSub;
              ui.viewingAuthor = prevAuthor;
              paint();
            }
          });
        } else if (hudCtxRef && typeof hudCtxRef.openSection === 'function') {
          hudCtxRef.openSection('prompts');
        }
        return;
      }
    }
    if (cmd === 'author') {
      if (a === 'refresh') {
        if (ui.viewingAuthor) await refreshFeed(ui.viewingAuthor);
        return;
      }
      if (a === 'close') { ui.viewingAuthor = null; paint(); return; }
      if (a === 'tab-close') {
        const targetName = parts.slice(2).join(':');
        const idx = ui.authorTabs.indexOf(targetName);
        if (idx >= 0) ui.authorTabs.splice(idx, 1);
        if (ui.viewingAuthor === targetName) {
          ui.viewingAuthor = ui.authorTabs[idx - 1] || ui.authorTabs[0] || null;
        }
        paint(); return;
      }
      if (a === 'open') {
        const targetName = parts.slice(2).join(':');
        if (!targetName) return;
        ui.tab = 'tide';
        if (!ui.authorTabs.includes(targetName)) ui.authorTabs.push(targetName);
        ui.viewingAuthor = targetName;
        ui.catMenuOpen = false; ui.openPhotoKey = null;
        paint(); return;
      }
    }
    if (cmd === 'feed' && a === 'refresh') {
      await refreshFeed();
      return;
    }
    if (cmd === 'follow') {
      const targetName = parts.slice(1).join(':');
      const region = currentRegion();
      const res = D().toggleFollowAuthor(state, targetName, region);
      if (res.locked) {
        toast('地区官方账号默认保持关注');
      } else if (res.ok) {
        await save();
        toast(res.followed ? ('已关注 ' + targetName) : ('已取消关注 ' + targetName));
        paint();
      }
      return;
    }
    if (cmd === 'tab') {
      clearVideoLoading();
      const target = parts.slice(1).join(':');
      if (target === 'home' || target === 'ranking') { ui.tab = 'tide'; ui.tideSub = 'blog'; ui.viewingAuthor = null; }
      else { ui.tab = target; ui.viewingAuthor = null; }
      ui.catMenuOpen = false; ui.openPhotoKey = null; paint(); return;
    }
    if (cmd === 'sub') { clearVideoLoading(); ui.tab = 'tide'; ui.tideSub = 'blog'; ui.catMenuOpen = false; paint(); return; }
    if (cmd === 'flt') { ui.feedFilter = a; ui.catMenuOpen = false; paint(); return; }
    if (cmd === 'cat') { ui.catMenuOpen = a === 'toggle' ? !ui.catMenuOpen : false; paint(); return; }
    if (cmd === 'tag') { ui.tagFilter = a === 'clear' ? '' : (ui.tagFilter === a ? '' : a); ui.tab = 'tide'; ui.tideSub = 'blog'; ui.catMenuOpen = false; paint(); return; }
    if (cmd === 'set') {
      if (a === 'toggle-samples') {
        if (!state.settings) state.settings = { showSamplePosts: true };
        const next = state.settings.showSamplePosts === false;
        state.settings.showSamplePosts = next;
        if (window.LPGardenForum && typeof window.LPGardenForum.setShowSamplePosts === 'function') {
          window.LPGardenForum.setShowSamplePosts(next, hudCtxRef);
        }
        await save();
        toast(next ? '已开启花潮与论坛示例帖子' : '已关闭花潮与论坛示例帖子');
        paint();
        return;
      }
      if (a === 'clear-drafts') { state.drafts = []; await save(); toast('已清空花之网草稿箱'); paint(); return; }
      if (a === 'open-map' && hudCtxRef && hudCtxRef.openSection) { hudCtxRef.openSection('wm:open'); return; }
      if (a === 'gf-se' && window.LPGardenForum && typeof window.LPGardenForum.toggleSendEdit === 'function') {
        window.LPGardenForum.toggleSendEdit(b, hudCtxRef);
        paint();
        return;
      }
      if (a === 'gf-fl' && window.LPGardenForum && typeof window.LPGardenForum.setFlower === 'function') {
        window.LPGardenForum.setFlower(b, hudCtxRef);
        toast('已切换论坛花区');
        paint();
        return;
      }
    }
    if (cmd === 'modal') {
      if (a === 'close') { clearVideoLoading(); ui.modal = null; ui.storyId = null; ui.shareTarget = null; }
      else if (a === 'publish') { clearVideoLoading(); ui.modal = 'publish'; ui.pub = { mode: b || 'note', title: '', body: '', photo: '', photoDesc: '' }; }
      paint(); return;
    }
    if (cmd === 'photo') {
      if (a === 'toggle') {
        const key = parts.slice(2).join(':');
        ui.openPhotoKey = ui.openPhotoKey === key ? null : key;
        paint();
        return;
      }
      if (a === 'close') {
        ui.openPhotoKey = null;
        paint();
        return;
      }
    }
    if (cmd === 'story') {
      const s = state.stories.find((x) => x.id === b);
      if (a === 'open' && s) { s.seen = true; ui.storyId = s.id; await save(); paint(); }
      else if (a === 'like' && s) { s.likes += 1; await save(); toast('已点赞快拍'); paint(); }
      return;
    }
    if (cmd === 'open-quote') {
      if (a === 'video') { openVideo(b, parts[3] || ''); return; }
      else if (a === 'post') { ui.detailPostId = b; }
      ui.shareTarget = null; paint(); return;
    }
    if (cmd === 'q') {
      const q = ui.quick;
      if (a === 'poll') q.showPoll = !q.showPoll;
      else if (a === 'add-thread') { if (q.threads.length < 4) q.threads.push(''); }
      else if (a === 'rm-thread') q.threads.splice(Number(b), 1);
      else if (a === 'clr-img') q.photo = '';
      else if (a === 'img') { try { q.photo = await D().pickImage(); } catch (err) { toast(err.message); } }
      else if (a === 'draft') {
        if (!q.text.trim()) return toast('写点内容再存草稿吧');
        state.drafts.unshift({ kind: '花语动态', text: q.text.trim(), photo: q.photo });
        ui.quick = { text: '', showPoll: false, opt1: '', opt2: '', threads: [], photo: '', policy: 'all' };
        ui.modal = null;
        await save(); toast('已存入草稿箱');
      } else if (a === 'pub') {
        if (!q.text.trim()) return toast('写点内容再发布吧');
        const txt = q.text.trim();
        const photos = q.photo
          ? [{
              title: txt.slice(0, 18) || '动态配图',
              description: (q.photoDesc || '').trim() || ('画面记录了「' + txt.slice(0, 32) + '」的现场瞬间。'),
              maskText: D().pickMaskText('photo', txt),
              src: q.photo
            }]
          : [];
        const post = {
          id: 'p-' + Date.now().toString(36), isSample: false, isMine: true, pinned: false, following: true,
          authorInfo: {
            nickname: state.profile.name,
            account: state.profile.account || 'FN-00108',
            email: D().formatEmail(state.profile.email || state.profile.handle),
            region: D().formatRegionName(currentRegion()),
            affiliation: state.profile.affiliation || state.profile.badge || '外勤巡防科'
          },
          postInfo: {
            publishedAt: '刚刚',
            topics: extractTags(txt),
            content: {
              type: 'graphic',
              text: txt,
              photos,
              poll: q.showPoll ? { options: [q.opt1.trim() || '支持！', q.opt2.trim() || '再观望一下'].map((label) => ({ label, votes: 1 })), picked: -1 } : null,
              videoId: null
            }
          },
          likes: 1, reposts: 0, views: 120, liked: false, repostedByMe: false, saved: false,
          comments: D().generateFanReplies(txt, state.profile.name)
        };
        state.posts.unshift(post);
        state.profile.followers += 18;
        hudCtxRef?.bridge?.request?.('mvu:updatePhoneState', {
          recentPost: '【花之网】' + txt.slice(0, 90),
          花之网热度: '近期活跃（粉丝 ' + state.profile.followers + '）'
        }).catch(() => {});
        ui.quick = { text: '', showPoll: false, opt1: '', opt2: '', threads: [], photo: '', photoDesc: '', policy: 'all' };
        ui.modal = null;
        await save(); toast('发布成功！粉丝 +18，收到两条新评论');
      }
      paint(); return;
    }
    if (cmd === 'vote') {
      const p = state.posts.find((x) => x.id === a);
      const oi = Number(b);
      const poll = p?.postInfo?.content?.poll || p?.poll;
      if (poll && poll.picked < 0 && poll.options[oi]) { poll.picked = oi; poll.options[oi].votes += 1; await save(); paint(); }
      return;
    }
    if (cmd === 'slide') {
      const p = state.posts.find((x) => x.id === a);
      if (p?.photos?.length) { p.slide = ((p.slide || 0) + (b === 'next' ? 1 : -1) + p.photos.length) % p.photos.length; paint(); }
      return;
    }
    if (cmd === 'like') { const p = state.posts.find((x) => x.id === a); if (p) { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; await save(); paint(); } return; }
    if (cmd === 'save') { const p = state.posts.find((x) => x.id === a); if (p) { p.saved = !p.saved; await save(); toast(p.saved ? '已收藏' : '已取消收藏'); paint(); } return; }
    if (cmd === 'pin') { const p = state.posts.find((x) => x.id === a); if (p) { state.posts.forEach((x) => { if (x !== p && x.isMine) x.pinned = false; }); p.pinned = !p.pinned; await save(); toast(p.pinned ? '已置顶到主页' : '已取消置顶'); paint(); } return; }
    if (cmd === 'reply') { ui.openComments[a] = !ui.openComments[a]; paint(); return; }
    if (cmd === 'cmt' && a === 'send') {
      const p = state.posts.find((x) => x.id === b);
      const inp = portalEl.querySelector('[data-fn-cmt-in="' + b + '"]');
      const txt = (inp ? inp.value : (ui.cmtDrafts[b] || '')).trim();
      if (p && txt) {
        if (!Array.isArray(p.comments)) p.comments = [];
        p.comments.unshift({ author: state.profile.name, text: txt, liked: false });
        const normP = D().normalizePost(p);
        p.commentCount = (Number(p.commentCount) || normP.commentCount || (p.comments.length - 1)) + 1;
        ui.cmtDrafts[b] = '';
        await save();
        paint();
      }
      return;
    }
    if (cmd === 'share') {
      if (a === 'post' || a === 'video') { ui.shareTarget = buildShareTarget(a, b); ui.quoteNote = ''; paint(); return; }
      const tgt = ui.shareTarget;
      if (!tgt) return;
      if (a === 'repost') {
        const p = state.posts.find((x) => x.id === tgt.refId);
        if (p && !p.repostedByMe) { p.repostedByMe = true; p.reposts += 1; await save(); toast('已转发到你的主页与时间线'); }
        ui.shareTarget = null; paint(); return;
      }
      if (a === 'quote') {
        const note = ui.quoteNote.trim() || '强烈安利这一条！';
        state.posts.unshift({
          id: 'p-' + Date.now().toString(36), isSample: false, isMine: true, pinned: false, following: true,
          authorInfo: {
            nickname: state.profile.name,
            account: state.profile.account || 'FN-00108',
            email: D().formatEmail(state.profile.email || state.profile.handle),
            region: D().formatRegionName(currentRegion()),
            affiliation: state.profile.affiliation || state.profile.badge || '外勤巡防科'
          },
          postInfo: {
            publishedAt: '刚刚',
            topics: extractTags(note),
            content: { type: 'graphic', text: note, photos: [], poll: null, videoId: null }
          },
          quote: tgt, likes: 1, reposts: 0, views: 88, comments: D().generateFanReplies(note, state.profile.name)
        });
        state.profile.followers += 12; ui.shareTarget = null; ui.tab = 'tide'; ui.tideSub = 'blog'; await save(); toast('已引用转发到广场'); paint(); return;
      }
      if (a === 'copy') {
        const code = '【花之网分享】' + tgt.author + '：' + (tgt.title || tgt.excerpt);
        try { await navigator.clipboard.writeText(code); toast('已复制分享卡片文案'); } catch (_) { toast('分享口令：' + code.slice(0, 32)); }
        return;
      }
      if (a === 'terminal') { ui.shareTarget = null; paint(); toast('已生成终端分享摘要，可在花园终端粘贴发送'); return; }
    }
    if (cmd === 'tip') {
      const label = a === 'video' ? '醒目打赏' : '动态打赏';
      const entry = D().recordTip(state, a === 'video' ? 200 : 100, '热心应援粉', label, label);
      if (a === 'video') { const v = state.videos.find((x) => x.id === b); if (v) v.superChats.unshift({ sender: state.profile.name + ' 粉丝团', amount: entry.amount, text: '巡防官冲冲冲！' }); }
      await save(); toast('打赏 ' + entry.amount + ' 币：实得 ' + entry.playerShare + ' 币，总部抽成 ' + entry.hqShare + ' 币'); paint(); return;
    }
    if (cmd === 'vid') {
      if (a === 'toggle') {
        const key = parts.slice(2).join(':');
        ui.openVideos[key] = !ui.openVideos[key];
        paint();
        return;
      }
      if (a === 'open') { openVideo(b); return; }
      const v = state.videos.find((x) => x.id === b);
      if (a === 'like' && v) { v.liked = !v.liked; v.likes += v.liked ? 1 : -1; await save(); paint(); return; }
    }
    if (cmd === 'me') {
      if (a === 'tab') ui.meTab = b;
      else if (a === 'wmode') ui.worksMode = b;
      else if (a === 'edit') ui.editProfile = !ui.editProfile;
      else if (a === 'av') { try { const img = await D().pickImage({ maxSize: 256 }); if (img) { state.profile.avatar = img; await save(); } } catch (err) { toast(err.message); } }
      else if (a === 'save-prof') {
        const nm = portalEl.querySelector('#fn-me-name')?.value.trim();
        const bio = portalEl.querySelector('#fn-me-bio')?.value.trim();
        if (nm) state.profile.name = nm;
        if (bio != null) state.profile.bio = bio;
        ui.editProfile = false; await save(); toast('个人主页已保存');
      } else if (a === 'use-draft') {
        const dr = state.drafts.splice(Number(b), 1)[0];
        if (dr) { ui.quick.text = dr.text || ''; ui.quick.photo = dr.photo || ''; ui.tab = 'home'; await save(); }
      } else if (a === 'sim-tip') {
        const e = D().recordTip(state, 200, '夜巡后援会', '璀璨花冠应援', '封面直播间');
        await save(); toast('收到打赏 200 币：到账 ' + e.playerShare + ' 币（总部抽成 ' + e.hqShare + ' 币）');
      } else if (a === 'settle') {
        if (!state.profile.settledCoins) return toast('当前没有待结算的花园币');
        const amt = state.profile.settledCoins; state.profile.settledCoins = 0; await save();
        toast('已申请结算 ' + amt + ' 花园币至巡防官账户');
      }
      paint(); return;
    }
    if (cmd === 'pub') {
      if (a === 'mode') { ui.pub.mode = b; paint(); return; }
      if (a === 'img') { try { ui.pub.photo = await D().pickImage(); paint(); } catch (err) { toast(err.message); } return; }
      if (a === 'submit') {
        const body = ui.pub.body.trim();
        if (!body) return toast('请填写发布内容');
        if (ui.pub.mode === 'story') {
          state.stories.unshift({ id: 'st-' + Date.now().toString(36), author: state.profile.name, region: currentRegion(), time: '刚刚', caption: body, art: ui.pub.photo || D().makeSceneArt(body, '24H 快拍', 'sakura', '9:16'), seen: false, likes: 1 });
        } else if (ui.pub.mode === 'video') {
          const vidId = 'yt-' + Date.now().toString(36);
          const vTitle = ui.pub.title.trim() || body.slice(0, 26);
          const vMask = D().pickMaskText('video', vTitle);
          state.videos.unshift({ id: vidId, isSample: false, category: '执勤 Vlog', author: state.profile.name, handle: state.profile.handle, isMine: true, title: vTitle, duration: '06:30', views: 410, likes: 24, time: '刚刚', maskText: vMask, desc: body, superChats: [], comments: D().generateFanReplies(body, state.profile.name) });
          state.posts.unshift({
            id: 'p-' + Date.now().toString(36), isSample: false, isMine: true, pinned: false, following: true,
            authorInfo: {
              nickname: state.profile.name,
              account: state.profile.account || 'FN-00108',
              email: D().formatEmail(state.profile.email || state.profile.handle),
              region: D().formatRegionName(currentRegion()),
              affiliation: state.profile.affiliation || state.profile.badge || '外勤巡防科'
            },
            postInfo: {
              publishedAt: '刚刚',
              topics: extractTags(body),
              content: { type: 'video', text: body, photos: [], poll: null, videoId: vidId }
            },
            likes: 1, reposts: 0, views: 210, comments: D().generateFanReplies(body, state.profile.name)
          });
          ui.tab = 'tide'; ui.tideSub = 'blog';
        } else {
          const pDesc = (ui.pub.photoDesc || '').trim() || ('画面记录了「' + body.slice(0, 32) + '」的现场瞬间。');
          const photoList = ui.pub.photo
            ? [{ title: body.slice(0, 20) || '配图', description: pDesc, maskText: D().pickMaskText('photo', body), src: ui.pub.photo }]
            : (ui.pub.mode === 'gallery' ? [{ title: body.slice(0, 20) || '花影图集', description: pDesc, maskText: D().pickMaskText('photo', body) }] : []);
          state.posts.unshift({
            id: 'p-' + Date.now().toString(36), isSample: false, isMine: true, pinned: false, following: true,
            authorInfo: {
              nickname: state.profile.name,
              account: state.profile.account || 'FN-00108',
              email: D().formatEmail(state.profile.email || state.profile.handle),
              region: D().formatRegionName(currentRegion()),
              affiliation: state.profile.affiliation || state.profile.badge || '外勤巡防科'
            },
            postInfo: {
              publishedAt: '刚刚',
              topics: extractTags(body),
              content: { type: 'graphic', text: body, photos: photoList, poll: null, videoId: null }
            },
            likes: 1, reposts: 0, views: 150, comments: D().generateFanReplies(body, state.profile.name)
          });
          ui.tab = 'tide'; ui.tideSub = 'blog';
        }
        state.profile.followers += 25;
        hudCtxRef?.bridge?.request?.('mvu:updatePhoneState', {
          recentPost: (ui.pub.mode === 'video' ? '【花之网视频】' : '【花之网动态】') + (ui.pub.title ? (ui.pub.title.trim() + '：') : '') + body.slice(0, 80),
          花之网热度: '刚发布新动态（粉丝 ' + state.profile.followers + '）'
        }).catch(() => {});
        ui.modal = null; await save(); toast('发布成功！粉丝 +25'); paint();
      }
    }
  }
  function onWinInput(ev) {
    const t = ev.target;
    if (!t || !state) return;
    if (t.id === 'fn-quick-text') {
      ui.quick.text = t.value;
      const cnt = portalEl && portalEl.querySelector('.fn-char-cnt');
      if (cnt) cnt.textContent = ui.quick.text.length + '/280';
    } else if (t.id === 'fn-q-opt1') ui.quick.opt1 = t.value;
    else if (t.id === 'fn-q-opt2') ui.quick.opt2 = t.value;
    else if (t.id === 'fn-q-pdesc') ui.quick.photoDesc = t.value;
    else if (t.id === 'fn-q-policy') ui.quick.policy = t.value;
    else if (t.hasAttribute('data-fn-qthread')) ui.quick.threads[Number(t.getAttribute('data-fn-qthread'))] = t.value;
    else if (t.id === 'fn-pub-title') ui.pub.title = t.value;
    else if (t.id === 'fn-pub-body') ui.pub.body = t.value;
    else if (t.id === 'fn-pub-pdesc') ui.pub.photoDesc = t.value;
    else if (t.id === 'fn-quote-note') ui.quoteNote = t.value;
    else if (t.hasAttribute('data-fn-cmt-in')) ui.cmtDrafts[t.getAttribute('data-fn-cmt-in')] = t.value;
  }

  async function onWinKeydown(ev) {
    if (ev.key !== 'Enter' || !ev.target || !ev.target.hasAttribute('data-fn-cmt-in')) return;
    ev.preventDefault();
    const pid = ev.target.getAttribute('data-fn-cmt-in');
    const p = state && state.posts.find((x) => x.id === pid);
    const txt = ev.target.value.trim();
    if (p && txt) {
      if (!Array.isArray(p.comments)) p.comments = [];
      p.comments.unshift({ author: state.profile.name, text: txt, liked: false });
      const normP = D().normalizePost(p);
      p.commentCount = (Number(p.commentCount) || normP.commentCount || (p.comments.length - 1)) + 1;
      ui.cmtDrafts[pid] = '';
      await save();
      paint();
    }
  }

  function bindWinEvents(win) {
    win.addEventListener('click', onWinClick);
    win.addEventListener('input', onWinInput);
    win.addEventListener('change', onWinInput);
    win.addEventListener('keydown', onWinKeydown);
  }

  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    state = D().loadState(ctx);
    portalEl = document.createElement('div');
    portalEl.id = 'fn-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' + METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') + '</div>' +
      '<div class="ef-stub-win fn-win" data-orientation="' + orient() + '"></div>';
    portalEl.addEventListener('click', (e) => {
      if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack();
    });
    const win = portalEl.querySelector('.fn-win');
    bindWinEvents(win);
    document.body.appendChild(portalEl);
    paint();
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
    }
  }

  function jumpTo(target) {
    if (!state) return;
    clearVideoLoading();
    ui.modal = null; ui.storyId = null; ui.shareTarget = null; ui.detailPostId = null; ui.videoModalId = null; ui.photoModal = null;
    if (target === 'story') { ui.tab = 'home'; ui.storyId = state.stories[0]?.id || null; }
    else if (target === 'publish') { ui.tab = 'home'; ui.modal = 'publish'; }
    else if (target === 'video-modal' || target === 'watch') { ui.tab = 'home'; openVideo(state.videos[0]?.id, ''); return; }
    else if (target === 'ledger') { ui.tab = 'me'; ui.meTab = 'ledger'; }
    else if (target === 'me') { ui.tab = 'me'; ui.meTab = 'works'; }
    else if (target === 'forum') { ui.tab = 'forum'; }
    else if (target === 'ranking' || target === 'home') { ui.tab = target; }
    else { ui.tab = 'home'; }
    paint();
  }

  window.LPFlowerNet = {
    render, teardown, jumpTo, rerender: () => paint(), refreshFeed,
    getShowSamplePosts: () => (state && state.settings ? state.settings.showSamplePosts !== false : true)
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'flower-net', name: '花之网', routePrefix: 'fn:',
      wheel: { id: 'fn:open', name: '花之网\nFlowerNet', icon: 'wallpaper', order: 30 },
      getMeta() { return { kicker: 'GHUD / FLOWERNET', title: '花之网', code: 'FLN-01' }; },
      render,
      onEvent(ev) {
        if (ev !== 'shared-state:worldRegion' || !portalEl) return;
        if (state && D().ensureOfficialFollowed) D().ensureOfficialFollowed(state, currentRegion());
        if (ui.tab === 'forum') {
          const win = portalEl.querySelector('.fn-win');
          if (win) {
            applyForumTheme(win, true);
            const pill = win.querySelector('.fn-region-pill');
            if (pill) pill.textContent = currentRegion();
          }
          return;
        }
        paint();
      },
      onLeave: teardown,
      destroy: teardown
    });
  }
})();
