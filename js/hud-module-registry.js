(function () {
  'use strict';

  const registry = new Map();
  const initialized = new Set();
  const mountedBundles = new Map();
  const sharedState = new Map();
  const listeners = new Set();

  function notify() {
    for (const fn of Array.from(listeners)) {
      try { fn(getAll()); } catch (_) {}
    }
  }

  function register(manifest) {
    if (!manifest || !manifest.id) return false;
    const id = String(manifest.id);
    const prev = registry.get(id);
    if (prev && typeof prev.destroy === 'function') {
      try { prev.destroy(); } catch (_) {}
    }
    initialized.delete(id);
    registry.set(id, Object.assign({ id, name: id, order: 100 }, manifest));
    notify();
    return true;
  }

  function unregister(id) {
    const key = String(id || '');
    const mod = registry.get(key);
    if (!mod) return false;
    if (typeof mod.destroy === 'function') {
      try { mod.destroy(); } catch (_) {}
    }
    registry.delete(key);
    initialized.delete(key);
    notify();
    return true;
  }

  function get(id) {
    return registry.get(String(id || '')) || null;
  }

  function getAll() {
    return Array.from(registry.values()).sort((a, b) => {
      const oa = (a.wheel && typeof a.wheel.order === 'number') ? a.wheel.order : (a.order || 100);
      const ob = (b.wheel && typeof b.wheel.order === 'number') ? b.wheel.order : (b.order || 100);
      return oa - ob;
    });
  }

  function resolveRoute(sec) {
    const target = String(sec || '');
    if (!target) return null;
    for (const mod of registry.values()) {
      if (mod.exactRoute && target === mod.exactRoute) {
        return { mod, subRoute: '' };
      }
      if (mod.routePrefix && target.startsWith(mod.routePrefix)) {
        return { mod, subRoute: target.slice(mod.routePrefix.length) };
      }
    }
    return null;
  }

  function findCardClickModule() {
    for (const mod of registry.values()) {
      if (mod.cardClick) return mod;
    }
    return null;
  }

  function findWedgeModule(slot) {
    const key = String(slot || '');
    for (const mod of registry.values()) {
      if (mod.wedgeSlot === key) return mod;
    }
    return null;
  }

  function getSharedState(key) {
    const k = String(key || '');
    return sharedState.has(k) ? sharedState.get(k) : null;
  }

  function setSharedState(key, value, ctx) {
    const k = String(key || '');
    if (!k) return;
    sharedState.set(k, value);
    dispatchEvent('shared-state:' + k, value, ctx);
  }

  function getWheelItems() {
    const list = [];
    for (const mod of getAll()) {
      if (mod.wheel && mod.wheel.id) {
        list.push(Object.assign({ builtin: true, order: 50 }, mod.wheel, { moduleId: mod.id }));
      }
    }
    return list;
  }

  async function initAll(ctx) {
    for (const mod of getAll()) {
      if (initialized.has(mod.id)) continue;
      initialized.add(mod.id);
      if (typeof mod.init === 'function') {
        try { await mod.init(ctx); } catch (_) {}
      }
    }
  }

  function dispatchEvent(eventName, payload, ctx) {
    for (const mod of registry.values()) {
      if (typeof mod.onEvent === 'function') {
        try { mod.onEvent(eventName, payload, ctx); } catch (_) {}
      }
    }
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function removeBundleStyle(id) {
    const el = document.querySelector('style[data-hud-mod-css="' + String(id).replace(/"/g, '') + '"]');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function mountExternalBundle(bundle) {
    if (!bundle || !bundle.id || !bundle.js) return false;
    const id = String(bundle.id);
    const hash = String(bundle.hash || bundle.js.length);
    if (mountedBundles.get(id) === hash) return false;
    // Skip if already statically loaded with same id and never externally mounted
    if (!mountedBundles.has(id) && registry.has(id)) {
      mountedBundles.set(id, hash);
      return false;
    }
    removeBundleStyle(id);
    if (bundle.css) {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-hud-mod-css', id);
      styleEl.textContent = String(bundle.css);
      (document.head || document.documentElement).appendChild(styleEl);
    }
    try {
      const fn = new Function(String(bundle.js));
      fn();
      mountedBundles.set(id, hash);
      return true;
    } catch (err) {
      removeBundleStyle(id);
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[GARDENHUD] Failed to mount module:', id, err);
      }
      return false;
    }
  }

  function unmountExternalBundle(id) {
    const key = String(id || '');
    if (!mountedBundles.has(key)) return false;
    mountedBundles.delete(key);
    removeBundleStyle(key);
    return unregister(key);
  }

  function syncExternalBundles(list) {
    const items = Array.isArray(list) ? list : [];
    const nextIds = new Set(items.map((b) => b && String(b.id || '')).filter(Boolean));
    for (const id of Array.from(mountedBundles.keys())) {
      if (!nextIds.has(id)) unmountExternalBundle(id);
    }
    for (const b of items) {
      mountExternalBundle(b);
    }
  }

  window.LPHudModules = {
    register,
    unregister,
    get,
    getAll,
    resolveRoute,
    findCardClickModule,
    findWedgeModule,
    getSharedState,
    setSharedState,
    getWheelItems,
    initAll,
    dispatchEvent,
    onChange,
    mountExternalBundle,
    unmountExternalBundle,
    syncExternalBundles
  };
})();
