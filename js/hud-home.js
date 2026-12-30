(function () {
  'use strict';

  const ROUTE_STORAGE_KEY = 'ef_hud_route_state_v1';

  function createRouteState() {
    const state = {
      // 'home' = 每次进入终端默认回到主界面；'restore-last' = 后续可开启的界面维持模式
      entryPolicy: 'home',
      lastRoute: 'home',
      homeIndex: 0,
      homeLayout: 'madonna'
    };

    try {
      const raw = localStorage.getItem(ROUTE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.entryPolicy === 'home' || parsed.entryPolicy === 'restore-last') {
            state.entryPolicy = parsed.entryPolicy;
          }
          if (typeof parsed.lastRoute === 'string' && parsed.lastRoute) {
            state.lastRoute = parsed.lastRoute;
          }
          if (Number.isInteger(parsed.homeIndex) && parsed.homeIndex >= 0) {
            state.homeIndex = parsed.homeIndex;
          }
        }
      }
    } catch (_) {}

    function save() {
      try {
        localStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(state));
      } catch (_) {}
    }

    return {
      getState: () => Object.assign({}, state),
      getEntryPolicy: () => state.entryPolicy,
      setEntryPolicy(policy) {
        if (policy !== 'home' && policy !== 'restore-last') return false;
        state.entryPolicy = policy;
        save();
        return true;
      },
      recordRoute(sec) {
        if (typeof sec === 'string' && sec) {
          state.lastRoute = sec;
          save();
        }
      },
      getHomeIndex: () => state.homeIndex,
      setHomeIndex(idx) {
        const n = Math.max(0, Number(idx) || 0);
        state.homeIndex = n;
        save();
      },
      getHomeLayout: () => state.homeLayout,
      setHomeLayout(layout) {
        if (layout !== 'madonna' && layout !== 'honeycomb' && layout !== 'carousel') return false;
        state.homeLayout = layout;
        save();
        return true;
      },
      resolveEntryRoute(isValidRoute) {
        if (state.entryPolicy === 'restore-last' && state.lastRoute && state.lastRoute !== 'home') {
          if (typeof isValidRoute !== 'function' || isValidRoute(state.lastRoute)) {
            return state.lastRoute;
          }
        }
        return 'home';
      }
    };
  }

  function cleanAppName(name) {
    return String(name || 'APP').replace(/\s*\n\s*/g, ' ').trim();
  }

  function collectHomeApps(modules, snapshot) {
    const list = [];
    const seen = new Set();
    const allMods = modules && typeof modules.getAll === 'function' ? modules.getAll() : [];

    for (const mod of allMods) {
      if (!mod || !mod.id || seen.has(mod.id) || mod.hideFromHome) continue;
      seen.add(mod.id);
      const route = (mod.wheel && mod.wheel.id) || mod.exactRoute || (mod.routePrefix ? (mod.routePrefix + 'open') : '');
      if (!route) continue;
      const iconKey = (mod.wheel && mod.wheel.icon) || (mod.wedgeSlot === 'left' ? 'worldMap' : (mod.cardClick ? 'profile' : 'ext'));
      const rawName = (mod.wheel && mod.wheel.name) || mod.title || mod.name || mod.id;
      list.push({
        id: mod.id,
        route,
        name: cleanAppName(rawName),
        icon: iconKey,
        builtin: true,
        order: (mod.wheel && typeof mod.wheel.order === 'number') ? mod.wheel.order : (mod.order || 50)
      });
    }

    list.sort((a, b) => (a.order || 50) - (b.order || 50));

    const exts = (snapshot && Array.isArray(snapshot.apps) ? snapshot.apps : []).filter((a) => a && !a.builtin && !a.dockOnly);
    for (const ext of exts) {
      list.push({
        id: ext.id,
        route: ext.id,
        name: cleanAppName(ext.name || ext.id),
        icon: 'ext',
        builtin: false,
        order: 999
      });
    }
    return list;
  }

  let activeWheelLock = 0;
  let activeCleanup = null;

  function leaveHome() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (_) {}
      activeCleanup = null;
    }
  }

  function renderHome(bodyEl, ctx, opts) {
    if (!bodyEl) return;
    leaveHome();
    const routeState = opts && opts.routeState;
    const modules = window.LPHudModules;
    const svgLib = window.LPHudSvg || { ICONS: {} };
    const assets = window.LPHudAssets || { ICONS: {} };
    const esc = (window.LPHudViews && window.LPHudViews.esc) || ((s) => String(s == null ? '' : s));

    const apps = collectHomeApps(modules, ctx && ctx.snapshot);
    if (!apps.length) {
      bodyEl.innerHTML = '<div class="ef-home-stage"><div class="ef-home-cover-hint">暂无可用 APP</div></div>';
      return;
    }

    let curIndex = routeState ? routeState.getHomeIndex() : 0;
    if (curIndex < 0 || curIndex >= apps.length) curIndex = 0;
    const hasHoneycomb = Boolean(window.LPHudHomeHoneycomb && typeof window.LPHudHomeHoneycomb.mountHoneycomb === 'function');
    let layout = (routeState && routeState.getHomeLayout && routeState.getHomeLayout()) || 'madonna';
    if (layout === 'honeycomb' && !hasHoneycomb) layout = 'carousel';

    const MADONNA_CHATS = [
      '早安巡防官～今天也请保持可可爱爱执勤，稳稳当当领币哦。',
      '小声提醒：点左下角 System 可以同时切 API 配置和主题配色。',
      '圣母系统检测到你盯着屏幕发呆了 3 秒……是在等红烧肉出锅吗？',
      '右侧 8 枚 APP 可以直接点开，也可以点右下弧形按钮进入主界面。',
      '外勤辛苦啦！记得去花园终端看看有没有好友给你发消息。',
      '花之网里已经整合了花园论坛，切到论坛时整个界面都会换上对应花区色！',
      '听说蜜露一层今天的红烧肉又快卖空了，巡防官要抓紧哦。',
      '按 Esc 或 Ctrl+` 可以随时收起小手机，点悬浮球立刻唤出。',
      '有问题别瞎摸索啦，点左下角的「请教圣母」，我会认真给你讲清楚～'
    ];

    const MADONNA_QA = [
      {
        key: '快速上手',
        title: '小手机基础操作',
        body: '1. 按 Esc / Ctrl+` 或点击左上角电源键收起终端，点击悬浮球可重新唤出。\n2. 顶部「旋转画面」支持横竖屏切换；点击本页右下「进入主界面」可在蜂巢气泡与单卡划屏之间切换。\n3. 右侧轮盘直接排列了全部 8 个常用 APP，点一下即可启动。'
      },
      {
        key: 'API与预设',
        title: 'API 配置、预设与提示词查看',
        body: '1. 点左侧导航「System」进入双标签页：标签 1「API 配置」可选择跟随酒馆 API 或独立 API（并支持配置轻量副模型）。\n2. 点左侧「Preset」可管理/切换小手机专用预设；所有 APP 请求默认走预设并自动携带开启中的「花园巡防官」世界书。\n3. 点左侧「Prompts」可实时查看每次发出的完整提示词与返回日志。'
      },
      {
        key: '进入花园',
        title: '进入花园（正文同步与战斗）',
        body: '1. 打开右侧「进入花园」APP，可直接同步 SillyTavern 正文对话、发送行动、重刷回复与加载开场白。\n2. 聊天页左侧提供快捷 APPS 抽屉，可边看正文边浮窗打开其他小手机应用。\n3. 触发战斗事件时会自动弹出策略卡牌界面，结算后一键回写战报。'
      },
      {
        key: '花园终端',
        title: '花园终端（联络 / 发现 / 朋友圈）',
        body: '1. 「发现」页支持按正文/聊天记录/勾选世界书精确搜索人物，搜索出的档案默认展示公开资料，点击「开盒」可展开完整档案（含活跃时间）。\n2. 「联络」页支持私聊与群聊、表情与图片含义发送、全屏折叠侧边栏及世界书自动归档。\n3. 在人物档案底部可进入该人物的专属「朋友圈」。'
      },
      {
        key: '花之网与论坛',
        title: '花之网（花潮 + 内嵌花园论坛）',
        body: '1. 花之网左侧两大按钮切换「花潮」（花潮博客 / 花潮榜）与「论坛」。\n2. 进入「论坛」后整窗自动切换为当前花区主题色，内部按「总部公告 → 任务大厅 → 地区论坛」三栏折叠展示，展开后点击内部按钮即可拉取最新内容。\n3. 论坛的发送前编辑开关与切区功能统一收纳在花之网左下角「设置」中。'
      },
      {
        key: '世界地图',
        title: '世界地图与花区联动',
        body: '1. 打开「世界地图」可查看五花区总部（雏菊/玫瑰/洋甘菊/鸢尾花/枫叶）与当前 IP 属地。\n2. 切换花区后会实时同步给花之网、花园论坛的板块内容与界面主题色。'
      },
      {
        key: '主题与设置',
        title: '主题外观与左下角设置',
        body: '1. 左侧「System → 主题选择」可切换强调色、3D 视差、工业斜切、背景壁纸与悬浮球图标。\n2. 左下角齿轮「终端设置」支持切换远程/本地加载源、点击空白处关闭，以及开启「开发者模式」。'
      }
    ];

    function launchApp(item) {
      if (!item) return;
      if (item.builtin) {
        if (ctx && typeof ctx.openSection === 'function') ctx.openSection(item.route);
      } else if (ctx && ctx.bridge) {
        ctx.bridge.request('app:open', { id: item.id }).catch((err) => {
          if (ctx.showToast) ctx.showToast((err && err.message) || '打开外部 APP 失败');
        });
      }
    }

    function drawMadonna() {
      let qaOpen = false;
      let inboxOpen = false;
      let activeKey = MADONNA_QA[0].key;
      let chatIdx = Math.floor(Math.random() * MADONNA_CHATS.length);
      let overrideText = '';
      let typeTimer = null;

      function clearTypeTimer() {
        if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
      }

      function startTypewriter(customText) {
        clearTypeTimer();
        const typedEl = bodyEl.querySelector('#ef-md-typed');
        if (!typedEl) return;
        const fullText = customText != null ? String(customText) : (overrideText || MADONNA_CHATS[chatIdx] || '');
        typedEl.textContent = '';
        let pos = 0;
        typeTimer = setInterval(() => {
          pos += 1;
          typedEl.textContent = fullText.slice(0, pos);
          if (pos >= fullText.length) clearTypeTimer();
        }, 40);
      }

      function paintMadonna() {
        clearTypeTimer();
        const A = (window.LPHudAssets && window.LPHudAssets.EF) || {};
        const I = (window.LPHudAssets && window.LPHudAssets.ICONS) || {};
        const inbox = window.LPMadonnaInbox;
        const mailItems = inbox ? inbox.getAll() : [];
        const unreadCnt = inbox ? inbox.getUnreadCount() : 0;
        if (!mailItems.length && inboxOpen) inboxOpen = false;

        const mailBtnHtml = mailItems.length
          ? ('<button type="button" class="ef-md-mail-btn' + (unreadCnt ? ' has-unread' : '') + (inboxOpen ? ' is-open' : '') + '" id="ef-md-mail" aria-label="圣母小信箱">' +
              '<span class="ef-md-mail-ico" aria-hidden="true">✉</span>' +
              '<span>小信箱</span>' +
              (unreadCnt ? '<span class="ef-md-mail-badge">' + unreadCnt + '</span>' : '<span class="ef-md-mail-cnt">' + mailItems.length + '</span>') +
            '</button>')
          : '';

        const curQa = MADONNA_QA.find((q) => q.key === activeKey) || MADONNA_QA[0];
        let centerHtml = '';
        if (inboxOpen) {
          centerHtml =
            '<div class="ef-md-inbox">' +
              '<div class="ef-md-inbox-hdr">' +
                '<span class="ef-md-inbox-title">✉ 圣母小信箱 (' + mailItems.length + ')</span>' +
                '<div class="ef-md-inbox-acts">' +
                  '<button type="button" class="ef-md-inb-btn" id="ef-md-mail-readall">一键已读</button>' +
                  '<button type="button" class="ef-md-inb-btn is-danger" id="ef-md-mail-clear">一键删除</button>' +
                  '<button type="button" class="ef-md-inb-btn" id="ef-md-mail-close">返回</button>' +
                '</div>' +
              '</div>' +
              '<div class="ef-md-inbox-list">' +
                mailItems.map((m) => (
                  '<div class="ef-md-mail-item' + (!m.read ? ' is-unread' : '') + (m.kind === 'error' ? ' is-err' : '') + '" data-md-mail-id="' + m.id + '">' +
                    '<div class="ef-md-mail-meta">' +
                      '<span class="ef-md-mail-kind">' + esc(m.title || (m.kind === 'error' ? '报错' : '新消息')) + '</span>' +
                      '<span class="ef-md-mail-time">' + esc(m.time || '') + '</span>' +
                    '</div>' +
                    '<div class="ef-md-mail-txt">' + esc(m.text) + '</div>' +
                  '</div>'
                )).join('') +
              '</div>' +
            '</div>';
        } else if (qaOpen) {
          centerHtml =
            '<div class="ef-md-qa">' +
              '<div class="ef-md-qa-hdr"><span class="ef-md-dot"></span><span>圣母答疑 · 点击关键词查看教程</span></div>' +
              '<div class="ef-md-tags">' +
                MADONNA_QA.map((q) => '<button type="button" class="ef-md-tag' + (q.key === activeKey ? ' is-on' : '') + '" data-md-key="' + esc(q.key) + '">' + esc(q.key) + '</button>').join('') +
              '</div>' +
              '<div class="ef-md-ans">' +
                '<div class="ef-md-ans-title">' + esc(curQa.title) + '</div>' +
                '<div class="ef-md-ans-body">' + esc(curQa.body) + '</div>' +
              '</div>' +
            '</div>';
        } else {
          centerHtml =
            '<div class="ef-md-idle" id="ef-md-idle" role="button" tabindex="0" aria-label="点击切换圣母小助手对话">' +
              '<div class="ef-md-line">' +
                '<span class="ef-md-speaker">圣母小助手：</span>' +
                '<span class="ef-md-typed" id="ef-md-typed"></span>' +
                '<span class="ef-md-caret" aria-hidden="true"></span>' +
              '</div>' +
            '</div>';
        }

        const wedgesHtml =
          '<div class="ef-md-wedges" role="group" aria-label="圣母助手底部按钮">' +
            '<button type="button" class="ef-wedge-plate is-left' + (qaOpen ? ' is-active' : '') + '" id="ef-md-ask" aria-label="' + (qaOpen ? '收起教程' : '请教圣母') + '">' +
              '<span class="ef-wedge-back" aria-hidden="true"></span>' +
              '<span class="ef-wedge-face" aria-hidden="true">' +
                '<span class="ef-wedge-fill"></span>' +
                (A.wedgeLeft ? '<img class="ef-wedge-tex" src="' + A.wedgeLeft + '" alt="" draggable="false"><img class="ef-wedge-light" src="' + A.wedgeLeft + '" alt="" draggable="false">' : '') +
                (A.aimWedge ? '<img class="ef-wedge-aim" src="' + A.aimWedge + '" alt="" draggable="false">' : '') +
                '<span class="ef-wedge-content">' +
                  (I.notes ? '<img class="ef-wedge-ico" src="' + I.notes + '" alt="" draggable="false">' : '') +
                  '<span class="ef-wedge-txt">' + (qaOpen ? '收起教程' : '请教圣母') + '</span>' +
                '</span>' +
              '</span>' +
            '</button>' +
            '<button type="button" class="ef-wedge-plate is-right" id="ef-md-enter" aria-label="进入主界面">' +
              '<span class="ef-wedge-back" aria-hidden="true"></span>' +
              '<span class="ef-wedge-face" aria-hidden="true">' +
                '<span class="ef-wedge-fill"></span>' +
                (A.wedgeRight ? '<img class="ef-wedge-tex" src="' + A.wedgeRight + '" alt="" draggable="false"><img class="ef-wedge-light" src="' + A.wedgeRight + '" alt="" draggable="false">' : '') +
                (A.aimWedge ? '<img class="ef-wedge-aim" src="' + A.aimWedge + '" alt="" draggable="false">' : '') +
                '<span class="ef-wedge-content">' +
                  '<span class="ef-wedge-txt">进入主界面</span>' +
                  (I.ext ? '<img class="ef-wedge-ico" src="' + I.ext + '" alt="" draggable="false">' : '') +
                '</span>' +
              '</span>' +
            '</button>' +
          '</div>';

        bodyEl.innerHTML =
          '<div class="ef-home-stage ef-madonna-stage" id="ef-home-stage">' +
            mailBtnHtml +
            '<div class="ef-md-main">' + centerHtml + '</div>' +
            wedgesHtml +
          '</div>';

        const mailBtn = bodyEl.querySelector('#ef-md-mail');
        if (mailBtn) {
          mailBtn.onclick = () => { inboxOpen = !inboxOpen; if (inboxOpen) qaOpen = false; paintMadonna(); };
        }
        const readAllBtn = bodyEl.querySelector('#ef-md-mail-readall');
        if (readAllBtn && inbox) readAllBtn.onclick = () => { inbox.markAllRead(); };
        const clearBtn = bodyEl.querySelector('#ef-md-mail-clear');
        if (clearBtn && inbox) clearBtn.onclick = () => { inboxOpen = false; overrideText = ''; inbox.clearAll(); };
        const closeInbBtn = bodyEl.querySelector('#ef-md-mail-close');
        if (closeInbBtn) closeInbBtn.onclick = () => { inboxOpen = false; paintMadonna(); };
        bodyEl.querySelectorAll('[data-md-mail-id]').forEach((row) => {
          row.onclick = () => { if (inbox) inbox.markRead(Number(row.getAttribute('data-md-mail-id'))); };
        });

        const idleEl = bodyEl.querySelector('#ef-md-idle');
        if (idleEl) {
          const nextLine = () => {
            overrideText = '';
            chatIdx = (chatIdx + 1) % MADONNA_CHATS.length;
            startTypewriter();
          };
          idleEl.onclick = nextLine;
          idleEl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextLine(); } };
          startTypewriter();
        }
        bodyEl.querySelectorAll('[data-md-key]').forEach((btn) => {
          btn.onclick = () => {
            activeKey = btn.getAttribute('data-md-key') || MADONNA_QA[0].key;
            paintMadonna();
          };
        });
        const askBtn = bodyEl.querySelector('#ef-md-ask');
        if (askBtn) {
          askBtn.onclick = () => { qaOpen = !qaOpen; if (qaOpen) inboxOpen = false; paintMadonna(); };
        }
        const enterBtn = bodyEl.querySelector('#ef-md-enter');
        if (enterBtn) {
          enterBtn.onclick = () => {
            layout = hasHoneycomb ? 'honeycomb' : 'carousel';
            if (routeState && routeState.setHomeLayout) routeState.setHomeLayout(layout);
            drawCurrentLayout();
          };
        }
      }

      paintMadonna();
      const unsub = window.LPMadonnaInbox
        ? window.LPMadonnaInbox.subscribe((latest) => {
            if (latest && latest.text) {
              overrideText = (latest.kind === 'error' ? '【报错】' : '【新消息】') + latest.text;
            }
            paintMadonna();
          })
        : () => {};
      activeCleanup = () => { clearTypeTimer(); unsub(); };
    }

    function renderModeHeader(host) {
      const bar =
        '<div class="ef-home-mode-bar">' +
          '<div class="ef-home-mode-switch" role="tablist" aria-label="主界面视图模式">' +
            '<button type="button" class="ef-home-mode-btn' + (layout === 'madonna' ? ' is-active' : '') + '" data-home-layout="madonna">圣母助手</button>' +
            '<button type="button" class="ef-home-mode-btn' + (layout === 'honeycomb' ? ' is-active' : '') + '" data-home-layout="honeycomb">蜂巢气泡</button>' +
            '<button type="button" class="ef-home-mode-btn' + (layout === 'carousel' ? ' is-active' : '') + '" data-home-layout="carousel">单卡划屏</button>' +
          '</div>' +
        '</div>' +
        '<div id="ef-home-view-host" class="ef-home-view-host"></div>';
      host.innerHTML = '<div class="ef-home-stage" id="ef-home-stage">' + bar + '</div>';
      host.querySelectorAll('[data-home-layout]').forEach((btn) => {
        btn.onclick = () => {
          const next = btn.getAttribute('data-home-layout');
          if (!next || next === layout) return;
          layout = next;
          if (routeState && routeState.setHomeLayout) routeState.setHomeLayout(layout);
          drawCurrentLayout();
        };
      });
      return host.querySelector('#ef-home-view-host');
    }

    function drawCurrentLayout() {
      leaveHome();
      if (layout === 'madonna') {
        drawMadonna();
        return;
      }
      const viewHost = renderModeHeader(bodyEl);
      if (!viewHost) return;
      if (layout === 'honeycomb' && hasHoneycomb) {
        activeCleanup = window.LPHudHomeHoneycomb.mountHoneycomb(viewHost, apps, {
          initialIndex: curIndex,
          onLaunch: (item) => launchApp(item),
          onFocusChange: (_item, idx) => {
            curIndex = idx;
            if (routeState) routeState.setHomeIndex(curIndex);
          }
        });
        return;
      }
      drawCarousel(viewHost);
    }

    function drawCarousel(viewHost) {
      const dotsHtml = apps.map((a, i) => (
        '<button type="button" class="ef-home-dot" data-home-dot="' + i + '" aria-label="切换到 ' + esc(a.name) + '"></button>'
      )).join('');

      viewHost.innerHTML =
        '<div class="ef-home-carousel">' +
          '<button type="button" class="ef-home-nav-btn" id="ef-home-prev" aria-label="上一个 APP" title="上一个 APP">‹</button>' +
          '<div class="ef-home-cover" id="ef-home-cover" role="button" tabindex="0">' +
            '<div class="ef-home-cover-art"></div>' +
            '<div class="ef-home-cover-name"></div>' +
          '</div>' +
          '<button type="button" class="ef-home-nav-btn" id="ef-home-next" aria-label="下一个 APP" title="下一个 APP">›</button>' +
          '<div class="ef-home-dots">' + dotsHtml + '</div>' +
        '</div>';

      const carousel = viewHost.querySelector('.ef-home-carousel');
      const cover = viewHost.querySelector('#ef-home-cover');
      const art = cover.querySelector('.ef-home-cover-art');
      const name = cover.querySelector('.ef-home-cover-name');
      const dots = viewHost.querySelectorAll('[data-home-dot]');

      // Keep the gesture surface, focus and controls mounted across consecutive swipes.
      function showCard(delta) {
        const item = apps[curIndex];
        const src = assets.ICONS?.[item.icon] || (!svgLib.ICONS?.[item.icon] && assets.ICONS?.ext);
        if (src) {
          const img = art.querySelector('img') || document.createElement('img');
          img.alt = '';
          img.draggable = false;
          img.src = src;
          if (!img.parentNode) art.replaceChildren(img);
        } else {
          art.innerHTML = svgLib.ICONS[item.icon] || svgLib.ICONS.ext || '◈';
        }
        name.textContent = item.name;
        cover.setAttribute('aria-label', '进入 ' + item.name);
        dots.forEach((dot, i) => dot.classList.toggle('is-active', i === curIndex));
        if (delta) cover.classList.add(delta > 0 ? 'is-enter-left' : 'is-enter-right');
      }

      function step(delta) {
        if (!delta || apps.length <= 1) return;
        curIndex = (curIndex + delta + apps.length) % apps.length;
        if (routeState) routeState.setHomeIndex(curIndex);
        showCard(delta);
      }

      const clearSlide = () => cover.classList.remove('is-enter-left', 'is-enter-right');
      cover.addEventListener('animationend', clearSlide);
      viewHost.querySelector('#ef-home-prev').onclick = () => step(-1);
      viewHost.querySelector('#ef-home-next').onclick = () => step(1);
      dots.forEach((dot, i) => { dot.onclick = () => step(i - curIndex); });
      showCard(0);

      let drag = null;
      carousel.addEventListener('pointerdown', (e) => {
        if (drag || e.isPrimary === false || e.button !== 0) return;
        const width = carousel.getBoundingClientRect().width || carousel.offsetWidth;
        drag = {
          id: e.pointerId, x: e.clientX, y: e.clientY, travel: 0,
          scale: carousel.offsetWidth / width,
          threshold: Math.min(42, Math.max(16, width * 0.10)),
          control: e.target.closest('button')
        };
        clearSlide();
        cover.classList.add('is-dragging');
        // Capture on a stationary parent so a moving cover cannot steal the release.
        try { carousel.setPointerCapture(e.pointerId); } catch (_) {}
      });

      carousel.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        drag.travel = Math.max(drag.travel, Math.hypot(dx, dy));
        const offset = Math.max(-96, Math.min(96, dx * drag.scale));
        cover.style.transform = 'translateX(' + offset.toFixed(1) + 'px) rotate(' + (offset * 0.04).toFixed(2) + 'deg)';
      });

      function finishDrag(e, cancelled) {
        if (!drag || e.pointerId !== drag.id) return;
        const start = drag;
        drag = null;
        cover.classList.remove('is-dragging');
        cover.style.transform = '';
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (cancelled) return;
        const travel = Math.max(start.travel, Math.hypot(dx, dy));
        if (Math.abs(dx) >= start.threshold && Math.abs(dx) > Math.abs(dy)) {
          step(dx < 0 ? 1 : -1);
        } else if (travel < 9) {
          // Some mobile browsers omit click after a fast swipe followed by a tap.
          if (start.control) start.control.click();
          else launchApp(apps[curIndex]);
        }
      }

      carousel.addEventListener('pointerup', (e) => finishDrag(e, false));
      carousel.addEventListener('pointercancel', (e) => finishDrag(e, true));
      carousel.addEventListener('lostpointercapture', (e) => finishDrag(e, true));
      carousel.addEventListener('click', (e) => {
        // A native pointer click would repeat the release. Allow keyboard and .click().
        if (e.detail && e.target.closest('button')) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);
      cover.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launchApp(apps[curIndex]); }
      });

      viewHost.onwheel = (e) => {
        if (drag) return;
        const now = Date.now();
        if (now - activeWheelLock < 220) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 12) return;
        e.preventDefault();
        activeWheelLock = now;
        step(delta > 0 ? 1 : -1);
      };
    }

    drawCurrentLayout();
  }

  window.LPHudHome = {
    ROUTE_STORAGE_KEY,
    createRouteState,
    collectHomeApps,
    renderHome,
    leaveHome
  };
})();
