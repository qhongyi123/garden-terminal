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

  // A handle belongs to one chat. Retaining an old handle cannot write into another save.
  let active = null;
  let pendingWrites = Promise.resolve();
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  function storageKey(id) {
    // The host accepts only ASCII keys up to 120 characters. Check the full ID on read too.
    let a = 2166136261, b = 5381;
    for (let i = 0; i < id.length; i++) {
      a = Math.imul(a ^ id.charCodeAt(i), 16777619);
      b = Math.imul(b, 33) ^ id.charCodeAt(i);
    }
    return 'garden_mod_vars_v1_' + (a >>> 0).toString(16) + '_' + (b >>> 0).toString(16);
  }

  function closeChat() {
    active = null;
    sharedState.clear();
  }

  function openChat(ctx) {
    const id = String(ctx.snapshot.chatId ?? '');
    if (active && active.id === id) {
      active.ctx = { ...ctx, globals: active.api };
      return active.ready;
    }
    closeChat();
    const slot = {id, ctx, key: storageKey(id), ready: null, loaded: false, writable: Boolean(id && id !== 'default')};
    active = slot;
    const data = new Map();
    function persist() {
      if (!slot.writable) return Promise.resolve(false);
      const value = JSON.stringify({ version: 1, chatId: id, values: Object.fromEntries(data) });
      pendingWrites = pendingWrites.then(async () => {
        const result = await ctx.bridge.request('storage:set', { key: slot.key, value });
        if (result?.ok === false) throw Error(result.error);
        return true;
      }).catch(() => {
        if (active === slot) ctx.showToast?.('共享变量保存失败，本次修改暂存于内存');
        return false;
      });
      return pendingWrites;
    }
    function change(key, value, remove, sourceCtx) {
      if (active !== slot || !slot.loaded) return Promise.resolve(false);
      if (typeof key !== 'string' || !key.trim() || value === undefined && !remove) throw Error('共享变量名称或值无效');
      if (key === 'worldRegion' && !remove && window.LPWorldMapDistricts) {
        const D = window.LPWorldMapDistricts;
        const district = D.GARDEN_DISTRICTS.find(d => d.flowerId === value?.flowerId);
        if (!district) throw Error('未开放的 IP 地区');
        value = { ...D.buildRegionPayload(district, value), mode: value.mode || (value.source === 'mvu' ? 'auto' : 'manual') };
      }
      const next = remove ? null : JSON.parse(JSON.stringify(value, (_, v) => {
        if (v === undefined) return undefined;
        if (['function','symbol','bigint'].includes(typeof v) ||
            (typeof v === 'number' && !Number.isFinite(v))) throw Error('共享变量只能保存有效的 JSON 数据');
        return v;
      }));
      if (remove ? !data.has(key) : JSON.stringify(data.get(key)) === JSON.stringify(next)) return slot.lastWrite || Promise.resolve(slot.writable);
      if (remove) data.delete(key); else data.set(key, next);
      const saved = slot.lastWrite = persist();
      if (typeof window !== 'undefined' && window.LPHudWriteLog && typeof window.LPHudWriteLog.push === 'function') {
        try {
          const previewVal = remove ? null : next;
          const previewLen = remove ? 0 : JSON.stringify(next).length;
          window.LPHudWriteLog.push({
            channel: 'globals',
            method: remove ? 'ctx.globals.remove' : 'ctx.globals.set',
            target: 'ctx.globals.' + key,
            summary: (remove ? '删除共享变量 ' : '写入共享变量 ') + key + (remove ? '' : (' (' + previewLen + ' 字符)')),
            payload: remove ? { key, removed: true } : { key, value: previewLen > 2400 ? ('<' + previewLen + ' chars JSON>') : previewVal },
            ok: true,
            error: ''
          });
        } catch (_) {}
      }
      dispatchEvent('shared-state:' + key, copy(next), sourceCtx || slot.ctx);
      return saved;
    }
    slot.api = Object.freeze({
      chatId: id,
      get: (k, fallback = null) => copy(data.has(k) ? data.get(k) : fallback),
      list: () => copy(Object.fromEntries(data)),
      set: (k,v) => change(k,v,false),
      remove: k => change(k,null,true),
      update: (k, fn, fallback) => change(k, fn(slot.api.get(k, fallback)), false)
    });
    slot.ctx = { ...ctx, globals: slot.api };
    slot.change = change;
    slot.ready = (async () => {
      if (slot.writable) try {
        await pendingWrites;
        const res = await ctx.bridge.request('storage:get', { key: slot.key });
        if (res?.ok === false) throw Error();
        if (res?.value) {
          const doc = JSON.parse(res.value);
          if (doc.chatId !== id || doc.version !== 1 || !doc.values || Array.isArray(doc.values) || typeof doc.values !== 'object') throw Error();
          for (const [k,v] of Object.entries(doc.values)) data.set(k,v);
        } else if (/^[a-zA-Z0-9_.:-]{1,64}$/.test(id)) {
          // Only migrate an ID the old map could store without lossy conversion.
          const old = await ctx.bridge.request('storage:get', {key:'garden_mod_worldmap_' + id});
          if (old?.value) {
            const legacy = JSON.parse(old.value);
            const D = window.LPWorldMapDistricts;
            const d = D?.GARDEN_DISTRICTS.find(x => x.flowerId === legacy.selectedFlower);
            if (d) data.set('worldRegion', {...D.buildRegionPayload(d), mode:legacy.mode});
          }
        }
      } catch (_) {
        slot.writable = false;
        if (active === slot) ctx.showToast?.('共享变量读取失败，已保留原存档，本次修改仅临时生效');
      }
      slot.loaded = true;
      return active === slot ? slot.api : null;
    })();
    return slot.ready;
  }

  function globals() { return active?.loaded ? active.api : null; }
  function getSharedState(key) {
    return active ? globals()?.get(key) ?? null : copy(sharedState.get(key) ?? null);
  }

  function setSharedState(key, value, ctx) {
    if (ctx?.globals && ctx.globals !== active?.api) return Promise.resolve(false);
    if (active) {
      return active.change(key, value, false, ctx);
    }
    sharedState.set(key, copy(value));
    dispatchEvent('shared-state:' + key, copy(value), ctx);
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
    openChat, closeChat, globals,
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
