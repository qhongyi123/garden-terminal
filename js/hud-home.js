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

    function getMadonnaPeriod(now) {
      const hour = (now instanceof Date ? now : new Date()).getHours();
      if (hour >= 5 && hour < 11) return 'morning';
      if (hour >= 11 && hour < 14) return 'noon';
      if (hour >= 14 && hour < 21) return 'afternoon';
      return 'midnight';
    }

    const MADONNA_GREETINGS = {
      morning: [
        '早上好呀～昨晚睡得还好吗？新的一天慢慢来，不用急着赶进度。',
        '早安！醒来先喝杯温水吧，吃顿热乎的早饭，心情也会亮堂很多。',
        '早上好，外面的光线应该不错吧？伸个懒腰，祝你今天顺顺利利的。',
        '早安呀，如果还有点困也没关系，先放松几分钟，我在这里陪你。',
        '新的一天开始啦，记得照顾好自己，别一开始就把自己绷得太紧哦。'
      ],
      noon: [
        '中午好呀～忙了一上午，记得按时吃午饭，别随便应付过去。',
        '午安！吃完饭可以眯一会儿或者闭眼歇几分钟，下午会更有精神。',
        '已经到中午啦，抬头活动一下脖子和肩膀吧，久坐容易累的。',
        '中午好，今天胃口怎么样？挑一样自己想吃的，好好犒劳一下自己。',
        '忙归忙，午休时间还是要留给自己一点喘息的空档呀。'
      ],
      afternoon: [
        '下午好呀～这个时间最容易犯困了，喝口水或者站起来走两步吧。',
        '下午好！今天过得还顺利吗？不管忙不忙，都别忘了留一点轻松的时间给自己。',
        '日头慢慢往西沉了，累了就歇一会儿，剩下的事一步一步来就好。',
        '下午好呀，有空记得看看窗外让眼睛放松一下，盯着屏幕太久会酸的。',
        '辛苦啦，哪怕今天只完成了一点点小事，也很值得给自己点个赞哦。'
      ],
      midnight: [
        '夜深啦，怎么还没睡呀？如果手头的事不急，就早点去休息吧。',
        '午夜好～安静的夜里虽然很舒服，但熬太晚明天会头晕的，记得早点盖好被子。',
        '这么晚还在呀，眼睛会不会有点干？调低一点亮度，别太勉强自己哦。',
        '夜里凉，注意保暖。如果一时睡不着，就放空一会儿，我安静陪着你。',
        '辛苦了一整天，今晚把烦恼都先放一放，祝你待会儿能做个好梦。'
      ]
    };

    const MADONNA_QA = [
      {
        key: 'Mode',
        title: 'Mode · 世界书模式',
        body: '用来快速切换《花园巡防官》世界书的主题、文风与变量开关。\n1. 点击左侧「Mode」进入配置面板，按需勾选或切换当前想启用的模块。\n2. 修改后会自动同步到酒馆世界书，也可以保持默认设置直接使用。'
      },
      {
        key: 'Preset',
        title: 'Preset · 预设管理',
        body: '用来控制小手机发起请求时使用的提示词预设。\n1. 默认「跟随酒馆」，会自动读取酒馆当前正在使用的预设。\n2. 切换到「独立预设」后，可以导入、编辑、切换和启用专供小手机使用的预设，不影响酒馆正文。'
      },
      {
        key: 'Prompts',
        title: 'Prompts · 提示词与日志',
        body: '用来查看小手机发给模型的完整请求内容、返回结果与运行日志。\n1. 展开任意一条请求记录，可按「预设前 / APP提示词 / 预设后」分段查看实际发送内容。\n2. 遇到生成异常或想调试提示词时，可以在这里第一时间核对。'
      },
      {
        key: 'System',
        title: 'System · API、主题与存档',
        body: '集中管理小手机的 API 接口、外观主题与本地存档。\n1. 「API 配置」可选择跟随酒馆 API，或单独配置主模型与轻量副模型（填好后记得保存）。\n2. 「主题选择」可调整配色、壁纸与动效；「存档」支持多槽位切换、备份导出与导入恢复。'
      },
      {
        key: '进入花园',
        title: '进入花园 · 开局与对话',
        body: '右侧应用区的核心入口，包含「选择开局」和「继续对话」两个功能。\n1. 「选择开局」用于挑选现成开局或自定义新开局，快速开始新故事。\n2. 「继续对话」与酒馆正文实时同步，支持发消息与重刷回复；触发战斗时会打开独立战斗界面，结算后可先编辑战报再决定是否发送。'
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
      let activePeriod = getMadonnaPeriod();
      let currentChats = MADONNA_GREETINGS[activePeriod] || MADONNA_GREETINGS.afternoon;
      let chatIdx = Math.floor(Math.random() * currentChats.length);
      let overrideText = '';
      let typeTimer = null;

      function syncGreetingPool() {
        const nextPeriod = getMadonnaPeriod();
        if (nextPeriod !== activePeriod) {
          activePeriod = nextPeriod;
          currentChats = MADONNA_GREETINGS[activePeriod] || MADONNA_GREETINGS.afternoon;
          chatIdx = 0;
        }
      }

      function clearTypeTimer() {
        if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
      }

      function startTypewriter(customText) {
        clearTypeTimer();
        const typedEl = bodyEl.querySelector('#ef-md-typed');
        if (!typedEl) return;
        syncGreetingPool();
        const fullText = customText != null ? String(customText) : (overrideText || currentChats[chatIdx] || '');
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
            syncGreetingPool();
            chatIdx = (chatIdx + 1) % currentChats.length;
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
