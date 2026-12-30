(function () {
  'use strict';

  // Generate centered hexagonal spiral coordinates (0,0) -> ring 1 (6) -> ring 2 (12) -> ...
  function generateHexCoords(count, spacing) {
    const coords = [];
    if (count <= 0) return coords;
    const hexDirs = [
      [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]
    ];
    const axialToPixel = (q, r) => ({
      x: spacing * (q + r * 0.5),
      y: spacing * (Math.sqrt(3) * 0.5 * r)
    });

    coords.push(axialToPixel(0, 0));
    let ring = 1;
    while (coords.length < count) {
      let q = 0;
      let r = -ring;
      for (let side = 0; side < 6 && coords.length < count; side++) {
        for (let step = 0; step < ring && coords.length < count; step++) {
          coords.push(axialToPixel(q, r));
          q += hexDirs[side][0];
          r += hexDirs[side][1];
        }
      }
      ring += 1;
    }
    return coords;
  }

  function mountHoneycomb(container, apps, opts) {
    if (!container) return () => {};
    const list = Array.isArray(apps) ? apps : [];
    const onLaunch = opts && opts.onLaunch;
    const onFocusChange = opts && opts.onFocusChange;
    const esc = (window.LPHudViews && window.LPHudViews.esc) || ((s) => String(s == null ? '' : s));
    const assets = window.LPHudAssets || { ICONS: {} };
    const svgLib = window.LPHudSvg || { ICONS: {} };

    const spacing = 122;
    const coords = generateHexCoords(list.length, spacing);
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (let i = 0; i < coords.length; i++) {
      if (coords[i].x < minX) minX = coords[i].x;
      if (coords[i].x > maxX) maxX = coords[i].x;
      if (coords[i].y < minY) minY = coords[i].y;
      if (coords[i].y > maxY) maxY = coords[i].y;
    }
    const minPanX = -maxX;
    const maxPanX = -minX;
    const minPanY = -maxY;
    const maxPanY = -minY;
    const maxOverdrag = 24;

    const initIdx = Math.max(0, Math.min(list.length - 1, Number(opts && opts.initialIndex) || 0));
    const initCoord = coords[initIdx] || { x: 0, y: 0 };

    let panX = -initCoord.x;
    let panY = -initCoord.y;
    let vx = 0;
    let vy = 0;
    let dragging = false;
    let pointerId = null;
    let pressedBubble = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let movedDist = 0;
    let dragScale = 1;
    let lastMoveTime = 0;
    let focusedIdx = initIdx;
    let snapIdx = -1;
    let snapDelayTimer = null;
    let wheelIdleTimer = null;
    let rafId = 0;
    let destroyed = false;

    const bubblesHtml = list.map((item, i) => {
      const icoSrc = (assets.ICONS && assets.ICONS[item.icon]) || (!(svgLib.ICONS && svgLib.ICONS[item.icon]) && assets.ICONS && assets.ICONS.ext) || '';
      const artHtml = icoSrc
        ? '<img src="' + icoSrc + '" alt="" draggable="false" aria-hidden="true">'
        : (svgLib.ICONS[item.icon] || svgLib.ICONS.ext || '◈');
      return '<button type="button" class="ef-hc-bubble" data-hc-idx="' + i + '" aria-label="进入 ' + esc(item.name) + '" title="' + esc(item.name) + '">' + artHtml + '</button>';
    }).join('');

    container.innerHTML =
      '<div class="ef-hc-wrap">' +
        '<div class="ef-hc-viewport" id="ef-hc-viewport">' +
          '<div class="ef-hc-reticle" aria-hidden="true"></div>' +
          '<div class="ef-hc-canvas" id="ef-hc-canvas">' + bubblesHtml + '</div>' +
        '</div>' +
        '<div class="ef-hc-focus-bar">' +
          '<span class="ef-hc-focus-name" id="ef-hc-name"></span>' +
        '</div>' +
      '</div>';

    const viewport = container.querySelector('#ef-hc-viewport');
    const bubbleEls = Array.from(container.querySelectorAll('.ef-hc-bubble'));
    const nameEl = container.querySelector('#ef-hc-name');

    function updateFocusBar(idx) {
      const item = list[idx];
      if (!item) return;
      if (nameEl) nameEl.textContent = item.name;
    }

    function findNearestIdx() {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < coords.length; i++) {
        const d = Math.hypot(coords[i].x + panX, coords[i].y + panY);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      return bestIdx;
    }

    function layoutBubbles() {
      let bestIdx = 0;
      let bestDist = Infinity;

      for (let i = 0; i < bubbleEls.length; i++) {
        const rx = coords[i].x + panX;
        const ry = coords[i].y + panY;
        const dist = Math.hypot(rx, ry);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }

        // Apple Watch spherical fisheye: center ~1.68x (~170% radius), smooth shrink toward rim
        const norm = Math.min(1.35, dist / 236);
        const baseScale = Math.max(0.44, 1.12 - 0.54 * Math.pow(norm, 1.35));
        const centerBoost = 0.56 * Math.exp(-(dist * dist) / (2 * 64 * 64));
        const scale = baseScale + centerBoost;

        // Gentle radial breathing room around enlarged center bubble + soft spherical pull at edge
        const pull = 1 - 0.14 * Math.pow(Math.min(1.15, norm), 1.6);
        const ringPush = dist > 8 ? (14 * Math.exp(-Math.pow(dist - 108, 2) / (2 * 44 * 44))) : 0;
        const ux = dist > 0.001 ? (rx / dist) : 0;
        const uy = dist > 0.001 ? (ry / dist) : 0;
        const sx = rx * pull + ux * ringPush;
        const sy = ry * pull + uy * ringPush;
        const opacity = Math.max(0.20, 1 - 0.64 * Math.pow(Math.max(0, norm - 0.52), 1.4));

        const el = bubbleEls[i];
        el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
        el.style.opacity = opacity.toFixed(2);
      }

      if (bestIdx !== focusedIdx) {
        bubbleEls[focusedIdx]?.classList.toggle('is-center', false);
        bubbleEls[bestIdx]?.classList.toggle('is-center', true);
        focusedIdx = bestIdx;
        updateFocusBar(focusedIdx);
        if (typeof onFocusChange === 'function') onFocusChange(list[focusedIdx], focusedIdx);
      }
    }

    function scheduleDelayedSnap(delayMs) {
      if (snapDelayTimer) clearTimeout(snapDelayTimer);
      snapDelayTimer = setTimeout(() => {
        snapDelayTimer = null;
        if (destroyed || dragging) return;
        snapIdx = findNearestIdx();
        ensureLoop();
      }, delayMs);
    }

    function stepPhysics() {
      rafId = 0;
      if (destroyed) return;

      let keepRunning = false;

      if (!dragging) {
        const clampedX = Math.max(minPanX, Math.min(maxPanX, panX));
        const clampedY = Math.max(minPanY, Math.min(maxPanY, panY));
        const overX = panX - clampedX;
        const overY = panY - clampedY;
        const speed = Math.hypot(vx, vy);

        if (Math.abs(overX) > 0.35 || Math.abs(overY) > 0.35) {
          // Return to the cluster without overshooting.
          panX += (clampedX - panX) * 0.18;
          panY += (clampedY - panY) * 0.18;
          vx *= 0.6;
          vy *= 0.6;
          snapIdx = -1;
          keepRunning = true;
        } else if (speed >= 0.6 && snapIdx < 0) {
          // Smooth inertia glide inside bounds
          panX += vx;
          panY += vy;
          vx *= 0.90;
          vy *= 0.90;
          if (panX < minPanX - maxOverdrag) { panX = minPanX - maxOverdrag; vx = 0; }
          if (panX > maxPanX + maxOverdrag) { panX = maxPanX + maxOverdrag; vx = 0; }
          if (panY < minPanY - maxOverdrag) { panY = minPanY - maxOverdrag; vy = 0; }
          if (panY > maxPanY + maxOverdrag) { panY = maxPanY + maxOverdrag; vy = 0; }
          keepRunning = true;
        } else if (snapIdx >= 0 && coords[snapIdx]) {
          // Settle promptly instead of repainting the whole cluster for many seconds.
          const tx = -coords[snapIdx].x;
          const ty = -coords[snapIdx].y;
          const dx = tx - panX;
          const dy = ty - panY;
          vx = 0;
          vy = 0;
          if (Math.hypot(dx, dy) < 0.18) {
            panX = tx;
            panY = ty;
            snapIdx = -1;
          } else {
            panX += dx * 0.20;
            panY += dy * 0.20;
            keepRunning = true;
          }
        } else if (coords.length > 0 && !snapDelayTimer) {
          // Wait briefly after stopping, then slowly glide nearest APP to center
          vx = 0;
          vy = 0;
          const nearest = findNearestIdx();
          if (Math.hypot(-coords[nearest].x - panX, -coords[nearest].y - panY) >= 0.5) {
            scheduleDelayedSnap(90);
          }
        }
      }

      layoutBubbles();

      if (keepRunning) {
        rafId = requestAnimationFrame(stepPhysics);
      }
    }

    function ensureLoop() {
      if (!rafId && !destroyed) rafId = requestAnimationFrame(stepPhysics);
    }

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (dragging || e.isPrimary === false) return;
      dragging = true;
      snapIdx = -1;
      if (snapDelayTimer) { clearTimeout(snapDelayTimer); snapDelayTimer = null; }
      if (wheelIdleTimer) { clearTimeout(wheelIdleTimer); wheelIdleTimer = null; }
      pointerId = e.pointerId;
      // Pointer coordinates are already rotated by the browser, but not scaled into dial units.
      const width = viewport.getBoundingClientRect?.().width;
      dragScale = width && viewport.offsetWidth ? viewport.offsetWidth / width : 1;
      lastMoveTime = e.timeStamp;
      pressedBubble = e.target && e.target.closest ? e.target.closest('.ef-hc-bubble') : null;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      movedDist = 0;
      vx = 0;
      vy = 0;
      if (viewport) {
        viewport.classList.add('is-dragging');
        if (viewport.setPointerCapture) {
          try { viewport.setPointerCapture(pointerId); } catch (_) {}
        }
      }
      ensureLoop();
    };

    const onPointerMove = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = (e.clientX - lastX) * dragScale;
      const dy = (e.clientY - lastY) * dragScale;
      const dt = Math.max(8, e.timeStamp - lastMoveTime || 16);
      lastMoveTime = e.timeStamp;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist = Math.max(movedDist, Math.hypot(lastX - startX, lastY - startY));

      // Progressive edge cushion: tight resistance near/past cluster bounds so huge voids never appear
      const outX = (panX < minPanX && dx < 0) || (panX > maxPanX && dx > 0);
      const outY = (panY < minPanY && dy < 0) || (panY > maxPanY && dy > 0);
      const nextX = panX + dx * (outX ? 0.20 : 1);
      const nextY = panY + dy * (outY ? 0.20 : 1);
      panX = Math.max(minPanX - maxOverdrag, Math.min(maxPanX + maxOverdrag, nextX));
      panY = Math.max(minPanY - maxOverdrag, Math.min(maxPanY + maxOverdrag, nextY));
      const glide = Math.min(0.65, 6 / dt);
      vx = outX ? 0 : Math.max(-12, Math.min(12, dx * glide));
      vy = outY ? 0 : Math.max(-12, Math.min(12, dy * glide));
      ensureLoop();
    };

    const finishDrag = (e, cancelled) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      const btn = pressedBubble;
      pressedBubble = null;
      if (viewport) {
        viewport.classList.remove('is-dragging');
        if (viewport.releasePointerCapture && pointerId !== null) {
          try { viewport.releasePointerCapture(pointerId); } catch (_) {}
        }
      }
      pointerId = null;
      const distance = Math.max(movedDist, Math.hypot((e.clientX ?? lastX) - startX, (e.clientY ?? lastY) - startY));
      if (cancelled || distance < 9 || e.timeStamp - lastMoveTime > 80) vx = vy = 0;
      if (!cancelled && distance < 9) {
        if (btn) {
          const idx = Number(btn.getAttribute('data-hc-idx'));
          if (Number.isInteger(idx) && list[idx] && typeof onLaunch === 'function') {
            onLaunch(list[idx], idx);
            return;
          }
        }
      }
      ensureLoop();
    };

    const onPointerUp = (e) => finishDrag(e, false);
    const onPointerCancel = (e) => finishDrag(e, true);
    const onBubbleClick = (e) => {
      // Pointer taps launch on release because capture retargets their click to the viewport.
      // Native keyboard and accessibility activation still arrive as a zero-detail click.
      if (e.detail !== 0 || e.pointerType || dragging || destroyed) return;
      const idx = Number(e.currentTarget.getAttribute('data-hc-idx'));
      if (list[idx] && typeof onLaunch === 'function') onLaunch(list[idx], idx);
    };
    bubbleEls.forEach((bubble) => bubble.addEventListener('click', onBubbleClick));

    const onWheel = (e) => {
      e.preventDefault();
      snapIdx = -1;
      if (snapDelayTimer) { clearTimeout(snapDelayTimer); snapDelayTimer = null; }
      vx -= (e.deltaX || 0) * 0.12;
      vy -= (e.deltaY || 0) * 0.12;
      if (wheelIdleTimer) clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => {
        wheelIdleTimer = null;
        scheduleDelayedSnap(90);
      }, 140);
      ensureLoop();
    };

    if (viewport) {
      viewport.addEventListener('pointerdown', onPointerDown);
      viewport.addEventListener('pointermove', onPointerMove);
      viewport.addEventListener('pointerup', onPointerUp);
      viewport.addEventListener('pointercancel', onPointerCancel);
      viewport.addEventListener('lostpointercapture', onPointerCancel);
      viewport.addEventListener('wheel', onWheel, { passive: false });
    }

    bubbleEls[focusedIdx]?.classList.toggle('is-center', true);
    updateFocusBar(focusedIdx);
    layoutBubbles();

    return function destroy() {
      destroyed = true;
      bubbleEls.forEach((bubble) => bubble.removeEventListener('click', onBubbleClick));
      if (snapDelayTimer) { clearTimeout(snapDelayTimer); snapDelayTimer = null; }
      if (wheelIdleTimer) { clearTimeout(wheelIdleTimer); wheelIdleTimer = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (viewport) {
        viewport.removeEventListener('pointerdown', onPointerDown);
        viewport.removeEventListener('pointermove', onPointerMove);
        viewport.removeEventListener('pointerup', onPointerUp);
        viewport.removeEventListener('pointercancel', onPointerCancel);
        viewport.removeEventListener('lostpointercapture', onPointerCancel);
        viewport.removeEventListener('wheel', onWheel);
      }
    };
  }

  window.LPHudHomeHoneycomb = {
    generateHexCoords,
    mountHoneycomb
  };
})();
