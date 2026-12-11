(function () {
  'use strict';

  const WORLD_W = 1024;
  const WORLD_H = 512;
  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 14.0;

  let pathCache = null;
  let contourPath = null;

  function wrapX(x) {
    let v = Number(x);
    if (!Number.isFinite(v)) return 0.5;
    v = v - Math.floor(v);
    return v < 0 ? v + 1 : v;
  }

  function constrainViewport(vp, viewSize) {
    const size = Math.max(120, Number(viewSize) || 536);
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(vp && vp.zoom) || 2.8));
    const worldScreenH = (size * 0.5) * zoom;
    const halfH = Math.min(0.5, (size * 0.5) / worldScreenH);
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
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--ef-accent').trim();
      const hex = raw.match(/^#([0-9a-f]{6})$/i);
      if (hex) {
        const n = parseInt(hex[1], 16);
        return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
      }
      const rgb = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
    } catch (_) {}
    return [16 / 255, 224 / 255, 143 / 255];
  }

  function mixColor(base, mix, toward, alpha) {
    const r = Math.round((base[0] * (1 - mix) + toward * mix) * 255);
    const g = Math.round((base[1] * (1 - mix) + toward * mix) * 255);
    const b = Math.round((base[2] * (1 - mix) + toward * mix) * 255);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(3) + ')';
  }

  function gray(val, alpha) {
    const c = Math.round(val * 255);
    return 'rgba(' + c + ',' + c + ',' + c + ',' + alpha.toFixed(3) + ')';
  }

  function ensurePaths(geo) {
    if (pathCache || typeof Path2D === 'undefined') return;
    pathCache = new Map();
    for (let i = 0; i < geo.countries.length; i++) {
      const country = geo.countries[i];
      const p = new Path2D();
      for (let r = 0; r < country.rings.length; r++) {
        const ring = country.rings[r];
        if (ring.length < 6) continue;
        p.moveTo(ring[0], ring[1]);
        for (let k = 2; k < ring.length; k += 2) p.lineTo(ring[k], ring[k + 1]);
        p.closePath();
      }
      pathCache.set(country.id, p);
    }
    contourPath = new Path2D();
    for (let i = 0; i < geo.contours.length; i++) {
      const line = geo.contours[i];
      const pts = line.pts;
      if (pts.length < 4) continue;
      contourPath.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) contourPath.lineTo(pts[k], pts[k + 1]);
      if (line.closed) contourPath.closePath();
    }
  }

  // Exact EndfieldHUD WorldMapRasterPainter.swift drawCountry port (shadow + 4-layer 2.5D bevel + translucent face + bright stroke)
  function drawCountry(ctx, path, highlighted, isUnlocked, accent, factor) {
    const inv = 1 / factor;

    // 1. Drop shadow (3px, 9px)
    ctx.save();
    ctx.translate(3 * inv, 9 * inv);
    ctx.fillStyle = gray(0, 0.42);
    ctx.fill(path, 'evenodd');
    ctx.restore();

    // 2. 4-layer 2.5D extrusion stack
    for (let index = 0; index < 4; index++) {
      const depth = (4 - index) * 1.6;
      const amount = index / 3;
      ctx.save();
      ctx.translate(depth * 0.35 * inv, depth * inv);
      ctx.fillStyle = highlighted
        ? mixColor(accent, 0.48 - amount * 0.12, 0, 0.95)
        : gray(0.19 + amount * 0.12, 0.98);
      ctx.fill(path, 'evenodd');
      ctx.restore();
    }

    // 3. Top face fill
    ctx.fillStyle = highlighted
      ? mixColor(accent, 0, 0, 0.56)
      : (isUnlocked ? mixColor(accent, 0.72, 0.36, 0.34) : gray(0.60, 0.43));
    ctx.fill(path, 'evenodd');

    // 4. Crisp outline stroke
    ctx.strokeStyle = highlighted
      ? mixColor(accent, 0.38, 1, 0.96)
      : (isUnlocked ? mixColor(accent, 0.25, 0.9, 0.56) : gray(0.92, 0.82));
    ctx.lineWidth = (highlighted ? 1.55 : (isUnlocked ? 1.18 : 1.05)) * inv;
    ctx.stroke(path);
  }

  function paint(canvas, geo, state) {
    if (!canvas || !geo) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const viewW = canvas.clientWidth || 536;
    const viewH = canvas.clientHeight || 536;
    const pxW = Math.max(1, Math.round(viewW * dpr));
    const pxH = Math.max(1, Math.round(viewH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    ensurePaths(geo);
    const vp = constrainViewport(state.viewport, viewW);
    const accent = parseAccentRgb();
    const factor = (viewW * vp.zoom) / WORLD_W;
    const originX = viewW * 0.5 - vp.centerX * WORLD_W * factor;
    const originY = viewH * 0.5 - vp.centerY * WORLD_H * factor;
    const worldMinX = (0 - originX) / factor;
    const worldMinY = (0 - originY) / factor;
    const worldW = viewW / factor;
    const worldH = viewH / factor;

    const highlightIso = state.highlightIso || 'JPN';
    const selectableSet = state.selectableSet || new Set();
    const districts = state.districts || [];
    const mvuIso = state.mvuIso || '';
    const pulse = state.pulse || 0;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Ocean backdrop (EndfieldHUD dark slate 0.12)
    ctx.fillStyle = gray(0.12, 1);
    ctx.fillRect(0, 0, viewW, viewH);

    // Collect visible countries per wrap
    const normalList = [];
    const highList = [];
    const landClip = typeof Path2D !== 'undefined' ? new Path2D() : null;
    const padW = 14 / factor;

    for (let wrap = -1; wrap <= 1; wrap++) {
      const shift = wrap * WORLD_W;
      const visMinX = worldMinX - shift;
      const visMaxX = visMinX + worldW;
      if (visMaxX < -padW || visMinX > WORLD_W + padW) continue;

      const tx = originX + shift * factor;
      const ty = originY;

      for (let i = 0; i < geo.countries.length; i++) {
        const c = geo.countries[i];
        const b = c.bounds;
        if (b[2] < visMinX - padW || b[0] > visMaxX + padW || b[3] < worldMinY - padW || b[1] > worldMinY + worldH + padW) {
          continue;
        }
        const p = pathCache ? pathCache.get(c.id) : null;
        if (!p) continue;
        const isHi = c.id === highlightIso;
        const item = { path: p, tx, ty, isUnlocked: selectableSet.has(c.id) };
        if (isHi) highList.push(item);
        else normalList.push(item);
        if (landClip && typeof DOMMatrix !== 'undefined') {
          landClip.addPath(p, new DOMMatrix([factor, 0, 0, factor, tx, ty]));
        }
      }
    }

    // Pass 1: Non-highlighted countries
    for (let i = 0; i < normalList.length; i++) {
      const item = normalList[i];
      ctx.save();
      ctx.translate(item.tx, item.ty);
      ctx.scale(factor, factor);
      drawCountry(ctx, item.path, false, item.isUnlocked, accent, factor);
      ctx.restore();
    }

    // Pass 2: Highlighted country on top (EndfieldHUD order)
    for (let i = 0; i < highList.length; i++) {
      const item = highList[i];
      ctx.save();
      ctx.translate(item.tx, item.ty);
      ctx.scale(factor, factor);
      drawCountry(ctx, item.path, true, true, accent, factor);
      ctx.restore();
    }

    // Pass 3: EndfieldHUD phase-locked 45deg diagonal tactical hatch stripes clipped strictly to landmass
    if (landClip) {
      ctx.save();
      ctx.clip(landClip, 'evenodd');
      const spacing = 4.5;
      const phase = ((vp.centerX * viewW * vp.zoom - vp.centerY * (viewW * 0.5) * vp.zoom) % spacing + spacing) % spacing;
      ctx.beginPath();
      for (let x = -viewH - spacing; x <= viewW + viewH + spacing; x += spacing) {
        ctx.moveTo(x - phase, 0);
        ctx.lineTo(x - phase + viewH, viewH);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.17)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // Pass 4: Sparse Equirectangular Graticule Grid (12 x 6) + ETOPO Elevation Contours
    ctx.beginPath();
    for (let wrap = -1; wrap <= 1; wrap++) {
      const shift = wrap * WORLD_W;
      const tx = originX + shift * factor;
      for (let gx = 0; gx <= WORLD_W; gx += WORLD_W / 12) {
        const sx = tx + gx * factor;
        if (sx < -2 || sx > viewW + 2) continue;
        ctx.moveTo(sx, Math.max(0, originY));
        ctx.lineTo(sx, Math.min(viewH, originY + WORLD_H * factor));
      }
      for (let gy = 0; gy <= WORLD_H; gy += WORLD_H / 6) {
        const sy = originY + gy * factor;
        if (sy < -2 || sy > viewH + 2) continue;
        ctx.moveTo(Math.max(0, tx), sy);
        ctx.lineTo(Math.min(viewW, tx + WORLD_W * factor), sy);
      }
    }
    ctx.strokeStyle = gray(0.80, 0.09);
    ctx.lineWidth = 0.45;
    ctx.stroke();

    if (contourPath) {
      ctx.strokeStyle = 'rgba(184,199,204,0.26)';
      ctx.lineWidth = 0.4 / factor;
      for (let wrap = -1; wrap <= 1; wrap++) {
        const shift = wrap * WORLD_W;
        const tx = originX + shift * factor;
        if (tx + WORLD_W * factor < 0 || tx > viewW) continue;
        ctx.save();
        ctx.translate(tx, originY);
        ctx.scale(factor, factor);
        ctx.stroke(contourPath);
        ctx.restore();
      }
    }

    // Pass 5: Garden HQ & Branch Pins + Pulsing Active/MVU Beacon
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

        // Pin diamond/dot
        const r = pin.primary ? (isSelected ? 4.4 : 3.4) : 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 2.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10,14,16,0.72)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? mixColor(accent, 0.25, 1, 1) : (pin.primary ? mixColor(accent, 0.1, 0, 0.82) : 'rgba(235,240,238,0.75)');
        ctx.fill();

        if (pin.primary && (isSelected || vp.zoom >= 2.2)) {
          ctx.font = '700 9.5px "JetBrains Mono", "Microsoft YaHei", sans-serif';
          const tag = d.hqName + (isMvu ? ' · 当前' : '');
          const tw = ctx.measureText(tag).width;
          const bx = pt.x + 8;
          const by = pt.y - 8;
          ctx.fillStyle = 'rgba(12,16,18,0.84)';
          ctx.fillRect(bx - 3, by - 9, tw + 8, 13);
          ctx.strokeStyle = isSelected ? mixColor(accent, 0, 0, 0.78) : 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(bx - 3, by - 9, tw + 8, 13);
          ctx.fillStyle = isSelected ? mixColor(accent, 0.35, 1, 1) : '#e2e8e4';
          ctx.fillText(tag, bx + 1, by + 1);
        }
      }
    }

    // Pass 6: Player Live Location Tactical Blue Arrow (always on top of countries & HQ pins)
    const playerPos = state.playerPos;
    if (playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.y)) {
      const pt = worldToScreen(playerPos.x, playerPos.y, vp, viewW, viewH);
      if (pt.x >= -24 && pt.x <= viewW + 24 && pt.y >= -24 && pt.y <= viewH + 24) {
        // Soft sky-blue radial aura
        const aura = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 18);
        aura.addColorStop(0, 'rgba(56,189,248,0.44)');
        aura.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
        ctx.fill();

        // Expanding blue sonar pulse ring
        const rPulse = 7 + pulse * 14;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56,189,248,' + Math.max(0, 0.9 - pulse * 0.9).toFixed(3) + ')';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Tactical Blue Navigation Arrow (notched chevron)
        ctx.save();
        ctx.translate(pt.x, pt.y);
        // Drop shadow
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(7.5, 9.5);
        ctx.lineTo(0, 6);
        ctx.lineTo(-7.5, 9.5);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fill();

        // Main blue chevron body
        const grad = ctx.createLinearGradient(0, -10, 0, 7);
        grad.addColorStop(0, '#7DD3FC');
        grad.addColorStop(0.55, '#0EA5E9');
        grad.addColorStop(1, '#1D4ED8');
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7.5, 6.5);
        ctx.lineTo(0, 3);
        ctx.lineTo(-7.5, 6.5);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Subtle left-wing bright specular facet
        ctx.beginPath();
        ctx.moveTo(0, -9.2);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-6.2, 5.4);
        ctx.closePath();
        ctx.fillStyle = 'rgba(224,242,254,0.28)';
        ctx.fill();
        ctx.restore();

        // Floating blue player location tag above the arrow
        const pTag = '▶ ' + (state.playerName ? (state.playerName + ' · ') : '') + (playerPos.shortLabel || '当前位置');
        ctx.font = '800 9.5px "JetBrains Mono", "Microsoft YaHei", sans-serif';
        const ptw = ctx.measureText(pTag).width;
        const pbx = Math.max(10, Math.min(viewW - ptw - 18, pt.x - ptw * 0.5 - 4));
        const pby = Math.max(54, pt.y - 24);
        ctx.fillStyle = 'rgba(7,16,26,0.92)';
        ctx.fillRect(pbx, pby, ptw + 9, 14);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(pbx, pby, ptw + 9, 14);
        ctx.fillStyle = '#BAE6FD';
        ctx.fillText(pTag, pbx + 4.5, pby + 10.5);
      }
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
    hitTestCountry
  };
})();
