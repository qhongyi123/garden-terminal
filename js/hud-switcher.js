(function () {
  'use strict';

  const openedApps = [];
  let activeRoute = 'home';
  let inAppView = false;
  let wheelOpen = false;
  let onSelectCb = null;
  let handleEl = null;
  let overlayEl = null;

  function cleanName(name) {
    return String(name || 'APP').replace(/\s*\n\s*/g, ' ').trim();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function recordApp(item) {
    if (!item || !item.route) return;
    const route = String(item.route);
    if (route === 'home') return;
    const existing = openedApps.find((a) => a.route === route);
    if (existing) {
      if (item.name) existing.name = cleanName(item.name);
      if (item.icon) existing.icon = item.icon;
      return;
    }
    openedApps.push({
      id: item.id || route,
      route,
      name: cleanName(item.name || item.id || route),
      icon: item.icon || 'ext'
    });
  }

  function renderWheel() {
    if (!overlayEl) return;
    const assets = window.LPHudAssets || { ICONS: {} };
    const radius = 112;
    const count = openedApps.length;

    const nodesHtml = openedApps.map((item, idx) => {
      // Distribute opened APPs evenly around the top-first circle (-90 deg start)
      const angle = (-Math.PI / 2) + (count > 0 ? (idx * 2 * Math.PI) / count : 0);
      const x = Math.round(Math.cos(angle) * radius);
      const y = Math.round(Math.sin(angle) * radius);
      const icoSrc = (assets.ICONS && assets.ICONS[item.icon]) || (!(svgLib.ICONS && svgLib.ICONS[item.icon]) && assets.ICONS && assets.ICONS.ext) || '';
      const isCur = item.route === activeRoute;
      return '<button type="button" class="ef-sw-node' + (isCur ? ' is-current' : '') + '" data-sw-route="' + esc(item.route) + '" style="transform:translate3d(' + x + 'px,' + y + 'px,0)" title="' + esc(item.name) + '">' +
        (icoSrc ? '<img src="' + icoSrc + '" alt="" draggable="false" aria-hidden="true">' : '<span>◈</span>') +
        '<span class="ef-sw-node-lbl">' + esc(item.name) + '</span>' +
      '</button>';
    }).join('');

    overlayEl.innerHTML =
      '<div class="ef-sw-wheel" id="ef-sw-wheel">' +
        '<div class="ef-sw-ring-inner" aria-hidden="true"></div>' +
        nodesHtml +
        '<button type="button" class="ef-sw-home" data-sw-route="home" title="返回主界面">' +
          '<span class="ef-sw-home-ico">◈</span>' +
          '<span class="ef-sw-home-lbl">主界面</span>' +
        '</button>' +
      '</div>' +
      '<div class="ef-sw-hint">选择本次开启的 APP 或返回主界面 · 点击空白关闭</div>';

    overlayEl.querySelectorAll('[data-sw-route]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const target = btn.getAttribute('data-sw-route');
        close();
        if (target && typeof onSelectCb === 'function') {
          onSelectCb(target);
        }
      };
    });
  }

  function syncHandle() {
    if (!handleEl) return;
    handleEl.classList.toggle('is-visible', Boolean(inAppView && !wheelOpen));
  }

  function open() {
    if (!overlayEl || wheelOpen) return;
    wheelOpen = true;
    renderWheel();
    overlayEl.classList.add('is-open');
    syncHandle();
  }

  function close() {
    if (!overlayEl || !wheelOpen) return;
    wheelOpen = false;
    overlayEl.classList.remove('is-open');
    syncHandle();
  }

  function setActive(route, isInApp) {
    activeRoute = String(route || 'home');
    inAppView = Boolean(isInApp && activeRoute !== 'home');
    if (!inAppView && wheelOpen) close();
    syncHandle();
  }

  function mount(opts) {
    if (typeof document === 'undefined' || !document.body) return;
    onSelectCb = opts && typeof opts.onSelectRoute === 'function' ? opts.onSelectRoute : null;

    const oldHandle = document.getElementById('ef-app-pulldown');
    if (oldHandle && oldHandle.parentNode) oldHandle.parentNode.removeChild(oldHandle);
    const oldOverlay = document.getElementById('ef-app-switcher');
    if (oldOverlay && oldOverlay.parentNode) oldOverlay.parentNode.removeChild(oldOverlay);

    // Top-center semi-transparent pull-down chevron button (> rotated 90 deg, no shaft)
    handleEl = document.createElement('button');
    handleEl.id = 'ef-app-pulldown';
    handleEl.type = 'button';
    handleEl.setAttribute('aria-label', '打开 APP 切换轮盘（点按或下滑）');
    handleEl.title = '点按或向下滑动打开切换轮盘';
    handleEl.innerHTML =
      '<svg viewBox="0 0 24 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="4,3 12,11 20,3"></polyline>' +
      '</svg>';

    let pulling = false;
    let startY = 0;
    let dy = 0;
    let pointerId = null;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      pulling = true;
      startY = e.clientY;
      dy = 0;
      pointerId = e.pointerId;
      handleEl.classList.add('is-pulling');
      if (handleEl.setPointerCapture) {
        try { handleEl.setPointerCapture(pointerId); } catch (_) {}
      }
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!pulling) return;
      dy = Math.max(0, Math.min(34, e.clientY - startY));
      handleEl.style.transform = 'translate3d(-50%,' + dy.toFixed(1) + 'px,0)';
    });

    const finishPull = (cancelled) => {
      if (!pulling) return;
      pulling = false;
      handleEl.classList.remove('is-pulling');
      handleEl.style.transform = '';
      if (handleEl.releasePointerCapture && pointerId !== null) {
        try { handleEl.releasePointerCapture(pointerId); } catch (_) {}
      }
      pointerId = null;
      if (cancelled) return;
      // Trigger on either tap (dy < 8) OR downward swipe (dy >= 16)
      if (dy < 8 || dy >= 16) open();
    };

    handleEl.addEventListener('pointerup', () => finishPull(false));
    handleEl.addEventListener('pointercancel', () => finishPull(true));
    handleEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        open();
      }
    });

    overlayEl = document.createElement('div');
    overlayEl.id = 'ef-app-switcher';
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) close();
    });

    document.body.appendChild(handleEl);
    document.body.appendChild(overlayEl);
    syncHandle();
  }

  window.LPHudAppSwitcher = {
    mount,
    recordApp,
    setActive,
    open,
    close,
    isOpen: () => wheelOpen,
    getOpenedApps: () => openedApps.slice()
  };
})();
