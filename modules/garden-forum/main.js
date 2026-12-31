(function () {
  'use strict';

  function sanitizeCid(cid) {
    return String(cid || 'default').replace(/[^a-zA-Z0-9_\-:.]/g, '_').slice(0, 64) || 'default';
  }

  function createDefaultData() {
    return {
      currentFlower: 'daisy',
      announcements: [],
      posts: [],
      tasks: [],
      fortune: '',
      fortuneLevel: '',
      fortuneAdvice: '',
      lastUpdate: null,
      postCount: 4,
      selectedTags: [],
      strictTagMode: false,
      searchQuery: '',
      userPostsMode: false,
      todayRecommend: '',
      todayRecommendDate: '',
      showSamplePosts: false,
      forumExpanded: false,
      collapsedSections: { ann: false, tasks: false },
      sendEditEnabled: { country: false, tagGuide: false, prompt: false }
    };
  }

  let forumLoad = null;
  let currentBody = null;
  let embeddedHost = null;
  let embeddedMode = false;
  let currentHudCtx = null;
  let isForumOpen = false;
  let portalEl = null;
  let shellHostEl = null;
  let flowerMenuOpen = false;
  let enterAnimTimer = null;
  let closeAnimTimer = null;

  const METEOR_SPECS = [
    { cls: 'is-emerald', mx: '88%', my: '8%', len: '170px', dur: '3.8s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '14%', len: '140px', dur: '4.6s', del: '0.8s' },
    { cls: 'is-emerald', mx: '96%', my: '28%', len: '210px', dur: '4.2s', del: '1.5s' },
    { cls: 'is-white', mx: '46%', my: '6%', len: '130px', dur: '5.1s', del: '2.1s' },
    { cls: 'is-emerald', mx: '78%', my: '46%', len: '185px', dur: '3.9s', del: '0.4s' },
    { cls: 'is-white', mx: '92%', my: '64%', len: '155px', dur: '4.8s', del: '1.9s' },
    { cls: 'is-emerald', mx: '58%', my: '76%', len: '165px', dur: '4.3s', del: '2.7s' },
    { cls: 'is-white', mx: '82%', my: '84%', len: '145px', dur: '5.2s', del: '1.1s' },
    { cls: 'is-emerald', mx: '34%', my: '20%', len: '150px', dur: '4.5s', del: '3.0s' },
    { cls: 'is-white', mx: '72%', my: '34%', len: '190px', dur: '4.0s', del: '2.4s' }
  ];

  function setHudAppFocus(on) {
    if (typeof document === 'undefined') return;
    const stage = document.getElementById('ef-stage');
    if (stage && stage.classList) stage.classList.toggle('is-app-focus', Boolean(on));
  }

  function detectOrientation() {
    if (typeof window === 'undefined') return 'portrait';
    if (window.innerWidth && window.innerHeight) {
      return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
    }
    try {
      if (window.matchMedia && window.matchMedia('(orientation: landscape)').matches) return 'landscape';
    } catch (_) {}
    return 'portrait';
  }

  function syncPortalOrientation() {
    if (!shellHostEl) return;
    const shell = shellHostEl.querySelector('.gf-shell');
    if (shell) shell.setAttribute('data-orientation', detectOrientation());
  }

  function ensurePortal() {
    if (portalEl && portalEl.parentNode && shellHostEl) return shellHostEl;
    if (typeof document === 'undefined' || !document.body) return currentBody;
    if (closeAnimTimer) { clearTimeout(closeAnimTimer); closeAnimTimer = null; }
    const existing = document.getElementById('gf-app-portal');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    portalEl = document.createElement('div');
    portalEl.id = 'gf-app-portal';
    portalEl.classList.add('is-entering');

    const bg = document.createElement('div');
    bg.className = 'gf-meteor-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = METEOR_SPECS.map((m) =>
      '<span class="gf-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>'
    ).join('');
    portalEl.appendChild(bg);

    shellHostEl = document.createElement('div');
    shellHostEl.style.display = 'contents';
    portalEl.appendChild(shellHostEl);
    portalEl.addEventListener('click', (e) => {
      if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeWithTransition();
    });

    document.body.appendChild(portalEl);
    setHudAppFocus(true);
    if (enterAnimTimer) clearTimeout(enterAnimTimer);
    enterAnimTimer = setTimeout(() => {
      enterAnimTimer = null;
      if (portalEl) portalEl.classList.remove('is-entering');
    }, 460);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', syncPortalOrientation, { passive: true });
      window.addEventListener('orientationchange', syncPortalOrientation, { passive: true });
    }
    return shellHostEl;
  }

  function removePortal() {
    if (enterAnimTimer) { clearTimeout(enterAnimTimer); enterAnimTimer = null; }
    if (closeAnimTimer) { clearTimeout(closeAnimTimer); closeAnimTimer = null; }
    setHudAppFocus(false);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', syncPortalOrientation);
      window.removeEventListener('orientationchange', syncPortalOrientation);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
    shellHostEl = null;
    flowerMenuOpen = false;
  }

  function closeWithTransition() {
    if (closeAnimTimer) return;
    setHudAppFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeAnimTimer = setTimeout(() => {
        closeAnimTimer = null;
        if (currentHudCtx && currentHudCtx.openSection) currentHudCtx.openSection('home');
        else removePortal();
      }, 280);
    } else if (currentHudCtx && currentHudCtx.openSection) {
      currentHudCtx.openSection('home');
    }
  }

  const app = {
    chatId: 'default',
    currentTab: 'announcements',
    tagPath: [],
    data: createDefaultData(),
    busy: false,
    tagFilterOpen: false,
    tagExpanded: {},
    lastTreeScroll: 0,
    modal: null,
    forumCtx: null,
    ipMeta: null,
    showToast(msg) { if (currentHudCtx && currentHudCtx.showToast) currentHudCtx.showToast(msg); },
    getIpMeta() {
      const D = window.LPGardenForumData;
      const shared = window.LPHudModules && typeof window.LPHudModules.getSharedState === 'function'
        ? window.LPHudModules.getSharedState('worldRegion')
        : null;
      return D.resolveIpMeta(app.data.currentFlower, shared || app.ipMeta);
    },
    getPostFallbackIp(idx) {
      const meta = app.getIpMeta();
      const fi = window.LPGardenForumData.FLOWERS[meta.flowerId] || window.LPGardenForumData.FLOWERS.daisy;
      const cities = Array.isArray(fi.ipCities) && fi.ipCities.length ? fi.ipCities : [meta.city || '总部'];
      const city = idx === 0 && meta.city ? meta.city : cities[(idx || 0) % cities.length];
      return fi.ipRegion + '(' + city + ')';
    },
    isSamplePostsEnabled() {
      return false;
    },
    getSampleBundle() {
      return { announcements: [], tasks: [], posts: [] };
    },
    getVisibleLists() {
      return {
        announcements: Array.isArray(app.data.announcements) ? app.data.announcements : [],
        tasks: Array.isArray(app.data.tasks) ? app.data.tasks : [],
        posts: Array.isArray(app.data.posts) ? app.data.posts : []
      };
    },
    async save() {
      if (!currentHudCtx || !currentHudCtx.bridge) return;
      try {
        await currentHudCtx.bridge.request('storage:set', {
          key: 'garden_forum_' + sanitizeCid(app.chatId) + '_data',
          value: JSON.stringify(app.data)
        });
      } catch (_) {}
    },
    getTodayRecommendTag() {
      const pool = window.LPGardenForumData.RECOMMEND_TAG_POOL;
      const now = new Date();
      const dk = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
      if (app.data.todayRecommendDate !== dk || !app.data.todayRecommend) {
        app.data.todayRecommend = pool[Math.floor(Math.random() * pool.length)] || pool[0];
        app.data.todayRecommendDate = dk;
        app.save();
      }
      return app.data.todayRecommend;
    },
    isSelected(b, s) {
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      const sel = app.data.selectedTags || [];
      const hasLeaf = (themeName, tagName) => sel.some((x) => {
        const th = (x && (x.theme || x.big)) || '';
        const tg = (x && (x.tag || x.fourth || x.third || x.small)) || '';
        return th === themeName && tg === tagName;
      });
      const big = tree[b];
      if (!big || !Array.isArray(big.children)) return false;
      if (s != null) {
        const item = big.children[s];
        return Boolean(item && hasLeaf(big.name, item.name));
      }
      return big.children.length > 0 && big.children.every((item) => hasLeaf(big.name, item.name));
    },
    toggleTagSelect(b, s) {
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      const sel = app.data.selectedTags || (app.data.selectedTags = []);
      const toggleLeaf = (themeName, item, forceAdd) => {
        const idx = sel.findIndex((x) => {
          const th = (x && (x.theme || x.big)) || '';
          const tg = (x && (x.tag || x.fourth || x.third || x.small)) || '';
          return th === themeName && tg === item.name;
        });
        const entry = {
          theme: themeName,
          tag: item.name,
          big: themeName,
          fourth: item.name,
          guideIndex: item.guideIndex || 0,
          desc: item.desc || item.name
        };
        if (forceAdd === true) { if (idx < 0) sel.push(entry); }
        else if (forceAdd === false) { if (idx >= 0) sel.splice(idx, 1); }
        else if (idx >= 0) sel.splice(idx, 1);
        else sel.push(entry);
      };
      const big = tree[b];
      if (!big || !Array.isArray(big.children)) return;
      if (s != null) {
        const item = big.children[s];
        if (item) toggleLeaf(big.name, item);
      } else {
        const allOn = app.isSelected(b);
        for (const item of big.children) toggleLeaf(big.name, item, !allOn);
      }
      app.save();
      app.rerender();
    },
    selectRecommendedTag() {
      const target = app.getTodayRecommendTag();
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      for (const big of tree) {
        for (const item of (big.children || [])) {
          if (item.name === target) {
            const sel = app.data.selectedTags || (app.data.selectedTags = []);
            if (!sel.some((x) => (x.tag || x.fourth) === target)) {
              sel.push({
                theme: big.name,
                tag: item.name,
                big: big.name,
                fourth: item.name,
                guideIndex: item.guideIndex || 0,
                desc: item.desc || item.name
              });
            }
            app.save();
            app.showToast('FORUM // 已选择今日推荐tag：' + target);
            app.rerender();
            return;
          }
        }
      }
    },
    async ensureForumContext() {
      try {
        app.forumCtx = await currentHudCtx.bridge.request('host:getForumContext', {});
      } catch (_) {
        app.forumCtx = { chatId: app.chatId, userName: '玩家', persona: null, worldTime: null, recentChatText: '', worldBook: '' };
      }
      return app.forumCtx;
    },
    async refreshAll(overrides) {
      if (app.busy) return;
      const fi = window.LPGardenForumData.FLOWERS[app.data.currentFlower] || window.LPGardenForumData.FLOWERS.daisy;
      const se = app.data.sendEditEnabled || {};
      if (!overrides && (se.country || se.tagGuide || se.prompt)) {
        const fCtx = await app.ensureForumContext();
        const parts = window.LPGardenForumPrompts.buildForumPromptParts(fi, app.data, fCtx, null, app.getIpMeta());
        app.modal = { type: 'send-edit', countryText: parts.countryText, tagGuideText: parts.tagGuideText, userPrompt: parts.userPrompt };
        app.rerender();
        return;
      }
      app.busy = true;
      app.refreshError = null;
      app.rerender();
      try {
        if (window.LPHudPresetData) await window.LPHudPresetData.ensureBuiltins(currentHudCtx);
        const fCtx = await app.ensureForumContext();
        const built = window.LPGardenForumPrompts.buildForumPromptParts(fi, app.data, fCtx, overrides, app.getIpMeta());
        const res = await currentHudCtx.bridge.request('api:call', { messages: built.messages, options: built.apiOptions });
        const parsed = window.LPGardenForumPrompts.parseAIResponse(res && res.text);
        if (!parsed) throw new Error('AI 返回格式解析失败');
        if (Array.isArray(parsed.announcements)) app.data.announcements = parsed.announcements;
        const pList = parsed.posts || parsed.messages || parsed.data;
        if (Array.isArray(pList)) app.data.posts = pList;
        if (Array.isArray(parsed.tasks)) app.data.tasks = parsed.tasks;
        if (parsed.fortune_text || parsed.fortune_level || parsed.fortune_advice) {
          app.data.fortune = parsed.fortune_text || '';
          app.data.fortuneLevel = parsed.fortune_level || '';
          app.data.fortuneAdvice = parsed.fortune_advice || '';
        } else if (parsed.fortune && typeof parsed.fortune === 'object') {
          app.data.fortune = parsed.fortune.fortune_text || parsed.fortune.text || '';
          app.data.fortuneLevel = parsed.fortune.fortune_level || parsed.fortune.level || '';
          app.data.fortuneAdvice = parsed.fortune.fortune_advice || parsed.fortune.advice || '';
        }
        app.data.lastUpdate = new Date().toISOString();
        await app.save();
        app.showToast('FORUM // ' + fi.forumName + ' 四板块已刷新');
      } catch (err) {
        const msg = (err && err.message) || '刷新失败';
        app.refreshError = { msg, at: Date.now() };
        app.showToast('FORUM // ' + msg);
      } finally {
        app.busy = false;
        app.rerender();
      }
    },
    async claimTask(idx) {
      const list = app.getVisibleLists().tasks;
      const t = list[idx];
      if (!t || t._claimed) return;
      if (t.isSample) {
        app.showToast('TASK // 这是示例委托，点击刷新获取真实委托后可接取');
        return;
      }
      const fi = window.LPGardenForumData.FLOWERS[app.data.currentFlower] || window.LPGardenForumData.FLOWERS.daisy;
      const rawGrade = String(t.难度 || t.grade || ((String(t.title || '').match(/[【\[]([SABCD]级?)[】\]]/) || [])[1]) || '无').replace(/级$/, '');
      const grade = ['无', 'D', 'C', 'B', 'A', 'S'].includes(rawGrade) ? rawGrade : '无';
      const cleanTitle = String(t.title || '未知任务').replace(/^[【\[][SABCD]级?[】\]]\s*/, '').trim() || '未知任务';
      const taskPayload = {
        title: cleanTitle,
        难度: grade,
        目标: t.目标 || t.简述 || t.brief || t.details || '',
        期限: t.期限 || t.deadline || '无',
        报酬: t.报酬 || t.reward || '无',
        状态: '进行中'
      };
      try {
        await currentHudCtx.bridge.request('host:forumAction', {
          action: 'claim-task',
          forumName: fi.forumName,
          taskTitle: t.title || cleanTitle,
          task: taskPayload
        });
        t._claimed = true;
        t.状态 = '进行中';
        await app.save();
        app.showToast('TASK // 任务已接取并同步状态栏');
        app.rerender();
      } catch (err) {
        app.showToast('TASK // ' + ((err && err.message) || '发送失败'));
      }
    },
    openImmerseModal(idx) {
      const p = app.getVisibleLists().posts[idx];
      if (!p) return;
      app.modal = { type: 'immerse', post: p, person: '' };
      app.rerender();
    },
    async confirmImmerse(timeKey) {
      const m = app.modal;
      if (!m || !m.post) return;
      const timeMap = {
        '刚刚开始': '该事件刚刚开始发生，请以帖子开头作为剧情起始点',
        '正在发生': '该事件正在发生，请以事件发生的情景作为剧情起点',
        '事后回忆': '该事件是事后发帖回忆，{{user}}正在与水友聊天中'
      };
      const personMap = {
        '第一人称': '第一人称（我）叙述，剧情以{{user}}（发帖者）的“我”视角展开',
        '第二人称': '第二人称（你）叙述，剧情以{{user}}（发帖者）的“你”视角展开',
        '第三人称': '第三人称（她）叙述，剧情以第三人称视角展开，称呼{{user}}（发帖者）为“她”'
      };
      const promptText = '生成开场白。以下是花园论坛中的某个帖子：\n━━━━━━━━━━━━━━━━━━━━━━━━\n' +
        '【帖子标题】' + (m.post.title || '') + '\n【发帖者】' + (m.post.author || '匿名巡防官') + '\n【帖子内容】' + (m.post.content || '') +
        '\n━━━━━━━━━━━━━━━━━━━━━━━━\n请你生成开场白还原帖子中的事件，时间点为：“' + (timeMap[timeKey] || '该事件正在发生') + '”。\n' +
        '使用' + (personMap[m.person] || personMap['第一人称']) + '。\n{{user}}作为发帖者。请生成开场白。';
      app.modal = null;
      app.rerender();
      try {
        await currentHudCtx.bridge.request('host:forumAction', { action: 'immerse', promptText });
        app.showToast('IMMERSE // 已进入代入体验，开场白生成中...');
      } catch (err) {
        app.showToast('IMMERSE // ' + ((err && err.message) || '指令发送失败'));
      }
    },
    rerender() { if (isForumOpen && currentBody && currentHudCtx) paint(); }
  };

  function paint() {
    if (!isForumOpen) return;
    if (embeddedMode && !embeddedHost) return;
    const isEmbedded = embeddedMode;
    const host = isEmbedded ? embeddedHost : ensurePortal();
    if (!host) return;
    const flowers = window.LPGardenForumData.FLOWERS;
    const fi = flowers[app.data.currentFlower] || flowers.daisy;
    const esc = (window.LPHudViews && window.LPHudViews.esc) || ((s) => String(s == null ? '' : s));
    const tabs = [
      { id: 'announcements', icon: '📢', lbl: '公告', full: '总部公告' },
      { id: 'posts', icon: '💬', lbl: '交流', full: '交流大厅' },
      { id: 'tasks', icon: '📋', lbl: '任务', full: '任务大厅' },
      { id: 'fortune', icon: '🔮', lbl: '占卜', full: '今日占卜' }
    ];
    const hqAnnTitle = (fi.hqName || ((fi.name || '') + '总部')) + '公告';
    const forumTitle = fi.forumName || ((fi.name || '') + '交流板');
    const curTabObj = tabs.find((t) => t.id === app.currentTab) || tabs[0];
    const ipMeta = app.getIpMeta();
    const hasMap = Boolean(window.LPHudModules && window.LPHudModules.get('world-map'));
    const srcLabel = ipMeta.source === 'mvu' ? '角色卡位置' : (ipMeta.source === 'map' ? '世界地图联动' : '手动切区');
    const orient = detectOrientation();

    const styleVars = [
      '--gf-primary:' + (fi.primary || '#2ecc71'),
      '--gf-header-bg:' + (fi.headerBg || '#2c3e50'),
      '--gf-page-bg:' + (fi.pageBg || 'linear-gradient(135deg,#f0f7f2,#e8f5e9)'),
      '--gf-card-bg:' + (fi.cardBg || 'linear-gradient(145deg,#ffffff,#ebf5eb)'),
      '--gf-post-bg:' + (fi.postBg || '#ffffff'),
      '--gf-cmt-bg:' + (fi.commentBg || '#f5fcf5'),
      '--gf-tag-bg:' + (fi.tagBg || '#eafaf1'),
      '--gf-btn-bg:' + (fi.buttonBg || '#27ae60'),
      '--gf-btn-hover:' + (fi.buttonHoverBg || '#2ecc71'),
      '--gf-text-dark:' + (fi.textDark || '#2c3e50'),
      '--gf-text-light:' + (fi.textLight || '#5a6a7a')
    ].join(';');

    const flowerDropdownItems = Object.keys(flowers).map((k) => {
      const f = flowers[k];
      return '<button type="button" class="gf-flower-item' + (app.data.currentFlower === k ? ' is-active' : '') + '" data-fl="' + k + '">' +
        '<span class="gf-flower-dot" style="background:' + f.primary + '"></span>' +
        '<span>' + f.emoji + ' ' + esc(f.forumName) + ' · ' + esc(f.home) + '</span></button>';
    }).join('');

    const sideFlowerBtns = Object.keys(flowers).map((k) => {
      const f = flowers[k];
      return '<button type="button" class="gf-side-fl-btn' + (app.data.currentFlower === k ? ' is-active' : '') + '" data-fl="' + k + '">' +
        f.emoji + ' ' + esc(f.name) + '</button>';
    }).join('');

    const refDis = app.busy ? ' disabled' : '';
    function sideSection(key, bodyId, title, refreshLabel) {
      return '<section class="gf-embed-sec">' +
        '<div class="gf-embed-sec-hdr is-static">' +
          '<h2 class="gf-section-title"><button type="button" class="gf-embed-fold-btn" data-embed-fold="' + key + '" aria-controls="' + bodyId + '">' +
            '<span class="gf-embed-chev" aria-hidden="true"></span>' + esc(title) +
          '</button></h2>' +
          '<button type="button" class="gf-hdr-ref-btn" data-gf-ref="1"' + refDis + '>' + (app.busy ? '加载中...' : refreshLabel) + '</button>' +
        '</div>' +
        '<div class="gf-embed-sec-body is-flush" id="' + bodyId + '"></div>' +
      '</section>';
    }
    const embedBodyHtml =
      '<div class="gf-lay-a">' +
        '<aside class="gf-lay-a-left">' +
          sideSection('ann', 'gf-ann-body', '📢 ' + hqAnnTitle, '获取最新公告') +
          sideSection('tasks', 'gf-task-body', '📋 任务大厅', '获取最新任务') +
        '</aside>' +
        '<section class="gf-lay-a-right">' +
          '<div class="gf-embed-sec-hdr is-static">' +
            '<h2 class="gf-section-title">💬 ' + esc(forumTitle) + '</h2>' +
            '<button type="button" class="gf-embed-exp-btn" data-embed-expand="right"></button>' +
          '</div>' +
          '<div class="gf-embed-sec-body gf-lay-a-feed" id="gf-tab-body"></div>' +
        '</section>' +
      '</div>';

    const errPopHtml = app.refreshError
      ? ('<div class="gf-err-pop" role="alert" aria-live="polite">' +
          '<div class="gf-err-pop-hd">' +
            '<span class="gf-err-pop-title">⚠️ 刷新论坛失败</span>' +
            '<button type="button" class="gf-err-pop-x" data-gf-err="close" aria-label="关闭提示">×</button>' +
          '</div>' +
          '<div class="gf-err-pop-msg">' + esc(app.refreshError.msg || '请求失败，请检查提示词或重试') + '</div>' +
          '<div class="gf-err-pop-acts">' +
            '<button type="button" class="gf-err-btn is-primary" data-gf-err="retry">重试</button>' +
            '<button type="button" class="gf-err-btn" data-gf-err="prompts">查看提示词</button>' +
          '</div>' +
        '</div>')
      : '';

    host.innerHTML = isEmbedded
      ? ('<div class="gf-shell is-embedded" data-orientation="' + orient + '" style="' + styleVars + '">' +
          embedBodyHtml +
          errPopHtml +
          '<div id="gf-modal-slot"></div>' +
        '</div>')
      : ('<div class="gf-shell" data-orientation="' + orient + '" style="' + styleVars + '">' +
        '<header class="gf-topbar">' +
          '<button type="button" class="gf-title-trigger" id="gf-fl-toggle">' + fi.emoji + ' ' + esc(fi.forumName) + ' ▾</button>' +
          '<div class="gf-top-actions">' +
            '<button type="button" class="gf-top-btn" data-gf-set="1" title="发送前编辑设置">⚙️</button>' +
            '<button type="button" class="gf-top-btn" data-gf-back="1">← 返回</button>' +
          '</div>' +
          '<div class="gf-flower-dropdown' + (flowerMenuOpen ? ' is-open' : '') + '" id="gf-fl-menu">' + flowerDropdownItems + '</div>' +
        '</header>' +
        '<div class="gf-ip-bar">' +
          '<span class="gf-ip-txt">🌐 IP属地：<strong>' + esc(ipMeta.ipLabel) + '</strong> <em class="gf-ip-src">[' + srcLabel + ']</em></span>' +
          (hasMap ? '<button type="button" class="gf-chip-btn" data-gf-map="1">🗺 地图选区</button>' : '') +
        '</div>' +
        '<nav class="gf-subnav">' +
          tabs.map((t) => '<button type="button" class="gf-tab-btn' + (app.currentTab === t.id ? ' is-active' : '') + '" data-gft="' + t.id + '"><span>' + t.icon + '</span><span>' + t.lbl + '</span></button>').join('') +
        '</nav>' +
        '<div class="gf-workspace">' +
          '<aside class="gf-sidebar">' +
            '<div class="gf-side-brand">' +
              '<div><div class="gf-side-title">' + fi.emoji + ' ' + esc(fi.forumName) + '</div><div class="gf-side-sub">' + esc(fi.home) + '</div></div>' +
            '</div>' +
            '<div><div class="gf-side-label">板块导航</div><div class="gf-side-nav">' +
              tabs.map((t) => '<button type="button" class="gf-side-tab' + (app.currentTab === t.id ? ' is-active' : '') + '" data-gft="' + t.id + '"><span>' + t.icon + '</span><span>' + t.full + '</span></button>').join('') +
            '</div></div>' +
            '<div><div class="gf-side-label">切换花区</div><div class="gf-side-flowers">' + sideFlowerBtns + '</div></div>' +
            '<div class="gf-side-ip">' +
              '<div>🌐 IP属地：<strong>' + esc(ipMeta.ipLabel) + '</strong></div>' +
              '<div style="opacity:0.7;font-size:11px">来源：' + srcLabel + '</div>' +
              (hasMap ? '<button type="button" class="gf-top-btn" data-gf-map="1" style="align-self:flex-start">🗺 地图选区</button>' : '') +
            '</div>' +
            '<div class="gf-side-foot">' +
              '<button type="button" class="gf-top-btn" data-gf-set="1">⚙️ 发送前编辑设置</button>' +
              '<button type="button" class="gf-top-btn" data-gf-back="1">← 返回主界面</button>' +
            '</div>' +
          '</aside>' +
          '<main class="gf-main-col">' +
            '<section class="gf-section-card">' +
              '<div class="gf-section-hdr">' +
                '<h2 class="gf-section-title">' + curTabObj.icon + ' ' + curTabObj.full + '</h2>' +
                '<button type="button" class="gf-refresh-btn" id="gf-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '加载中...' : '↻ 刷新') + '</button>' +
              '</div>' +
              '<div class="gf-body" id="gf-tab-body"></div>' +
            '</section>' +
          '</main>' +
        '</div>' +
        errPopHtml +
        '<div id="gf-modal-slot"></div>' +
      '</div>');

    const flToggle = host.querySelector('#gf-fl-toggle');
    if (flToggle) flToggle.onclick = () => { flowerMenuOpen = !flowerMenuOpen; paint(); };

    host.querySelectorAll('[data-fl]').forEach((b) => {
      b.onclick = () => {
        const fl = b.getAttribute('data-fl');
        flowerMenuOpen = false;
        app.data.currentFlower = fl;
        const meta = window.LPGardenForumData.resolveIpMeta(fl, null);
        meta.source = 'forum';
        app.ipMeta = meta;
        if (window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
          window.LPHudModules.setSharedState('worldRegion', meta, currentHudCtx);
        }
        app.save();
        paint();
      };
    });
    host.querySelectorAll('[data-gf-map]').forEach((btn) => {
      btn.onclick = () => { if (currentHudCtx && currentHudCtx.openSection) currentHudCtx.openSection('wm:open'); };
    });
    host.querySelectorAll('[data-gft]').forEach((b) => {
      b.onclick = () => { app.currentTab = b.getAttribute('data-gft'); paint(); };
    });
    host.querySelectorAll('[data-gf-set]').forEach((btn) => {
      btn.onclick = () => { app.modal = app.modal && app.modal.type === 'settings' ? null : { type: 'settings' }; paint(); };
    });
    host.querySelectorAll('[data-gf-back]').forEach((btn) => {
      btn.onclick = () => closeWithTransition();
    });
    const refBtn = host.querySelector('#gf-ref');
    if (refBtn) refBtn.onclick = () => app.refreshAll();
    host.querySelectorAll('[data-gf-err]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-gf-err');
        if (act === 'close') { app.refreshError = null; paint(); return; }
        if (act === 'retry') { app.refreshError = null; app.refreshAll(); return; }
        if (act === 'prompts') {
          app.refreshError = null;
          if (currentHudCtx && typeof currentHudCtx.openPromptInspector === 'function') {
            if (isEmbedded) {
              currentHudCtx.openPromptInspector({
                label: '花之网',
                route: 'fn:open',
                onReturn: () => {
                  if (window.LPFlowerNet && typeof window.LPFlowerNet.jumpTo === 'function') {
                    window.LPFlowerNet.jumpTo('forum');
                  }
                }
              });
            } else {
              currentHudCtx.openPromptInspector({ label: '论坛', route: 'gf:open' });
            }
          } else if (currentHudCtx && typeof currentHudCtx.openSection === 'function') {
            currentHudCtx.openSection('prompts');
          }
        }
      };
    });
    // 只更新布局，保留两侧的滚动位置、焦点和未发送的输入。
    host.querySelectorAll('[data-embed-fold]').forEach((btn) => {
      const key = btn.dataset.embedFold;
      const section = btn.closest('.gf-embed-sec');
      function syncFold() {
        const folded = !!app.data.collapsedSections[key];
        section.classList.toggle('is-folded', folded);
        btn.setAttribute('aria-expanded', String(!folded));
        btn.title = folded ? '展开' : '折叠';
      }
      syncFold();
      btn.onclick = () => {
        app.data.collapsedSections[key] = !app.data.collapsedSections[key];
        syncFold();
        app.save();
      };
    });
    const expandBtn = host.querySelector('[data-embed-expand="right"]');
    if (expandBtn) {
      function syncExpand() {
        const expanded = !!app.data.forumExpanded;
        expandBtn.closest('.gf-lay-a').classList.toggle('is-expand-right', expanded);
        expandBtn.classList.toggle('is-expanded', expanded);
        expandBtn.setAttribute('aria-expanded', String(expanded));
        expandBtn.title = expanded ? '收回并恢复双栏' : '展开并占满界面';
        expandBtn.textContent = expanded ? '收回' : '展开';
      }
      syncExpand();
      expandBtn.onclick = () => {
        app.data.forumExpanded = !app.data.forumExpanded;
        syncExpand();
        app.save();
      };
    }

    const views = window.LPGardenForumViews;
    views.renderModal(host.querySelector('#gf-modal-slot'), app);
    const tb = host.querySelector('#gf-tab-body');
    if (isEmbedded) {
      const annEl = host.querySelector('#gf-ann-body');
      const taskEl = host.querySelector('#gf-task-body');
      if (annEl) views.renderAnnouncements(annEl, app, { embedded: true });
      if (taskEl) views.renderTasks(taskEl, app, { embedded: true });
      if (tb && views.renderPostsLayout) views.renderPostsLayout(tb, app, 'A');
      host.querySelectorAll('[data-gf-ref]').forEach((btn) => {
        btn.onclick = () => app.refreshAll();
      });
    } else {
      if (app.currentTab === 'posts') views.renderPosts(tb, app);
      else if (app.currentTab === 'tasks') views.renderTasks(tb, app);
      else if (app.currentTab === 'fortune') views.renderFortune(tb, app);
      else views.renderAnnouncements(tb, app);
    }
  }

  function syncRegionFromSharedOrClock(hudCtx, sharedPayload) {
    const D = window.LPGardenForumData;
    const region = sharedPayload || (window.LPHudModules && typeof window.LPHudModules.getSharedState === 'function'
      ? window.LPHudModules.getSharedState('worldRegion')
      : null);
    if (region && region.flowerId && D.FLOWERS[region.flowerId]) {
      app.data.currentFlower = region.flowerId;
      app.ipMeta = region;
      return true;
    }
    const loc = hudCtx && hudCtx.snapshot && hudCtx.snapshot.gardenClock && hudCtx.snapshot.gardenClock.location;
    const det = loc ? D.detectFlowerFromLocation(loc) : null;
    if (det && D.FLOWERS[det.flowerId]) {
      app.data.currentFlower = det.flowerId;
      app.ipMeta = det;
      return true;
    }
    return false;
  }

  // 快速重进或重复挂载时共用同一次读取，避免加载完成前把默认布局写回存档。
  function loadForumData(ctx) {
    const cid = sanitizeCid(ctx?.snapshot?.chatId);
    if (forumLoad?.cid === cid) return forumLoad.ready;
    const load = { cid };
    forumLoad = load;
    app.chatId = cid;
    app.data = createDefaultData();
    app.modal = null;
    load.ready = (async () => {
      if (!ctx?.bridge) return;
      try {
        const res = await ctx.bridge.request('storage:get', { key: 'garden_forum_' + cid + '_data' });
        if (forumLoad !== load || !res?.value) return;
        const saved = JSON.parse(res.value);
        const defaults = createDefaultData();
        app.data = Object.assign(defaults, saved, {
          collapsedSections: { ...defaults.collapsedSections, ...saved?.collapsedSections }
        });
        const normalize = window.LPGardenForumData?.normalizeSelectedTags;
        if (normalize) app.data.selectedTags = normalize(app.data.selectedTags);
      } catch (_) {}
    })();
    return load.ready;
  }

  async function render(bodyEl, hudCtx) {
    embeddedMode = false;
    embeddedHost = null;
    currentBody = bodyEl;
    currentHudCtx = hudCtx;
    isForumOpen = true;
    await loadForumData(hudCtx);
    if (!isForumOpen || currentBody !== bodyEl) return;
    syncRegionFromSharedOrClock(hudCtx, null);
    paint();
  }

  async function mountEmbedded(containerEl, hudCtx, tabId) {
    if (!containerEl) return;
    embeddedMode = true;
    embeddedHost = containerEl;
    currentBody = containerEl;
    currentHudCtx = hudCtx || currentHudCtx;
    isForumOpen = true;
    if (tabId && ['posts', 'tasks', 'fortune'].includes(tabId)) {
      app.currentTab = tabId;
    } else if (!['posts', 'tasks', 'fortune'].includes(app.currentTab)) {
      app.currentTab = 'posts';
    }
    await loadForumData(currentHudCtx);
    if (!isForumOpen || embeddedHost !== containerEl) return;
    syncRegionFromSharedOrClock(currentHudCtx, null);
    paint();
  }

  function unmountEmbedded() {
    embeddedMode = false;
    embeddedHost = null;
    isForumOpen = false;
    flowerMenuOpen = false;
  }

  function getActiveTheme(hudCtx) {
    if (hudCtx) {
      currentHudCtx = hudCtx;
      syncRegionFromSharedOrClock(hudCtx, null);
    }
    const flowers = window.LPGardenForumData.FLOWERS;
    const id = flowers[app.data.currentFlower] ? app.data.currentFlower : 'daisy';
    return { flowerId: id, flower: flowers[id], ipMeta: app.getIpMeta() };
  }

  function getSendEditSettings() {
    const e = app.data.sendEditEnabled || {};
    return { country: Boolean(e.country), tagGuide: Boolean(e.tagGuide), prompt: Boolean(e.prompt) };
  }

  function toggleSendEdit(key, hudCtx) {
    if (hudCtx) currentHudCtx = hudCtx;
    if (!app.data.sendEditEnabled) app.data.sendEditEnabled = { country: false, tagGuide: false, prompt: false };
    const e = app.data.sendEditEnabled;
    if (key === 'all') {
      const nxt = !(e.country && e.tagGuide && e.prompt);
      e.country = nxt; e.tagGuide = nxt; e.prompt = nxt;
    } else if (key === 'country' || key === 'tagGuide' || key === 'prompt') {
      e[key] = !e[key];
    }
    app.save();
    return getSendEditSettings();
  }

  function setFlower(flowerId, hudCtx) {
    const D = window.LPGardenForumData;
    if (!D || !D.FLOWERS[flowerId]) return false;
    if (hudCtx) currentHudCtx = hudCtx;
    flowerMenuOpen = false;
    app.data.currentFlower = flowerId;
    const meta = D.resolveIpMeta(flowerId, null);
    meta.source = 'forum';
    app.ipMeta = meta;
    if (window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
      window.LPHudModules.setSharedState('worldRegion', meta, currentHudCtx);
    }
    app.save();
    if (isForumOpen) paint();
    return true;
  }

  function setShowSamplePosts(on, hudCtx) {
    if (hudCtx) currentHudCtx = hudCtx;
    app.data.showSamplePosts = Boolean(on);
    app.save();
    if (isForumOpen) paint();
    return app.data.showSamplePosts;
  }

  function getShowSamplePosts() {
    return app.isSamplePostsEnabled();
  }

  function onChatChanged() {
    forumLoad = null;
    app.forumCtx = null;
    app.modal = null;
  }

  window.LPGardenForum = {
    render,
    mountEmbedded,
    unmountEmbedded,
    onChatChanged,
    getActiveTheme,
    getSendEditSettings,
    toggleSendEdit,
    setFlower,
    setShowSamplePosts,
    getShowSamplePosts
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'garden-forum',
      name: '花园论坛',
      routePrefix: 'gf:',
      hideFromHome: true,
      supportsExpand: true,
      getMeta() { return { kicker: 'GHUD / FORUM', title: 'GARDEN FORUM', code: 'GFM-01' }; },
      render(bodyEl, ctx) { return render(bodyEl, ctx); },
      onLeave() {
        isForumOpen = false;
        currentBody = null;
        removePortal();
      },
      onEvent(ev, payload, ctx) {
        if (ev === 'chat-context-changed') { onChatChanged(); return; }
        const liveSec = (ctx && ctx.activeSection) || '';
        if (ev === 'shared-state:worldRegion' && payload && payload.flowerId && window.LPGardenForumData.FLOWERS[payload.flowerId]) {
          app.data.currentFlower = payload.flowerId;
          app.ipMeta = payload;
          if (isForumOpen && ((liveSec.startsWith('gf:') && currentBody) || (embeddedMode && embeddedHost && embeddedHost.isConnected))) {
            paint();
          }
          return;
        }
        if (ev === 'clock-updated' && !(window.LPHudModules && window.LPHudModules.get('world-map'))) {
          const det = payload && payload.location ? window.LPGardenForumData.detectFlowerFromLocation(payload.location) : null;
          if (det) {
            app.data.currentFlower = det.flowerId;
            app.ipMeta = det;
            if (isForumOpen && liveSec.startsWith('gf:') && currentBody) {
              paint();
            }
          }
        }
      },
      destroy() {
        isForumOpen = false;
        currentBody = null;
        removePortal();
      }
    });
  }
})();
