(function () {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const bridge = window.LPBridgeClient.createBridgeClient();
  const svgLib = window.LPHudSvg;
  const views = window.LPHudViews;
  const modules = window.LPHudModules;
  const homeLib = window.LPHudHome;
  const switcherLib = window.LPHudAppSwitcher;
  const routeState = homeLib && typeof homeLib.createRouteState === 'function' ? homeLib.createRouteState() : null;
  if (routeState) window.LPHudRouteState = routeState;

  const uiPrefs = { accent: 'garden-emerald', parallax: true, slant: true };
  let activeSection = 'home';
  let activeModuleId = null;
  let promptReturnTarget = null;
  let promptAutoExpandFirst = false;
  let snapshot = { clock: '16:08', characterName: 'Garden Operator', settings: {}, apps: [], inspector: { apiCalls: [], filteredLogs: [], apiCount: 0, errorCount: 0 } };

  const madonnaInbox = (() => {
    const items = [];
    const listeners = new Set();
    let seq = 0;
    const emit = (latest) => { listeners.forEach((fn) => { try { fn(latest || null); } catch (_) {} }); };
    return {
      push(entry) {
        const text = String((entry && entry.text) || '').trim();
        if (!text) return null;
        const item = {
          id: ++seq,
          kind: (entry && entry.kind) || 'info',
          title: String((entry && entry.title) || '').trim(),
          text,
          time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
          read: false
        };
        items.unshift(item);
        if (items.length > 60) items.length = 60;
        emit(item);
        return item;
      },
      getAll: () => items.slice(),
      getUnreadCount: () => items.filter((x) => !x.read).length,
      markRead(id) {
        const t = items.find((x) => x.id === id);
        if (t && !t.read) { t.read = true; emit(null); }
      },
      markAllRead() {
        let changed = false;
        items.forEach((x) => { if (!x.read) { x.read = true; changed = true; } });
        if (changed) emit(null);
      },
      clearAll() {
        if (!items.length) return;
        items.length = 0;
        emit(null);
      },
      subscribe(fn) {
        if (typeof fn !== 'function') return () => {};
        listeners.add(fn);
        return () => listeners.delete(fn);
      }
    };
  })();
  window.LPMadonnaInbox = madonnaInbox;

  let rightWheelPage = 0;
  let rightWheelLayout = '';
  let rightWheelRenderId = 0;
  function showToast(msg) {
    const text = String(msg || '').trim();
    if (!text) return;
    const isErr = /失败|错误|异常|ERR|error|无法|超时|拒绝/i.test(text);
    madonnaInbox.push({
      kind: isErr ? 'error' : 'app',
      title: isErr ? '系统报错' : 'APP 提示',
      text
    });
  }

  const ROTATION_KEY = 'garden_hud_rotation_v1';
  let rotated = false;
  let rotationBusy = false;

  function getEffectiveLayout() {
    return window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';
  }

  async function setRotation(next) {
    if (rotationBusy) return;
    rotationBusy = true;
    const button = byId('ef-rotate-btn');
    if (button) button.disabled = true;
    try {
      const result = await bridge.request('shell:setRotation', { rotated: next });
      if (!result?.ok) throw new Error('请更新远程 HUD 壳以使用旋转功能');
      rotated = next;
      try { localStorage.setItem(ROTATION_KEY, rotated ? '1' : '0'); } catch (_) {}
      applyLayoutMode(false);
    } catch (error) {
      showToast(error.message || '画面旋转失败，请更新远程 HUD 壳');
    } finally {
      rotationBusy = false;
      if (button) button.disabled = false;
    }
  }

  function applyScale() {
    const eff = getEffectiveLayout();
    const isPortrait = eff === 'portrait';
    const baseW = isPortrait ? 440 : 1120;
    const baseH = isPortrait ? 860 : 700;
    const padX = isPortrait ? 10 : 16;
    const padY = isPortrait ? 14 : 20;
    const scale = Math.min((window.innerWidth - padX) / baseW, (window.innerHeight - padY) / baseH, 1.06);
    document.documentElement.style.setProperty('--hud-scale', String(Math.max(0.28, Number(scale.toFixed(4)))));
  }

  function applyLayoutMode(silent) {
    const eff = getEffectiveLayout();
    document.documentElement.setAttribute('data-hud-layout', eff);
    const button = byId('ef-rotate-btn');
    if (button) {
      button.textContent = rotated ? '恢复画面' : '旋转画面';
      button.setAttribute('aria-pressed', String(rotated));
    }
    const rig = byId('ef-hud-rig');
    if (rig) rig.style.transform = 'scale(var(--hud-scale))';
    applyScale();
    if (rightWheelLayout && rightWheelLayout !== eff) renderRightWheel();
    if (!silent) {
      try {
        window.dispatchEvent(new CustomEvent('garden-hud-layout-changed', { detail: { layout: eff, rotated } }));
      } catch (_) {}
    }
  }

  window.LPHudLayout = {
    getMode: getEffectiveLayout,
    getEffectiveLayout,
    toggleRotation: () => setRotation(!rotated),
    toggle: () => setRotation(!rotated)
  };


  function applyWallpaper(cssBg) {
    const stage = byId('ef-stage');
    if (stage) stage.style.backgroundImage = cssBg ? cssBg : '';
  }

  function setAccent(val) {
    uiPrefs.accent = val || 'garden-emerald';
    document.documentElement.setAttribute('data-accent', uiPrefs.accent);
    try { localStorage.setItem('ef_hud_accent_v2', uiPrefs.accent); } catch (_) {}
  }

  const pxTarget = { x: 0, y: 0 };
  const pxCur = { x: 0, y: 0 };
  let pxRaf = 0;
  let parallaxLocked = false;
  let parallaxLayers = null;
  let lastRigTransform = '';
  let lastPxKey = '';

  function getParallaxLayers() {
    if (!parallaxLayers) {
      parallaxLayers = [
        { el: byId('ef-backdrop-layer'), k: -0.45 },
        { el: byId('ef-dial-rings'), k: -0.38 },
        { el: byId('ef-bottom-wedges'), k: 0.42 },
        { el: document.querySelector('.ef-brand-block'), k: 0.62 },
        { el: byId('ef-hazards'), k: 0.62 },
        { el: byId('ef-stat-pill'), k: 0.62 },
        { el: byId('ef-left-arc-nav'), k: 0.72 },
        { el: document.querySelector('.ef-wheel-wrap'), k: 0.72 },
        { el: document.querySelector('.ef-clock-card'), k: 1.08 },
        { el: document.querySelector('.ef-id-cluster'), k: 1.08 }
      ];
    }
    return parallaxLayers;
  }

  function applyParallaxFrame() {
    pxRaf = 0;
    if (!uiPrefs.parallax || prefersReducedMotion()) return;
    const dx = pxTarget.x - pxCur.x;
    const dy = pxTarget.y - pxCur.y;
    if (Math.abs(dx) <= 0.0015 && Math.abs(dy) <= 0.0015) {
      pxCur.x = pxTarget.x;
      pxCur.y = pxTarget.y;
    } else {
      pxCur.x += dx * 0.12;
      pxCur.y += dy * 0.12;
    }

    const dial = byId('ef-core-dial');
    const mul = (dial && dial.classList.contains('is-gt-expanded')) ? 0.25 : 1.0;
    const rig = byId('ef-hud-rig');
    if (rig) {
      const tx = (pxCur.x * 14 * mul).toFixed(2);
      const ty = (pxCur.y * 10 * mul).toFixed(2);
      const ry = (pxCur.x * 6.0 * mul).toFixed(2);
      const rx = ((1.4 - pxCur.y * 4.5) * mul).toFixed(2);
      const nextT = 'perspective(1050px) scale(var(--hud-scale)) translate3d(' + tx + 'px,' + ty + 'px,0) rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)';
      if (nextT !== lastRigTransform) {
        lastRigTransform = nextT;
        rig.style.transform = nextT;
      }
      rig.style.setProperty('--ef-btn-px', (pxCur.x * 3.2 * mul).toFixed(2) + 'px');
      rig.style.setProperty('--ef-btn-py', (pxCur.y * 2.4 * mul).toFixed(2) + 'px');
    }
    const basePx = pxCur.x * 12 * mul;
    const basePy = pxCur.y * 9 * mul;
    const nextKey = basePx.toFixed(1) + ',' + basePy.toFixed(1);
    if (nextKey !== lastPxKey) {
      lastPxKey = nextKey;
      const layers = getParallaxLayers();
      for (let i = 0; i < layers.length; i++) {
        const el = layers[i].el;
        if (el) {
          el.style.translate = (basePx * layers[i].k).toFixed(1) + 'px ' + (basePy * layers[i].k).toFixed(1) + 'px';
        }
      }
    }
    if (Math.abs(pxTarget.x - pxCur.x) > 0.0015 || Math.abs(pxTarget.y - pxCur.y) > 0.0015) {
      pxRaf = requestAnimationFrame(applyParallaxFrame);
    }
  }

  function scheduleParallax() {
    if (!uiPrefs.parallax || prefersReducedMotion() || pxRaf) return;
    pxRaf = requestAnimationFrame(applyParallaxFrame);
  }

  function setParallax(on) {
    uiPrefs.parallax = Boolean(on);
    if (!uiPrefs.parallax) {
      if (pxRaf) { cancelAnimationFrame(pxRaf); pxRaf = 0; }
      pxTarget.x = 0; pxTarget.y = 0; pxCur.x = 0; pxCur.y = 0;
      lastRigTransform = '';
      lastPxKey = '';
      const rig = byId('ef-hud-rig');
      if (rig) {
        rig.style.transform = 'scale(var(--hud-scale))';
        rig.style.setProperty('--ef-btn-px', '0px');
        rig.style.setProperty('--ef-btn-py', '0px');
      }
      const layers = getParallaxLayers();
      for (let i = 0; i < layers.length; i++) {
        if (layers[i].el) layers[i].el.style.translate = '';
      }
    }
  }

  function setSlant(on) {
    uiPrefs.slant = Boolean(on);
    document.body.classList.toggle('no-slant', !uiPrefs.slant);
  }

  function setParallaxLocked(locked) {
    parallaxLocked = Boolean(locked);
  }

  let clockFace = 'garden';

  function applyClockFace() {
    const card = byId('ef-clock-card');
    if (card) card.classList.toggle('is-real-face', clockFace === 'real');
  }

  function renderGardenClock() {
    const clk = snapshot && snapshot.gardenClock && snapshot.gardenClock.linked ? snapshot.gardenClock : null;
    const face = byId('ef-clock-garden');
    const card = byId('ef-clock-card');
    const dEl = byId('ef-g-date');
    const pEl = byId('ef-g-period');
    const hEl = byId('ef-g-hms');
    const lEl = byId('ef-g-loc');
    const sEl = byId('ef-g-stage');
    if (!clk) {
      if (dEl) dEl.textContent = 'GARDEN TIME';
      if (pEl) pEl.textContent = 'GARDEN ⇄';
      if (hEl) hEl.textContent = '--:--';
      if (lEl) lEl.textContent = '点击翻转查看现实时间';
      if (sEl) sEl.textContent = '○ 待同步';
      if (face) face.classList.remove('is-ttk');
      if (card) card.title = '点击翻转切换：花园世界时间 ⇄ 现实时间';
      return;
    }
    if (dEl) dEl.textContent = clk.date || 'GARDEN';
    if (pEl) pEl.textContent = (clk.period || 'GARDEN') + ' ⇄';
    if (hEl) hEl.textContent = clk.time || clk.rawTime || '--:--';
    const shortLoc = clk.location ? String(clk.location).split(/[-·]/).filter(Boolean).slice(-2).join('·') : '';
    const footLeft = [shortLoc, clk.weather].filter(Boolean).join(' · ') || '花园世界同步中';
    if (lEl) lEl.textContent = footLeft;
    if (sEl) sEl.textContent = clk.ttk ? ('▲ TTK·' + (clk.stage || '战斗')) : ('● ' + (clk.stage || '日常'));
    if (face) face.classList.toggle('is-ttk', Boolean(clk.ttk));
    if (card) {
      card.title = '点击翻转切换：花园世界时间 ⇄ 现实时间' +
        (clk.location ? ('\n地点: ' + clk.location) : '') +
        (clk.weather ? ('\n天气: ' + clk.weather) : '') +
        (clk.stage ? ('\n阶段: ' + clk.stage + (clk.ttk ? ' (TTK 高危)' : '')) : '');
    }
  }

  function updateClock() {
    const now = new Date();
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    byId('ef-date-bar').textContent = days[now.getDay()] + ' ' + mons[now.getMonth()] + ' ' + now.getDate();
    byId('ef-clock-hms').textContent =
      String(now.getHours()).padStart(2, '0') + ':' +
      String(now.getMinutes()).padStart(2, '0') + ':' +
      String(now.getSeconds()).padStart(2, '0');
    const wkWrap = byId('ef-week-bars');
    if (wkWrap) {
      const idx = (now.getDay() + 6) % 7;
      const bars = wkWrap.children;
      for (let i = 0; i < bars.length; i++) {
        bars[i].classList.toggle('is-active', i === idx);
      }
    }
  }

  let isTransitioningClose = false;
  let enterTimer = null;
  let closeTimer = null;

  function prefersReducedMotion() {
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (_) { return false; }
  }

  function animateBars(baseDelayMs) {
    const rows = document.querySelectorAll('#ef-center-body .ef-bar-row');
    for (let i = 0; i < rows.length; i++) {
      rows[i].style.setProperty('--i', String(Math.min(i, 12)));
      rows[i].style.setProperty('--bar-base', (baseDelayMs || 16) + 'ms');
      rows[i].classList.remove('ef-bar-enter');
      void rows[i].offsetWidth;
      rows[i].classList.add('ef-bar-enter');
    }
  }

  function playOpenTransition() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    isTransitioningClose = false;
    document.body.classList.remove('is-closed-preview', 'is-closing', 'is-entering');
    tour?.resume();
    if (prefersReducedMotion()) return;
    void document.body.offsetWidth;
    document.body.classList.add('is-entering');
    animateBars(70);
    enterTimer = setTimeout(() => {
      enterTimer = null;
      document.body.classList.remove('is-entering');
    }, 520);
  }

  function closeHud(fromHostEvent) {
    if (isTransitioningClose) return;
    tour?.pause();
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    document.body.classList.remove('is-entering');
    const inHostFrame = bridge.isFramed();
    const notifyHostClose = () => {
      if (bridge.isHostMode()) bridge.request('shell:close', {}).catch(() => bridge.forceHostClose());
      else bridge.forceHostClose();
    };
    if (prefersReducedMotion()) {
      if (!fromHostEvent && inHostFrame) notifyHostClose();
      else if (!inHostFrame) document.body.classList.add('is-closed-preview');
      return;
    }
    isTransitioningClose = true;
    document.body.classList.add('is-closing');
    if (!fromHostEvent && inHostFrame) {
      notifyHostClose();
    }
    closeTimer = setTimeout(() => {
      closeTimer = null;
      isTransitioningClose = false;
      if (!inHostFrame) {
        document.body.classList.remove('is-closing');
        document.body.classList.add('is-closed-preview');
      }
    }, 240);
  }

  const tour = window.LPHudTour?.create({ bridge, openSection, showToast, getSection: () => activeSection });

  const LEFT_NAV = [
    { id: 'mode', lbl: 'Mode', icon: 'mode', kicker: 'GHUD / MODE', title: 'MODE', code: 'MOD-01' },
    { id: 'preset', lbl: 'Preset', icon: 'notes', kicker: 'GHUD / PRESET', title: 'PRESET', code: 'PRS-02' },
    { id: 'prompts', lbl: 'Prompts', icon: 'prompts', kicker: 'GHUD / INSPECTOR', title: 'PROMPTS', code: 'PRM-03' },
    { id: 'system', lbl: 'System', icon: 'system', kicker: 'GHUD / SYSTEM', title: 'SYSTEM', code: 'SYS-04' }
  ];

  function renderLeftNav() {
    const nav = byId('ef-left-arc-nav');
    svgLib.renderLeftArcNav(nav, LEFT_NAV, activeSection);
    if (!nav) return;
    nav.querySelectorAll('[data-sec]').forEach((btn) => {
      btn.onclick = () => openSection(btn.getAttribute('data-sec'));
    });
  }

  // Exact EndfieldHUD UIScrollCellSlantEffect 3-keyframe Hermite curve from WatchSource scene.json
  function evalEndfieldSlant(t) {
    const x = Math.max(0, Math.min(0.902039, t));
    let t0, v0, m0, t1, v1, m1;
    if (x <= 0.565439) {
      t0 = 0; v0 = 0; m0 = 1.403705;
      t1 = 0.565439; v1 = 0.793709; m1 = 0.323703;
    } else {
      t0 = 0.565439; v0 = 0.793709; m0 = 0.323703;
      t1 = 0.902039; v1 = 0.539139; m1 = -0.756298;
    }
    const dt = t1 - t0;
    const u = (x - t0) / dt;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * dt * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * dt * m1;
  }

  function updateRightWheelSlant() {
    const wheel = byId('ef-right-wheel');
    if (!wheel) return;
    if (getEffectiveLayout() === 'portrait') return;
    const singleH = Number(wheel.dataset.loopHeight || 0);
    if (singleH > 0) {
      if (wheel.scrollTop < singleH * 0.45) {
        wheel.scrollTop += singleH;
      } else if (wheel.scrollTop >= singleH * 1.55) {
        wheel.scrollTop -= singleH;
      }
    }
    const h = wheel.clientHeight || 340;
    const rows = wheel.querySelectorAll('.ef-wheel-row');
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const centerRel = (row.offsetTop - wheel.scrollTop + row.offsetHeight * 0.5) / h;
      const t = Math.max(0, Math.min(0.902, 1 - centerRel));
      const curveVal = evalEndfieldSlant(t);
      const arcX = Math.round((curveVal - 0.56) * 62);
      const deg = ((centerRel - 0.42) * -4.2).toFixed(1);
      row.style.transform = 'translateX(' + arcX + 'px) rotate(' + deg + 'deg)';
      const edgeFade = centerRel > 0.86 ? Math.max(0.26, 1 - (centerRel - 0.86) * 3.8) : (centerRel < 0.08 ? Math.max(0.32, 0.32 + centerRel * 8.5) : 1);
      row.style.opacity = edgeFade.toFixed(2);
    }
  }

  function renderRightWheel() {
    const wheel = byId('ef-right-wheel');
    if (!wheel) return;
    const portrait = getEffectiveLayout() === 'portrait';
    rightWheelLayout = portrait ? 'portrait' : 'landscape';
    const A = window.LPHudAssets || { EF: {}, ICONS: {} };
    const coreTiles = [];
    const modTiles = modules ? modules.getWheelItems() : [];
    const builtins = coreTiles.concat(modTiles).sort((a, b) => (a.order || 50) - (b.order || 50));
    const exts = (snapshot.apps || []).filter((a) => !a.builtin && !a.dockOnly).map((a) => ({ id: a.id, name: a.name, icon: 'ext', builtin: false }));
    const items = builtins.concat(exts);
    const pageCount = Math.max(1, Math.ceil(items.length / 8));
    rightWheelPage = Math.min(rightWheelPage, pageCount - 1);
    const visibleItems = portrait ? items.slice(rightWheelPage * 8, rightWheelPage * 8 + 8) : items;

    const rowHtml = [];
    for (let i = 0; i < visibleItems.length; i += 2) {
      const pair = visibleItems.slice(i, i + 2).map((item) => {
        const icoSrc = (A.ICONS && A.ICONS[item.icon]) || (!(svgLib.ICONS && svgLib.ICONS[item.icon]) && A.ICONS && A.ICONS.ext) || '';
        const icoHtml = icoSrc
          ? '<img class="ef-tile-ico" src="' + icoSrc + '" alt="" draggable="false" aria-hidden="true">'
          : (svgLib.ICONS[item.icon] || svgLib.ICONS.ext);
        const aimHtml = A.EF && A.EF.aimTile
          ? '<img class="ef-tile-aim" src="' + A.EF.aimTile + '" alt="" draggable="false" aria-hidden="true">'
          : '';
        if (item.glitchFlip) {
          return '<button type="button" class="ef-app-sq is-glitch-flip" data-app="' + views.esc(item.id) + '" data-bi="' + (item.builtin ? '1' : '0') + '" data-glitch-flip="1">' +
            '<span class="ef-app-sq-shadow" aria-hidden="true"></span>' +
            '<span class="ef-app-sq-inner is-glitch-flip">' +
              '<span class="ef-glitch-flipper">' +
                '<span class="ef-glitch-face is-front">' + icoHtml + '<span class="ef-tile-lbl">' + views.esc(item.name).replace('\n', '<br>') + '</span>' + aimHtml + '</span>' +
                '<span class="ef-glitch-face is-back" aria-hidden="true">' +
                  '<span class="ef-glitch-code">' +
                    '<i>0xDEAD//NULL</i>' +
                    '<b>ERR_404::???</b>' +
                    '<em>SEGFAULT#9E</em>' +
                  '</span>' +
                '</span>' +
              '</span>' +
            '</span></button>';
        }
        return '<button type="button" class="ef-app-sq' + ((!item.builtin || item.highlight) ? ' is-ext' : '') + '" data-app="' + views.esc(item.id) + '" data-bi="' + (item.builtin ? '1' : '0') + '">' +
          '<span class="ef-app-sq-shadow" aria-hidden="true"></span>' +
          '<span class="ef-app-sq-inner">' + icoHtml + '<span class="ef-tile-lbl">' + views.esc(item.name).replace('\n', '<br>') + '</span>' + aimHtml + '</span></button>';
      }).join('');
      rowHtml.push('<div class="ef-wheel-row">' + pair + '</div>');
    }
    const baseMarkup = rowHtml.join('');
    const enableLoop = !portrait && rowHtml.length >= 2;
    const markup = enableLoop ? (baseMarkup + baseMarkup + baseMarkup) : baseMarkup;
    const previous = wheel.__lpRender;
    if (previous && previous.markup === markup && previous.portrait === portrait &&
        previous.page === rightWheelPage && previous.pageCount === pageCount) return;
    const renderId = ++rightWheelRenderId;
    wheel.innerHTML = markup;
    wheel.__lpRender = { markup, portrait, page: rightWheelPage, pageCount };
    let pager = byId('ef-wheel-pager');
    if (!pager) {
      pager = document.createElement('nav');
      pager.id = 'ef-wheel-pager';
      pager.className = 'ef-wheel-pager';
      pager.setAttribute('aria-label', 'APP 分页');
      wheel.parentNode.appendChild(pager);
    }
    pager.hidden = !portrait;
    if (portrait) {
      delete wheel.dataset.loopHeight;
      wheel.scrollTop = 0;
      pager.innerHTML = '<button type="button" id="ef-wheel-prev" aria-label="上一页"' + (rightWheelPage === 0 ? ' disabled' : '') + '>‹</button>' +
        '<span aria-live="polite">' + (rightWheelPage + 1) + ' / ' + pageCount + '</span>' +
        '<button type="button" id="ef-wheel-next" aria-label="下一页"' + (rightWheelPage >= pageCount - 1 ? ' disabled' : '') + '>›</button>';
      pager.querySelector('#ef-wheel-prev').onclick = () => {
        if (rightWheelPage > 0) { rightWheelPage--; renderRightWheel(); }
      };
      pager.querySelector('#ef-wheel-next').onclick = () => {
        if (rightWheelPage < pageCount - 1) { rightWheelPage++; renderRightWheel(); }
      };
    }
    wheel.querySelectorAll('[data-app]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-app');
        if (btn.getAttribute('data-glitch-flip') === '1') {
          const nextFlip = !btn.classList.contains('is-flipped');
          wheel.querySelectorAll('[data-app="' + id + '"]').forEach((el) => el.classList.toggle('is-flipped', nextFlip));
          openSection(id);
          return;
        }
        if (btn.getAttribute('data-bi') === '1') openSection(id);
        else {
          try { await bridge.request('app:open', { id }); }
          catch (err) { showToast((err && err.message) || '打开外部 APP 失败'); }
        }
      };
    });
    if (enableLoop) {
      requestAnimationFrame(() => {
        if (renderId !== rightWheelRenderId) return;
        const singleH = Math.round(wheel.scrollHeight / 3);
        if (singleH > 0) {
          wheel.dataset.loopHeight = String(singleH);
          wheel.scrollTop = singleH;
        }
        updateRightWheelSlant();
      });
    } else {
      delete wheel.dataset.loopHeight;
      updateRightWheelSlant();
    }
  }

  function openPromptInspector(opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const mode = o.mode === 'logs' ? 'logs' : 'prompts';
    promptReturnTarget = {
      label: String(o.label || '原界面'),
      route: String(o.route || activeSection || 'home'),
      onReturn: typeof o.onReturn === 'function' ? o.onReturn : null
    };
    promptAutoExpandFirst = o.autoExpandLatest !== false;
    openSection(mode);
    if (bridge && typeof bridge.request === 'function') {
      bridge.request('inspector:get', {}).then((ins) => {
        if (ins && (activeSection === 'prompts' || activeSection === 'logs')) {
          snapshot.inspector = ins;
          syncHudMeta();
          promptAutoExpandFirst = o.autoExpandLatest !== false;
          views.renderPrompts(byId('ef-center-body'), Object.assign(buildCtx(), { preserveScroll: true }), activeSection);
        }
      }).catch(() => {});
    }
  }

  function getPromptReturnTarget() {
    return promptReturnTarget;
  }

  function returnFromPromptInspector() {
    const target = promptReturnTarget;
    promptReturnTarget = null;
    promptAutoExpandFirst = false;
    if (!target) {
      openSection('home');
      return;
    }
    const route = target.route || 'home';
    openSection(route);
    if (typeof target.onReturn === 'function') {
      try { target.onReturn(); } catch (_) {}
    }
  }

  function consumePromptAutoExpand() {
    if (!promptAutoExpandFirst) return false;
    promptAutoExpandFirst = false;
    return true;
  }

  function buildCtx() {
    return {
      bridge,
      snapshot,
      globals: modules?.globals?.(),
      uiPrefs,
      activeSection,
      bodyEl: byId('ef-center-body'),
      showToast,
      refreshSnapshot,
      applyWallpaper,
      setAccent,
      setParallax,
      setParallaxLocked,
      setSlant,
      openSection,
      replayTour: () => tour?.replay(),
      syncHudMeta,
      openPromptInspector,
      getPromptReturnTarget,
      returnFromPromptInspector,
      consumePromptAutoExpand
    };
  }

  function openSection(sec) {
    if (sec !== 'prompts' && sec !== 'logs') {
      promptReturnTarget = null;
      promptAutoExpandFirst = false;
    }
    const prevMod = activeModuleId && modules ? modules.get(activeModuleId) : null;
    const match = modules ? modules.resolveRoute(sec) : null;
    const nextMod = match ? match.mod : null;
    if (nextMod && window.LPHudBehavior && typeof window.LPHudBehavior.isAppAllowedInCurrentMode === 'function') {
      if (!window.LPHudBehavior.isAppAllowedInCurrentMode(nextMod.id, sec)) {
        if (typeof window.LPHudBehavior.showWipModal === 'function') {
          window.LPHudBehavior.showWipModal(nextMod.name || nextMod.id);
        }
        return;
      }
    }
    if (prevMod && prevMod !== nextMod && typeof prevMod.onLeave === 'function') {
      try { prevMod.onLeave(buildCtx()); } catch (_) {}
    }
    if (activeSection === 'home' && sec !== 'home' && homeLib && typeof homeLib.leaveHome === 'function') {
      homeLib.leaveHome();
    }

    activeSection = sec;
    tour?.onSection(sec);
    activeModuleId = nextMod ? nextMod.id : null;
    if (routeState) routeState.recordRoute(sec);
    if (switcherLib) {
      if (nextMod) {
        switcherLib.recordApp({
          id: nextMod.id,
          route: sec,
          name: (nextMod.wheel && nextMod.wheel.name) || nextMod.title || nextMod.name || nextMod.id,
          icon: (nextMod.wheel && nextMod.wheel.icon) || (nextMod.wedgeSlot === 'left' ? 'worldMap' : (nextMod.cardClick ? 'profile' : 'ext'))
        });
      }
      switcherLib.setActive(sec, sec !== 'home');
    }

    const backBtn = byId('ef-home-back-btn');
    if (backBtn) backBtn.classList.toggle('is-visible', sec !== 'home');

    const meta = sec === 'home'
      ? { kicker: 'GHUD / HOME', title: '主界面', code: 'HOME' }
      : (sec === 'settings'
        ? { kicker: 'GHUD / SETTINGS', title: '设置', code: 'SET-00' }
        : (nextMod
          ? ((typeof nextMod.getMeta === 'function' ? nextMod.getMeta(match.subRoute) : null) || {
            kicker: nextMod.kicker || ('GHUD / ' + String(nextMod.id).toUpperCase()),
            title: nextMod.title || nextMod.name || String(nextMod.id).toUpperCase(),
            code: nextMod.code || 'MOD-01'
          })
          : (LEFT_NAV.find((n) => n.id === sec) || {
            kicker: 'GHUD / ' + String(sec).toUpperCase(),
            title: sec === 'logs' ? 'CONSOLE LOGS' : String(sec).toUpperCase(),
            code: 'MOD-00'
          })));

    byId('ef-panel-kicker').textContent = meta.kicker;
    byId('ef-panel-title').textContent = meta.title;
    byId('ef-panel-code').textContent = meta.code;
    renderLeftNav();
    const settingsBtn = byId('ef-settings-btn');
    if (settingsBtn) settingsBtn.classList.toggle('is-active', sec === 'settings');
    const arcLBtn = byId('ef-arc-left');
    const arcRBtn = byId('ef-arc-right');
    if (arcLBtn) arcLBtn.classList.toggle('is-active', Boolean(nextMod && nextMod.wedgeSlot === 'left'));
    if (arcRBtn) arcRBtn.classList.toggle('is-active', sec === 'logs');

    const body = byId('ef-center-body');
    const ctx = buildCtx();
    const dial = byId('ef-core-dial');
    if (dial) dial.classList.toggle('is-home-mode', sec === 'home');
    const syncRuleCount = () => {
      const rc = byId('ef-rule-count');
      if (!rc) return;
      const n = body ? body.querySelectorAll('.ef-bar-row').length : 0;
      const m = String(meta.code || '').match(/(\d+)$/);
      rc.textContent = n > 0 ? String(n).padStart(2, '0') : (m ? m[1].padStart(2, '0') : '01');
    };
    if (nextMod) {
      if (dial && !nextMod.supportsExpand) dial.classList.remove('is-gt-expanded');
      if (dial && nextMod.wedgeSlot !== 'left') dial.classList.remove('is-map-mode');
      nextMod.render(body, ctx, match.subRoute);
      syncRuleCount();
      return;
    }

    if (dial) {
      dial.classList.remove('is-gt-expanded');
      dial.classList.remove('is-map-mode');
    }
    if (sec === 'home' && homeLib && typeof homeLib.renderHome === 'function') {
      homeLib.renderHome(body, ctx, { routeState });
      const rc = byId('ef-rule-count');
      if (rc) {
        const appsCount = homeLib.collectHomeApps(modules, snapshot).length;
        rc.textContent = String(appsCount).padStart(2, '0');
      }
      return;
    }
    if (sec === 'mode') views.renderMode(body, ctx);
    else if (sec === 'preset') views.renderPreset(body, ctx);
    else if (sec === 'system') views.renderSystem(body, ctx);
    else if (sec === 'settings' && typeof views.renderSettings === 'function') views.renderSettings(body, ctx);
    else if (sec === 'display') views.renderDisplay(body, ctx);
    else if (sec === 'prompts' || sec === 'logs') views.renderPrompts(body, ctx, sec);
    else views.renderMode(body, ctx);
    syncRuleCount();
    animateBars(document.body.classList.contains('is-entering') ? 70 : 12);
  }

  // Canonical Garden HQ playful banter sourced from 花园1.json (auto-rotates every 4-5 minutes)
  const GARDEN_QUIPS = {
    hazards: [
      '蜜露一层红烧肉余量告急',
      '丰收之厅月底冲榜排长队',
      '圣杯造价昂贵·弄丢扣花园币',
      '世界树升降梯早高峰请握扶手',
      'B级以上先呼叫总部·别硬刚',
      '圣母系统温馨提示：别摸鱼',
      '花之网封面女孩打榜倒计时',
      '割麦小屋高薪兼职刚放号',
      '装备研发部：别私改制服',
      '网络信息部：出勤记得微笑',
      '滋养院按摩号已排到晚班',
      '蜜露三层人均半个月花园币',
      '次领域空投需指挥调度部批条',
      '地表接待处安检·男士请止步',
      '花萼层周报未交者扣绩效',
      '根茎层禁区·迷路算违纪',
      '永不凋谢的乐园今晚满减',
      '入职满四年别忘预约试炼'
    ],
    capsule: [
      'LSP 储备 · 满格',
      '今日配额 · 差最后一份',
      '圣母系统 · 盯梢中',
      '蜜露之馆 · 午市开饭',
      '花之网 · 应援涨粉中',
      '圣杯容量 · 余裕充足',
      '巡防科 · 摸鱼未遂',
      '花园币 · 钱包吃紧',
      '丰收之厅 · 汇率坚挺',
      '世界树梯 · 畅通无阻',
      '花苞之巢 · 熄灯倒计',
      '以太监测 · 风平浪静',
      '次领域器 · 待命就绪',
      '知海之庭 · 禁止打盹'
    ],
    motto: [
      '采集靠手速 · 摸鱼看天意',
      '可可爱爱执勤 · 稳稳当当领币',
      '地下三层灯火通明 · 圣母在看你',
      '今日指标今日毕 · 明天还要抢红烧肉',
      '花之网七三分成 · 微笑也是生产力',
      '遇事不决次领域 · 打不过就喊讨伐队',
      '花冠层吃喝玩乐 · 花萼层卷生卷死',
      '全员女性地下城 · 闲人止步接待处',
      '原液上缴换花币 · 圣杯记得勤洗洗',
      '表面可爱执法者 · 背地食堂干饭王',
      '世界树电梯直达 · 禁止带男家属下楼',
      '花径散步别迷路 · 根茎禁区慎踏入'
    ]
  };
  window.LPGardenQuips = GARDEN_QUIPS;

  const quipState = { hz1: '', hz2: '', capsule: '', motto: '', timer: null };

  function pickDifferent(list, exclude) {
    const blocked = new Set((exclude || []).filter(Boolean));
    const pool = list.filter((s) => !blocked.has(s));
    const src = pool.length ? pool : list;
    return src[Math.floor(Math.random() * src.length)] || list[0] || '';
  }

  function applyQuipText(el, text, animate) {
    if (!el) return;
    el.textContent = text;
    if (animate && !prefersReducedMotion()) {
      el.classList.remove('ef-quip-swap');
      void el.offsetWidth;
      el.classList.add('ef-quip-swap');
    }
  }

  function renderCapsuleQuip(animate) {
    const ins = snapshot.inspector || { apiCount: 0, errorCount: 0 };
    const statEl = byId('ef-stat-text');
    const pillEl = byId('ef-stat-pill');
    const traceLine = 'TRACE ' + (ins.apiCount || 0) + ' / ' + (ins.errorCount ? ('ERR ' + ins.errorCount) : 'OK');
    if (pillEl) pillEl.title = '点击换一条总部俏皮状态（每 4~5 分钟自动刷新）\n' + traceLine;
    if (!statEl) return;
    if (ins.errorCount > 0) {
      applyQuipText(statEl, '▲ 链路异常 · ERR ' + ins.errorCount, false);
    } else {
      applyQuipText(statEl, quipState.capsule || GARDEN_QUIPS.capsule[0], animate);
    }
  }

  function rotateGardenQuips(animate) {
    const next1 = pickDifferent(GARDEN_QUIPS.hazards, [quipState.hz1, quipState.hz2]);
    const next2 = pickDifferent(GARDEN_QUIPS.hazards, [next1, quipState.hz2]);
    const nextCap = pickDifferent(GARDEN_QUIPS.capsule, [quipState.capsule]);
    const nextMot = pickDifferent(GARDEN_QUIPS.motto, [quipState.motto]);
    quipState.hz1 = next1;
    quipState.hz2 = next2;
    quipState.capsule = nextCap;
    quipState.motto = nextMot;
    applyQuipText(byId('hz-api-txt'), '▲ ' + next1, animate);
    applyQuipText(byId('hz-mvu-txt'), '▲ ' + next2, animate);
    renderCapsuleQuip(animate);
    applyQuipText(byId('ef-emblem-sub'), nextMot, animate);
  }

  function scheduleQuipRotation() {
    if (quipState.timer) clearTimeout(quipState.timer);
    const delayMs = 240000 + Math.floor(Math.random() * 60000); // 4~5 minutes
    quipState.timer = setTimeout(() => {
      rotateGardenQuips(true);
      scheduleQuipRotation();
    }, delayMs);
  }

  const CUSTOM_AVATAR_KEY = 'garden_hud_custom_avatar_v1';

  function readCustomAvatar() {
    try { return String(localStorage.getItem(CUSTOM_AVATAR_KEY) || '').trim(); } catch (_) { return ''; }
  }

  function resolveMvuLevelLabel() {
    const mvu = snapshot && snapshot.mvuStatus && snapshot.mvuStatus.linked ? snapshot.mvuStatus : null;
    const u = mvu && mvu.user ? mvu.user : null;
    const raw = String((u && ((u.doc && u.doc.level) || u.powerGrade)) || '').trim();
    const cleaned = raw.replace(/级$/g, '').trim();
    if (!cleaned || cleaned === '无' || cleaned === '未引欲' || cleaned === '?' || cleaned === '未知') {
      return 'LV.?';
    }
    return 'LV.' + cleaned.toUpperCase();
  }

  function renderHudAvatar() {
    const avEl = byId('ef-id-avatar');
    if (!avEl) return;
    const custom = readCustomAvatar();
    const synced = (snapshot && snapshot.userAvatarUrl)
      || (window.LPHudAssets && window.LPHudAssets.getSyncedUserAvatarUrl && window.LPHudAssets.getSyncedUserAvatarUrl())
      || '';
    const src = custom || synced;
    if (src) {
      avEl.innerHTML = '<img alt="头像" style="width:100%;height:100%;object-fit:cover;display:block;">';
      avEl.firstChild.src = src;
    } else if (svgLib && svgLib.ICONS && svgLib.ICONS.emblem) {
      avEl.innerHTML = svgLib.ICONS.emblem;
    }
  }

  function pickAndUploadHudAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (!rawUrl) return;
        const finish = (dataUrl) => {
          try { localStorage.setItem(CUSTOM_AVATAR_KEY, dataUrl); } catch (_) {}
          if (window.LPHudAssets && typeof window.LPHudAssets.setSyncedUserAvatar === 'function') {
            window.LPHudAssets.setSyncedUserAvatar(dataUrl, 'custom');
          }
          snapshot.userAvatarUrl = dataUrl;
          snapshot.userAvatarSource = 'custom';
          renderHudAvatar();
          showToast('已更新头像');
        };
        const img = new Image();
        img.onload = () => {
          try {
            const maxSide = 256;
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.width || maxSide) * scale));
            canvas.height = Math.max(1, Math.round((img.height || maxSide) * scale));
            const c2d = canvas.getContext('2d');
            if (c2d) {
              c2d.drawImage(img, 0, 0, canvas.width, canvas.height);
              finish(canvas.toDataURL('image/jpeg', 0.86));
              return;
            }
          } catch (_) {}
          finish(rawUrl);
        };
        img.onerror = () => finish(rawUrl);
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  function syncHudMeta() {
    renderCapsuleQuip(false);
    renderGardenClock();
    byId('ef-id-name').textContent = snapshot.userName || snapshot.characterName || 'Garden Operator';
    byId('ef-bridge-lbl').textContent = bridge.isHostMode() ? '[ HOST-LINKED ]' : '[ GARDEN-01 ]';
    const lvEl = byId('ef-id-lv');
    if (lvEl) lvEl.textContent = resolveMvuLevelLabel();
    const customAv = readCustomAvatar();
    if (customAv && window.LPHudAssets && typeof window.LPHudAssets.setSyncedUserAvatar === 'function') {
      window.LPHudAssets.setSyncedUserAvatar(customAv, 'custom');
    }
    if (modules) modules.dispatchEvent('snapshot-updated', snapshot, buildCtx());
    if (lvEl) lvEl.textContent = resolveMvuLevelLabel();
    renderHudAvatar();
  }

  let snapshotSeq = 0;
  async function refreshSnapshot() {
    const seq = ++snapshotSeq;
    try {
      const snap = await bridge.request('state:snapshot', {});
      if (snap && seq === snapshotSeq) {
        snapshot = Object.assign(snapshot.chatId === snap.chatId ? snapshot : {}, snap);
        if (window.LPHudAssets && window.LPHudAssets.setSyncedUserAvatar && snap.userAvatarUrl !== undefined) {
          window.LPHudAssets.setSyncedUserAvatar(snap.userAvatarUrl || '', snap.userAvatarSource || '');
        }
        await modules?.openChat?.(buildCtx());
        if (seq !== snapshotSeq) return;
        if (snap.wallpaperCss !== undefined) applyWallpaper(snap.wallpaperCss);
        syncHudMeta();
        renderRightWheel();
        openSection(activeSection);
        tour?.check(snapshot);
        if (window.LPHudSaveManager && typeof window.LPHudSaveManager.checkOpeningChange === 'function') {
          window.LPHudSaveManager.checkOpeningChange(buildCtx());
        }
      }
    } catch (_) {}
  }

  async function boot() {
    svgLib.renderBackdropOrbits(byId('ef-backdrop-svg'));
    if (svgLib.renderBackdropArt) svgLib.renderBackdropArt(byId('ef-backdrop-art'));
    if (svgLib.renderDialRings) svgLib.renderDialRings(byId('ef-dial-rings'));
    svgLib.renderCoreRings(byId('ef-core-svg'));
    if (svgLib.renderBottomWedges) svgLib.renderBottomWedges(byId('ef-bottom-wedges'));
    const A = window.LPHudAssets && window.LPHudAssets.EF;
    byId('ef-power-btn').innerHTML = A && A.quitIcon
      ? '<span class="ef-power-back" aria-hidden="true"></span><span class="ef-power-face" aria-hidden="true"><span class="ef-power-bg"></span><img class="ef-power-ico" src="' + A.quitIcon + '" alt="" draggable="false"></span>'
      : svgLib.ICONS.power;
    byId('ef-id-avatar').innerHTML = svgLib.ICONS.emblem;

    const arcL = byId('ef-arc-left');
    const arcR = byId('ef-arc-right');
    if (arcL) arcL.onclick = () => {
      const wMod = modules && modules.findWedgeModule ? modules.findWedgeModule('left') : null;
      if (wMod) openSection(wMod.exactRoute || ((wMod.routePrefix || '') + 'open'));
      else showToast('未安装「世界地图」模块脚本');
    };
    if (arcR) arcR.onclick = () => openSection('logs');

    try {
      const savedAcc = localStorage.getItem('ef_hud_accent_v2');
      if (savedAcc) setAccent(savedAcc);
      else setAccent('garden-emerald');
    } catch (_) { setAccent('garden-emerald'); }

    applyLayoutMode(true);
    window.addEventListener('resize', () => {
      applyLayoutMode(false);
      // 外层 iframe 随键盘改变高度时，浏览器未必会把正在编辑的配置项重新滚入面板。
      const field = document.activeElement;
      if (!field?.matches?.('#ef-center-body input, #ef-center-body textarea')) return;
      requestAnimationFrame(() => {
        if (field !== document.activeElement || !field.isConnected) return;
        const area = byId('ef-center-body');
        const view = area.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        if (rect.top < view.top || rect.bottom > view.bottom) {
          area.scrollTop += (rect.top + rect.bottom - view.top - view.bottom) / (2 * (view.height / area.offsetHeight || 1));
        }
      });
    }, { passive: true });
    window.addEventListener('orientationchange', () => applyLayoutMode(false), { passive: true });
    const rotateButton = byId('ef-rotate-btn');
    if (rotateButton) rotateButton.onclick = () => setRotation(!rotated);
    byId('ef-right-wheel').addEventListener('scroll', updateRightWheelSlant, { passive: true });
    try {
      const savedFace = localStorage.getItem('ef_hud_clock_face');
      if (savedFace === 'real' || savedFace === 'garden') clockFace = savedFace;
    } catch (_) {}
    applyClockFace();
    renderGardenClock();
    updateClock();
    setInterval(updateClock, 1000);
    const clockCard = byId('ef-clock-card');
    if (clockCard) {
      const flipClock = () => {
        clockFace = clockFace === 'garden' ? 'real' : 'garden';
        applyClockFace();
        try { localStorage.setItem('ef_hud_clock_face', clockFace); } catch (_) {}
        showToast(clockFace === 'garden' ? 'CLOCK // 花园世界时间' : 'CLOCK // 现实时间');
      };
      clockCard.onclick = flipClock;
      clockCard.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipClock(); }
      };
    }
    renderLeftNav();
    renderRightWheel();
    openSection(activeSection);

    const initRes = await bridge.init();
    try {
      if (localStorage.getItem(ROTATION_KEY) === '1') await setRotation(true);
    } catch (_) {}
    document.body.classList.toggle('is-standalone', !bridge.isFramed() && initRes.mode === 'standalone');

    const isTouchDevice = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    window.addEventListener('mousemove', (e) => {
      if (isTouchDevice || !uiPrefs.parallax || parallaxLocked || tour?.isActive() || prefersReducedMotion() || getEffectiveLayout() === 'portrait') return;
      pxTarget.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2));
      pxTarget.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2));
      scheduleParallax();
    }, { passive: true });
    const resetParallaxPointer = () => {
      pxTarget.x = 0;
      pxTarget.y = 0;
      scheduleParallax();
    };
    document.addEventListener('mouseleave', resetParallaxPointer);
    window.addEventListener('blur', resetParallaxPointer);

    document.querySelectorAll('[data-dismiss]').forEach((btn) => {
      btn.onclick = (e) => {
        if (e && e.stopPropagation) e.stopPropagation();
        const t = byId(btn.getAttribute('data-dismiss'));
        if (t) t.remove();
      };
    });
    const hz1 = byId('hz-api');
    if (hz1) hz1.onclick = () => {
      quipState.hz1 = pickDifferent(GARDEN_QUIPS.hazards, [quipState.hz1, quipState.hz2]);
      applyQuipText(byId('hz-api-txt'), '▲ ' + quipState.hz1, true);
    };
    const hz2 = byId('hz-mvu');
    if (hz2) hz2.onclick = () => {
      quipState.hz2 = pickDifferent(GARDEN_QUIPS.hazards, [quipState.hz2, quipState.hz1]);
      applyQuipText(byId('hz-mvu-txt'), '▲ ' + quipState.hz2, true);
    };
    const statPill = byId('ef-stat-pill');
    if (statPill) {
      const cycleCap = () => {
        quipState.capsule = pickDifferent(GARDEN_QUIPS.capsule, [quipState.capsule]);
        renderCapsuleQuip(true);
      };
      statPill.onclick = cycleCap;
      statPill.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleCap(); } };
    }
    rotateGardenQuips(false);
    scheduleQuipRotation();
    byId('ef-power-btn').onclick = () => closeHud(false);
    const settingsBtn = byId('ef-settings-btn');
    if (settingsBtn) {
      settingsBtn.onclick = () => openSection(activeSection === 'settings' ? 'home' : 'settings');
    }
    if (window.LPHudBehavior && typeof window.LPHudBehavior.syncFooterHint === 'function') {
      window.LPHudBehavior.syncFooterHint();
    }
    const avBtn = byId('ef-id-avatar');
    if (avBtn) {
      avBtn.style.cursor = 'pointer';
      avBtn.title = '点击上传头像';
      avBtn.onclick = (e) => { e.stopPropagation(); pickAndUploadHudAvatar(); };
      avBtn.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickAndUploadHudAvatar(); }
      };
    }
    const isValidRoute = (r) => {
      if (!r || r === 'home' || r === 'logs' || r === 'settings') return true;
      if (LEFT_NAV.some((n) => n.id === r)) return true;
      return Boolean(modules && modules.resolveRoute(r));
    };
    const applyEntryRoute = () => {
      const target = routeState ? routeState.resolveEntryRoute(isValidRoute) : 'home';
      if (target !== activeSection) openSection(target);
    };

    const homeBackBtn = byId('ef-home-back-btn');
    if (homeBackBtn) homeBackBtn.onclick = () => openSection('home');
    if (switcherLib && typeof switcherLib.mount === 'function') {
      switcherLib.mount({ onSelectRoute: (target) => openSection(target) });
    }

    byId('ef-reopen-pill').onclick = () => { applyEntryRoute(); playOpenTransition(); };
    byId('ef-stage').addEventListener('click', (e) => {
      if (e.target === byId('ef-stage') && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) {
        closeHud(false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && switcherLib && switcherLib.isOpen && switcherLib.isOpen()) {
        e.preventDefault();
        switcherLib.close();
        return;
      }
      if (e.key === 'Escape' || (e.ctrlKey && e.key === '`')) {
        e.preventDefault();
        if (document.body.classList.contains('is-closed-preview')) { applyEntryRoute(); playOpenTransition(); }
        else closeHud(false);
      }
    });

    if (modules) {
      modules.onChange(() => {
        renderRightWheel();
        if (activeSection === 'home') openSection('home');
        else if (activeModuleId && !modules.get(activeModuleId)) openSection('home');
      });
    }

    bridge.onEvent('shell-opening', () => { applyEntryRoute(); playOpenTransition(); });
    bridge.onEvent('shell-closing', () => closeHud(true));
    const seenTraceDone = new Set();
    const seenErrLogs = new Set();
    bridge.onEvent('inspector-updated', (ins) => {
      snapshot.inspector = ins;
      syncHudMeta();
      const calls = Array.isArray(ins && ins.apiCalls) ? ins.apiCalls : [];
      for (let i = Math.min(calls.length, 6) - 1; i >= 0; i--) {
        const t = calls[i];
        if (!t || t.status === 'pending' || seenTraceDone.has(t.id)) continue;
        seenTraceDone.add(t.id);
        if (t.status === 'error' || t.error) {
          madonnaInbox.push({
            kind: 'error',
            title: 'API 报错 · ' + (t.model || t.provider || 'API'),
            text: String(t.error || '请求失败').slice(0, 260)
          });
        } else if (t.response) {
          const preview = String(t.response).replace(/\s+/g, ' ').trim().slice(0, 180);
          madonnaInbox.push({
            kind: 'app',
            title: 'APP 返回 · ' + (t.model || 'AI'),
            text: preview
          });
        }
      }
      const errs = Array.isArray(ins && ins.consoleLogs) ? ins.consoleLogs.filter((l) => l && l.type === 'error') : [];
      for (let i = Math.max(0, errs.length - 3); i < errs.length; i++) {
        const l = errs[i];
        const key = l.id != null ? l.id : (String(l.time || '') + ':' + String(l.message || '').slice(0, 40));
        if (seenErrLogs.has(key)) continue;
        seenErrLogs.add(key);
        madonnaInbox.push({
          kind: 'error',
          title: '运行报错',
          text: String(l.message || '未知错误').slice(0, 240)
        });
      }
      if (activeSection === 'prompts' || activeSection === 'logs') {
        views.renderPrompts(byId('ef-center-body'), Object.assign(buildCtx(), { preserveScroll: true }), activeSection);
      }
    });
    bridge.onEvent('app-registered', refreshSnapshot);
    bridge.onEvent('app-unregistered', refreshSnapshot);
    bridge.onEvent('settings-changed', refreshSnapshot);
    bridge.onEvent('mvu-updated', (st) => {
      snapshot.mvuStatus = st;
      syncHudMeta();
      if (modules) modules.dispatchEvent('mvu-updated', st, buildCtx());
    });
    bridge.onEvent('user-avatar-updated', (info) => {
      if (!info || typeof info !== 'object') return;
      snapshot.userAvatarUrl = info.url || '';
      snapshot.userAvatarSource = info.source || '';
      if (window.LPHudAssets && window.LPHudAssets.setSyncedUserAvatar) {
        window.LPHudAssets.setSyncedUserAvatar(snapshot.userAvatarUrl, snapshot.userAvatarSource);
      }
      syncHudMeta();
      if (modules) modules.dispatchEvent('user-avatar-updated', info, buildCtx());
    });
    bridge.onEvent('clock-updated', (clk) => {
      snapshot.gardenClock = clk;
      renderGardenClock();
      if (modules) modules.dispatchEvent('clock-updated', clk, buildCtx());
    });
    bridge.onEvent('story-updated', (info) => {
      if (modules) modules.dispatchEvent('story-updated', info, buildCtx());
    });
    window.addEventListener('lp-opening-loaded', () => {
      setTimeout(() => { refreshSnapshot(); }, 450);
    });
    bridge.onEvent('chat-context-changed', (info) => {
      modules?.closeChat?.();
      if (modules) modules.dispatchEvent('chat-context-changed', info, buildCtx());
      refreshSnapshot();
    });
    bridge.onEvent('hud-modules-changed', async (list) => {
      if (!modules) return;
      modules.syncExternalBundles(list);
      await modules.initAll(buildCtx());
      renderRightWheel();
      syncHudMeta();
    });

    if (modules) {
      try {
        const hostMods = await bridge.request('modules:list', {});
        if (Array.isArray(hostMods) && hostMods.length) modules.syncExternalBundles(hostMods);
      } catch (_) {}
    }
    await refreshSnapshot();
    if (modules) await modules.initAll(buildCtx());
    applyEntryRoute();
    if (!bridge.isFramed()) playOpenTransition();
  }

  boot();
})();
