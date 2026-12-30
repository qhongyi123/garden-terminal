(function () {
  'use strict';

  const WORLD_W = 1024;
  const WORLD_H = 512;
  const ATLAS_W = 2048;
  const ATLAS_H = 1024;
  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 14.0;
  const MAX_DPR = 1.5;

  // L2 & L3 Refined Style D (日系扁平观光风 · 清晰界线版)
  // L1 World Map stays in the classic dark tactical terminal aesthetic (EndfieldHUD style)
  const PALETTE = {
    sea0: '#c3ecfc',
    sea1: '#9ad5f2',
    coastHalo: 'rgba(255, 255, 255, 0.54)',
    coastShadow: 'rgba(28, 114, 154, 0.16)',
    landTones: ['#eff7e3', '#e5f2d6', '#f4f9ea'],
    landBorder: '#8bb598',
    landHoverFill: '#d7f0c9',
    landHoverStroke: '#5ba278',
    cityFill: '#ff7698',
    cityActiveFill: '#ff5782',
    cityStroke: '#ffffff',
    townFill: '#ffb836',
    townActiveFill: '#ffa014',
    townStroke: '#ffffff',
    routeUnder: 'rgba(255, 255, 255, 0.88)',
    routeStroke: '#389ecd',
    waterOuter: 'rgba(255, 255, 255, 0.65)',
    waterInner: '#6cc3eb',
    pinCity: '#ff5b86',
    pinTown: '#f59e0b',
    pinBranch: '#6b9eb3',
    pillBg: 'rgba(255, 255, 255, 0.95)',
    pillBorder: 'rgba(56, 152, 196, 0.34)',
    pillActiveBorder: '#ff6d94',
    pillTownBorder: '#f59e0b',
    pillText: '#173e52',
    pillCityText: '#be185d',
    pillTownText: '#b45309',
    pillMutedText: '#587b8c',
    // L3 Underground soft night-indigo palette
    ugSea0: '#1c223c',
    ugSea1: '#101428',
    ugLandFill: 'rgba(42, 56, 94, 0.44)',
    ugLandHover: 'rgba(58, 78, 126, 0.56)',
    ugLandSel: 'rgba(68, 96, 152, 0.62)',
    ugLandStroke: 'rgba(130, 164, 224, 0.34)',
    ugLandSelStroke: '#7dd3fc',
    ugRouteGlow: 'rgba(192, 132, 252, 0.24)',
    ugRouteStroke: '#c084fc',
    ugPillBg: 'rgba(18, 24, 46, 0.90)'
  };

  const DETAIL_ZONE_STYLE = {
    core: { fill: '#ffd7e2', hover: '#ffbdd0', sel: '#ff7698', stroke: '#df8aa2' },
    township: { fill: '#ffe7b3', hover: '#ffd47d', sel: '#ffb836', stroke: '#d8a64c' },
    agri: { fill: '#d2f1c2', hover: '#b7e79f', sel: '#68c85a', stroke: '#7eb777' },
    residential: { fill: '#edf6e1', hover: '#d5efc7', sel: '#72c58e', stroke: '#8cb598' },
    industry: { fill: '#d6eff9', hover: '#b8e3f4', sel: '#4bb2dc', stroke: '#76adc6' },
    legacy: { fill: '#ffdcd5', hover: '#ffc0b5', sel: '#f16c60', stroke: '#d8887f' }
  };

  const DETAIL_PIN_COLORS = {
    garden: '#ff5b86',
    base: '#34d399',
    school: '#22a6df',
    gov: '#5b8def',
    city: '#ff5b86',
    township: '#f59e0b',
    agri: '#3db854',
    industry: '#2aa4c8',
    transit: '#0ea5e9',
    legacy: '#ef5350',
    shadow: '#b37cf7',
    tunnel: '#fb923c'
  };

  // Pre-baked L1 world textures:
  // 1) worldAtlasCanvas (2048x1024): baked ONCE at startup (ocean + grid + simplified continents + hatch)
  // 2) worldStateCanvas (2048x1024): updated ONLY when (highlightIso, hoverIso, accent) changes
  // -> Dragging, zooming, camera flight, and pulse on L1 draw ZERO polygons per frame (pure 1-2 drawImage GPU blits!)
  let worldAtlasCanvas = null;
  let worldAtlasReady = false;
  let worldStateCanvas = null;
  let worldStateCtx = null;
  let lastWorldStateKey = '';
  // Simplified Path2D cache strictly for the 5 Garden Flower Countries on L1
  const gardenVectorCache = new Map();

  // Smooth Path2D caches for L2 & L3
  const regionPathCache = new Map();
  const detailPathCache = new Map();

  // Offscreen static base-layer cache (for zero-cost idle pulse ticks across all levels)
  let baseCanvas = null;
  let baseCtx = null;
  let lastBaseKey = '';

  function getBaseCanvas(pxW, pxH) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    if (!baseCanvas) {
      baseCanvas = document.createElement('canvas');
      baseCtx = baseCanvas.getContext ? baseCanvas.getContext('2d') : null;
    }
    if (!baseCtx) return null;
    if (baseCanvas.width !== pxW || baseCanvas.height !== pxH) {
      baseCanvas.width = pxW;
      baseCanvas.height = pxH;
      lastBaseKey = '';
    }
    return { canvas: baseCanvas, ctx: baseCtx };
  }

  function wrapX(x) {
    let v = Number(x);
    if (!Number.isFinite(v)) return 0.5;
    v = v - Math.floor(v);
    return v < 0 ? v + 1 : v;
  }

  function constrainViewport(vp, viewW, viewH) {
    const w = Math.max(120, Number(viewW) || 536);
    const h = Math.max(120, Number(viewH) || w);
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(vp && vp.zoom) || 2.8));
    const worldScreenH = (w * 0.5) * zoom;
    const halfH = Math.min(0.5, (h * 0.5) / worldScreenH);
    const cy = Math.max(halfH, Math.min(1 - halfH, Number(vp && vp.centerY != null ? vp.centerY : 0.32)));
    return { centerX: wrapX(vp && vp.centerX != null ? vp.centerX : 0.88), centerY: cy, zoom };
  }

  function screenToWorld(sx, sy, vp, viewW, viewH) {
    const unitW = viewW * vp.zoom;
    const unitH = (viewW * 0.5) * vp.zoom;
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    return {
      x: wrapX(vp.centerX + (sx - cx) / unitW),
      y: vp.centerY + (sy - cy) / unitH
    };
  }

  function worldToScreen(wx, wy, vp, viewW, viewH) {
    const unitW = viewW * vp.zoom;
    const unitH = (viewW * 0.5) * vp.zoom;
    let dx = wx - vp.centerX;
    dx -= Math.round(dx);
    return {
      x: viewW * 0.5 + dx * unitW,
      y: viewH * 0.5 + (wy - vp.centerY) * unitH
    };
  }

  function parseAccentRgb() {
    try {
      if (typeof getComputedStyle === 'function' && typeof document !== 'undefined' && document.documentElement) {
        const raw = getComputedStyle(document.documentElement).getPropertyValue('--ef-accent').trim();
        const hex = raw.match(/^#([0-9a-f]{6})$/i);
        if (hex) {
          const n = parseInt(hex[1], 16);
          return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
        }
        const rgb = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
      }
    } catch (_) {}
    return [16 / 255, 224 / 255, 143 / 255];
  }

  function mixColor(base, mix, toward, alpha) {
    const r = Math.round((base[0] * (1 - mix) + toward * mix) * 255);
    const g = Math.round((base[1] * (1 - mix) + toward * mix) * 255);
    const b = Math.round((base[2] * (1 - mix) + toward * mix) * 255);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(3) + ')';
  }

  function toneIndex(id, idx) {
    let h = (idx * 7) | 0;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return ((h % 3) + 3) % 3;
  }

  function hexToRgba(hex, alpha) {
    const m = String(hex || '').match(/^#([0-9a-f]{6})$/i);
    if (!m) return 'rgba(56,163,209,' + alpha.toFixed(3) + ')';
    const n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha.toFixed(3) + ')';
  }

  // Fast polygon ring simplifier for L1 world map (drops sub-pixel island specks & dense collinear points)
  function appendSimplifiedRings(target, rings, minArea, minStep) {
    if (!target || !rings || !rings.length) return;
    let largestIdx = 0;
    let largestArea = -1;
    const areas = new Float32Array(rings.length);
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      if (ring.length < 6) continue;
      let minX = ring[0], maxX = ring[0], minY = ring[1], maxY = ring[1];
      for (let k = 2; k < ring.length; k += 2) {
        const x = ring[k], y = ring[k + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const a = (maxX - minX) * (maxY - minY);
      areas[r] = a;
      if (a > largestArea) { largestArea = a; largestIdx = r; }
    }
    const minStepSq = minStep * minStep;
    for (let r = 0; r < rings.length; r++) {
      if (r !== largestIdx && areas[r] < minArea) continue;
      const ring = rings[r];
      if (ring.length < 6) continue;
      let lx = ring[0], ly = ring[1];
      target.moveTo(lx, ly);
      let kept = 1;
      for (let k = 2; k < ring.length; k += 2) {
        const x = ring[k], y = ring[k + 1];
        const dx = x - lx, dy = y - ly;
        if (dx * dx + dy * dy >= minStepSq) {
          target.lineTo(x, y);
          lx = x;
          ly = y;
          kept++;
        }
      }
      if (kept >= 3) target.closePath();
    }
  }

  // Bake static L1 dark tactical world backdrop ONCE into a 2048x1024 offscreen image
  // Eliminates re-rasterizing 253 countries / 36,977 vertices during pan/zoom/idle!
  function ensureWorldAtlas(geo) {
    if (worldAtlasReady) return worldAtlasCanvas;
    if (!geo || !geo.countries || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_W;
    canvas.height = ATLAS_H;
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return null;

    const sx = ATLAS_W / WORLD_W;
    const sy = ATLAS_H / WORLD_H;

    // 1. Dark tactical ocean
    ctx.fillStyle = '#1d1f21';
    ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);

    // 2. Clean 12x6 tactical graticule grid
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const gx = (i / 12) * ATLAS_W;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, ATLAS_H);
    }
    for (let j = 0; j <= 6; j++) {
      const gy = (j / 6) * ATLAS_H;
      ctx.moveTo(0, gy);
      ctx.lineTo(ATLAS_W, gy);
    }
    ctx.strokeStyle = 'rgba(204, 212, 210, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Simplified continental landmass silhouettes (no messy 253-country clutter or 4-layer stacks)
    ctx.save();
    ctx.scale(sx, sy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const landPath = typeof Path2D !== 'undefined' ? new Path2D() : null;
    if (landPath) {
      for (let i = 0; i < geo.countries.length; i++) {
        const c = geo.countries[i];
        // Skip Antarctica clutter at bottom edge for cleaner tactical framing while keeping all inhabited continents
        if (c.id === 'ATA') continue;
        appendSimplifiedRings(landPath, c.rings, 0.42, 0.6);
      }

      // Soft depth offset shadow (zero shadowBlur!)
      ctx.save();
      ctx.translate(1.2, 2.2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fill(landPath, 'evenodd');
      ctx.restore();

      // Unified dark-slate continental fill
      ctx.fillStyle = '#33383c';
      ctx.fill(landPath, 'evenodd');

      // Subtle baked 45deg tactical hatch strictly on land (baked ONCE, zero runtime cost!)
      ctx.save();
      ctx.clip(landPath, 'evenodd');
      ctx.beginPath();
      const step = 3.2;
      for (let x = -WORLD_H; x <= WORLD_W + WORLD_H; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x + WORLD_H, WORLD_H);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.restore();

      // Subtle continent outline
      ctx.strokeStyle = 'rgba(182, 194, 192, 0.24)';
      ctx.lineWidth = 0.45;
      ctx.stroke(landPath);
    } else {
      ctx.beginPath();
      for (let i = 0; i < geo.countries.length; i++) {
        if (geo.countries[i].id === 'ATA') continue;
        appendSimplifiedRings(ctx, geo.countries[i].rings, 0.42, 0.6);
      }
      ctx.fillStyle = '#33383c';
      ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(182, 194, 192, 0.24)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }
    ctx.restore();

    worldAtlasCanvas = canvas;
    worldAtlasReady = true;
    return worldAtlasCanvas;
  }

  // Simplified Path2D strictly for the 5 Garden Flower Countries
  function getGardenCountryPath(geo, iso) {
    if (!geo || !geo.byId || typeof Path2D === 'undefined') return null;
    if (gardenVectorCache.has(iso)) return gardenVectorCache.get(iso);
    const c = geo.byId[iso];
    if (!c) return null;
    const p = new Path2D();
    appendSimplifiedRings(p, c.rings, 0.8, 0.85);
    gardenVectorCache.set(iso, p);
    return p;
  }

  // Update the 2048x1024 composite world state atlas ONLY when active/hover Garden nation or accent color changes
  function ensureWorldStateAtlas(geo, highlightIso, hoverIso, selectableList, accent, accentKey) {
    const baseAtlas = ensureWorldAtlas(geo);
    if (!baseAtlas || typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const stateKey = highlightIso + '|' + hoverIso + '|' + accentKey + '|' + selectableList.join(',');
    if (!worldStateCanvas) {
      worldStateCanvas = document.createElement('canvas');
      worldStateCanvas.width = ATLAS_W;
      worldStateCanvas.height = ATLAS_H;
      worldStateCtx = worldStateCanvas.getContext ? worldStateCanvas.getContext('2d') : null;
    }
    if (!worldStateCtx) return baseAtlas;
    if (lastWorldStateKey === stateKey) return worldStateCanvas;

    const ctx = worldStateCtx;
    const sx = ATLAS_W / WORLD_W;
    const sy = ATLAS_H / WORLD_H;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(baseAtlas, 0, 0);

    ctx.save();
    ctx.scale(sx, sy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < selectableList.length; i++) {
        const iso = selectableList[i];
        const isHi = iso === highlightIso;
        if ((pass === 0 && isHi) || (pass === 1 && !isHi)) continue;
        const p = getGardenCountryPath(geo, iso);
        if (!p) continue;
        const isHov = iso === hoverIso;

        // Crisp tactical offset bevel (baked onto state atlas -> zero runtime cost during pan/zoom!)
        ctx.save();
        ctx.translate(isHi ? 0.9 : 0.55, isHi ? 1.8 : 1.1);
        ctx.fillStyle = isHi ? mixColor(accent, 0.52, 0, 0.88) : 'rgba(0, 0, 0, 0.45)';
        ctx.fill(p, 'evenodd');
        ctx.restore();

        ctx.fillStyle = isHi
          ? mixColor(accent, 0.04, 0, 0.56)
          : (isHov ? mixColor(accent, 0.35, 0.2, 0.46) : mixColor(accent, 0.64, 0.28, 0.36));
        ctx.fill(p, 'evenodd');

        ctx.strokeStyle = isHi
          ? mixColor(accent, 0.42, 1, 0.96)
          : (isHov ? mixColor(accent, 0.3, 1, 0.88) : mixColor(accent, 0.25, 0.9, 0.66));
        ctx.lineWidth = isHi ? 0.85 : (isHov ? 0.72 : 0.58);
        ctx.stroke(p);
      }
    }
    ctx.restore();

    lastWorldStateKey = stateKey;
    return worldStateCanvas;
  }

  // Quadratic midpoint curve smoothing for L2 & L3 (Refined Style D)
  function appendSmoothRings(path, rings) {
    if (!path || !rings) return;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      let n = ring.length >> 1;
      if (n >= 4 &&
          Math.abs(ring[0] - ring[(n - 1) * 2]) < 1e-4 &&
          Math.abs(ring[1] - ring[(n - 1) * 2 + 1]) < 1e-4) {
        n -= 1;
      }
      if (n < 3) continue;
      const lx = ring[(n - 1) * 2];
      const ly = ring[(n - 1) * 2 + 1];
      path.moveTo((lx + ring[0]) * 0.5, (ly + ring[1]) * 0.5);
      for (let i = 0; i < n; i++) {
        const x = ring[i * 2];
        const y = ring[i * 2 + 1];
        const ni = (i + 1) % n;
        const nx = ring[ni * 2];
        const ny = ring[ni * 2 + 1];
        path.quadraticCurveTo(x, y, (x + nx) * 0.5, (y + ny) * 0.5);
      }
      path.closePath();
    }
  }

  function buildSmoothPath(rings) {
    const p = new Path2D();
    appendSmoothRings(p, rings);
    return p;
  }

  function traceSmoothPolyline(ctx, pts, originX, originY, factor) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    const x0 = originX + pts[0][0] * factor;
    const y0 = originY + pts[0][1] * factor;
    ctx.moveTo(x0, y0);
    if (pts.length === 2) {
      ctx.lineTo(originX + pts[1][0] * factor, originY + pts[1][1] * factor);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = originX + pts[i][0] * factor;
      const cy = originY + pts[i][1] * factor;
      const nx = originX + pts[i + 1][0] * factor;
      const ny = originY + pts[i + 1][1] * factor;
      ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(originX + last[0] * factor, originY + last[1] * factor);
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, rad);
    } else {
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  }

  function drawSeaBackdrop(ctx, viewW, viewH, dark) {
    const grad = ctx.createRadialGradient(
      viewW * 0.5, viewH * 0.44, 18,
      viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78
    );
    grad.addColorStop(0, dark ? PALETTE.ugSea0 : PALETTE.sea0);
    grad.addColorStop(1, dark ? PALETTE.ugSea1 : PALETTE.sea1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Zero-shadowBlur crisp capsule pill (uses ultra-fast 1px offset tint instead of expensive Gaussian blur)
  function drawCapsulePill(ctx, text, x, y, opts) {
    const o = opts || {};
    const font = o.font || '700 10px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.font = font;
    const tw = ctx.measureText(text).width;
    const padX = o.padX != null ? o.padX : 7;
    const ph = o.height != null ? o.height : 18;
    const pw = tw + padX * 2;
    const rad = ph * 0.5;

    let bx = x;
    let by = y;
    if (o.clampW) bx = Math.max(8, Math.min(o.clampW - pw - 8, bx));
    if (o.clampH) by = Math.max(46, Math.min(o.clampH - ph - 8, by));

    roundedRectPath(ctx, bx, by + 1.5, pw, ph, rad);
    ctx.fillStyle = o.dropColor || 'rgba(18, 76, 108, 0.14)';
    ctx.fill();

    roundedRectPath(ctx, bx, by, pw, ph, rad);
    ctx.fillStyle = o.bg || PALETTE.pillBg;
    ctx.fill();
    ctx.strokeStyle = o.border || PALETTE.pillBorder;
    ctx.lineWidth = o.borderWidth != null ? o.borderWidth : 1;
    ctx.stroke();

    ctx.fillStyle = o.color || PALETTE.pillText;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + ph * 0.5 + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  // ==================== LEVEL 1: CLASSIC DARK TACTICAL WORLD MAP (ZERO-POLYGON-PER-FRAME) ====================

  function blitWorldStateAtlas(ctx, atlas, vp, viewW, viewH) {
    const factor = (viewW * vp.zoom) / WORLD_W;
    const originX = viewW * 0.5 - vp.centerX * WORLD_W * factor;
    const originY = viewH * 0.5 - vp.centerY * WORLD_H * factor;
    const drawW = WORLD_W * factor;
    const drawH = WORLD_H * factor;

    ctx.fillStyle = '#1d1f21';
    ctx.fillRect(0, 0, viewW, viewH);

    if (!atlas) return;
    for (let wrap = -1; wrap <= 1; wrap++) {
      const tx = originX + wrap * drawW;
      const dx0 = Math.max(0, tx);
      const dx1 = Math.min(viewW, tx + drawW);
      const dy0 = Math.max(0, originY);
      const dy1 = Math.min(viewH, originY + drawH);
      if (dx1 > dx0 && dy1 > dy0) {
        const sx0 = ((dx0 - tx) / drawW) * ATLAS_W;
        const sx1 = ((dx1 - tx) / drawW) * ATLAS_W;
        const sy0 = ((dy0 - originY) / drawH) * ATLAS_H;
        const sy1 = ((dy1 - originY) / drawH) * ATLAS_H;
        ctx.drawImage(atlas, sx0, sy0, sx1 - sx0, sy1 - sy0, dx0, dy0, dx1 - dx0, dy1 - dy0);
      }
    }
  }

  function drawPlayerArrow(ctx, pt, viewW, viewH, state, pulse, styleMode) {
    if (pt.x < -24 || pt.x > viewW + 24 || pt.y < -24 || pt.y > viewH + 24) return;
    const isTactical = styleMode === 'tactical';
    const isDark = isTactical || styleMode === 'underground';

    // Soft sky-blue radial aura
    const aura = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 17);
    aura.addColorStop(0, 'rgba(56,189,248,0.42)');
    aura.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 17, 0, Math.PI * 2);
    ctx.fill();

    // Expanding blue sonar pulse ring
    const rPulse = 6.5 + pulse * 13;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rPulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56,189,248,' + Math.max(0, 0.86 - pulse * 0.86).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Navigation chevron
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(7.4, 9.0);
    ctx.lineTo(0, 5.6);
    ctx.lineTo(-7.4, 9.0);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(0,0,0,0.68)' : 'rgba(15,45,75,0.28)';
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -10, 0, 7);
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.55, '#0ea5e9');
    grad.addColorStop(1, '#1d4ed8');
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7.4, 6.2);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-7.4, 6.2);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = isTactical ? '#e0f2fe' : '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function paint(canvas, geo, state) {
    if (!canvas || !geo) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const viewW = canvas.clientWidth || 536;
    const viewH = canvas.clientHeight || 536;
    const pxW = Math.max(1, Math.round(viewW * dpr));
    const pxH = Math.max(1, Math.round(viewH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    const vp = constrainViewport(state.viewport, viewW, viewH);
    const accent = parseAccentRgb();
    const accentKey = Math.round(accent[0] * 255) + ',' + Math.round(accent[1] * 255) + ',' + Math.round(accent[2] * 255);
    const highlightIso = state.highlightIso || 'JPN';
    const hoverIso = state.hoverIso || '';
    const selectableList = Array.from(state.selectableSet || ['JPN', 'USA', 'RUS', 'FRA', 'CAN']);
    const districts = state.districts || [];
    const mvuIso = state.mvuIso || '';
    const pulse = state.pulse || 0;

    // 1. Direct GPU texture blit from pre-baked world state atlas (ZERO polygon fills/strokes on drag, zoom, or pulse!)
    const stateAtlas = ensureWorldStateAtlas(geo, highlightIso, hoverIso, selectableList, accent, accentKey);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.scale(dpr, dpr);
    blitWorldStateAtlas(ctx, stateAtlas, vp, viewW, viewH);

    // 2. Classic Dark Tactical HQ Pins + Pulsing Active Beacon + Player Blue Arrow
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let i = 0; i < districts.length; i++) {
      const d = districts[i];
      const isSelected = d.isoCode === highlightIso;
      const isMvu = d.isoCode === mvuIso;
      for (let pIdx = 0; pIdx < d.worldPins.length; pIdx++) {
        const pin = d.worldPins[pIdx];
        const pt = worldToScreen(pin.x, pin.y, vp, viewW, viewH);
        if (pt.x < -20 || pt.x > viewW + 20 || pt.y < -20 || pt.y > viewH + 20) continue;

        if (pin.primary && (isSelected || isMvu)) {
          const rPulse = 6 + pulse * 13;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rPulse, 0, Math.PI * 2);
          ctx.strokeStyle = mixColor(accent, 0.2, 1, Math.max(0, 0.85 - pulse * 0.85));
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        const r = pin.primary ? (isSelected ? 4.4 : 3.4) : 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 2.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10,14,16,0.72)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? mixColor(accent, 0.25, 1, 1) : (pin.primary ? mixColor(accent, 0.1, 0, 0.82) : 'rgba(235,240,238,0.75)');
        ctx.fill();

        if (pin.primary && (isSelected || vp.zoom >= 1.8)) {
          ctx.font = '700 9.5px "JetBrains Mono", "Microsoft YaHei", sans-serif';
          const tag = d.hqName + (isMvu ? ' · 当前' : '');
          const tw = ctx.measureText(tag).width;
          const bx = pt.x + 8;
          const by = pt.y - 8;
          ctx.fillStyle = 'rgba(12,16,18,0.86)';
          ctx.fillRect(bx - 3, by - 9, tw + 8, 13);
          ctx.strokeStyle = isSelected ? mixColor(accent, 0, 0, 0.78) : 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(bx - 3, by - 9, tw + 8, 13);
          ctx.fillStyle = isSelected ? mixColor(accent, 0.35, 1, 1) : '#e2e8e4';
          ctx.fillText(tag, bx + 1, by + 1);
        }
      }
    }

    const playerPos = state.playerPos;
    if (playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.y)) {
      const pt = worldToScreen(playerPos.x, playerPos.y, vp, viewW, viewH);
      drawPlayerArrow(ctx, pt, viewW, viewH, state, pulse, 'tactical');
    }

    ctx.restore();
  }

  function pointInRing(x, y, ring) {
    let inside = false;
    const n = ring.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const xi = ring[i], yi = ring[i + 1];
      const xj = ring[j], yj = ring[j + 1];
      const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // Full 253-country hit-test preserved for API & test compatibility
  function hitTestCountry(geo, worldX, worldY) {
    if (!geo || !geo.countries) return null;
    const wx = wrapX(worldX) * WORLD_W;
    const wy = Math.max(0, Math.min(1, worldY)) * WORLD_H;
    for (let i = 0; i < geo.countries.length; i++) {
      const c = geo.countries[i];
      const b = c.bounds;
      if (wx < b[0] || wx > b[2] || wy < b[1] || wy > b[3]) continue;
      let inside = false;
      for (let r = 0; r < c.rings.length; r++) {
        if (pointInRing(wx, wy, c.rings[r])) inside = !inside;
      }
      if (inside) return c;
    }
    return null;
  }

  // Ultra-fast L1 interactive hit-test: checks ONLY the 5 Garden HQ countries + HQ pin proximity (<0.01ms!)
  function hitTestGardenCountry(geo, worldX, worldY, districts, opts) {
    if (!geo || !geo.byId || !districts || !districts.length) return null;
    const o = opts || {};
    if (o.vp && o.viewW && o.viewH) {
      const sx = worldToScreen(worldX, worldY, o.vp, o.viewW, o.viewH);
      let bestDist = 16;
      let bestIso = '';
      for (let i = 0; i < districts.length; i++) {
        const d = districts[i];
        const pins = d.worldPins || [];
        for (let p = 0; p < pins.length; p++) {
          if (!pins[p].primary) continue;
          const pt = worldToScreen(pins[p].x, pins[p].y, o.vp, o.viewW, o.viewH);
          const dist = Math.hypot(sx.x - pt.x, sx.y - pt.y);
          if (dist <= bestDist) {
            bestDist = dist;
            bestIso = d.isoCode;
          }
        }
      }
      if (bestIso && geo.byId[bestIso]) return geo.byId[bestIso];
    }

    const wx = wrapX(worldX) * WORLD_W;
    const wy = Math.max(0, Math.min(1, worldY)) * WORLD_H;
    for (let i = 0; i < districts.length; i++) {
      const c = geo.byId[districts[i].isoCode];
      if (!c) continue;
      const b = c.bounds;
      if (wx < b[0] || wx > b[2] || wy < b[1] || wy > b[3]) continue;
      let inside = false;
      for (let r = 0; r < c.rings.length; r++) {
        if (pointInRing(wx, wy, c.rings[r])) inside = !inside;
      }
      if (inside) return c;
    }
    return null;
  }

  // ==================== LEVEL 2: COUNTRY MAPS (REFINED STYLE D) ====================

  function constrainRegionViewport(vp, region, viewW, viewH) {
    const minZ = (region && region.minZoom) || 0.9;
    const maxZ = (region && region.maxZoom) || 12.0;
    const def = (region && region.defaultViewport) || { centerX: 0.5, centerY: 0.5, zoom: 1.4 };
    const zoom = Math.max(minZ, Math.min(maxZ, Number(vp && vp.zoom) || def.zoom));
    const margin = Math.max(0.06, Math.min(0.42, 0.48 / zoom));
    const cx = Math.max(margin, Math.min(1 - margin, Number(vp && vp.centerX != null ? vp.centerX : def.centerX)));
    const cy = Math.max(margin, Math.min(1 - margin, Number(vp && vp.centerY != null ? vp.centerY : def.centerY)));
    return { centerX: cx, centerY: cy, zoom };
  }

  function screenToRegion(sx, sy, vp, region, viewW, viewH) {
    const w = Math.max(120, Number(viewW) || 536);
    const h = Math.max(120, Number(viewH) || 536);
    const base = Math.min(w, h);
    const aspect = ((region && region.mapH) || 1024) / ((region && region.mapW) || 1024);
    const unitW = base * vp.zoom;
    const unitH = base * aspect * vp.zoom;
    return {
      x: vp.centerX + (sx - w * 0.5) / unitW,
      y: vp.centerY + (sy - h * 0.5) / unitH
    };
  }

  function regionToScreen(rx, ry, vp, region, viewW, viewH) {
    const w = Math.max(120, Number(viewW) || 536);
    const h = Math.max(120, Number(viewH) || 536);
    const base = Math.min(w, h);
    const aspect = ((region && region.mapH) || 1024) / ((region && region.mapW) || 1024);
    const unitW = base * vp.zoom;
    const unitH = base * aspect * vp.zoom;
    return {
      x: w * 0.5 + (rx - vp.centerX) * unitW,
      y: h * 0.5 + (ry - vp.centerY) * unitH
    };
  }

  function ensureRegionPaths(region) {
    if (!region || typeof Path2D === 'undefined') return null;
    const key = region.isoCode || 'region';
    if (regionPathCache.has(key)) return regionPathCache.get(key);
    const byId = new Map();
    const allBaseLand = new Path2D();
    const units = region.units || [];
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      byId.set(u.id, buildSmoothPath(u.rings));
      if (!u.overlay) appendSmoothRings(allBaseLand, u.rings);
    }
    const entry = { byId, allBaseLand };
    regionPathCache.set(key, entry);
    return entry;
  }

  function renderRegionBase(ctx, region, vp, viewW, viewH, state) {
    const pBundle = ensureRegionPaths(region);
    const mapW = region.mapW || 1024;
    const mapH = region.mapH || 1024;
    const base = Math.min(viewW, viewH);
    const factor = (base * vp.zoom) / mapW;
    const originX = viewW * 0.5 - vp.centerX * mapW * factor;
    const originY = viewH * 0.5 - vp.centerY * mapH * factor;
    const inv = 1 / factor;

    const selectedId = state.selectedUnitId || '';
    const hoverId = state.hoverUnitId || '';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    drawSeaBackdrop(ctx, viewW, viewH, false);

    // Optional territorial inset frames (e.g. Alaska & Hawaii)
    const insets = region.insets || [];
    if (insets.length) {
      ctx.save();
      for (let i = 0; i < insets.length; i++) {
        const ins = insets[i];
        const b = ins.box;
        if (!b || b.length < 4) continue;
        const x1 = originX + b[0] * factor;
        const y1 = originY + b[1] * factor;
        const w = (b[2] - b[0]) * factor;
        const h = (b[3] - b[1]) * factor;
        if (x1 + w < 0 || x1 > viewW || y1 + h < 0 || y1 > viewH) continue;
        roundedRectPath(ctx, x1, y1, w, h, 10);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(46, 134, 174, 0.34)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
        if (ins.label && w >= 48) {
          ctx.font = '700 9px "Microsoft YaHei", "PingFang SC", sans-serif';
          ctx.fillStyle = '#245d78';
          ctx.fillText(ins.label, x1 + 7, y1 + 13);
        }
      }
      ctx.restore();
    }

    if (pBundle) {
      const units = region.units || [];
      const openList = [];
      let selectedItem = null;

      ctx.save();
      ctx.translate(originX, originY);
      ctx.scale(factor, factor);

      // 1. Ultra-fast coastal depth shadow (translate offset, zero shadowBlur!) + delicate ~1px coastal highlight
      ctx.save();
      ctx.translate(1.2 * inv, 2.8 * inv);
      ctx.fillStyle = PALETTE.coastShadow;
      ctx.fill(pBundle.allBaseLand, 'evenodd');
      ctx.restore();

      ctx.strokeStyle = PALETTE.coastHalo;
      ctx.lineWidth = 2.1 * inv;
      ctx.stroke(pBundle.allBaseLand);

      // 2. Non-open prefectures/states with soft 3-tone shading & clear administrative borders
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const p = pBundle.byId.get(u.id);
        if (!p) continue;
        if (u.id === selectedId) {
          selectedItem = { u, p, idx: i };
          if (u.overlay) continue;
        }
        if (u.open) {
          if (u.id !== selectedId) openList.push({ u, p });
          if (u.overlay) continue;
        }
        const isHov = u.id === hoverId && !u.open;
        ctx.fillStyle = isHov ? PALETTE.landHoverFill : PALETTE.landTones[toneIndex(u.id, i)];
        ctx.fill(p, 'evenodd');
        ctx.strokeStyle = isHov ? PALETTE.landHoverStroke : PALETTE.landBorder;
        ctx.lineWidth = (isHov ? 1.35 : 1.0) * inv;
        ctx.stroke(p);
      }

      // 3. Open regions (coral-pink cities & sunflower-gold townships)
      for (let i = 0; i < openList.length; i++) {
        const { u, p } = openList[i];
        const isTown = Boolean(u.meta && u.meta.kind === 'township');
        const isHov = u.id === hoverId;
        ctx.fillStyle = isTown
          ? (isHov ? PALETTE.townActiveFill : PALETTE.townFill)
          : (isHov ? PALETTE.cityActiveFill : PALETTE.cityFill);
        ctx.fill(p, 'evenodd');
        ctx.strokeStyle = isTown ? PALETTE.townStroke : PALETTE.cityStroke;
        ctx.lineWidth = (isHov ? 1.75 : 1.45) * inv;
        ctx.stroke(p);
      }

      // 4. Selected unit on top
      if (selectedItem) {
        const { u, p } = selectedItem;
        const isTown = Boolean(u.meta && u.meta.kind === 'township');
        ctx.fillStyle = u.open
          ? (isTown ? PALETTE.townActiveFill : PALETTE.cityActiveFill)
          : PALETTE.landHoverFill;
        ctx.fill(p, 'evenodd');
        ctx.strokeStyle = u.open ? '#ffffff' : PALETTE.landHoverStroke;
        ctx.lineWidth = 1.9 * inv;
        ctx.stroke(p);
      }

      ctx.restore();
    }
  }

  function paintRegion(canvas, region, state) {
    if (!canvas || !region) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const viewW = canvas.clientWidth || 536;
    const viewH = canvas.clientHeight || 536;
    const pxW = Math.max(1, Math.round(viewW * dpr));
    const pxH = Math.max(1, Math.round(viewH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    const vp = constrainRegionViewport(state.viewport, region, viewW, viewH);
    const selectedId = state.selectedUnitId || '';
    const hoverId = state.hoverUnitId || '';
    const pulse = state.pulse || 0;

    const baseKey = 'R|' + (region.isoCode || '') + '|' + pxW + '|' + pxH + '|' + vp.centerX.toFixed(5) + '|' + vp.centerY.toFixed(5) + '|' + vp.zoom.toFixed(4) + '|' + selectedId + '|' + hoverId;
    const cache = getBaseCanvas(pxW, pxH);
    if (cache) {
      if (lastBaseKey !== baseKey) {
        const bctx = cache.ctx;
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.save();
        bctx.scale(dpr, dpr);
        renderRegionBase(bctx, region, vp, viewW, viewH, state);
        bctx.restore();
        lastBaseKey = baseKey;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cache.canvas, 0, 0);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.save();
      ctx.scale(dpr, dpr);
      renderRegionBase(ctx, region, vp, viewW, viewH, state);
      ctx.restore();
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const pins = region.pins || [];
    for (let i = 0; i < pins.length; i++) {
      const pin = pins[i];
      const pt = regionToScreen(pin.x, pin.y, vp, region, viewW, viewH);
      if (pt.x < -30 || pt.x > viewW + 30 || pt.y < -30 || pt.y > viewH + 30) continue;

      const isTown = pin.kind === 'township';
      const isSel = pin.regionId === selectedId;
      const col = pin.open ? (isTown ? PALETTE.pinTown : PALETTE.pinCity) : PALETTE.pinBranch;

      if (pin.open) {
        const rPulse = 6 + pulse * 12;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPulse, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(col, Math.max(0, 0.72 - pulse * 0.72));
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7.2, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(col, 0.22);
        ctx.fill();
      }

      if (isTown && pin.open) {
        const s = isSel ? 5.2 : 4.5;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.PI * 0.25);
        roundedRectPath(ctx, -s, -s, s * 2, s * 2, 2.2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.restore();
      } else {
        const r = pin.open ? (isSel ? 5.0 : 4.3) : 3.2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pin.open ? 1.7 : 1.3;
        ctx.stroke();
      }

      const showLabel = pin.open || vp.zoom >= 1.0;
      if (showLabel) {
        const font = (pin.open ? '700 10px' : '600 9px') + ' "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.font = font;
        const tag = pin.labelTag || (pin.open ? (pin.shortLabel + (isTown ? ' · 乡镇' : ' · 总部')) : (pin.shortLabel + '（待开放）'));
        const tw = ctx.measureText(tag).width;
        const pw = tw + 14;
        const off = pin.labelOffset || (isTown ? 'bl' : (pin.open ? 'tr' : 'b'));
        let bx = pt.x + 9;
        let by = pt.y - 19;
        if (off === 'tl') { bx = pt.x - pw - 9; by = pt.y - 19; }
        else if (off === 'br') { bx = pt.x + 9; by = pt.y + 4; }
        else if (off === 'bl') { bx = pt.x - pw - 9; by = pt.y + 4; }
        else if (off === 't') { bx = pt.x - pw * 0.5; by = pt.y - 24; }
        else if (off === 'b') { bx = pt.x - pw * 0.5; by = pt.y + 8; }

        drawCapsulePill(ctx, tag, bx, by, {
          font,
          bg: pin.open ? PALETTE.pillBg : 'rgba(255, 255, 255, 0.84)',
          border: pin.open ? (isTown ? PALETTE.pillTownBorder : PALETTE.pillActiveBorder) : PALETTE.pillBorder,
          borderWidth: isSel ? 1.4 : 1.0,
          color: pin.open ? (isTown ? PALETTE.pillTownText : PALETTE.pillCityText) : PALETTE.pillMutedText,
          height: pin.open ? 19 : 17,
          padX: 7,
          clampW: viewW,
          clampH: viewH
        });
      }
    }

    const playerPos = state.playerPos;
    if (playerPos && playerPos.isoCode === region.isoCode && typeof region.lonLatToLocal === 'function') {
      const lp = region.lonLatToLocal(playerPos.lon, playerPos.lat);
      const pt = regionToScreen(lp.x, lp.y, vp, region, viewW, viewH);
      drawPlayerArrow(ctx, pt, viewW, viewH, state, pulse, 'tourist');
    }

    ctx.restore();
  }

  function hitTestRegion(region, rx, ry, opts) {
    if (!region || !region.units) return null;
    const o = opts || {};
    const pins = region.pins || [];
    if (pins.length && o.vp && o.viewW && o.viewH) {
      const hitPx = 15;
      const sx = regionToScreen(rx, ry, o.vp, region, o.viewW, o.viewH);
      let bestPin = null;
      let bestDist = hitPx;
      for (let i = 0; i < pins.length; i++) {
        const pin = pins[i];
        const pt = regionToScreen(pin.x, pin.y, o.vp, region, o.viewW, o.viewH);
        const d = Math.hypot(sx.x - pt.x, sx.y - pt.y);
        if (d <= bestDist && (!bestPin || (pin.open && !bestPin.open) || d < bestDist)) {
          bestDist = d;
          bestPin = pin;
        }
      }
      if (bestPin && region.byId && region.byId[bestPin.regionId]) {
        return region.byId[bestPin.regionId];
      }
    }

    const px = rx * (region.mapW || 1024);
    const py = ry * (region.mapH || 1024);
    for (let pass = 0; pass < 2; pass++) {
      const wantOpen = pass === 0;
      for (let i = 0; i < region.units.length; i++) {
        const u = region.units[i];
        if (Boolean(u.open) !== wantOpen) continue;
        const b = u.bounds;
        if (px < b[0] || px > b[2] || py < b[1] || py > b[3]) continue;
        let inside = false;
        for (let r = 0; r < u.rings.length; r++) {
          if (pointInRing(px, py, u.rings[r])) inside = !inside;
        }
        if (inside) return u;
      }
    }
    return null;
  }

  // ==================== LEVEL 3: DETAIL MAPS (REFINED STYLE D + NIGHT UNDERGROUND) ====================

  function ensureDetailPaths(detail) {
    if (!detail || typeof Path2D === 'undefined') return null;
    const key = detail.id || 'detail';
    if (detailPathCache.has(key)) return detailPathCache.get(key);
    const byId = new Map();
    const allLand = new Path2D();
    const units = detail.units || [];
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      byId.set(u.id, buildSmoothPath(u.rings));
      appendSmoothRings(allLand, u.rings);
    }
    const entry = { byId, allLand };
    detailPathCache.set(key, entry);
    return entry;
  }

  function renderDetailBase(ctx, detail, vp, viewW, viewH, state) {
    const pBundle = ensureDetailPaths(detail);
    const mapW = detail.mapW || 1024;
    const mapH = detail.mapH || 1024;
    const base = Math.min(viewW, viewH);
    const factor = (base * vp.zoom) / mapW;
    const originX = viewW * 0.5 - vp.centerX * mapW * factor;
    const originY = viewH * 0.5 - vp.centerY * mapH * factor;
    const inv = 1 / factor;

    const isUg = state.layer === 'underground';
    const selectedUnitId = state.selectedUnitId || '';
    const hoverUnitId = state.hoverUnitId || '';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    drawSeaBackdrop(ctx, viewW, viewH, isUg);

    if (pBundle) {
      const units = detail.units || [];
      let selectedItem = null;

      ctx.save();
      ctx.translate(originX, originY);
      ctx.scale(factor, factor);

      if (!isUg) {
        // Ultra-fast coastal depth shadow (zero shadowBlur!) + delicate ~1px highlight edge
        ctx.save();
        ctx.translate(1.2 * inv, 2.8 * inv);
        ctx.fillStyle = PALETTE.coastShadow;
        ctx.fill(pBundle.allLand, 'evenodd');
        ctx.restore();

        ctx.strokeStyle = PALETTE.coastHalo;
        ctx.lineWidth = 2.1 * inv;
        ctx.stroke(pBundle.allLand);
      }

      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const p = pBundle.byId.get(u.id);
        if (!p) continue;
        if (u.id === selectedUnitId) {
          selectedItem = { u, p, idx: i };
          continue;
        }
        const isHov = u.id === hoverUnitId;
        if (isUg) {
          ctx.fillStyle = isHov ? PALETTE.ugLandHover : PALETTE.ugLandFill;
          ctx.fill(p, 'evenodd');
          ctx.strokeStyle = isHov ? 'rgba(165, 200, 245, 0.55)' : PALETTE.ugLandStroke;
          ctx.lineWidth = (isHov ? 1.25 : 0.9) * inv;
          ctx.stroke(p);
        } else {
          const zs = DETAIL_ZONE_STYLE[u.zoneType] || DETAIL_ZONE_STYLE.residential;
          const baseFill = u.zoneType === 'residential' ? PALETTE.landTones[toneIndex(u.id, i)] : zs.fill;
          ctx.fillStyle = isHov ? zs.hover : baseFill;
          ctx.fill(p, 'evenodd');
          ctx.strokeStyle = isHov ? '#4e9670' : zs.stroke;
          ctx.lineWidth = (isHov ? 1.45 : 1.05) * inv;
          ctx.stroke(p);
        }
      }

      if (selectedItem) {
        const { u, p } = selectedItem;
        if (isUg) {
          ctx.fillStyle = PALETTE.ugLandSel;
          ctx.fill(p, 'evenodd');
          ctx.strokeStyle = PALETTE.ugLandSelStroke;
          ctx.lineWidth = 1.6 * inv;
          ctx.stroke(p);
        } else {
          const zs = DETAIL_ZONE_STYLE[u.zoneType] || DETAIL_ZONE_STYLE.residential;
          ctx.fillStyle = zs.sel;
          ctx.fill(p, 'evenodd');
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.85 * inv;
          ctx.stroke(p);
        }
      }

      ctx.restore();
    }

    const waterways = detail.waterways || [];
    if (waterways.length) {
      ctx.save();
      for (let i = 0; i < waterways.length; i++) {
        const pts = waterways[i].pts;
        if (!pts || pts.length < 2) continue;
        traceSmoothPolyline(ctx, pts, originX, originY, factor);
        const wInner = Math.max(2.6, 5.0 * vp.zoom * 0.52);
        if (!isUg) {
          ctx.strokeStyle = PALETTE.waterOuter;
          ctx.lineWidth = wInner + 2.4;
          ctx.stroke();
        }
        ctx.strokeStyle = isUg ? 'rgba(56, 189, 248, 0.24)' : PALETTE.waterInner;
        ctx.lineWidth = wInner;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (isUg) {
      const zones = detail.undergroundZones || [];
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const pt = regionToScreen(z.x, z.y, vp, detail, viewW, viewH);
        const rad = Math.max(16, (z.radiusPx || 28) * Math.min(2.2, Math.max(0.75, vp.zoom * 0.72)));
        const col = DETAIL_PIN_COLORS[z.kind] || '#34d399';
        ctx.save();
        const grad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, rad * 1.35);
        grad.addColorStop(0, hexToRgba(col, 0.36));
        grad.addColorStop(0.65, hexToRgba(col, 0.14));
        grad.addColorStop(1, hexToRgba(col, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad * 1.35, 0, Math.PI * 2);
        ctx.fill();

        const rings = z.kind === 'tunnel' ? [0.55, 1.0] : [0.38, 0.70, 1.0];
        for (let ri = 0; ri < rings.length; ri++) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rad * rings[ri], 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(col, 0.78 - ri * 0.2);
          ctx.lineWidth = ri === 0 ? 1.5 : 1.05;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function paintDetail(canvas, detail, state) {
    if (!canvas || !detail) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const viewW = canvas.clientWidth || 536;
    const viewH = canvas.clientHeight || 536;
    const pxW = Math.max(1, Math.round(viewW * dpr));
    const pxH = Math.max(1, Math.round(viewH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    const vp = constrainRegionViewport(state.viewport, detail, viewW, viewH);
    const isUg = state.layer === 'underground';
    const selectedUnitId = state.selectedUnitId || '';
    const hoverUnitId = state.hoverUnitId || '';
    const selectedPinId = state.selectedPinId || '';
    const hoverPinId = state.hoverPinId || '';
    const pulse = state.pulse || 0;

    const baseKey = 'D|' + (detail.id || '') + '|' + (isUg ? 'U' : 'S') + '|' + pxW + '|' + pxH + '|' + vp.centerX.toFixed(5) + '|' + vp.centerY.toFixed(5) + '|' + vp.zoom.toFixed(4) + '|' + selectedUnitId + '|' + hoverUnitId;
    const cache = getBaseCanvas(pxW, pxH);
    if (cache) {
      if (lastBaseKey !== baseKey) {
        const bctx = cache.ctx;
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.save();
        bctx.scale(dpr, dpr);
        renderDetailBase(bctx, detail, vp, viewW, viewH, state);
        bctx.restore();
        lastBaseKey = baseKey;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cache.canvas, 0, 0);
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.save();
      ctx.scale(dpr, dpr);
      renderDetailBase(ctx, detail, vp, viewW, viewH, state);
      ctx.restore();
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const pins = isUg ? (detail.undergroundPins || []) : (detail.surfacePins || []);
    for (let i = 0; i < pins.length; i++) {
      const pin = pins[i];
      const pt = regionToScreen(pin.x, pin.y, vp, detail, viewW, viewH);
      if (pt.x < -30 || pt.x > viewW + 30 || pt.y < -30 || pt.y > viewH + 30) continue;

      const col = DETAIL_PIN_COLORS[pin.kind] || PALETTE.pinCity;
      const isSel = pin.id === selectedPinId;
      const isHov = pin.id === hoverPinId;

      if (isSel || isHov || pin.kind === 'garden' || pin.kind === 'base' || pin.kind === 'shadow' || pin.kind === 'township') {
        const rPulse = 5.5 + pulse * (isSel ? 14 : 10);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPulse, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(col, Math.max(0, (isSel ? 0.85 : 0.62) - pulse * 0.65));
        ctx.lineWidth = isSel ? 1.8 : 1.3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSel ? 8.2 : 6.8, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(col, 0.22);
      ctx.fill();

      const isDiamond = pin.kind === 'township' || pin.kind === 'legacy' || pin.kind === 'tunnel';
      if (isDiamond) {
        const s = isSel ? 5.6 : (isHov ? 5.0 : 4.4);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.PI * 0.25);
        roundedRectPath(ctx, -s, -s, s * 2, s * 2, 2.2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isSel ? 1.8 : 1.5;
        ctx.stroke();
        ctx.restore();
      } else {
        const r = isSel ? 5.4 : (isHov ? 4.8 : 4.2);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isSel ? 1.8 : 1.5;
        ctx.stroke();
      }

      const font = (isSel ? '700 10.5px' : '600 9.5px') + ' "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.font = font;
      const tag = pin.shortLabel || pin.label;
      const tw = ctx.measureText(tag).width;
      const pw = tw + 14;
      const off = pin.labelOffset || 'tr';
      let bx = pt.x + 9;
      let by = pt.y - 19;
      if (off === 'tl') { bx = pt.x - pw - 9; by = pt.y - 19; }
      else if (off === 'br') { bx = pt.x + 9; by = pt.y + 4; }
      else if (off === 'bl') { bx = pt.x - pw - 9; by = pt.y + 4; }
      else if (off === 't') { bx = pt.x - pw * 0.5; by = pt.y - 24; }
      else if (off === 'b') { bx = pt.x - pw * 0.5; by = pt.y + 8; }

      drawCapsulePill(ctx, tag, bx, by, {
        font,
        bg: isUg ? PALETTE.ugPillBg : PALETTE.pillBg,
        border: isSel ? col : (isUg ? hexToRgba(col, 0.58) : hexToRgba(col, 0.45)),
        borderWidth: isSel ? 1.4 : 1.0,
        color: isUg ? '#eef4ff' : (isSel ? col : PALETTE.pillText),
        dropColor: isUg ? 'rgba(4, 6, 16, 0.42)' : 'rgba(18, 76, 108, 0.14)',
        height: isSel ? 20 : 18,
        padX: 7,
        clampW: viewW,
        clampH: viewH
      });
    }

    const playerPos = state.playerPos;
    if (playerPos && playerPos.isoCode === detail.parentIso && typeof detail.lonLatToLocal === 'function') {
      const lp = detail.lonLatToLocal(playerPos.lon, playerPos.lat);
      if (lp.x >= -0.05 && lp.x <= 1.05 && lp.y >= -0.05 && lp.y <= 1.05) {
        const pt = regionToScreen(lp.x, lp.y, vp, detail, viewW, viewH);
        drawPlayerArrow(ctx, pt, viewW, viewH, state, pulse, isUg ? 'underground' : 'tourist');
      }
    }

    ctx.restore();
  }

  function hitTestDetail(detail, rx, ry, opts) {
    if (!detail) return null;
    const o = opts || {};
    const isUg = o.layer === 'underground';
    const pins = isUg ? (detail.undergroundPins || []) : (detail.surfacePins || []);
    if (pins.length && o.vp && o.viewW && o.viewH) {
      const hitPx = 16;
      const sx = regionToScreen(rx, ry, o.vp, detail, o.viewW, o.viewH);
      let best = null;
      let bestDist = hitPx;
      for (let i = 0; i < pins.length; i++) {
        const pin = pins[i];
        const pt = regionToScreen(pin.x, pin.y, o.vp, detail, o.viewW, o.viewH);
        const d = Math.hypot(sx.x - pt.x, sx.y - pt.y);
        if (d <= bestDist) {
          bestDist = d;
          best = pin;
        }
      }
      if (best) return { kind: 'pin', pin: best };
    }

    const px = rx * (detail.mapW || 1024);
    const py = ry * (detail.mapH || 1024);
    const units = detail.units || [];
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const b = u.bounds;
      if (px < b[0] || px > b[2] || py < b[1] || py > b[3]) continue;
      let inside = false;
      for (let r = 0; r < u.rings.length; r++) {
        if (pointInRing(px, py, u.rings[r])) inside = !inside;
      }
      if (inside) return { kind: 'unit', unit: u };
    }
    return null;
  }

  window.LPWorldMapPainter = {
    WORLD_W,
    WORLD_H,
    MIN_ZOOM,
    MAX_ZOOM,
    wrapX,
    constrainViewport,
    screenToWorld,
    worldToScreen,
    paint,
    hitTestCountry,
    hitTestGardenCountry,
    constrainRegionViewport,
    screenToRegion,
    regionToScreen,
    paintRegion,
    hitTestRegion,
    paintDetail,
    hitTestDetail
  };
})();
