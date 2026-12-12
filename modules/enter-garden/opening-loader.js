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
          if (/^\s*\/(?:sendas|send|sys)\b/i.test(textCmd) && typeof onOpeningSent === 'function') {
            setTimeout(() => {
              try { onOpeningSent(textCmd); } catch (e) { console.error('[GardenOpening][BRIDGE] onOpeningSent err:', e); }
            }, 350);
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
      '.tab-content{overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;min-height:0!important}',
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
