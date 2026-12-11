(function () {
  'use strict';

  const ROUTE_STORAGE_KEY = 'ef_hud_route_state_v1';

  function createRouteState() {
    const state = {
      // 'home' = 每次进入终端默认回到主界面；'restore-last' = 后续可开启的界面维持模式
      entryPolicy: 'home',
      lastRoute: 'home',
      homeIndex: 0,
      homeLayout: 'honeycomb'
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
          if (parsed.homeLayout === 'honeycomb' || parsed.homeLayout === 'carousel') {
            state.homeLayout = parsed.homeLayout;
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
        if (layout !== 'honeycomb' && layout !== 'carousel') return false;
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
      if (!mod || !mod.id || seen.has(mod.id)) continue;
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
    let layout = (routeState && routeState.getHomeLayout && routeState.getHomeLayout()) || 'honeycomb';
    if (layout === 'honeycomb' && !hasHoneycomb) layout = 'carousel';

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

    function renderModeHeader(host) {
      const bar =
        '<div class="ef-home-mode-bar">' +
          '<div class="ef-home-mode-switch" role="tablist" aria-label="主界面视图模式">' +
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
          drawCurrentLayout('');
        };
      });
      return host.querySelector('#ef-home-view-host');
    }

    function drawCurrentLayout(slideDir) {
      leaveHome();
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
      drawCarousel(viewHost, slideDir);
    }

    function drawCarousel(viewHost, slideDir) {
      const item = apps[curIndex] || apps[0];
      const icoSrc = (assets.ICONS && assets.ICONS[item.icon]) || (assets.ICONS && assets.ICONS.ext) || '';
      const artHtml = icoSrc
        ? '<img src="' + icoSrc + '" alt="" draggable="false" aria-hidden="true">'
        : (svgLib.ICONS[item.icon] || svgLib.ICONS.ext || '◈');

      const dotsHtml = apps.map((a, i) => (
        '<button type="button" class="ef-home-dot' + (i === curIndex ? ' is-active' : '') +
        '" data-home-dot="' + i + '" aria-label="切换到 ' + esc(a.name) + '"></button>'
      )).join('');

      const animCls = slideDir === 'left' ? ' is-enter-left' : (slideDir === 'right' ? ' is-enter-right' : '');

      viewHost.innerHTML =
        '<div class="ef-home-carousel">' +
          '<button type="button" class="ef-home-nav-btn" id="ef-home-prev" aria-label="上一个 APP" title="上一个 APP">‹</button>' +
          '<div class="ef-home-cover' + animCls + '" id="ef-home-cover" role="button" tabindex="0" aria-label="进入 ' + esc(item.name) + '">' +
            '<div class="ef-home-cover-art">' + artHtml + '</div>' +
            '<div class="ef-home-cover-name">' + esc(item.name) + '</div>' +
          '</div>' +
          '<button type="button" class="ef-home-nav-btn" id="ef-home-next" aria-label="下一个 APP" title="下一个 APP">›</button>' +
          '<div class="ef-home-dots">' + dotsHtml + '</div>' +
        '</div>';

      function step(delta) {
        if (apps.length <= 1) return;
        curIndex = (curIndex + delta + apps.length) % apps.length;
        if (routeState) routeState.setHomeIndex(curIndex);
        drawCarousel(viewHost, delta > 0 ? 'left' : 'right');
      }

      const prevBtn = viewHost.querySelector('#ef-home-prev');
      const nextBtn = viewHost.querySelector('#ef-home-next');
      if (prevBtn) prevBtn.onclick = () => step(-1);
      if (nextBtn) nextBtn.onclick = () => step(1);

      viewHost.querySelectorAll('[data-home-dot]').forEach((dot) => {
        dot.onclick = () => {
          const target = Number(dot.getAttribute('data-home-dot'));
          if (!Number.isInteger(target) || target === curIndex) return;
          const dir = target > curIndex ? 'left' : 'right';
          curIndex = target;
          if (routeState) routeState.setHomeIndex(curIndex);
          drawCarousel(viewHost, dir);
        };
      });

      const cover = viewHost.querySelector('#ef-home-cover');
      if (cover) {
        let dragStartX = 0;
        let dragDx = 0;
        let dragging = false;
        let pointerId = null;

        cover.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          dragging = true;
          dragStartX = e.clientX;
          dragDx = 0;
          pointerId = e.pointerId;
          cover.classList.add('is-dragging');
          if (cover.setPointerCapture) {
            try { cover.setPointerCapture(pointerId); } catch (_) {}
          }
        });

        cover.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          dragDx = e.clientX - dragStartX;
          const clamped = Math.max(-72, Math.min(72, dragDx));
          cover.style.transform = 'translateX(' + clamped.toFixed(1) + 'px) rotate(' + (clamped * 0.04).toFixed(2) + 'deg)';
        });

        const finishDrag = (cancelled) => {
          if (!dragging) return;
          dragging = false;
          cover.classList.remove('is-dragging');
          if (cover.releasePointerCapture && pointerId !== null) {
            try { cover.releasePointerCapture(pointerId); } catch (_) {}
          }
          pointerId = null;
          cover.style.transform = '';
          if (cancelled) return;
          if (Math.abs(dragDx) >= 42) {
            step(dragDx < 0 ? 1 : -1);
          } else if (Math.abs(dragDx) < 10) {
            launchApp(item);
          }
        };

        cover.addEventListener('pointerup', () => finishDrag(false));
        cover.addEventListener('pointercancel', () => finishDrag(true));
        cover.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launchApp(item); }
        });
      }

      viewHost.onwheel = (e) => {
        const now = Date.now();
        if (now - activeWheelLock < 220) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 12) return;
        e.preventDefault();
        activeWheelLock = now;
        step(delta > 0 ? 1 : -1);
      };
    }

    drawCurrentLayout('');
  }

  window.LPHudHome = {
    ROUTE_STORAGE_KEY,
    createRouteState,
    collectHomeApps,
    renderHome,
    leaveHome
  };
})();
