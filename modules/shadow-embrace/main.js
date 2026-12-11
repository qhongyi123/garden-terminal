(function () {
  'use strict';

  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' },
    { cls: 'is-white', mx: '86%', my: '80%', len: '150px', dur: '4.8s', del: '1.8s' }
  ];

  let portalEl = null;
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
  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
        else teardown();
      }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) {
      hudCtxRef.openSection('home');
    }
  }

  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    portalEl = document.createElement('div');
    portalEl.id = 'se-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' +
        METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') +
      '</div>' +
      '<div class="ef-stub-win" data-orientation="' + orient() + '" style="--stub-hdr-a:#3b2d54;--stub-hdr-b:#654c8a;--stub-accent:#4e3a6e;--stub-chip-bg:#eae3f4">' +
        '<header class="ef-stub-hdr">' +
          '<div class="ef-stub-title"><span>🌙</span><span>暗影之拥</span><span class="ef-stub-tag">SHADOW EMBRACE</span></div>' +
          '<button type="button" class="ef-stub-back" id="se-back">← 返回主界面</button>' +
        '</header>' +
        '<main class="ef-stub-body">' +
          '<div class="ef-stub-card">' +
            '<div class="ef-stub-ico">🌙</div>' +
            '<div class="ef-stub-name">暗影之拥 APP</div>' +
            '<div class="ef-stub-desc">影子市场与地下暗网专属入口空壳已就绪，已接入主界面蜂巢/划屏、外围淡出转场与顶部多任务切换轮盘，等待后续填充具体功能。</div>' +
            '<span class="ef-stub-pill">开发中 · 待填充内容</span>' +
          '</div>' +
        '</main>' +
      '</div>';

    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });
    const backBtn = portalEl.querySelector('#se-back');
    if (backBtn) backBtn.onclick = closeBack;
    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
    }
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'shadow-embrace',
      name: '暗影之拥',
      routePrefix: 'se:',
      wheel: { id: 'se:open', name: '暗影之拥\nShadow', icon: 'region', order: 60 },
      getMeta() { return { kicker: 'GHUD / SHADOW', title: '暗影之拥', code: 'SHD-01' }; },
      render,
      onLeave: teardown,
      destroy: teardown
    });
  }
})();
