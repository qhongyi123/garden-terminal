(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function prefersReducedMotion() {
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (_) { return false; }
  }

  function setHudAppFocus(on) {
    if (typeof document === 'undefined') return;
    const stage = document.getElementById('ef-stage');
    if (stage && stage.classList) stage.classList.toggle('is-app-focus', Boolean(on));
  }

  function detectOrientation() {
    if (typeof window === 'undefined') return 'landscape';
    const w = window.innerWidth || 0;
    const h = window.innerHeight || 0;
    if (w && h) return w >= 760 && w >= h ? 'landscape' : 'portrait';
    return 'landscape';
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
    viewport: { centerX: 0.884, centerY: 0.299, zoom: 3.4 },
    viewLevel: 'world', // 'world' | 'country' | 'detail'
    activeCountryIso: '',
    regionViewport: null,
    selectedUnitId: '',
    hoverUnitId: '',
    regionCardOpen: false,
    activeDetailId: '',
    detailLayer: 'surface', // 'surface' | 'underground'
    detailViewport: null,
    selectedDetailPinId: '',
    selectedDetailUnitId: '',
    hoverDetailPinId: '',
    hoverDetailUnitId: '',
    hoverIso: '',
    detailCardOpen: false,
    sideOpen: true,
    sendingTravel: false,
    hoverText: '',
    hoverUnlocked: false,
    hoverPos: null
  };

  let portalEl = null;
  let currentCtx = null;
  let canvasEl = null;
  let pulseRaf = 0;
  let animRaf = 0;
  let hoverRaf = 0;
  let enterTimer = null;
  let closeTimer = null;
  let pendingHover = null;
  let lastRedrawTs = 0;
  let isMounted = false;
  let dragState = null;

  function getDistrictsApi() { return window.LPWorldMapDistricts; }
  function getPainterApi() { return window.LPWorldMapPainter; }
  function getGeoData() { return window.LPWorldMapGeo ? window.LPWorldMapGeo.load() : null; }
  function getRegionRegistry() { return window.LPWorldMapRegions || Object.create(null); }
  function getRegionEntry(iso) {
    const code = String(iso || '').toUpperCase();
    return getRegionRegistry()[code] || null;
  }
  function getActiveRegion() {
    if ((state.viewLevel !== 'country' && state.viewLevel !== 'detail') || !state.activeCountryIso) return null;
    const entry = getRegionEntry(state.activeCountryIso);
    return entry && typeof entry.load === 'function' ? entry.load() : null;
  }
  function getDetailRegistry() { return window.LPWorldMapDetails || Object.create(null); }
  function getDetailEntry(detailId) {
    const id = String(detailId || '');
    return getDetailRegistry()[id] || null;
  }
  function getActiveDetail() {
    if (state.viewLevel !== 'detail' || !state.activeDetailId) return null;
    const entry = getDetailEntry(state.activeDetailId);
    return entry && typeof entry.load === 'function' ? entry.load() : null;
  }

  const DETAIL_KIND_LABELS = {
    garden: '花园设施',
    base: '花园地下基地',
    school: '教育机构',
    gov: '圣女政务部',
    city: '核心城区',
    township: '乡镇聚落',
    agri: '自动化农业',
    industry: '产业与港区',
    transit: '高速轨交枢纽',
    legacy: '遗留区域',
    shadow: '影都 · 地下城',
    tunnel: '隐蔽地下通道',
    core: '核心城区',
    residential: '居住与文教区'
  };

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
    return {
      mode: state.mode,
      ...D.buildRegionPayload(d, {
        city: isMvuMatch ? state.mvuDetected.city : d.hqCity,
        source: (state.mode === 'auto' && isMvuMatch) ? 'mvu' : 'map',
        mvuLocation: isMvuMatch ? state.mvuDetected.raw : ''
      })
    };
  }

  function publishRegion(ctx) {
    const payload = getActivePayload();
    if (payload && window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
      window.LPHudModules.setSharedState('worldRegion', payload, ctx || currentCtx);
    }
    return payload;
  }

  function extractVariableLocation(snap) {
    if (!snap || typeof snap !== 'object') return '';
    const mvu = snap.mvuStatus;
    const mvuLoc = mvu && ((mvu.world && mvu.world.location) || (mvu.世界 && mvu.世界.地点));
    if (mvuLoc && String(mvuLoc).trim() && String(mvuLoc).trim() !== '未知') {
      return String(mvuLoc).trim();
    }
    const clk = snap.gardenClock;
    if (clk && clk.location && String(clk.location).trim() && String(clk.location).trim() !== '未知') {
      return String(clk.location).trim();
    }
    return '';
  }

  function applyEntryVariableDetection(ctx, snapCamera) {
    const D = getDistrictsApi();
    if (!D) return;
    const snap = ctx && ctx.snapshot ? ctx.snapshot : null;
    const loc = extractVariableLocation(snap);
    const detected = D.detectFromLocation(loc);
    if (detected && detected.district) {
      state.mode = 'auto';
      state.selectedFlower = detected.district.flowerId;
    } else if (state.mode !== 'manual' || !D.isOpenFlower(state.selectedFlower)) {
      state.mode = 'auto';
      state.selectedFlower = 'daisy';
    }
    syncFromSnapshot(snap, ctx, snapCamera);
    publishRegion(ctx);
  }

  function loadChatState(ctx) {
    if (!ctx?.globals || state.loadedChatId === ctx.globals.chatId) return;
    state.loadedChatId = state.chatId = ctx.globals.chatId;
    const D = getDistrictsApi();
    const saved = ctx.globals.get('worldRegion');
    const savedOpen = Boolean(saved?.flowerId && D && D.isOpenFlower(saved.flowerId));
    state.mode = (saved?.mode === 'manual' && savedOpen) ? 'manual' : 'auto';
    state.selectedFlower = savedOpen ? saved.flowerId : 'daisy';
    state.playerName = '';
    state.positionSource = '';
    if (state.mode === 'manual') {
      syncFromSnapshot(ctx.snapshot, ctx, true);
      publishRegion(ctx);
    } else {
      applyEntryVariableDetection(ctx, true);
    }
  }

  function focusWorldPoint(wx, wy, zoom, animate) {
    const P = getPainterApi();
    const vw = (canvasEl && canvasEl.clientWidth) || 960;
    const vh = (canvasEl && canvasEl.clientHeight) || 600;
    const target = P
      ? P.constrainViewport({ centerX: wx, centerY: wy, zoom: zoom || 3.4 }, vw, vh)
      : { centerX: wx, centerY: wy, zoom: zoom || 3.4 };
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
    const dur = 340;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.viewport = P.constrainViewport({
        centerX: P.wrapX(start.centerX + dx * ease),
        centerY: start.centerY + dy * ease,
        zoom: start.zoom + dz * ease
      }, vw, vh);
      redraw();
      updateReadoutZoom();
      if (p < 1 && isMounted && state.viewLevel === 'world') animRaf = requestAnimationFrame(step);
      else { animRaf = 0; updateChrome(); }
    };
    animRaf = requestAnimationFrame(step);
  }

  function focusDistrict(d, animate) {
    if (!d) return;
    const z = Math.min(4.2, Math.max(2.0, (d.camera && d.camera.zoom) || 3.2));
    focusWorldPoint(d.worldCenter.x, d.worldCenter.y, z, animate);
  }

  function focusRegionPoint(rx, ry, zoom, animate) {
    const reg = getActiveRegion();
    const P = getPainterApi();
    if (!reg || !P) return;
    const viewW = (canvasEl && canvasEl.clientWidth) || 960;
    const viewH = (canvasEl && canvasEl.clientHeight) || 600;
    const target = P.constrainRegionViewport({ centerX: rx, centerY: ry, zoom: zoom || reg.defaultViewport.zoom }, reg, viewW, viewH);
    if (!animate || prefersReducedMotion() || !isMounted || !state.regionViewport) {
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      state.regionViewport = target;
      redraw();
      updateChrome();
      return;
    }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    const start = Object.assign({}, state.regionViewport);
    const dx = target.centerX - start.centerX;
    const dy = target.centerY - start.centerY;
    const dz = target.zoom - start.zoom;
    const t0 = performance.now();
    const dur = 320;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.regionViewport = P.constrainRegionViewport({
        centerX: start.centerX + dx * ease,
        centerY: start.centerY + dy * ease,
        zoom: start.zoom + dz * ease
      }, reg, viewW, viewH);
      redraw();
      updateReadoutZoom();
      if (p < 1 && isMounted && state.viewLevel === 'country') animRaf = requestAnimationFrame(step);
      else { animRaf = 0; updateChrome(); }
    };
    animRaf = requestAnimationFrame(step);
  }

  function enterCountry(iso, opts) {
    const code = String(iso || '').toUpperCase();
    const entry = getRegionEntry(code);
    if (!entry) return false;
    const reg = entry.load();
    if (!reg) return false;
    const o = opts || {};
    const D = getDistrictsApi();
    const dist = D && D.getByIso(code);
    if (dist && state.selectedFlower !== dist.flowerId && !o.keepDistrict) {
      state.selectedFlower = dist.flowerId;
      state.mode = 'manual';
      publishRegion(currentCtx);
    }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    state.viewLevel = 'country';
    state.activeCountryIso = code;
    state.selectedUnitId = '';
    state.hoverUnitId = '';
    state.hoverIso = '';
    state.regionCardOpen = false;
    state.hoverText = '';
    state.hoverPos = null;
    const def = reg.defaultViewport || { centerX: 0.5, centerY: 0.5, zoom: 1.45 };
    state.regionViewport = { centerX: def.centerX, centerY: def.centerY, zoom: Math.max(0.95, def.zoom * 0.8) };
    if (isMounted) {
      focusRegionPoint(def.centerX, def.centerY, def.zoom, o.animate !== false);
      updateChrome();
    } else {
      state.regionViewport = Object.assign({}, def);
    }
    return true;
  }

  function exitToWorld(opts) {
    if (state.viewLevel === 'world') return false;
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    const prevIso = state.activeCountryIso;
    state.viewLevel = 'world';
    state.activeCountryIso = '';
    state.selectedUnitId = '';
    state.hoverUnitId = '';
    state.regionCardOpen = false;
    state.activeDetailId = '';
    state.detailCardOpen = false;
    state.selectedDetailPinId = '';
    state.selectedDetailUnitId = '';
    state.hoverDetailPinId = '';
    state.hoverDetailUnitId = '';
    state.hoverIso = '';
    state.hoverText = '';
    state.hoverPos = null;
    const D = getDistrictsApi();
    const dist = (prevIso && D && D.getByIso(prevIso)) || getActiveDistrict();
    if (dist && (!opts || opts.refocus !== false)) {
      focusDistrict(dist, Boolean(isMounted && (!opts || opts.animate !== false)));
    } else if (isMounted) {
      redraw();
    }
    if (isMounted) updateChrome();
    return true;
  }

  function focusDetailPoint(rx, ry, zoom, animate) {
    const det = getActiveDetail();
    const P = getPainterApi();
    if (!det || !P) return;
    const viewW = (canvasEl && canvasEl.clientWidth) || 960;
    const viewH = (canvasEl && canvasEl.clientHeight) || 600;
    const target = P.constrainRegionViewport({ centerX: rx, centerY: ry, zoom: zoom || det.defaultViewport.zoom }, det, viewW, viewH);
    if (!animate || prefersReducedMotion() || !isMounted || !state.detailViewport) {
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      state.detailViewport = target;
      redraw();
      updateChrome();
      return;
    }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    const start = Object.assign({}, state.detailViewport);
    const dx = target.centerX - start.centerX;
    const dy = target.centerY - start.centerY;
    const dz = target.zoom - start.zoom;
    const t0 = performance.now();
    const dur = 300;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.detailViewport = P.constrainRegionViewport({
        centerX: start.centerX + dx * ease,
        centerY: start.centerY + dy * ease,
        zoom: start.zoom + dz * ease
      }, det, viewW, viewH);
      redraw();
      updateReadoutZoom();
      if (p < 1 && isMounted && state.viewLevel === 'detail') animRaf = requestAnimationFrame(step);
      else { animRaf = 0; updateChrome(); }
    };
    animRaf = requestAnimationFrame(step);
  }

  function enterDetail(detailId, opts) {
    const entry = getDetailEntry(detailId);
    if (!entry) return false;
    const det = entry.load();
    if (!det) return false;
    const o = opts || {};
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    if (det.parentIso && state.activeCountryIso !== det.parentIso) {
      state.activeCountryIso = det.parentIso;
      const regEntry = getRegionEntry(det.parentIso);
      const reg = regEntry && regEntry.load();
      if (reg && !state.regionViewport) state.regionViewport = Object.assign({}, reg.defaultViewport);
    }
    state.viewLevel = 'detail';
    state.activeDetailId = det.id;
    state.detailLayer = o.layer === 'underground' ? 'underground' : 'surface';
    state.selectedDetailPinId = '';
    state.selectedDetailUnitId = '';
    state.hoverDetailPinId = '';
    state.hoverDetailUnitId = '';
    state.hoverIso = '';
    state.detailCardOpen = false;
    state.hoverText = '';
    state.hoverPos = null;
    const def = det.defaultViewport || { centerX: 0.5, centerY: 0.5, zoom: 1.2 };
    state.detailViewport = { centerX: def.centerX, centerY: def.centerY, zoom: Math.max(0.9, def.zoom * 0.84) };
    if (isMounted) {
      focusDetailPoint(def.centerX, def.centerY, def.zoom, o.animate !== false);
      updateChrome();
    } else {
      state.detailViewport = Object.assign({}, def);
    }
    return true;
  }

  function exitToCountry(opts) {
    if (state.viewLevel !== 'detail') return false;
    const det = getActiveDetail();
    const iso = (det && det.parentIso) || state.activeCountryIso;
    if (!iso || !getRegionEntry(iso)) return exitToWorld(opts);
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    state.viewLevel = 'country';
    state.activeDetailId = '';
    state.detailCardOpen = false;
    state.selectedDetailPinId = '';
    state.selectedDetailUnitId = '';
    state.hoverDetailPinId = '';
    state.hoverDetailUnitId = '';
    state.hoverIso = '';
    state.hoverText = '';
    state.hoverPos = null;
    if (det && det.parentUnitId) state.selectedUnitId = det.parentUnitId;
    state.regionCardOpen = false;
    const reg = getActiveRegion();
    if (reg && !state.regionViewport) state.regionViewport = Object.assign({}, reg.defaultViewport);
    if (isMounted) {
      redraw();
      updateChrome();
    }
    return true;
  }

  function setDetailLayer(layer) {
    const next = layer === 'underground' ? 'underground' : 'surface';
    if (state.detailLayer === next) return;
    state.detailLayer = next;
    state.selectedDetailPinId = '';
    state.selectedDetailUnitId = '';
    state.detailCardOpen = false;
    state.hoverDetailPinId = '';
    state.hoverDetailUnitId = '';
    state.hoverText = '';
    if (isMounted) {
      redraw();
      updateChrome();
    }
  }

  function selectDetailPin(pinId, opts) {
    const det = getActiveDetail();
    if (!det) return false;
    const pins = state.detailLayer === 'underground' ? (det.undergroundPins || []) : (det.surfacePins || []);
    const pin = pins.find((p) => p.id === pinId);
    if (!pin) return false;
    state.selectedDetailPinId = pin.id;
    state.selectedDetailUnitId = '';
    state.detailCardOpen = true;
    state.sideOpen = true;
    const curZ = (state.detailViewport && state.detailViewport.zoom) || det.defaultViewport.zoom;
    focusDetailPoint(pin.x, pin.y, Math.max(curZ, 2.0), !opts || opts.animate !== false);
    if (isMounted) updateChrome();
    return true;
  }

  function selectDetailUnit(unitId, opts) {
    const det = getActiveDetail();
    if (!det || !det.byId || !det.byId[unitId]) return false;
    const u = det.byId[unitId];
    state.selectedDetailUnitId = u.id;
    state.selectedDetailPinId = '';
    state.detailCardOpen = true;
    state.sideOpen = true;
    const curZ = (state.detailViewport && state.detailViewport.zoom) || det.defaultViewport.zoom;
    if (u.center) {
      focusDetailPoint(u.center[0] / (det.mapW || 1024), u.center[1] / (det.mapH || 1024), Math.max(curZ, 1.75), !opts || opts.animate !== false);
    }
    if (isMounted) updateChrome();
    return true;
  }

  function selectRegionUnit(unitId, opts) {
    const reg = getActiveRegion();
    if (!reg || !reg.byId || !reg.byId[unitId]) return false;
    const u = reg.byId[unitId];
    const o = opts || {};
    if (!u.open) {
      if (currentCtx && currentCtx.showToast) {
        const pin = (reg.pins || []).find((p) => p.regionId === unitId);
        currentCtx.showToast(pin ? (u.name + ' · ' + pin.label) : (u.name + ' 地区图暂未开放'));
      }
      return false;
    }
    if (o.allowDrill && state.selectedUnitId === u.id && state.regionCardOpen && u.meta && u.meta.detailMapId && getDetailEntry(u.meta.detailMapId)) {
      return enterDetail(u.meta.detailMapId, { animate: o.animate !== false });
    }
    state.selectedUnitId = u.id;
    state.regionCardOpen = true;
    state.sideOpen = true;
    const focus = u.meta && u.meta.focus;
    if (focus && typeof reg.lonLatToLocal === 'function') {
      const lp = reg.lonLatToLocal(focus.lon, focus.lat);
      focusRegionPoint(lp.x, lp.y, Math.min(4.2, focus.zoom || 4.0), o.animate !== false);
    } else if (u.center) {
      focusRegionPoint(u.center[0] / (reg.mapW || 1024), u.center[1] / (reg.mapH || 1024), 3.8, o.animate !== false);
    }
    if (isMounted) updateChrome();
    return true;
  }

  function buildTravelCommand(target) {
    if (!target) return '';
    const label = target.label || '';
    if (target.layer === 'underground') {
      if (target.kind === 'base') {
        return '（前往【' + label + '】，经地表接待处完成身份核验后乘「世界树」主升降梯进入地下基地）';
      }
      if (target.kind === 'shadow') {
        return '（前往【' + label + '】，循地表隐蔽暗口潜入地下影都）';
      }
      return '（前往【' + label + '】，探查通往地下的隐蔽出入口）';
    }
    if (target.prefix) {
      return '（前往【' + target.prefix + ' · ' + label + '】）';
    }
    return '（前往【' + label + '】）';
  }

  async function travelToTarget(target) {
    if (!target || state.sendingTravel) return;
    const text = buildTravelCommand(target);
    if (!text) return;
    const showToast = (msg) => { if (currentCtx && currentCtx.showToast) currentCtx.showToast(msg); };
    if (!currentCtx || !currentCtx.bridge || typeof currentCtx.bridge.request !== 'function') {
      showToast('预览模式未连接酒馆 · 指令：' + text);
      return;
    }
    state.sendingTravel = true;
    updateChrome();
    try {
      await currentCtx.bridge.request('host:sendChatMessage', { text, trigger: true });
      showToast('已发送前往指令：' + (target.shortLabel || target.label));
    } catch (err) {
      const msg = (err && err.message) ? String(err.message) : '';
      if (/standalone|timeout|disconnected|not supported|no host/i.test(msg)) {
        showToast('预览模式未连接酒馆 · 已生成：' + text);
      } else {
        showToast('发送前往指令失败：' + (msg || '请检查酒馆连接'));
      }
    } finally {
      state.sendingTravel = false;
      if (isMounted) updateChrome();
    }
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
    const loc = extractVariableLocation(snap);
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
        const z = resolvedPos.district ? Math.min(4.2, Math.max(2.6, resolvedPos.district.camera.zoom)) : 3.2;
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
    if (!D) return false;
    const d = D.getByFlower(flowerId);
    if (!d) return false;
    const o = opts || {};
    if (d.open === false) {
      if (!o.silentToast && currentCtx && currentCtx.showToast) {
        currentCtx.showToast(d.countryCn + '·' + d.name + '区暂未开放');
      }
      return false;
    }
    state.selectedFlower = d.flowerId;
    state.mode = o.autoMode ? 'auto' : 'manual';
    focusDistrict(d, o.animate !== false);
    const payload = publishRegion(currentCtx);
    if (!o.silentToast && currentCtx && currentCtx.showToast && payload) {
      currentCtx.showToast('IP 已切换至 ' + payload.ipLabel);
    }
    if (isMounted) updateChrome();
    return true;
  }

  function redraw(pulseVal) {
    if (!isMounted || !canvasEl) return;
    const P = getPainterApi();
    if (!P) return;
    const now = performance.now();
    lastRedrawTs = now;
    const pVal = pulseVal != null ? pulseVal : ((now % 1800) / 1800);
    if (state.viewLevel === 'detail') {
      const det = getActiveDetail();
      if (det && typeof P.paintDetail === 'function') {
        P.paintDetail(canvasEl, det, {
          viewport: state.detailViewport || det.defaultViewport,
          layer: state.detailLayer,
          selectedUnitId: state.selectedDetailUnitId,
          hoverUnitId: state.hoverDetailUnitId,
          selectedPinId: state.selectedDetailPinId,
          hoverPinId: state.hoverDetailPinId,
          playerPos: state.playerPos,
          playerName: state.playerName,
          pulse: pVal
        });
        return;
      }
    }
    if (state.viewLevel === 'country') {
      const reg = getActiveRegion();
      if (reg && typeof P.paintRegion === 'function') {
        P.paintRegion(canvasEl, reg, {
          viewport: state.regionViewport || reg.defaultViewport,
          selectedUnitId: state.selectedUnitId,
          hoverUnitId: state.hoverUnitId,
          playerPos: state.playerPos,
          playerName: state.playerName,
          pulse: pVal
        });
        return;
      }
    }
    const geo = getGeoData();
    const D = getDistrictsApi();
    if (!geo || !D) return;
    const active = getActiveDistrict();
    const selSet = new Set(D.GARDEN_DISTRICTS.map((x) => x.isoCode));
    P.paint(canvasEl, geo, {
      viewport: state.viewport,
      highlightIso: active ? active.isoCode : 'JPN',
      hoverIso: state.hoverIso,
      selectableSet: selSet,
      districts: D.GARDEN_DISTRICTS,
      mvuIso: state.mvuDetected && state.mvuDetected.district ? state.mvuDetected.district.isoCode : '',
      playerPos: state.playerPos,
      playerName: state.playerName,
      pulse: pVal
    });
  }

  function startPulseLoop() {
    if (pulseRaf || prefersReducedMotion() || !isMounted) return;
    const tick = (now) => {
      if (!isMounted) { pulseRaf = 0; return; }
      if (!dragState && !animRaf && now - lastRedrawTs >= 36) {
        redraw((now % 1800) / 1800);
      }
      pulseRaf = requestAnimationFrame(tick);
    };
    pulseRaf = requestAnimationFrame(tick);
  }

  function stopLoops() {
    if (pulseRaf) { cancelAnimationFrame(pulseRaf); pulseRaf = 0; }
    if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
    if (hoverRaf) { cancelAnimationFrame(hoverRaf); hoverRaf = 0; }
    pendingHover = null;
    dragState = null;
  }

  function updateHoverTip() {
    if (!portalEl || !isMounted) return;
    const tip = portalEl.querySelector('#wm-hover-tip');
    if (!tip) return;
    if (state.hoverText && state.hoverPos) {
      tip.textContent = state.hoverText;
      tip.classList.toggle('is-unlocked', state.hoverUnlocked);
      tip.style.display = 'block';
      const maxW = (canvasEl ? canvasEl.clientWidth : 960) - 210;
      const maxH = (canvasEl ? canvasEl.clientHeight : 600) - 48;
      tip.style.left = Math.min(Math.max(14, state.hoverPos.x + 14), Math.max(14, maxW)) + 'px';
      tip.style.top = Math.min(Math.max(64, state.hoverPos.y - 28), Math.max(64, maxH)) + 'px';
    } else {
      tip.style.display = 'none';
    }
  }

  function updateReadoutZoom() {
    if (!portalEl || !isMounted) return;
    const zEl = portalEl.querySelector('#wm-readout .wm-crumb-zoom');
    if (!zEl) return;
    const det = getActiveDetail();
    const reg = getActiveRegion();
    if (state.viewLevel === 'detail' && det) {
      const dvp = state.detailViewport || det.defaultViewport;
      zEl.textContent = ' · ' + dvp.zoom.toFixed(1) + '×';
    } else if (state.viewLevel === 'country' && reg) {
      const vp = state.regionViewport || reg.defaultViewport;
      zEl.textContent = ' · ' + vp.zoom.toFixed(1) + '×';
    } else {
      zEl.textContent = ' · ' + state.viewport.zoom.toFixed(1) + '×';
    }
  }

  function updateChrome() {
    if (!portalEl || !isMounted) return;
    const D = getDistrictsApi();
    const active = getActiveDistrict();
    const payload = getActivePayload();
    const reg = getActiveRegion();
    const det = getActiveDetail();
    const isDetail = Boolean(state.viewLevel === 'detail' && det);
    const isCountry = Boolean(state.viewLevel === 'country' && reg);
    const isUgTheme = Boolean(isDetail && state.detailLayer === 'underground');
    const isTouristTheme = Boolean(isCountry || (isDetail && !isUgTheme));

    portalEl.classList.toggle('is-tourist', isTouristTheme);
    portalEl.classList.toggle('is-underground', isUgTheme);
    portalEl.setAttribute('data-orientation', detectOrientation());

    const readout = portalEl.querySelector('#wm-readout');
    if (readout) {
      if (isDetail) {
        const dvp = state.detailViewport || det.defaultViewport;
        readout.innerHTML =
          '<button type="button" class="wm-crumb-back" id="wm-back-world">世界地图</button>' +
          '<span class="wm-crumb-sep">›</span>' +
          '<button type="button" class="wm-crumb-back" id="wm-back-country">' + esc(det.countryCn) + '</button>' +
          '<span class="wm-crumb-sep">›</span>' +
          '<span class="wm-crumb-cur">' + esc(det.name) + '<span class="wm-crumb-zoom"> · ' + dvp.zoom.toFixed(1) + '×</span></span>';
        const bw = readout.querySelector('#wm-back-world');
        if (bw) bw.onclick = () => exitToWorld({ animate: true });
        const bc = readout.querySelector('#wm-back-country');
        if (bc) bc.onclick = () => exitToCountry({ animate: true });
      } else if (isCountry) {
        const vp = state.regionViewport || reg.defaultViewport;
        const selUnit = state.selectedUnitId && reg.byId ? reg.byId[state.selectedUnitId] : null;
        readout.innerHTML =
          '<button type="button" class="wm-crumb-back" id="wm-back-world">世界地图</button>' +
          '<span class="wm-crumb-sep">›</span>' +
          '<span class="wm-crumb-cur">' + esc(reg.title) + (selUnit ? (' · ' + esc(selUnit.name)) : '') + '<span class="wm-crumb-zoom"> · ' + vp.zoom.toFixed(1) + '×</span></span>';
        const backBtn = readout.querySelector('#wm-back-world');
        if (backBtn) backBtn.onclick = () => exitToWorld({ animate: true });
      } else if (active) {
        readout.innerHTML =
          '<span class="wm-crumb-cur">世界地图 · ' + esc(active.countryCn) + ' · ' + esc(active.hqName) +
          '<span class="wm-crumb-zoom"> · ' + state.viewport.zoom.toFixed(1) + '×</span></span>';
      }
    }

    const layerSlot = portalEl.querySelector('#wm-layer-slot');
    if (layerSlot) {
      if (isDetail) {
        const isUg = state.detailLayer === 'underground';
        layerSlot.hidden = false;
        layerSlot.innerHTML =
          '<div class="wm-layer-bar">' +
            '<button type="button" class="wm-layer-btn' + (!isUg ? ' is-on' : '') + '" data-wm-layer="surface">地表层</button>' +
            '<button type="button" class="wm-layer-btn is-ug' + (isUg ? ' is-on' : '') + '" data-wm-layer="underground">地下层 · ' + esc(det.undergroundLabel || '地下') + '</button>' +
          '</div>';
        layerSlot.querySelectorAll('[data-wm-layer]').forEach((btn) => {
          btn.onclick = () => setDetailLayer(btn.getAttribute('data-wm-layer'));
        });
      } else {
        layerSlot.hidden = true;
        layerSlot.innerHTML = '';
      }
    }

    const resetBtn = portalEl.querySelector('#wm-reset');
    if (resetBtn) {
      resetBtn.title = isDetail ? (det.name + '全区总览') : (isCountry ? (reg.countryCn + '全境总览') : '全球总览');
    }

    const sideToggle = portalEl.querySelector('#wm-side-toggle');
    if (sideToggle) {
      sideToggle.classList.toggle('is-on', state.sideOpen);
      sideToggle.setAttribute('aria-expanded', String(state.sideOpen));
    }

    const sidePanel = portalEl.querySelector('#wm-side-panel');
    if (sidePanel) {
      sidePanel.classList.toggle('is-collapsed', !state.sideOpen);
      const sideBody = sidePanel.querySelector('#wm-side-body');
      const sideTitle = sidePanel.querySelector('#wm-side-title');
      if (sideBody && sideTitle) {
        if (isDetail) {
          const isUg = state.detailLayer === 'underground';
          const pins = isUg ? (det.undergroundPins || []) : (det.surfacePins || []);
          const selPin = state.detailCardOpen && state.selectedDetailPinId ? pins.find((p) => p.id === state.selectedDetailPinId) : null;
          const selUnit = state.detailCardOpen && !selPin && state.selectedDetailUnitId && det.byId ? det.byId[state.selectedDetailUnitId] : null;
          sideTitle.textContent = det.name + ' · ' + (isUg ? '地下设施' : '地表设施');

          let detailCard = '';
          if (selPin) {
            detailCard =
              '<div class="wm-region-card is-' + esc(selPin.kind || 'city') + '">' +
                '<div class="wm-rc-head">' +
                  '<strong>' + esc(selPin.label) + '</strong>' +
                  '<span class="wm-rc-tag">' + esc(DETAIL_KIND_LABELS[selPin.kind] || '重点据点') + '</span>' +
                  '<button type="button" class="wm-rc-close" id="wm-rc-close" aria-label="收起详情">×</button>' +
                '</div>' +
                (selPin.locationPath ? '<div class="wm-rc-path">' + esc(selPin.locationPath) + '</div>' : '') +
                '<p class="wm-rc-desc">' + esc(selPin.summary || '') + '</p>' +
              '</div>';
          } else if (selUnit) {
            detailCard =
              '<div class="wm-region-card is-' + esc(selUnit.zoneType || 'residential') + '">' +
                '<div class="wm-rc-head">' +
                  '<strong>' + esc(selUnit.name) + '</strong>' +
                  '<span class="wm-rc-tag">' + esc(DETAIL_KIND_LABELS[selUnit.zoneType] || '分区') + '</span>' +
                  '<button type="button" class="wm-rc-close" id="wm-rc-close" aria-label="收起详情">×</button>' +
                '</div>' +
                '<p class="wm-rc-desc">' + esc(selUnit.brief || '') + '</p>' +
              '</div>';
          }

          const listHtml =
            '<div class="wm-side-sec-lbl">' + (isUg ? '地下据点与暗口' : '地表设施与片区') + ' (' + pins.length + ')</div>' +
            '<div class="wm-side-list">' +
              pins.map((p) =>
                '<button type="button" class="wm-list-item is-' + esc(p.kind || 'city') + (state.selectedDetailPinId === p.id ? ' is-on' : '') + '" data-wm-pin="' + esc(p.id) + '">' +
                  '<i class="wm-dot"></i>' +
                  '<span class="wm-li-main"><b>' + esc(p.label) + '</b><small>' + esc(DETAIL_KIND_LABELS[p.kind] || '据点') + '</small></span>' +
                '</button>'
              ).join('') +
            '</div>';

          sideBody.innerHTML = detailCard + listHtml;
          sideBody.querySelectorAll('[data-wm-pin]').forEach((btn) => {
            btn.onclick = () => selectDetailPin(btn.getAttribute('data-wm-pin'), { animate: true });
          });
          const closeCard = sideBody.querySelector('#wm-rc-close');
          if (closeCard) closeCard.onclick = () => { state.detailCardOpen = false; updateChrome(); };
        } else if (isCountry) {
          const openEntries = Object.values(reg.openRegions || {});
          const selMeta = (state.regionCardOpen && state.selectedUnitId && reg.openRegions && reg.openRegions[state.selectedUnitId]) || null;
          const hasDetailMap = Boolean(selMeta && selMeta.detailMapId && getDetailEntry(selMeta.detailMapId));
          sideTitle.textContent = reg.countryCn + ' · 地区导航';

          const cardHtml = selMeta
            ? '<div class="wm-region-card is-' + esc(selMeta.kind || 'city') + '">' +
                '<div class="wm-rc-head">' +
                  '<strong>' + esc(selMeta.name) + '</strong>' +
                  '<span class="wm-rc-tag">' + esc(selMeta.kindLabel || '已开放') + '</span>' +
                  '<button type="button" class="wm-rc-close" id="wm-rc-close" aria-label="收起详情">×</button>' +
                '</div>' +
                '<p class="wm-rc-desc">' + esc(selMeta.summary || '') + '</p>' +
                '<div class="wm-rc-acts">' +
                  '<button type="button" class="wm-rc-btn is-primary" id="wm-rc-detail">' + (hasDetailMap ? '进入详细地图 ›' : '详细图筹备中') + '</button>' +
                '</div>' +
              '</div>'
            : '';

          const listHtml =
            '<div class="wm-side-sec-lbl">已开放地区 (' + openEntries.length + ')</div>' +
            '<div class="wm-side-list">' +
              openEntries.map((item) =>
                '<button type="button" class="wm-list-item is-' + esc(item.kind || 'city') + (state.selectedUnitId === item.id ? ' is-on' : '') + '" data-wm-unit="' + esc(item.id) + '">' +
                  '<i class="wm-dot"></i>' +
                  '<span class="wm-li-main"><b>' + esc(item.name) + '</b><small>' + esc(item.kindLabel || '已开放') + '</small></span>' +
                  '<span class="wm-li-arrow">›</span>' +
                '</button>'
              ).join('') +
            '</div>';

          sideBody.innerHTML = cardHtml + listHtml;
          sideBody.querySelectorAll('[data-wm-unit]').forEach((btn) => {
            btn.onclick = () => selectRegionUnit(btn.getAttribute('data-wm-unit'), { animate: true, allowDrill: true });
          });
          const closeCard = sideBody.querySelector('#wm-rc-close');
          if (closeCard) closeCard.onclick = () => { state.regionCardOpen = false; updateChrome(); };
          const detailBtn = sideBody.querySelector('#wm-rc-detail');
          if (detailBtn) detailBtn.onclick = () => {
            if (selMeta && selMeta.detailMapId && getDetailEntry(selMeta.detailMapId)) {
              enterDetail(selMeta.detailMapId, { animate: true });
            } else if (currentCtx && currentCtx.showToast && selMeta) {
              currentCtx.showToast(selMeta.name + ' 详细地区图筹备中');
            }
          };
        } else {
          sideTitle.textContent = '花园五大花区';
          const mvuIso = state.mvuDetected && state.mvuDetected.district ? state.mvuDetected.district.isoCode : '';
          const locCard = state.playerPos
            ? '<div class="wm-pos-banner">' +
                '<span class="wm-pos-dot"></span>' +
                '<div class="wm-pos-info"><small>当前定位</small><b>' + esc(state.playerPos.raw || state.playerPos.shortLabel) + '</b></div>' +
              '</div>'
            : '';
          const listHtml =
            locCard +
            '<div class="wm-side-sec-lbl">选择花区 / 进入国家地图</div>' +
            '<div class="wm-side-list">' +
              D.GARDEN_DISTRICTS.map((d) => {
                const isOn = Boolean(active && active.flowerId === d.flowerId);
                const isOpen = d.open !== false;
                const hasMap = isOpen && Boolean(getRegionEntry(d.isoCode));
                return '<div class="wm-world-row' + (isOn ? ' is-on' : '') + (!isOpen ? ' is-locked' : '') + '">' +
                  '<button type="button" class="wm-list-item is-world' + (isOn ? ' is-on' : '') + (!isOpen ? ' is-locked' : '') + '" data-wm-wfl="' + esc(d.flowerId) + '"' + (!isOpen ? ' disabled aria-disabled="true"' : '') + '>' +
                    '<span class="wm-li-emoji">' + d.emoji + '</span>' +
                    '<span class="wm-li-main"><b>' + esc(d.countryCn) + ' · ' + esc(d.hqName) + '</b><small>' + esc(d.hqCity) + (d.isoCode === mvuIso ? ' · 当前所在' : '') + '</small></span>' +
                  '</button>' +
                  (hasMap
                    ? '<button type="button" class="wm-world-enter" data-wm-wenter="' + esc(d.isoCode) + '">地区图 ›</button>'
                    : (!isOpen ? '<span class="wm-world-locked">暂未开放</span>' : '')) +
                '</div>';
              }).join('') +
            '</div>';
          sideBody.innerHTML = listHtml;
          sideBody.querySelectorAll('[data-wm-wfl]').forEach((btn) => {
            btn.onclick = () => selectDistrict(btn.getAttribute('data-wm-wfl'), { animate: true });
          });
          sideBody.querySelectorAll('[data-wm-wenter]').forEach((btn) => {
            btn.onclick = () => enterCountry(btn.getAttribute('data-wm-wenter'), { animate: true });
          });
        }
      }
    }

    const ipEl = portalEl.querySelector('#wm-ip-lbl');
    if (ipEl && payload) {
      ipEl.textContent = (state.mode === 'auto' ? '自动定位' : '手动选择') + ' · ' + payload.city;
    }
    const mvuIso = state.mvuDetected && state.mvuDetected.district ? state.mvuDetected.district.isoCode : '';
    portalEl.querySelectorAll('[data-wm-fl]').forEach((btn) => {
      const fl = btn.getAttribute('data-wm-fl');
      btn.classList.toggle('is-active', Boolean(active && active.flowerId === fl));
      btn.setAttribute('aria-pressed', String(active?.flowerId === fl));
      const d = D.getByFlower(fl);
      btn.classList.toggle('is-mvu', Boolean(d && d.isoCode === mvuIso));
    });
    const mvuBtn = portalEl.querySelector('#wm-btn-mvu');
    if (mvuBtn) {
      mvuBtn.classList.toggle('is-on', state.mode === 'auto');
      const srcMap = { mvu: 'MVU变量', 'story-var': '正文变量', qy: '正文地点' };
      const srcStr = srcMap[state.positionSource] || '正文变量';
      mvuBtn.title = state.playerPos
        ? ('蓝色箭头定位 [' + srcStr + ']：' + state.playerPos.raw)
        : '跟随角色卡当前位置（暂未读取到位置）';
    }
    updateHoverTip();
  }

  function bindCanvasEvents() {
    if (!canvasEl) return;
    const P = getPainterApi();
    const D = getDistrictsApi();

    const getLocalPos = (e) => {
      const rect = canvasEl.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / (rect.width || 1)) * (canvasEl.clientWidth || 960);
      const sy = ((e.clientY - rect.top) / (rect.height || 1)) * (canvasEl.clientHeight || 600);
      return { sx, sy };
    };

    canvasEl.onpointerdown = (e) => {
      if (e.button !== 0) return;
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      const { sx, sy } = getLocalPos(e);
      const det = getActiveDetail();
      const reg = getActiveRegion();
      const mode = (state.viewLevel === 'detail' && det) ? 'detail' : ((state.viewLevel === 'country' && reg) ? 'country' : 'world');
      const curVp = mode === 'detail'
        ? Object.assign({}, state.detailViewport || det.defaultViewport)
        : (mode === 'country' ? Object.assign({}, state.regionViewport || reg.defaultViewport) : Object.assign({}, state.viewport));
      dragState = { startX: sx, startY: sy, vp: curVp, mode, moved: false, pid: e.pointerId };
      try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
    };

    const processHover = () => {
      hoverRaf = 0;
      if (!pendingHover || !canvasEl || !isMounted || dragState) return;
      const { sx, sy } = pendingHover;
      pendingHover = null;
      const viewW = canvasEl.clientWidth || 960;
      const viewH = canvasEl.clientHeight || 600;
      const det = getActiveDetail();
      const reg = getActiveRegion();

      if (state.viewLevel === 'detail' && det) {
        const dvp = state.detailViewport || det.defaultViewport;
        const rpt = P.screenToRegion(sx, sy, dvp, det, viewW, viewH);
        const hit = P.hitTestDetail(det, rpt.x, rpt.y, { vp: dvp, viewW, viewH, layer: state.detailLayer });
        const nextPinId = (hit && hit.kind === 'pin') ? hit.pin.id : '';
        const nextUnitId = (hit && hit.kind === 'unit') ? hit.unit.id : '';
        const changed = state.hoverDetailPinId !== nextPinId || state.hoverDetailUnitId !== nextUnitId;
        state.hoverDetailPinId = nextPinId;
        state.hoverDetailUnitId = nextUnitId;
        if (hit && hit.kind === 'pin') {
          state.hoverUnlocked = true;
          state.hoverText = hit.pin.label + ' · ' + (DETAIL_KIND_LABELS[hit.pin.kind] || '重点据点');
          state.hoverPos = { x: sx, y: sy };
          canvasEl.style.cursor = 'pointer';
        } else if (hit && hit.kind === 'unit') {
          state.hoverUnlocked = false;
          state.hoverText = hit.unit.name + ' · ' + (DETAIL_KIND_LABELS[hit.unit.zoneType] || '分区');
          state.hoverPos = { x: sx, y: sy };
          canvasEl.style.cursor = 'pointer';
        } else {
          state.hoverText = '';
          state.hoverPos = null;
          canvasEl.style.cursor = 'grab';
        }
        if (changed) redraw();
        updateHoverTip();
        return;
      }

      if (state.viewLevel === 'country' && reg) {
        const rvp = state.regionViewport || reg.defaultViewport;
        const rpt = P.screenToRegion(sx, sy, rvp, reg, viewW, viewH);
        const hitU = P.hitTestRegion(reg, rpt.x, rpt.y, { vp: rvp, viewW, viewH });
        const nextHoverId = hitU ? hitU.id : '';
        const hoverChanged = state.hoverUnitId !== nextHoverId;
        state.hoverUnitId = nextHoverId;
        if (hitU) {
          state.hoverUnlocked = Boolean(hitU.open);
          if (hitU.open && hitU.meta) {
            state.hoverText = hitU.name + ' · ' + hitU.meta.kindLabel + '（点击查看）';
          } else {
            const pin = (reg.pins || []).find((p) => p.regionId === hitU.id);
            state.hoverText = pin ? (hitU.name + ' · ' + pin.label) : (hitU.name + '（暂未开放）');
          }
          state.hoverPos = { x: sx, y: sy };
          canvasEl.style.cursor = hitU.open ? 'pointer' : 'grab';
        } else {
          state.hoverText = '';
          state.hoverPos = null;
          canvasEl.style.cursor = 'grab';
        }
        if (hoverChanged) redraw();
        updateHoverTip();
        return;
      }

      const geo = getGeoData();
      const wpt = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
      const hit = typeof P.hitTestGardenCountry === 'function'
        ? P.hitTestGardenCountry(geo, wpt.x, wpt.y, D.GARDEN_DISTRICTS, { vp: state.viewport, viewW, viewH })
        : P.hitTestCountry(geo, wpt.x, wpt.y);
      const dist = hit ? D.getByIso(hit.id) : null;
      const nextIso = dist ? dist.isoCode : '';
      const isoChanged = state.hoverIso !== nextIso;
      state.hoverIso = nextIso;
      if (dist) {
        const isOpen = dist.open !== false;
        const hasCountryMap = isOpen && Boolean(getRegionEntry(dist.isoCode));
        const active = getActiveDistrict();
        state.hoverUnlocked = isOpen;
        if (!isOpen) {
          state.hoverText = dist.emoji + ' ' + dist.countryCn + ' · ' + dist.hqName + '（暂未开放）';
          canvasEl.style.cursor = 'grab';
        } else if (hasCountryMap) {
          const isCur = Boolean(active && active.isoCode === dist.isoCode);
          state.hoverText = dist.emoji + ' ' + dist.countryCn + ' · ' + dist.hqName + (isCur ? '（点击进入国家图）' : '（点击选中 · 再次进入国家图）');
          canvasEl.style.cursor = 'pointer';
        } else {
          state.hoverText = dist.emoji + ' ' + dist.countryCn + ' · ' + dist.hqName + '（可选花区）';
          canvasEl.style.cursor = 'pointer';
        }
        state.hoverPos = { x: sx, y: sy };
      } else {
        state.hoverText = '';
        state.hoverPos = null;
        canvasEl.style.cursor = 'grab';
      }
      if (isoChanged) redraw();
      updateHoverTip();
    };

    canvasEl.onpointermove = (e) => {
      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 960;
      const viewH = canvasEl.clientHeight || 600;
      const det = getActiveDetail();
      const reg = getActiveRegion();
      if (dragState) {
        const dx = sx - dragState.startX;
        const dy = sy - dragState.startY;
        if (!dragState.moved && Math.abs(dx) + Math.abs(dy) <= 3) return;
        dragState.moved = true;
        if (hoverRaf) { cancelAnimationFrame(hoverRaf); hoverRaf = 0; }
        pendingHover = null;
        if (dragState.mode === 'detail' && det) {
          const base = Math.min(viewW, viewH);
          const aspect = (det.mapH || 1024) / (det.mapW || 1024);
          state.detailViewport = P.constrainRegionViewport({
            centerX: dragState.vp.centerX - dx / (base * dragState.vp.zoom),
            centerY: dragState.vp.centerY - dy / (base * aspect * dragState.vp.zoom),
            zoom: dragState.vp.zoom
          }, det, viewW, viewH);
        } else if (dragState.mode === 'country' && reg) {
          const base = Math.min(viewW, viewH);
          const aspect = (reg.mapH || 1024) / (reg.mapW || 1024);
          state.regionViewport = P.constrainRegionViewport({
            centerX: dragState.vp.centerX - dx / (base * dragState.vp.zoom),
            centerY: dragState.vp.centerY - dy / (base * aspect * dragState.vp.zoom),
            zoom: dragState.vp.zoom
          }, reg, viewW, viewH);
        } else {
          const unitW = viewW * dragState.vp.zoom;
          const unitH = (viewW * 0.5) * dragState.vp.zoom;
          state.viewport = P.constrainViewport({
            centerX: dragState.vp.centerX - dx / unitW,
            centerY: dragState.vp.centerY - dy / unitH,
            zoom: dragState.vp.zoom
          }, viewW, viewH);
        }
        state.hoverText = '';
        state.hoverPos = null;
        state.hoverIso = '';
        state.hoverUnitId = '';
        state.hoverDetailPinId = '';
        state.hoverDetailUnitId = '';
        redraw();
        updateHoverTip();
        updateReadoutZoom();
        return;
      }

      pendingHover = { sx, sy };
      if (!hoverRaf) {
        if (typeof requestAnimationFrame === 'function') {
          hoverRaf = requestAnimationFrame(processHover);
        } else {
          processHover();
        }
      }
    };

    const finishPointer = (e, cancelled) => {
      if (!dragState) return;
      const cur = dragState;
      dragState = null;
      try { canvasEl.releasePointerCapture(cur.pid); } catch (_) {}
      if (cancelled || cur.moved) return;

      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 960;
      const viewH = canvasEl.clientHeight || 600;

      if (state.viewLevel === 'detail') {
        const det = getActiveDetail();
        if (!det) return;
        const dvp = state.detailViewport || det.defaultViewport;
        const rpt = P.screenToRegion(sx, sy, dvp, det, viewW, viewH);
        const hit = P.hitTestDetail(det, rpt.x, rpt.y, { vp: dvp, viewW, viewH, layer: state.detailLayer });
        if (!hit) {
          if (state.detailCardOpen) { state.detailCardOpen = false; updateChrome(); }
          return;
        }
        if (hit.kind === 'pin') selectDetailPin(hit.pin.id, { animate: true });
        else if (hit.kind === 'unit') selectDetailUnit(hit.unit.id, { animate: true });
        return;
      }

      if (state.viewLevel === 'country') {
        const reg = getActiveRegion();
        if (!reg) return;
        const rvp = state.regionViewport || reg.defaultViewport;
        const rpt = P.screenToRegion(sx, sy, rvp, reg, viewW, viewH);
        const hitU = P.hitTestRegion(reg, rpt.x, rpt.y, { vp: rvp, viewW, viewH });
        if (!hitU) {
          if (state.regionCardOpen) { state.regionCardOpen = false; updateChrome(); }
          return;
        }
        selectRegionUnit(hitU.id, { animate: true, allowDrill: true });
        return;
      }

      const geo = getGeoData();
      const wpt = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
      const hit = typeof P.hitTestGardenCountry === 'function'
        ? P.hitTestGardenCountry(geo, wpt.x, wpt.y, D.GARDEN_DISTRICTS, { vp: state.viewport, viewW, viewH })
        : P.hitTestCountry(geo, wpt.x, wpt.y);
      if (!hit) return;
      const dist = D.getByIso(hit.id);
      if (dist) {
        const active = getActiveDistrict();
        const isAlreadySelected = Boolean(active && active.isoCode === dist.isoCode);
        if (isAlreadySelected && getRegionEntry(dist.isoCode)) {
          enterCountry(dist.isoCode, { animate: true });
        } else {
          selectDistrict(dist.flowerId, { animate: true });
        }
      }
    };

    canvasEl.onpointerup = (e) => finishPointer(e, false);
    canvasEl.onpointercancel = (e) => finishPointer(e, true);
    canvasEl.onpointerleave = () => {
      if (hoverRaf) { cancelAnimationFrame(hoverRaf); hoverRaf = 0; }
      pendingHover = null;
      if (!dragState) {
        state.hoverText = '';
        state.hoverPos = null;
        if (state.hoverIso || state.hoverUnitId || state.hoverDetailPinId || state.hoverDetailUnitId) {
          state.hoverIso = '';
          state.hoverUnitId = '';
          state.hoverDetailPinId = '';
          state.hoverDetailUnitId = '';
          redraw();
        }
        updateHoverTip();
      }
    };

    canvasEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      const { sx, sy } = getLocalPos(e);
      const viewW = canvasEl.clientWidth || 960;
      const viewH = canvasEl.clientHeight || 600;
      const delta = e.deltaY > 0 ? -1.4 : 1.4;
      const det = getActiveDetail();
      const reg = getActiveRegion();
      if (state.viewLevel === 'detail' && det) {
        const curVp = state.detailViewport || det.defaultViewport;
        const anchor = P.screenToRegion(sx, sy, curVp, det, viewW, viewH);
        const nextZoom = Math.max(det.minZoom || 0.9, Math.min(det.maxZoom || 8.0, curVp.zoom * Math.pow(1.12, delta)));
        const base = Math.min(viewW, viewH);
        const aspect = (det.mapH || 1024) / (det.mapW || 1024);
        state.detailViewport = P.constrainRegionViewport({
          centerX: anchor.x - (sx - viewW * 0.5) / (base * nextZoom),
          centerY: anchor.y - (sy - viewH * 0.5) / (base * aspect * nextZoom),
          zoom: nextZoom
        }, det, viewW, viewH);
      } else if (state.viewLevel === 'country' && reg) {
        const curVp = state.regionViewport || reg.defaultViewport;
        const anchor = P.screenToRegion(sx, sy, curVp, reg, viewW, viewH);
        const minZ = reg.minZoom || 0.9;
        const maxZ = reg.maxZoom || 12.0;
        const nextZoom = Math.max(minZ, Math.min(maxZ, curVp.zoom * Math.pow(1.12, delta)));
        const base = Math.min(viewW, viewH);
        const aspect = (reg.mapH || 1024) / (reg.mapW || 1024);
        state.regionViewport = P.constrainRegionViewport({
          centerX: anchor.x - (sx - viewW * 0.5) / (base * nextZoom),
          centerY: anchor.y - (sy - viewH * 0.5) / (base * aspect * nextZoom),
          zoom: nextZoom
        }, reg, viewW, viewH);
      } else {
        const anchor = P.screenToWorld(sx, sy, state.viewport, viewW, viewH);
        const nextZoom = Math.max(P.MIN_ZOOM, Math.min(P.MAX_ZOOM, state.viewport.zoom * Math.pow(1.12, delta)));
        const unitW = viewW * nextZoom;
        const unitH = (viewW * 0.5) * nextZoom;
        state.viewport = P.constrainViewport({
          centerX: anchor.x - (sx - viewW * 0.5) / unitW,
          centerY: anchor.y - (sy - viewH * 0.5) / unitH,
          zoom: nextZoom
        }, viewW, viewH);
      }
      redraw();
      updateReadoutZoom();
    }, { passive: false });
  }

  function onResize() {
    if (!isMounted || !portalEl) return;
    portalEl.setAttribute('data-orientation', detectOrientation());
    redraw();
  }

  function onKeyDown(e) {
    if (!isMounted || !portalEl || e.key !== 'Escape') return;
    const picker = portalEl.querySelector('#wm-picker');
    if (picker && !picker.hidden) {
      e.stopPropagation();
      picker.hidden = true;
      const toggle = portalEl.querySelector('#wm-ip-toggle');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      return;
    }
    closePortal();
  }

  function closePortal() {
    if (closeTimer) return;
    setHudAppFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (currentCtx && currentCtx.openSection) currentCtx.openSection('home');
        else teardown(currentCtx);
      }, 220);
    } else if (currentCtx && currentCtx.openSection) {
      currentCtx.openSection('home');
    } else {
      teardown(currentCtx);
    }
  }

  function teardown(ctx) {
    isMounted = false;
    stopLoops();
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('keydown', onKeyDown);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
    canvasEl = null;
    setHudAppFocus(false);
    const dial = typeof document !== 'undefined' ? document.getElementById('ef-core-dial') : null;
    if (dial) {
      dial.classList.remove('is-map-mode', 'is-gt-expanded', 'is-map-tourist', 'is-map-underground');
    }
    const c = ctx || currentCtx;
    if (c && c.setParallaxLocked) c.setParallaxLocked(false);
  }

  async function render(bodyEl, ctx) {
    currentCtx = ctx;
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }

    await loadChatState(ctx);
    applyEntryVariableDetection(ctx, true);
    if (ctx && ctx.bridge && typeof ctx.bridge.request === 'function') {
      const entryModeBefore = state.mode;
      ctx.bridge.request('mvu:getStatus', {}).then((stRes) => {
        if (!stRes || !isMounted) return;
        if (ctx.snapshot) ctx.snapshot.mvuStatus = stRes;
        if (state.mode === entryModeBefore || state.mode === 'auto') {
          applyEntryVariableDetection(ctx, false);
        }
      }).catch(() => {});
    }
    const D = getDistrictsApi();
    const host = (typeof document !== 'undefined' && document.body) ? document.body : bodyEl;
    if (!host) return;

    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    const old = typeof document !== 'undefined' ? document.getElementById('wm-app-portal') : null;
    if (old && old.parentNode) old.parentNode.removeChild(old);

    portalEl = document.createElement('div');
    portalEl.id = 'wm-app-portal';
    portalEl.className = 'wm-portal is-entering';
    portalEl.setAttribute('data-orientation', detectOrientation());
    state.sideOpen = detectOrientation() === 'landscape';

    portalEl.innerHTML = [
      '<div class="wm-stage">',
      '<canvas class="wm-canvas" id="wm-canvas"></canvas>',
      '<div class="wm-vignette" aria-hidden="true"></div>',
      '<div class="wm-crosshair" aria-hidden="true"></div>',
      '<header class="wm-topbar">',
      '  <div class="wm-tb-left">',
      '    <button type="button" class="wm-tb-btn is-exit" id="wm-exit-btn">← 返回</button>',
      '    <div class="wm-readout" id="wm-readout">世界地图</div>',
      '  </div>',
      '  <div class="wm-tb-center" id="wm-layer-slot" hidden></div>',
      '  <div class="wm-tb-right">',
      '    <button type="button" class="wm-tb-btn" id="wm-ip-toggle" aria-expanded="false" aria-controls="wm-picker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg><span>IP切换</span></button>',
      '    <button type="button" class="wm-tb-btn" id="wm-side-toggle" aria-expanded="true" aria-controls="wm-side-panel">清单</button>',
      '  </div>',
      '</header>',
      '<div class="wm-hover-tip" id="wm-hover-tip" style="display:none"></div>',
      '<div class="wm-zoom-col">',
      '  <button type="button" class="wm-ctrl-btn" id="wm-zoom-in" title="放大">＋</button>',
      '  <button type="button" class="wm-ctrl-btn" id="wm-zoom-out" title="缩小">－</button>',
      '  <button type="button" class="wm-ctrl-btn" id="wm-reset" title="总览">↺</button>',
      '  <button type="button" class="wm-ctrl-btn" id="wm-btn-mvu" title="定位当前位置">📍</button>',
      '</div>',
      '<aside class="wm-side-panel" id="wm-side-panel">',
      '  <div class="wm-side-head">',
      '    <strong id="wm-side-title">花园五大花区</strong>',
      '    <button type="button" class="wm-side-collapse" id="wm-side-close" aria-label="收起侧栏">✕</button>',
      '  </div>',
      '  <div class="wm-side-body" id="wm-side-body"></div>',
      '</aside>',
      '<div id="wm-picker" hidden>',
      '  <section role="dialog" aria-label="IP切换" class="wm-ip-card">',
      '    <div class="wm-ip-heading"><strong>IP切换</strong><span id="wm-ip-lbl"></span><button type="button" id="wm-ip-close" aria-label="关闭">×</button></div>',
      D.GARDEN_DISTRICTS.map((d) => {
        const isOpen = d.open !== false;
        return '<div class="wm-dist-row">' +
          '<button type="button" class="wm-dist-chip' + (!isOpen ? ' is-locked' : '') + '" data-wm-fl="' + d.flowerId + '"' + (!isOpen ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span>' + d.emoji + '</span><b>' + esc(d.countryCn) + ' · ' + esc(d.name) + '</b>' +
          (isOpen ? ('<small>' + d.isoCode + '</small><i></i>') : '<small class="wm-ip-locked-tag">暂未开放</small>') +
          '</button>' +
        '</div>';
      }).join(''),
      '  </section>',
      '</div>',
      '</div>'
    ].join('');

    host.appendChild(portalEl);
    isMounted = true;
    setHudAppFocus(true);
    if (ctx && ctx.setParallaxLocked) ctx.setParallaxLocked(true);

    enterTimer = setTimeout(() => {
      enterTimer = null;
      if (portalEl) portalEl.classList.remove('is-entering');
    }, 320);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', onResize, { passive: true });
      window.addEventListener('orientationchange', onResize, { passive: true });
      window.addEventListener('keydown', onKeyDown);
    }

    canvasEl = portalEl.querySelector('#wm-canvas');
    bindCanvasEvents();

    const P = getPainterApi();
    portalEl.querySelector('#wm-exit-btn').onclick = () => closePortal();
    portalEl.querySelector('#wm-side-toggle').onclick = () => {
      state.sideOpen = !state.sideOpen;
      updateChrome();
    };
    portalEl.querySelector('#wm-side-close').onclick = () => {
      state.sideOpen = false;
      updateChrome();
    };
    portalEl.querySelector('#wm-zoom-in').onclick = () => {
      const det = getActiveDetail();
      const reg = getActiveRegion();
      const vw = canvasEl.clientWidth || 960;
      const vh = canvasEl.clientHeight || 600;
      if (state.viewLevel === 'detail' && det) {
        const cur = state.detailViewport || det.defaultViewport;
        state.detailViewport = P.constrainRegionViewport(Object.assign({}, cur, { zoom: cur.zoom * 1.4 }), det, vw, vh);
      } else if (state.viewLevel === 'country' && reg) {
        const cur = state.regionViewport || reg.defaultViewport;
        state.regionViewport = P.constrainRegionViewport(Object.assign({}, cur, { zoom: cur.zoom * 1.4 }), reg, vw, vh);
      } else {
        state.viewport = P.constrainViewport(Object.assign({}, state.viewport, { zoom: state.viewport.zoom * 1.4 }), vw, vh);
      }
      redraw();
      updateReadoutZoom();
    };
    portalEl.querySelector('#wm-zoom-out').onclick = () => {
      const det = getActiveDetail();
      const reg = getActiveRegion();
      const vw = canvasEl.clientWidth || 960;
      const vh = canvasEl.clientHeight || 600;
      if (state.viewLevel === 'detail' && det) {
        const cur = state.detailViewport || det.defaultViewport;
        state.detailViewport = P.constrainRegionViewport(Object.assign({}, cur, { zoom: cur.zoom / 1.4 }), det, vw, vh);
      } else if (state.viewLevel === 'country' && reg) {
        const cur = state.regionViewport || reg.defaultViewport;
        state.regionViewport = P.constrainRegionViewport(Object.assign({}, cur, { zoom: cur.zoom / 1.4 }), reg, vw, vh);
      } else {
        state.viewport = P.constrainViewport(Object.assign({}, state.viewport, { zoom: state.viewport.zoom / 1.4 }), vw, vh);
      }
      redraw();
      updateReadoutZoom();
    };
    portalEl.querySelector('#wm-reset').onclick = () => {
      const det = getActiveDetail();
      const reg = getActiveRegion();
      const vw = canvasEl.clientWidth || 960;
      const vh = canvasEl.clientHeight || 600;
      if (state.viewLevel === 'detail' && det) {
        state.selectedDetailPinId = '';
        state.selectedDetailUnitId = '';
        state.detailCardOpen = false;
        focusDetailPoint(det.defaultViewport.centerX, det.defaultViewport.centerY, det.defaultViewport.zoom, true);
      } else if (state.viewLevel === 'country' && reg) {
        state.selectedUnitId = '';
        state.regionCardOpen = false;
        focusRegionPoint(reg.defaultViewport.centerX, reg.defaultViewport.centerY, reg.defaultViewport.zoom, true);
      } else {
        state.viewport = P.constrainViewport({ centerX: 0.56, centerY: 0.34, zoom: 1.25 }, vw, vh);
        redraw();
      }
      updateChrome();
    };
    portalEl.querySelector('#wm-btn-mvu').onclick = () => {
      state.mode = 'auto';
      const det = getActiveDetail();
      const reg = getActiveRegion();
      if (state.playerPos) {
        if (state.playerPos.district) state.selectedFlower = state.playerPos.district.flowerId;
        publishRegion(ctx);
        if (state.viewLevel === 'detail' && det) {
          if (state.playerPos.isoCode === det.parentIso && typeof det.lonLatToLocal === 'function') {
            const lp = det.lonLatToLocal(state.playerPos.lon, state.playerPos.lat);
            if (lp.x >= 0 && lp.x <= 1 && lp.y >= 0 && lp.y <= 1) {
              focusDetailPoint(lp.x, lp.y, 2.2, true);
              updateChrome();
              if (ctx && ctx.showToast) ctx.showToast('已定位当前位置：' + state.playerPos.shortLabel);
              return;
            }
          }
          exitToWorld({ animate: false, refocus: false });
        } else if (state.viewLevel === 'country' && reg) {
          if (state.playerPos.isoCode === reg.isoCode && typeof reg.lonLatToLocal === 'function') {
            const lp = reg.lonLatToLocal(state.playerPos.lon, state.playerPos.lat);
            const hitUnit = typeof reg.detectUnitFromLocation === 'function' ? reg.detectUnitFromLocation(state.playerPos.raw) : '';
            if (hitUnit) state.selectedUnitId = hitUnit;
            focusRegionPoint(lp.x, lp.y, 4.0, true);
            updateChrome();
            if (ctx && ctx.showToast) ctx.showToast('已定位当前位置：' + state.playerPos.shortLabel);
            return;
          }
          exitToWorld({ animate: false, refocus: false });
        }
        const z = state.playerPos.district ? Math.min(4.2, Math.max(2.8, state.playerPos.district.camera.zoom)) : 3.4;
        focusWorldPoint(state.playerPos.x, state.playerPos.y, z, true);
        updateChrome();
        if (ctx && ctx.showToast) ctx.showToast('已定位角色位置：' + state.playerPos.shortLabel);
      } else {
        publishRegion(ctx);
        if (state.viewLevel === 'country' && reg) {
          focusRegionPoint(reg.defaultViewport.centerX, reg.defaultViewport.centerY, reg.defaultViewport.zoom, true);
        } else {
          focusDistrict(getActiveDistrict(), true);
        }
        updateChrome();
        if (ctx && ctx.showToast) ctx.showToast('暂未在正文/变量中读取到角色位置');
      }
    };

    const toggle = portalEl.querySelector('#wm-ip-toggle');
    const picker = portalEl.querySelector('#wm-picker');
    function setPicker(open) {
      picker.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        const focusEl = picker.querySelector('.is-active') || picker.querySelector('button');
        if (focusEl && focusEl.focus) focusEl.focus({ preventScroll: true });
      } else if (toggle && toggle.focus) {
        toggle.focus({ preventScroll: true });
      }
    }
    toggle.onclick = () => setPicker(picker.hidden);
    portalEl.querySelector('#wm-ip-close').onclick = () => setPicker(false);
    picker.onclick = (e) => { if (e.target === picker) setPicker(false); };
    portalEl.querySelectorAll('[data-wm-fl]').forEach((btn) => {
      btn.onclick = () => {
        if (btn.disabled || btn.classList.contains('is-locked')) return;
        if (state.viewLevel !== 'world') exitToWorld({ animate: false, refocus: false });
        if (selectDistrict(btn.getAttribute('data-wm-fl'), { animate: true })) {
          setPicker(false);
        }
      };
    });

    updateChrome();
    redraw();
    startPulseLoop();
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
    selectDistrict,
    enterCountry,
    exitToWorld,
    selectRegionUnit,
    enterDetail,
    exitToCountry,
    setDetailLayer,
    selectDetailPin,
    selectDetailUnit,
    travelToTarget
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'world-map',
      name: '世界地图',
      routePrefix: 'wm:',
      wedgeSlot: 'left',
      wheel: { id: 'wm:open', name: '世界地图\nWorldMap', icon: 'worldMap', order: 20 },
      supportsExpand: false,
      getMeta() { return { kicker: 'GHUD / MAP', title: 'WORLD MAP', code: 'MAP-01' }; },
      async init(ctx) {
        currentCtx = ctx;
        await loadChatState(ctx);
      },
      render(bodyEl, ctx) { return render(bodyEl, ctx); },
      onLeave(ctx) { teardown(ctx); },
      onEvent(ev, payload, ctx) { onEvent(ev, payload, ctx); },
      destroy() { teardown(currentCtx); }
    });
  }
})();
