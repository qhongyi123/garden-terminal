(function () {
  'use strict';

  function polar(cx, cy, r, deg) {
    const rad = deg * Math.PI / 180;
    return [+(cx + r * Math.cos(rad)).toFixed(2), +(cy + r * Math.sin(rad)).toFixed(2)];
  }

  function renderBackdropOrbits(svgEl) {
    if (!svgEl) return;
    svgEl.setAttribute('viewBox', '0 0 1440 900');
    svgEl.innerHTML = [
      '<g class="ef-orbit-cw" fill="none">',
      '<circle cx="720" cy="450" r="420" stroke="rgba(255,255,255,0.16)" stroke-width="1.1"/>',
      '<path d="M300 450 A420 420 0 0 1 510 86" stroke="var(--ef-accent)" stroke-opacity="0.14" stroke-width="4"/>',
      '<path d="M300 450 A420 420 0 0 1 510 86" stroke="var(--ef-accent)" stroke-opacity="0.38" stroke-width="1.4"/>',
      '<path d="M1140 450 A420 420 0 0 1 930 814" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>',
      '</g>',
      '<g class="ef-orbit-outer" fill="none">',
      '<circle cx="720" cy="450" r="575" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-dasharray="220 42 22 42"/>',
      '</g>',
      '<g class="ef-techlines-accent" fill="none" stroke="var(--ef-accent)" stroke-linecap="round">',
      '<path d="M988 258 Q954 272 920 296" stroke-opacity="0.62" stroke-width="1.35"/>',
      '<path d="M991 263 Q957 277 923 301" stroke-opacity="0.46" stroke-width="1.2"/>',
      '<path d="M994 268 Q960 282 926 306" stroke-opacity="0.32" stroke-width="1.05"/>',
      '<path d="M466 668 Q502 652 538 626" stroke-opacity="0.62" stroke-width="1.35"/>',
      '<path d="M469 673 Q505 657 541 631" stroke-opacity="0.46" stroke-width="1.2"/>',
      '<path d="M472 678 Q508 662 544 636" stroke-opacity="0.32" stroke-width="1.05"/>',
      '</g>'
    ].join('');
  }

  function renderBackdropArt(containerEl) {
    if (!containerEl) return;
    const A = window.LPHudAssets && window.LPHudAssets.EF;
    if (!A) return;
    containerEl.innerHTML = [
      '<div class="ef-deco-out-rotor">',
      '<img class="ef-side-wing is-left" src="' + A.sideWing + '" alt="" draggable="false">',
      '<img class="ef-side-wing is-right" src="' + A.sideWing + '" alt="" draggable="false">',
      '</div>',
      '<div class="ef-outring-rotor">',
      '<svg class="ef-outring-svg" viewBox="0 0 1440 900" aria-hidden="true">',
      '<circle cx="720" cy="450" r="492" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>',
      '<path d="M228 450 A492 492 0 0 0 474 876" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.5"/>',
      '<path d="M1212 450 A492 492 0 0 0 966 24" fill="none" stroke="var(--ef-accent)" stroke-opacity="0.34" stroke-width="1.5"/>',
      '</svg>',
      '<img class="ef-bg-dot d1" src="' + A.out2Ring + '" alt="" draggable="false">',
      '<img class="ef-bg-dot d2" src="' + A.out2Ring + '" alt="" draggable="false">',
      '<img class="ef-bg-dot d3" src="' + A.out2Ring + '" alt="" draggable="false">',
      '<img class="ef-bg-dot d4" src="' + A.out2Ring + '" alt="" draggable="false">',
      '<img class="ef-bg-dot d5" src="' + A.out2Ring + '" alt="" draggable="false">',
      '<img class="ef-bg-dot d6" src="' + A.out2Ring + '" alt="" draggable="false">',
      '</div>',
      '<div class="ef-backdrop-frame">',
      '<img class="ef-bg-plus p1" src="' + A.plusFx + '" alt="" draggable="false">',
      '<img class="ef-bg-plus p2" src="' + A.plusFx + '" alt="" draggable="false">',
      '<img class="ef-bg-plus p3" src="' + A.plusFx + '" alt="" draggable="false">',
      '<img class="ef-bg-plus p4" src="' + A.plusFx + '" alt="" draggable="false">',
      '</div>'
    ].join('');
  }

  function renderDialRings(containerEl) {
    if (!containerEl) return;
    const A = window.LPHudAssets && window.LPHudAssets.EF;
    if (!A) return;
    containerEl.innerHTML = [
      '<img class="ef-ring-img ef-ring-out" src="' + A.outRing + '" alt="" draggable="false">',
      '<img class="ef-ring-img ef-ring-out1" src="' + A.out1Ring + '" alt="" draggable="false">',
      '<img class="ef-ring-img ef-ring-loop" src="' + A.mainLoopBg + '" alt="" draggable="false">',
      '<img class="ef-ring-img ef-ring-mid" src="' + A.midRing + '" alt="" draggable="false">',
      '<img class="ef-ring-inarc is-left" src="' + A.inRingArc + '" alt="" draggable="false">',
      '<img class="ef-ring-inarc is-right" src="' + A.inRingArc + '" alt="" draggable="false">',
      '<div class="ef-ring-tri-orbit">',
      '<img class="ef-ring-tri t1 ef-tri-self-a" src="' + A.triangleFx + '" alt="" draggable="false">',
      '<img class="ef-ring-tri t2 ef-tri-self-b" src="' + A.triangleFx + '" alt="" draggable="false">',
      '<img class="ef-ring-tri t3 ef-tri-self-c" src="' + A.triangleFx + '" alt="" draggable="false">',
      '</div>'
    ].join('');
  }

  function renderCoreRings(svgEl) {
    if (!svgEl) return;
    const dots = [];
    for (let r = 136; r <= 228; r += 36) {
      const n = Math.round(r / 9.5);
      for (let j = 0; j < n; j++) {
        const [cx, cy] = polar(302, 302, r, j * (360 / n) + r);
        dots.push('<circle cx="' + cx + '" cy="' + cy + '" r="1.15" fill="rgba(255,255,255,0.16)"/>');
      }
    }
    svgEl.setAttribute('viewBox', '0 0 604 604');
    svgEl.innerHTML = [
      '<g fill="none">',
      '<g class="ef-dots-drift">',
      '<circle cx="302" cy="302" r="176" stroke="rgba(255,255,255,0.12)" stroke-width="1" stroke-dasharray="44 16"/>',
      dots.join(''),
      '</g>',
      '<g class="ef-inner-cw">',
      '<circle cx="302" cy="302" r="118" stroke="var(--ef-accent)" stroke-opacity="0.2" stroke-width="1.2" stroke-dasharray="28 14"/>',
      '</g>',
      '</g>'
    ].join('');
  }

  function renderBottomWedges(containerEl) {
    if (!containerEl) return;
    const A = window.LPHudAssets && window.LPHudAssets.EF;
    const I = window.LPHudAssets && window.LPHudAssets.ICONS;
    if (!A || !I) return;
    containerEl.innerHTML = [
      '<button type="button" class="ef-wedge-plate is-left" id="ef-arc-left" aria-label="世界地图">',
      '<span class="ef-wedge-back" aria-hidden="true"></span>',
      '<span class="ef-wedge-face" aria-hidden="true">',
      '<span class="ef-wedge-fill"></span>',
      '<img class="ef-wedge-tex" src="' + A.wedgeLeft + '" alt="" draggable="false">',
      '<img class="ef-wedge-light" src="' + A.wedgeLeft + '" alt="" draggable="false">',
      '<img class="ef-wedge-aim" src="' + A.aimWedge + '" alt="" draggable="false">',
      '<span class="ef-wedge-content">',
      '<img class="ef-wedge-ico" src="' + (I.worldMap || I.storage) + '" alt="" draggable="false">',
      '<span class="ef-wedge-txt">世界地图</span>',
      '</span>',
      '</span>',
      '</button>',
      '<button type="button" class="ef-wedge-plate is-right" id="ef-arc-right" aria-label="实时日志">',
      '<span class="ef-wedge-back" aria-hidden="true"></span>',
      '<span class="ef-wedge-face" aria-hidden="true">',
      '<span class="ef-wedge-fill"></span>',
      '<img class="ef-wedge-tex" src="' + A.wedgeRight + '" alt="" draggable="false">',
      '<img class="ef-wedge-light" src="' + A.wedgeRight + '" alt="" draggable="false">',
      '<img class="ef-wedge-aim" src="' + A.aimWedge + '" alt="" draggable="false">',
      '<span class="ef-wedge-content">',
      '<span class="ef-wedge-txt">实时日志</span>',
      '<img class="ef-wedge-ico" src="' + I.activity + '" alt="" draggable="false">',
      '</span>',
      '</span>',
      '</button>'
    ].join('');
  }

  function renderLeftArcNav(containerEl, items, activeId) {
    if (!containerEl) return;
    const A = window.LPHudAssets && window.LPHudAssets.EF;
    const I = window.LPHudAssets && window.LPHudAssets.ICONS;
    if (!A || !I) return;
    const key = JSON.stringify(items.map((item) => [item.id, item.lbl, item.icon]));
    if (containerEl.__lpPlateKey === key) {
      containerEl.querySelectorAll('[data-sec]').forEach((button) => {
        const active = button.getAttribute('data-sec') === activeId;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      return;
    }
    const plates = [A.rightBtn1, A.rightBtn2, A.rightBtn3, A.rightBtn4];
    const aims = [A.aimRightBtn1, A.aimRightBtn2, A.aimRightBtn3, A.aimRightBtn4];
    const decos = [A.decoBtn1, A.decoBtn2, '', ''];

    const cables = [
      '<svg class="ef-left-cables" viewBox="0 0 260 440" aria-hidden="true">',
      '<g transform="translate(2,4)" stroke="rgba(0,0,0,0.48)" stroke-width="2.2" fill="none" stroke-linecap="round">',
      '<path d="M180 54 C210 62 228 74 246 88"/><path d="M150 154 C182 154 206 158 228 164"/>',
      '<path d="M148 252 C180 250 204 246 226 240"/><path d="M168 344 C198 334 220 322 242 308"/>',
      '</g>',
      '<g stroke="rgba(235,242,238,0.56)" stroke-width="1.25" fill="none" stroke-linecap="round">',
      '<path d="M181 50 C211 58 229 70 247 84"/>',
      '<path d="M180 54 C210 62 228 74 246 88"/>',
      '<path d="M179 58 C209 66 227 78 245 92"/>',
      '<path d="M150 150 C182 150 206 154 228 160"/>',
      '<path d="M150 154 C182 154 206 158 228 164"/>',
      '<path d="M150 158 C182 158 206 162 228 168"/>',
      '<path d="M148 248 C180 246 204 242 226 236"/>',
      '<path d="M148 252 C180 250 204 246 226 240"/>',
      '<path d="M148 256 C180 254 204 250 226 244"/>',
      '<path d="M167 340 C197 330 219 318 241 304"/>',
      '<path d="M168 344 C198 334 220 322 242 308"/>',
      '<path d="M169 348 C199 338 221 326 243 312"/>',
      '</g>',
      '</svg>'
    ].join('');

    const btns = items.map((item, idx) => {
      const slot = idx + 1;
      const isAct = activeId === item.id;
      const icoSrc = I[item.icon] || I.system;
      const decoHtml = decos[idx]
        ? '<img class="ef-plate-deco" src="' + decos[idx] + '" alt="" draggable="false" aria-hidden="true">'
        : '';
      return [
        '<button type="button" class="ef-arc-plate-btn is-slot-' + slot + (isAct ? ' is-active' : '') + '" data-sec="' + item.id + '" aria-pressed="' + (isAct ? 'true' : 'false') + '">',
        '<img class="ef-plate-shadow" src="' + plates[idx] + '" alt="" draggable="false" aria-hidden="true">',
        '<span class="ef-plate-face" aria-hidden="true">',
        '<img class="ef-plate-bg" src="' + plates[idx] + '" alt="" draggable="false">',
        decoHtml,
        '<span class="ef-plate-body">',
        '<img class="ef-plate-ico" src="' + icoSrc + '" alt="" draggable="false">',
        '<span class="ef-plate-lbl">' + item.lbl + '</span>',
        '</span>',
        '<img class="ef-plate-aim" src="' + aims[idx] + '" alt="" draggable="false">',
        '</span>',
        '</button>'
      ].join('');
    }).join('');

    containerEl.innerHTML = cables + btns;
    containerEl.__lpPlateKey = key;
  }

  const ICONS = {
    mode: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/></svg>',
    system: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
    display: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>',
    prompts: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    power: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/></svg>',
    monitor: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="16 7 21 7 21 12"/></svg>',
    notes: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h11l3 3v15H5V3z"/><path d="M9 11h6M9 15h4"/></svg>',
    wallpaper: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-6 6"/></svg>',
    api: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h4l2-5 4 10 2-5h4"/></svg>',
    clock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    contacts: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    forum: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h7M7 17h4"/></svg>',
    discover: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    moments: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>',
    profile: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    gardenGate: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M6 20V11a6 6 0 0 1 12 0v9"/><path d="M12 20v-7"/><path d="M12 13c0-2.5-2.2-4-4-4 0 2 1.4 4 4 4Z"/><path d="M12 13c0-2.5 2.2-4 4-4 0 2-1.4 4-4 4Z"/></svg>',
    pollenHeart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.4l-1.3-1.2C6.2 15.1 3.5 12.6 3.5 9.4A4.4 4.4 0 0 1 7.9 5c1.6 0 3.1.8 4.1 2.1C13 5.8 14.5 5 16.1 5a4.4 4.4 0 0 1 4.4 4.4c0 3.2-2.7 5.7-7.2 9.8L12 20.4z"/><path d="M19 3v3M17.5 4.5h3"/></svg>',
    ext: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7"/></svg>',
    emblem: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7"/><circle cx="12" cy="12" r="3.5"/></svg>'
  };

  window.LPHudSvg = {
    renderBackdropOrbits,
    renderBackdropArt,
    renderDialRings,
    renderCoreRings,
    renderBottomWedges,
    renderLeftArcNav,
    ICONS
  };
})();
