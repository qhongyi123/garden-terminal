(function () {
  'use strict';

  const OPENING_BASE_URL = 'https://qhongyi123.github.io/Gardenkaiju/';

  function installParentBridge(ctx, onOpeningSent) {
    if (typeof window === 'undefined') return;
    window.__LP_OPENING_BRIDGE__ = {
      async triggerSlash(cmd) {
        const textCmd = String(cmd || '');
        const hostMode = Boolean(ctx && ctx.bridge && ctx.bridge.isHostMode && ctx.bridge.isHostMode());
        console.log('[GardenOpening][BRIDGE] triggerSlash ->', { hostMode, len: textCmd.length, preview: textCmd.slice(0, 120) });
        if (!ctx || !ctx.bridge) { console.warn('[GardenOpening][BRIDGE] missing ctx.bridge'); return ''; }
        try {
          const r = await ctx.bridge.request('host:runSlash', { command: textCmd });
          console.log('[GardenOpening][BRIDGE] triggerSlash response <-', r);
          if (/^\s*\/(?:sendas|send|sys)\b/i.test(textCmd)) {
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
              try { window.dispatchEvent(new CustomEvent('lp-opening-loaded', { detail: { preview: textCmd.slice(0, 120) } })); } catch (_) {}
            }
            if (typeof onOpeningSent === 'function') {
              setTimeout(() => {
                try { onOpeningSent(textCmd); } catch (e) { console.error('[GardenOpening][BRIDGE] onOpeningSent err:', e); }
              }, 350);
            }
          }
          return r && r.result !== undefined ? r.result : '';
        } catch (err) {
          console.error('[GardenOpening][BRIDGE] triggerSlash error:', err);
          if (ctx.showToast) ctx.showToast('发送开局失败：' + ((err && err.message) || '未知错误'));
          throw err;
        }
      },
      async getLorebooks() {
        console.log('[GardenOpening][BRIDGE] getLorebooks ->');
        if (!ctx || !ctx.bridge) return [];
        try {
          const r = await ctx.bridge.request('worldbook:getLorebooks', {});
          console.log('[GardenOpening][BRIDGE] getLorebooks <-', r && r.books ? r.books.length : r);
          return (r && Array.isArray(r.books)) ? r.books : [];
        } catch (err) {
          console.error('[GardenOpening][BRIDGE] getLorebooks error:', err);
          return [];
        }
      },
      async getLorebookEntries(bookName, options) {
        console.log('[GardenOpening][BRIDGE] getLorebookEntries ->', bookName, options);
        if (!ctx || !ctx.bridge) return [];
        try {
          const r = await ctx.bridge.request('worldbook:getLorebookEntries', { bookName, options });
          console.log('[GardenOpening][BRIDGE] getLorebookEntries <-', bookName, r && r.entries ? r.entries.length : r);
          return (r && Array.isArray(r.entries)) ? r.entries : [];
        } catch (err) {
          console.error('[GardenOpening][BRIDGE] getLorebookEntries error:', err);
          return [];
        }
      },
      async setLorebookEntries(bookName, updates) {
        console.log('[GardenOpening][BRIDGE] setLorebookEntries ->', bookName, Array.isArray(updates) ? updates.length : updates);
        if (!ctx || !ctx.bridge) return;
        try {
          const r = await ctx.bridge.request('worldbook:setLorebookEntries', { bookName, updates });
          console.log('[GardenOpening][BRIDGE] setLorebookEntries <-', r);
        } catch (err) {
          console.error('[GardenOpening][BRIDGE] setLorebookEntries error:', err);
          throw err;
        }
      }
    };
  }

  function buildBridgeShim() {
    return [
      '<base href="' + OPENING_BASE_URL + '">',
      '<style>',
      'html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#f4fbf6!important;scrollbar-width:none;-ms-overflow-style:none}',
      'body>*,.container,.app-container,.main-container,#app{box-sizing:border-box!important;max-width:100%!important;width:100%!important;height:100%!important;margin:0!important;border-radius:0!important;box-shadow:none!important}',
      '.card-grid{box-sizing:border-box!important;display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr))!important;gap:10px!important;column-count:unset!important;align-items:start!important;flex:none!important;min-width:0!important;max-width:100%!important;width:100%!important;height:auto!important;overflow:visible!important}',
      '.card-grid>.start-card,.card-grid>.collection-card{box-sizing:border-box!important;min-width:0!important;max-width:100%!important;width:100%!important;margin:0!important;break-inside:auto!important;-webkit-column-break-inside:auto!important}',
      '.card-grid .card-filename,.card-grid .card-tags,.card-grid .card-meta{min-width:0!important;max-width:100%!important;overflow-wrap:anywhere!important}',
      '.card-grid .card-tag{box-sizing:border-box!important;max-width:100%!important;white-space:normal!important;overflow-wrap:anywhere!important}',
      '::-webkit-scrollbar{display:none}',
      '</style>',
      '<script>',
      '(function(){',
      '  var b = window.parent && window.parent.__LP_OPENING_BRIDGE__;',
      '  console.log("[GardenOpening][SHIM] init, hasParentBridge=" + Boolean(b));',
      '  if (!b) return;',
      '  window.triggerSlash = function(cmd){ return b.triggerSlash(cmd); };',
      '  window.getLorebooks = function(){ return b.getLorebooks(); };',
      '  window.getLorebookEntries = function(name, opts){ return b.getLorebookEntries(name, opts); };',
      '  window.setLorebookEntries = function(name, updates){ return b.setLorebookEntries(name, updates); };',
      '})();',
      '<\/script>'
    ].join('');
  }

  // Only the embedded opening uses one scroll surface for its header, tabs and content.
  function installOpeningViewport(iframe) {
    const doc = iframe.contentDocument;
    const box = doc?.querySelector('body > .container');
    if (!box || box.hasAttribute('data-eg-scroll')) return;
    box.setAttribute('data-eg-scroll', '');
    const style = doc.createElement('style');
    style.textContent = `
      body > [data-eg-scroll] {
        overflow-x: hidden !important;
        overflow-y: auto !important;
        overscroll-behavior-y: contain;
        overflow-anchor: none;
        -webkit-overflow-scrolling: touch;
      }
      [data-eg-scroll] > .tabs-nav { position: sticky; top: 0; z-index: 5; }
      [data-eg-scroll] > .tab-content {
        flex: none !important;
        height: auto !important;
        min-height: calc(100% - var(--eg-tabs-height, 0px)) !important;
        box-sizing: border-box;
        overflow: visible !important;
      }
      [data-eg-scroll] .history-content { flex: none; overflow: visible; }
      [data-eg-rotated], [data-eg-rotated] > .tabs-nav { touch-action: none; }
    `;
    doc.head.appendChild(style);
    const view = doc.defaultView;
    const tabs = box.querySelector('.tabs-nav');
    let drag = null;
    let frame = 0;
    function stop() {
      view.cancelAnimationFrame(frame);
      frame = 0;
      drag = null;
    }
    function sync() {
      stop();
      const rotated = document.getElementById('ef-rotate-btn')?.getAttribute('aria-pressed') === 'true';
      box.toggleAttribute('data-eg-rotated', rotated);
      if (tabs) box.style.setProperty('--eg-tabs-height', tabs.offsetHeight + 'px');
    }
    sync();
    view.addEventListener('resize', sync);
    window.addEventListener('garden-hud-layout-changed', sync);
    view.addEventListener('pagehide', () => {
      stop();
      window.removeEventListener('garden-hud-layout-changed', sync);
    }, { once: true });
    tabs?.addEventListener('click', e => {
      if (e.target.closest('.tab-btn')) {
        stop();
        box.scrollTop = 0;
      }
    });

    // Chromium may cancel native panning inside the rotated, nested frame.
    // Client coordinates already follow the orientation of the opening page.
    function paint(now) {
      frame = 0;
      const d = drag;
      if (!d) return;
      if (d.released) {
        const dt = Math.min(32, Math.max(0, now - d.time));
        d.time = now;
        d.speed *= Math.exp(-dt / 160);
        d.pos += d.speed * dt;
      }
      d.pos = Math.max(0, Math.min(d.max, d.pos));
      d.target[d.prop] = d.pos;
      if (d.released) {
        if (Math.abs(d.speed) > 0.04 && d.pos > 0 && d.pos < d.max) frame = view.requestAnimationFrame(paint);
        else stop();
      }
    }
    box.addEventListener('pointerdown', e => {
      if (!box.hasAttribute('data-eg-rotated') || e.pointerType === 'mouse') return;
      stop();
      if (!e.isPrimary || e.target.closest('input, textarea, select, [contenteditable]')) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, tabs: tabs?.contains(e.target) };
    });
    box.addEventListener('pointermove', e => {
      const d = drag;
      if (!d || d.released || d.id !== e.pointerId) return;
      const dx = d.x - e.clientX, dy = d.y - e.clientY;
      if (!d.target) {
        if (Math.hypot(dx, dy) < 6) return;
        const horizontal = d.tabs && Math.abs(dx) > Math.abs(dy);
        d.target = horizontal ? tabs : box;
        d.prop = horizontal ? 'scrollLeft' : 'scrollTop';
        d.max = horizontal ? tabs.scrollWidth - tabs.clientWidth : box.scrollHeight - box.clientHeight;
        d.pos = d.target[d.prop];
        box.setPointerCapture(e.pointerId);
      }
      const delta = d.target === tabs ? dx : dy;
      d.pos += delta;
      d.speed = Math.max(-2.5, Math.min(2.5, delta / Math.max(8, e.timeStamp - d.time)));
      d.time = e.timeStamp;
      d.x = e.clientX;
      d.y = e.clientY;
      if (!frame) frame = view.requestAnimationFrame(paint);
    });
    box.addEventListener('pointerup', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.target) return stop();
      if (e.timeStamp - drag.time > 75) drag.speed = 0;
      drag.time = view.performance.now();
      drag.released = true;
      if (!frame) frame = view.requestAnimationFrame(paint);
    });
    box.addEventListener('pointercancel', stop);
    box.addEventListener('lostpointercapture', e => {
      if (drag && !drag.released && drag.id === e.pointerId && e.target === box) stop();
    });
  }

  async function mountOpeningFrame(containerEl, ctx, onOpeningSent) {
    if (!containerEl || typeof document === 'undefined') return;
    installParentBridge(ctx, onOpeningSent);
    console.log('[GardenOpening][LOADER] mountOpeningFrame start ->', OPENING_BASE_URL);

    containerEl.innerHTML =
      '<div class="eg-opening-loading" id="eg-op-loading">' +
        '<div class="eg-op-spinner"></div>' +
        '<div>正在从 GitHub 同步《花园巡防官》开局界面…</div>' +
      '</div>' +
      '<iframe class="eg-opening-frame" id="eg-op-iframe" title="花园巡防官开局界面" style="display:none"></iframe>';

    const loadingEl = containerEl.querySelector('#eg-op-loading');
    const iframeEl = containerEl.querySelector('#eg-op-iframe');
    iframeEl.addEventListener('load', () => installOpeningViewport(iframeEl));

    try {
      const resp = await fetch(OPENING_BASE_URL + '?t=' + Date.now(), { cache: 'no-store' });
      console.log('[GardenOpening][LOADER] fetch status =', resp.status);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      let html = await resp.text();
      console.log('[GardenOpening][LOADER] fetched HTML bytes =', html.length);
      const shim = buildBridgeShim();
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, '<head$1>' + shim);
      } else {
        html = shim + html;
      }
      iframeEl.srcdoc = html;
      iframeEl.style.display = 'block';
      if (loadingEl) loadingEl.remove();
    } catch (err) {
      console.warn('[GardenOpening][LOADER] fetch failed, falling back to direct iframe.src (bridge shim unavailable!):', err);
      // Fallback to direct iframe src if fetch is blocked
      iframeEl.src = OPENING_BASE_URL + '?t=' + Date.now();
      iframeEl.onload = () => {
        iframeEl.style.display = 'block';
        if (loadingEl) loadingEl.remove();
      };
      iframeEl.onerror = () => {
        if (loadingEl) {
          loadingEl.innerHTML =
            '<div style="color:#c95238;font-weight:700">❌ 开局界面加载失败：' + String((err && err.message) || '网络异常') + '</div>' +
            '<div style="font-size:12px;color:#7d8a82">请检查网络或代理后重试</div>' +
            '<button type="button" class="eg-act-chip" id="eg-op-retry" style="margin-top:8px;padding:6px 16px">↻ 重新加载</button>';
          const rb = loadingEl.querySelector('#eg-op-retry');
          if (rb) rb.onclick = () => mountOpeningFrame(containerEl, ctx);
        }
      };
    }
  }

  window.LPGardenOpeningLoader = {
    OPENING_BASE_URL,
    mountOpeningFrame
  };
})();
