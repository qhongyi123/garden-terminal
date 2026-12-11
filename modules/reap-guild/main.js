(function () {
  'use strict';
  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' }
  ];
  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null;
  const orient = () => (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  const syncOrient = () => { const w = portalEl && portalEl.querySelector('.ef-stub-win'); if (w) w.setAttribute('data-orientation', orient()); };
  const setFocus = (on) => { const s = typeof document !== 'undefined' && document.getElementById('ef-stage'); if (s && s.classList) s.classList.toggle('is-app-focus', Boolean(on)); };
  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) { window.removeEventListener('resize', syncOrient); window.removeEventListener('orientationchange', syncOrient); }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }
  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering'); portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => { closeTimer = null; if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home'); else teardown(); }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
  }
  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    portalEl = document.createElement('div');
    portalEl.id = 'rg-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' + METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') + '</div>' +
      '<div class="ef-stub-win" data-orientation="' + orient() + '" style="--stub-hdr-a:#8a6c20;--stub-hdr-b:#bfa03b;--stub-accent:#7d6018;--stub-chip-bg:#f5eed4">' +
        '<header class="ef-stub-hdr"><div class="ef-stub-title"><span>🌾</span><span>割麦委托</span><span class="ef-stub-tag">REAP GUILD</span></div><button type="button" class="ef-stub-back" id="rg-back">← 返回主界面</button></header>' +
        '<main class="ef-stub-body"><div class="ef-stub-card"><div class="ef-stub-ico">🌾</div><div class="ef-stub-name">割麦委托 APP</div><div class="ef-stub-desc">割麦小屋高薪兼职与短期外勤委托大厅，支持赏金筛选、接单评价与花园币担保结算（空壳已就绪，待开发）。</div><span class="ef-stub-pill">开发中 · 待填充内容</span></div></main>' +
      '</div>';
    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });
    const b = portalEl.querySelector('#rg-back'); if (b) b.onclick = closeBack;
    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('resize', syncOrient, { passive: true }); window.addEventListener('orientationchange', syncOrient, { passive: true }); }
  }
  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'reap-guild', name: '割麦委托', routePrefix: 'rg:',
      wheel: { id: 'rg:open', name: '割麦委托\nReapGuild', icon: 'notes', order: 80 },
      getMeta() { return { kicker: 'GHUD / REAP', title: '割麦委托', code: 'RPG-01' }; },
      render, onLeave: teardown, destroy: teardown
    });
  }
})();
