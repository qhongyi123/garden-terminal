(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function prefersReducedMotion() {
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (_) { return false; }
  }

  const state = {
    chatId: 'default',
    loadedChatId: null,
    mode: 'auto', // 'auto' follows MVU world.info.position; 'manual' follows user map choice
    selectedFlower: 'daisy',
    mvuDetected: null,
    playerPos: null,
    playerName: '',
    positionSource: '',
    viewport: { centerX: 0.884, centerY: 0.299, zoom: 5.0 },
    hoverText: '',
    hoverUnlocked: false,
    hoverPos: null
  };

  let currentBody = null;
  let currentCtx = null;
  let canvasEl = null;
  let pulseRaf = 0;
  let animRaf = 0;
  let isMounted = false;
  let dragState = null;

  function getDistrictsApi() { return window.LPWorldMapDistricts; }
  function getPainterApi() { return window.LPWorldMapPainter; }
  function getGeoData() { return window.LPWorldMapGeo ? window.LPWorldMapGeo.load() : null; }

  function getActiveDistrict() {
    const D = getDistrictsApi();
    if (!D) return null;
    if (state.mode === 'auto' && state.mvuDetected && state.mvuDetected.district) {
      return state.mvuDetected.district;
    }
    return D.getByFlower(state.selectedFlower) || D.GARDEN_DISTRICTS[0];
  }

  function getActivePayload() {
    const D = getDistrictsApi();
    const d = getActiveDistrict();
    if (!D || !d) return null;
    const isMvuMatch = state.mode === 'auto' && state.mvuDetected && state.mvuDetected.district && state.mvuDetected.district.flowerId === d.flowerId;
    return { mode: state.mode, ...D.buildRegionPayload(d, {
      city: isMvuMatch ? state.mvuDetected.city : d.hqCity,
      source: (state.mode === 'auto' && isMvuMatch) ? 'mvu' : 'map',
      mvuLocation: isMvuMatch ? state.mvuDetected.raw : ''
    }) };
  }

  function publishRegion(ctx) {
    const payload = getActivePayload();
    if (payload && window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
      window.LPHudModules.setSharedState('worldRegion', payload, ctx || currentCtx);
    }
    return payload;
  }

  function loadChatState(ctx) {
    if (!ctx?.globals || state.loadedChatId === ctx.globals.chatId) return;
    state.loadedChatId = state.chatId = ctx.globals.chatId;
    const saved = ctx.globals.get('worldRegion');
    state.mode = saved?.mode === 'manual' ? 'manual' : 'auto';
    state.selectedFlower = saved?.flowerId || 'daisy';
    state.playerName = '';
    state.positionSource = '';
    syncFromSnapshot(ctx.snapshot, ctx, true);
  }

  function focusWorldPoint(wx, wy, zoom, animate) {
    const target = { centerX: wx, centerY: wy, zoom: zoom || 4.8 };
    if (!animate || prefersReducedMotion() || !isMounted) {
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      state.viewport = target;
      redraw();
      return;
    }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    const start = Object.assign({}, state.viewport);
    let dx = target.centerX - start.centerX;
    dx -= Math.round(dx);
    const dy = target.centerY - start.centerY;
    const dz = target.zoom - start.zoom;
    const t0 = performance.now();
    const dur = 360;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.viewport = {
        centerX: getPainterApi().wrapX(start.centerX + dx * ease),
        centerY: start.centerY + dy * ease,
        zoom: start.zoom + dz * ease
      };
      redraw();
      if (p < 1 && isMounted) animRaf = requestAnimationFrame(step);
      else { animRaf = 0; updateChrome(); }
    };
    animRaf = requestAnimationFrame(step);
  }

  function focusDistrict(d, animate) {
    if (!d) return;
    focusWorldPoint(d.worldCenter.x, d.worldCenter.y, d.camera.zoom, animate);
  }

  function cleanPlayerName(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '未知' || s === 'Garden Operator') return '';
    return s.length > 8 ? (s.slice(0, 7) + '…') : s;
  }

  function syncFromSnapshot(snap, ctx, snapCamera) {
    const D = getDistrictsApi();
    if (!D) return;
    const clk = snap && snap.gardenClock ? snap.gardenClock : null;
    const loc = clk && clk.location ? clk.location : '';
    const mvuUserName = snap && snap.mvuStatus && snap.mvuStatus.user && snap.mvuStatus.user.name;
    const nextName = cleanPlayerName(mvuUserName || (snap && snap.userName) || state.playerName);
    if (nextName) state.playerName = nextName;
    if (clk && clk.positionSource) state.positionSource = clk.positionSource;

    const detected = D.detectFromLocation(loc);
    const resolvedPos = D.resolvePlayerPosition(loc, getGeoData());
    const prevRaw = state.playerPos ? state.playerPos.raw : '';
    const nextRaw = resolvedPos ? resolvedPos.raw : '';
    state.mvuDetected = detected;
    state.playerPos = resolvedPos;

    if (state.mode === 'auto' && resolvedPos) {
      if (resolvedPos.district) state.selectedFlower = resolvedPos.district.flowerId;
      if (snapCamera || prevRaw !== nextRaw) {
        const z = resolvedPos.district ? Math.max(4.6, resolvedPos.district.camera.zoom) : 4.6;
        focusWorldPoint(resolvedPos.x, resolvedPos.y, z, isMounted && !snapCamera);
      }
    } else if (snapCamera) {
      focusDistrict(getActiveDistrict(), false);
    }
    if (state.mode === 'auto' || !ctx?.globals?.get('worldRegion')) publishRegion(ctx);
    if (isMounted) {
      redraw();
      updateChrome();
    }
  }

  function selectDistrict(flowerId, opts) {
    const D = getDistrictsApi();
    if (!D) return;
    const d = D.getByFlower(flowerId);
    if (!d) return;
    const o = opts || {};
    state.selectedFlower = d.flowerId;
    state.mode = o.autoMode ? 'auto' : 'manual';
    focusDistrict(d, o.animate !== false);
    const payload = publishRegion(currentCtx);
    if (!o.silentToast && currentCtx && currentCtx.showToast && payload) {
      currentCtx.showToast('IP 已切换至 ' + payload.ipLabel);
    }
    if (isMounted) updateChrome();
  }

  function redraw(pulseVal) {
    if (!isMounted || !canvasEl) return;
    const geo = getGeoData();
    const P = getPainterApi();
    const D = getDistrictsApi();
    if (!geo || !P || !D) return;
    const active = getActiveDistrict();
    const selSet = new Set(D.GARDEN_DISTRICTS.map((x) => x.isoCode));
    P.paint(canvasEl, geo, {
      viewport: state.viewport,
      highlightIso: active ? active.isoCode : 'JPN',
      selectableSet: selSet,
      districts: D.GARDEN_DISTRICTS,
      mvuIso: state.mvuDetected && state.mvuDetected.district ? state.mvuDetected.district.isoCode : '',
      playerPos: state.playerPos,
      playerName: state.playerName,
      pulse: pulseVal != null ? pulseVal : ((performance.now() % 1800) / 1800)
    });
  }

  function startPulseLoop() {
    if (pulseRaf || prefersReducedMotion() || !isMounted) return;
    const tick = (now) => {
      if (!isMounted) { pulseRaf = 0; return; }
      redraw((now % 1800) / 1800);
      pulseRaf = requestAnimationFrame(tick);
    };
    pulseRaf = requestAnimationFrame(tick);
  }

  function stopLoops() {
    if (pulseRaf) { cancelAnimationFrame(pulseRaf); pulseRaf = 0; }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    dragState = null;
    if (currentCtx && currentCtx.setParallaxLocked) currentCtx.setParallaxLocked(false);
  }

  function updateChrome() {
    if (!currentBody || !isMounted) return;
    const active = getActiveDistrict();
    const payload = getActivePayload();
    const readout = currentBody.querySelector('#wm-readout');
    if (readout && active) {
      readout.textContent = state.viewport.zoom.toFixed(1) + '× · ' + active.countryCn + ' · ' + active.hqName + ' [' + active.isoCode + ']';
    }
    const ipEl = currentBody.querySelector('#wm-ip-lbl');
    if (ipEl && payload) {
      ipEl.textContent = (state.mode === 'auto' ? '自动定位' : '手动选择') + ' · ' + payload.city;
    }
    const mvuIso = state.mvuDetected && state.mvuDetected.district ? state.mvuDetected.district.isoCode : '';
    currentBody.querySelectorAll('[data-wm-fl]').forEach((btn) => {
      const fl = btn.getAttribute('data-wm-fl');
      btn.classList.toggle('is-active', Boolean(active && active.flowerId === fl));
      btn.setAttribute('aria-pressed', String(active?.flowerId === fl));
      const d = getDistrictsApi().getByFlower(fl);
      btn.classList.toggle('is-mvu', Boolean(d && d.isoCode === mvuIso));
    });
    const mvuBtn = currentBody.querySelector('#wm-btn-mvu');
    if (mvuBtn) {
      mvuBtn.classList.toggle('is-on', state.mode === 'auto');
      const srcMap = { mvu: 'MVU变量', 'story-var': '正文变量', qy: '正文地点' };
      const srcStr = srcMap[state.positionSource] || '正文变量';
      mvuBtn.title = state.playerPos
        ? ('蓝色箭头定位 [' + srcStr + ']：' + state.playerPos.raw)
        : '跟随角色卡当前位置（暂未在正文/变量中读取到位置）';
    }
    const tip = currentBody.querySelector('#wm-hover-tip');
    if (tip) {
      if (state.hoverText && state.hoverPos) {
        tip.textContent = state.hoverText;
        tip.classList.toggle('is-unlocked', state.hoverUnlocked);
        tip.style.display = 'block';
        tip.style.left = Math.min(Math.max(12, state.hoverPos.x + 12), (canvasEl ? canvasEl.clientWidth - 150 : 380)) + 'px';
        tip.style.top = Math.min(Math.max(54, state.hoverPos.y - 26), (canvasEl ? canvasEl.clientHeight - 130 : 380)) + 'px';
      } else {
        tip.style.display = 'none';
      }
    }
  }

  function bindCanvasEvents() {
    if (!canvasEl) return;
    const P = getPainterApi();
    const D = getDistrictsApi();

    const getLocalPos = (e) => {
      const rect = canvasEl.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / (rect.width || 1)) * (canvasEl.clientWidth || 536);
      const sy = ((e.clientY - rect.top) / (rect.height || 1)) * (canvasEl.clientHeight || 536);
      return { sx, sy };
    };

    canvasEl.onpointerdown = (e) => {
      if (e.button !== 0) return;
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      const { sx, sy } = getLocalPos(e);
      dragState = { startX: sx, startY: sy, vp: Object.assign({}, state.viewport), moved: false, pid: e.pointerId };
      try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
      if (currentCtx && currentCtx.setParallaxLocked) currentCtx.setParallaxLocked(true);
    };

    canvasEl.onpointermove = (e) => {
      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 536;
      const viewH = canvasEl.clientHeight || 536;
      if (dragState) {
        const dx = sx - dragState.startX;
        const dy = sy - dragState.startY;
        if (!dragState.moved && Math.abs(dx) + Math.abs(dy) <= 3) return;
        dragState.moved = true;
        const unitW = viewW * dragState.vp.zoom;
        const unitH = (viewW * 0.5) * dragState.vp.zoom;
        state.viewport = P.constrainViewport({
          centerX: dragState.vp.centerX - dx / unitW,
          centerY: dragState.vp.centerY - dy / unitH,
          zoom: dragState.vp.zoom
        }, viewW);
        state.hoverText = '';
        redraw();
        updateChrome();
        return;
      }
      const geo = getGeoData();
      const wpt = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
      const hit = P.hitTestCountry(geo, wpt.x, wpt.y);
      if (hit) {
        const dist = D.getByIso(hit.id);
        state.hoverUnlocked = Boolean(dist);
        state.hoverText = dist
          ? (dist.emoji + ' ' + dist.countryCn + ' · ' + dist.hqName + '（可选）')
          : ('🔒 ' + hit.name + '（未开放花区）');
        state.hoverPos = { x: sx, y: sy };
        canvasEl.style.cursor = dist ? 'pointer' : 'grab';
      } else {
        state.hoverText = '';
        state.hoverPos = null;
        canvasEl.style.cursor = 'grab';
      }
      updateChrome();
    };

    const finishPointer = (e, cancelled) => {
      if (!dragState) return;
      const cur = dragState;
      dragState = null;
      try { canvasEl.releasePointerCapture(cur.pid); } catch (_) {}
      if (currentCtx && currentCtx.setParallaxLocked) currentCtx.setParallaxLocked(false);
      if (cancelled || cur.moved) return;

      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 536;
      const viewH = canvasEl.clientHeight || 536;
      const geo = getGeoData();
      const wpt = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
      const hit = P.hitTestCountry(geo, wpt.x, wpt.y);
      if (!hit) return;
      const dist = D.getByIso(hit.id);
      if (dist) {
        selectDistrict(dist.flowerId, { animate: true });
      } else if (currentCtx && currentCtx.showToast) {
        currentCtx.showToast('MAP // 未开放花区：' + hit.name + '（默认仅限花园1.json五大总部区）');
      }
    };

    canvasEl.onpointerup = (e) => finishPointer(e, false);
    canvasEl.onpointercancel = (e) => finishPointer(e, true);
    canvasEl.onpointerleave = () => {
      if (!dragState) {
        state.hoverText = '';
        state.hoverPos = null;
        updateChrome();
      }
    };

    canvasEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 536;
      const viewH = canvasEl.clientHeight || 536;
      const anchor = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
      const delta = e.deltaY > 0 ? -1.4 : 1.4;
      const nextZoom = Math.max(P.MIN_ZOOM, Math.min(P.MAX_ZOOM, state.viewport.zoom * Math.pow(1.12, delta)));
      const unitW = viewW * nextZoom;
      const unitH = (viewW * 0.5) * nextZoom;
      state.viewport = P.constrainViewport({
        centerX: anchor.x - (sx - viewW * 0.5) / unitW,
        centerY: anchor.y - (sy - viewH * 0.5) / unitH,
        zoom: nextZoom
      }, viewW);
      redraw();
      updateChrome();
    }, { passive: false });
  }

  async function render(bodyEl, ctx) {
    currentBody = bodyEl;
    currentCtx = ctx;
    isMounted = true;
    const dial = document.getElementById('ef-core-dial');
    if (dial) dial.classList.add('is-map-mode');

    await loadChatState(ctx);
    if (!isMounted || currentBody !== bodyEl) return;
    const D = getDistrictsApi();
    const isExp = Boolean(dial && dial.classList.contains('is-gt-expanded'));

    bodyEl.innerHTML = [
      '<div class="wm-stage">',
      '<canvas class="wm-canvas" id="wm-canvas"></canvas>',
      '<div class="wm-scrim-top" aria-hidden="true"></div>',
      '<div class="wm-vignette" aria-hidden="true"></div>',
      '<div class="wm-crosshair" aria-hidden="true"></div>',
      '<div class="wm-readout" id="wm-readout">3.0× · WORLD MAP</div>',
      '<div class="wm-hover-tip" id="wm-hover-tip" style="display:none"></div>',
      '<div class="wm-zoom-col">',
      '<button type="button" class="wm-ctrl-btn" id="wm-zoom-in" title="放大">＋</button>',
      '<button type="button" class="wm-ctrl-btn" id="wm-zoom-out" title="缩小">－</button>',
      '<button type="button" class="wm-ctrl-btn" id="wm-reset" title="全球总览 (1.3×)">↺</button>',
      '<button type="button" class="wm-ctrl-btn" id="wm-btn-mvu" title="跟随角色卡位置">📍</button>',
      '<button type="button" class="wm-ctrl-btn" id="wm-exp" title="扩屏/归盘">' + (isExp ? '↙' : '⛶') + '</button>',
      '</div>',
      '<button type="button" id="wm-ip-toggle" aria-expanded="false" aria-controls="wm-picker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>IP切换</button>',
      '<div id="wm-picker" hidden>',
      '<section role="dialog" aria-label="IP切换" class="wm-ip-card">',
      '<div class="wm-ip-heading"><strong>IP切换</strong><span id="wm-ip-lbl"></span><button type="button" id="wm-ip-close" aria-label="关闭">×</button></div>',
      D.GARDEN_DISTRICTS.map(d =>
        '<button type="button" class="wm-dist-chip" data-wm-fl="' + d.flowerId + '">' +
        '<span>' + d.emoji + '</span><b>' + esc(d.countryCn) + ' · ' + esc(d.name) + '</b><small>' + d.isoCode + '</small><i></i></button>'
      ).join(''),
      '</section></div></div>'
    ].join('');

    canvasEl = bodyEl.querySelector('#wm-canvas');
    bindCanvasEvents();

    const P = getPainterApi();
    bodyEl.querySelector('#wm-zoom-in').onclick = () => {
      state.viewport = P.constrainViewport(Object.assign({}, state.viewport, { zoom: state.viewport.zoom * 1.45 }), canvasEl.clientWidth || 536);
      redraw();
      updateChrome();
    };
    bodyEl.querySelector('#wm-zoom-out').onclick = () => {
      state.viewport = P.constrainViewport(Object.assign({}, state.viewport, { zoom: state.viewport.zoom / 1.45 }), canvasEl.clientWidth || 536);
      redraw();
      updateChrome();
    };
    bodyEl.querySelector('#wm-reset').onclick = () => {
      state.viewport = P.constrainViewport({ centerX: 0.56, centerY: 0.34, zoom: 1.35 }, canvasEl.clientWidth || 536);
      redraw();
      updateChrome();
    };
    bodyEl.querySelector('#wm-btn-mvu').onclick = () => {
      state.mode = 'auto';
      if (state.playerPos) {
        if (state.playerPos.district) {
          state.selectedFlower = state.playerPos.district.flowerId;
        }
        publishRegion(ctx);
        const z = state.playerPos.district ? Math.max(4.8, state.playerPos.district.camera.zoom) : 4.8;
        focusWorldPoint(state.playerPos.x, state.playerPos.y, z, true);
        updateChrome();
        if (ctx && ctx.showToast) ctx.showToast('MAP // 已定位角色位置：' + state.playerPos.shortLabel);
      } else {
        publishRegion(ctx);
        focusDistrict(getActiveDistrict(), true);
        updateChrome();
        if (ctx && ctx.showToast) ctx.showToast('MAP // 暂未在正文/变量中读取到角色位置');
      }
    };
    bodyEl.querySelector('#wm-exp').onclick = () => {
      if (dial) dial.classList.toggle('is-gt-expanded');
      const expBtn = bodyEl.querySelector('#wm-exp');
      if (expBtn) expBtn.textContent = (dial && dial.classList.contains('is-gt-expanded')) ? '↙' : '⛶';
      setTimeout(() => redraw(), 60);
    };
    const toggle = bodyEl.querySelector('#wm-ip-toggle');
    const back = document.getElementById('ef-home-back-btn');
    if (back) {
      back.parentElement.querySelector('#wm-ip-toggle')?.remove();
      back.before(toggle);
    }
    const picker = bodyEl.querySelector('#wm-picker');
    function setPicker(open) {
      picker.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      (open ? picker.querySelector('.is-active') || picker.querySelector('button') : toggle).focus({preventScroll:true});
    }
    toggle.onclick = () => setPicker(picker.hidden);
    bodyEl.querySelector('#wm-ip-close').onclick = () => setPicker(false);
    picker.onclick = e => { if (e.target === picker) setPicker(false); };
    picker.onkeydown = e => {
      if (e.key === 'Escape') { e.stopPropagation(); setPicker(false); }
    };
    bodyEl.querySelectorAll('[data-wm-fl]').forEach(btn => {
      btn.onclick = () => {
        selectDistrict(btn.getAttribute('data-wm-fl'), { animate: true });
        setPicker(false);
      };
    });

    updateChrome();
    redraw();
    startPulseLoop();
  }

  function onLeave(ctx) {
    isMounted = false;
    document.getElementById('wm-ip-toggle')?.remove();
    stopLoops();
    canvasEl = null;
    const dial = document.getElementById('ef-core-dial');
    if (dial) {
      dial.classList.remove('is-map-mode');
      dial.classList.remove('is-gt-expanded');
    }
    if (ctx && ctx.setParallaxLocked) ctx.setParallaxLocked(false);
  }

  function onEvent(ev, payload, ctx) {
    currentCtx = ctx || currentCtx;
    if (ev === 'chat-context-changed') {
      state.loadedChatId = null;
      state.mvuDetected = null;
      state.playerPos = null;
      state.playerName = '';
      state.positionSource = '';
      return;
    }
    if (ev === 'snapshot-updated') {
      if (!ctx?.globals) return;
      if (state.loadedChatId !== ctx.globals.chatId) loadChatState(ctx);
      else syncFromSnapshot(payload, ctx, false);
      return;
    }
    if (ev === 'mvu-updated' && payload && payload.user && payload.user.name) {
      const nextName = cleanPlayerName(payload.user.name);
      if (nextName) {
        state.playerName = nextName;
        if (isMounted) redraw();
      }
      return;
    }
    if (ev === 'clock-updated' && ctx?.globals && state.loadedChatId === ctx.globals.chatId) {
      syncFromSnapshot({ gardenClock: payload }, ctx, false);
      return;
    }
    if (ev === 'shared-state:worldRegion' && !payload && ctx?.globals) {
      state.loadedChatId = null;
      loadChatState(ctx);
      return;
    }
    if (ev === 'shared-state:worldRegion' && payload?.flowerId) {
      const d = getDistrictsApi().getByFlower(payload.flowerId);
      if (!d) return;
      const changed = state.selectedFlower !== d.flowerId;
      state.selectedFlower = d.flowerId;
      state.mode = payload.mode === 'auto' ? 'auto' : 'manual';
      if (isMounted && changed) focusDistrict(d, true);
      if (isMounted) updateChrome();
    }
  }

  window.LPWorldMap = {
    getState: () => Object.assign({}, state),
    getActivePayload,
    selectDistrict
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'world-map',
      name: '世界地图',
      routePrefix: 'wm:',
      wedgeSlot: 'left',
      wheel: { id: 'wm:open', name: '世界地图\nWorldMap', icon: 'worldMap', order: 25 },
      supportsExpand: true,
      getMeta() { return { kicker: 'GHUD / MAP', title: 'WORLD MAP', code: 'MAP-01' }; },
      async init(ctx) {
        currentCtx = ctx;
        await loadChatState(ctx);
      },
      render(bodyEl, ctx) { return render(bodyEl, ctx); },
      onLeave(ctx) { onLeave(ctx); },
      onEvent(ev, payload, ctx) { onEvent(ev, payload, ctx); },
      destroy() { onLeave(currentCtx); }
    });
  }
})();
