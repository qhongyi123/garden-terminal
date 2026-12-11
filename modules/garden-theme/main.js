(function () {
  'use strict';

  const PREVIEW_SECONDS = 30;
  const METEORS = [
    { cls: 'is-emerald', mx: '86%', my: '12%', len: '175px', dur: '4.0s', del: '0s' },
    { cls: 'is-white', mx: '62%', my: '20%', len: '145px', dur: '4.7s', del: '0.8s' },
    { cls: 'is-emerald', mx: '92%', my: '38%', len: '190px', dur: '4.3s', del: '1.5s' },
    { cls: 'is-white', mx: '46%', my: '14%', len: '135px', dur: '5.1s', del: '2.1s' },
    { cls: 'is-emerald', mx: '78%', my: '66%', len: '170px', dur: '4.2s', del: '0.5s' },
    { cls: 'is-white', mx: '84%', my: '82%', len: '150px', dur: '4.9s', del: '1.7s' }
  ];

  let portalEl = null;
  let previewEl = null;
  let previewTick = null;
  let hudCtxRef = null;
  let enterTimer = null;
  let closeTimer = null;

  function orient() {
    return (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  }
  function syncOrient() {
    const win = portalEl && portalEl.querySelector('.ef-stub-win');
    if (win) win.setAttribute('data-orientation', orient());
  }
  function setFocus(on) {
    const st = typeof document !== 'undefined' && document.getElementById('ef-stage');
    if (st && st.classList) st.classList.toggle('is-app-focus', Boolean(on));
  }
  function clearPreviewBanner() {
    if (previewTick) { clearInterval(previewTick); previewTick = null; }
    if (previewEl && previewEl.parentNode) previewEl.parentNode.removeChild(previewEl);
    previewEl = null;
  }
  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }
  function closeBack(onDone) {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
        else teardown();
        if (typeof onDone === 'function') onDone();
      }, 240);
    } else {
      if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
      if (typeof onDone === 'function') onDone();
    }
  }

  function showPreviewBanner(ctx, info) {
    if (typeof document === 'undefined' || !document.body) return;
    clearPreviewBanner();
    let left = PREVIEW_SECONDS;
    let settled = false;
    const label = (info && info.label) ? String(info.label) : '主题修改';

    previewEl = document.createElement('div');
    previewEl.id = 'gtheme-preview-banner';
    previewEl.className = 'gth-preview-bar';
    previewEl.innerHTML =
      '<div class="gth-pv-top">' +
        '<span class="gth-pv-title"><span>🎨</span><span>预览中：' + label + ' · 是否保存并返回？</span></span>' +
        '<span class="gth-pv-timer" id="gth-pv-sec">' + left + 's 后自动返回</span>' +
      '</div>' +
      '<div class="gth-pv-actions">' +
        '<button type="button" class="gth-pv-btn gth-pv-undo" id="gth-pv-undo">撤销并返回</button>' +
        '<button type="button" class="gth-pv-btn gth-pv-save" id="gth-pv-save">保存并返回</button>' +
      '</div>' +
      '<div class="gth-pv-prog"><div class="gth-pv-prog-fill" id="gth-pv-fill"></div></div>';

    const finish = async (shouldUndo) => {
      if (settled) return;
      settled = true;
      clearPreviewBanner();
      if (shouldUndo && info && typeof info.undo === 'function') {
        try { await info.undo(); } catch (_) {}
        if (ctx.showToast) ctx.showToast('THEME // 已撤销并返回花园主题');
      } else {
        if (ctx.showToast) ctx.showToast('THEME // 已保存并返回花园主题');
      }
      if (ctx.openSection) ctx.openSection('gtheme:open');
    };

    previewEl.querySelector('#gth-pv-undo').onclick = () => finish(true);
    previewEl.querySelector('#gth-pv-save').onclick = () => finish(false);
    document.body.appendChild(previewEl);

    const secEl = previewEl.querySelector('#gth-pv-sec');
    const fillEl = previewEl.querySelector('#gth-pv-fill');
    if (fillEl && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (fillEl) fillEl.style.transform = 'scaleX(' + ((left - 1) / PREVIEW_SECONDS) + ')';
      });
    }
    previewTick = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        finish(false);
        return;
      }
      if (secEl) secEl.textContent = left + 's 后自动返回';
      if (fillEl) fillEl.style.transform = 'scaleX(' + Math.max(0, (left - 1) / PREVIEW_SECONDS) + ')';
    }, 1000);
  }

  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    clearPreviewBanner();
    teardown();
    portalEl = document.createElement('div');
    portalEl.id = 'gtheme-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' +
        METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') +
      '</div>' +
      '<div class="ef-stub-win" data-orientation="' + orient() + '" style="--stub-hdr-a:#2e7d4f;--stub-hdr-b:#4caf6d;--stub-accent:#2e7d4f;--stub-chip-bg:#d8f0df">' +
        '<header class="ef-stub-hdr">' +
          '<div class="ef-stub-title"><span>🎨</span><span>花园主题</span><span class="ef-stub-tag">DISPLAY & THEME</span></div>' +
          '<button type="button" class="ef-stub-back" id="gtheme-back">← 返回主界面</button>' +
        '</header>' +
        '<main class="gth-body">' +
          '<div class="gth-card" id="gtheme-display-mount"></div>' +
        '</main>' +
      '</div>';

    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });
    const backBtn = portalEl.querySelector('#gtheme-back');
    if (backBtn) backBtn.onclick = () => closeBack();
    document.body.appendChild(portalEl);

    const mountBox = portalEl.querySelector('#gtheme-display-mount');
    if (mountBox && window.LPHudViews && typeof window.LPHudViews.renderDisplay === 'function') {
      const themeCtx = Object.assign({}, ctx, {
        onDisplayPreview(info) {
          closeBack(() => showPreviewBanner(ctx, info));
        }
      });
      window.LPHudViews.renderDisplay(mountBox, themeCtx);
    }

    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
    }
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'garden-theme',
      name: '花园主题',
      routePrefix: 'gtheme:',
      wheel: { id: 'gtheme:open', name: '花园主题\nTheme', icon: 'display', order: 52 },
      getMeta() { return { kicker: 'GHUD / THEME', title: '花园主题', code: 'THM-01' }; },
      render,
      onLeave: teardown,
      destroy() { clearPreviewBanner(); teardown(); }
    });
  }
})();
