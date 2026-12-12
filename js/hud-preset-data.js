(function () {
  'use strict';

  const SEED_FLAG_KEY = 'lp_presets_seeded_v2';
  const SAMPLER_FIELDS = [
    { key: 'temperature', label: '温度 Temperature', step: 0.1, def: 1 },
    { key: 'top_p', label: 'Top P', step: 0.01, def: 1 },
    { key: 'top_k', label: 'Top K', step: 1, def: 0 },
    { key: 'top_a', label: 'Top A', step: 0.01, def: 0 },
    { key: 'min_p', label: 'Min P', step: 0.01, def: 0 },
    { key: 'repetition_penalty', label: '重复惩罚 Rep Penalty', step: 0.01, def: 1 },
    { key: 'frequency_penalty', label: '频率惩罚 Freq Penalty', step: 0.01, def: 0 },
    { key: 'presence_penalty', label: '存在惩罚 Presence Penalty', step: 0.01, def: 0 },
    { key: 'seed', label: '种子 Seed', step: 1, def: -1 },
    { key: 'n', label: 'N', step: 1, def: 1 }
  ];

  const ROLE_OPTIONS = ['system', 'user', 'assistant', 'model'];

  const PRELOADED_PRESETS = [
    { id: 'preload-izumi-1029', name: 'Izumi 1029', file: 'presets/Izumi%201029.json' },
    { id: 'preload-meowssiah', name: 'Meowssiah-2.1.9-3', file: 'presets/Meowssiah-2.1.9-3.json' },
    { id: 'preload-xiajin-lyra', name: '夏瑾 天琴座 V2 Beta 1.0', file: 'presets/%E5%A4%8F%E7%91%BE%20%E5%A4%A9%E7%90%B4%E5%BA%A7%20V2%20Beta%201.0.json' }
  ];

  function genId(prefix) {
    return (prefix || 'ps') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj == null ? {} : obj));
  }

  function isBuiltinName() {
    return false;
  }

  function normalizePresetData(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = cloneData(raw);
    out.phonePresetVersion = 3;
    delete out.prompt_order;
    SAMPLER_FIELDS.forEach((f) => {
      if (raw[f.key] !== undefined && raw[f.key] !== null) out[f.key] = raw[f.key];
    });

    const rawPrompts = Array.isArray(raw.prompts) ? raw.prompts : [];
    const groups = Array.isArray(raw.prompt_order) ? raw.prompt_order.filter(g => Array.isArray(g?.order)) : [];
    const selected = groups.find(g => Number(g.character_id) === 100001)
      || groups.find(g => Number(g.character_id) === 100000) || groups[0];
    const bestOrder = selected?.order || [];
    const enabledById = Object.create(null);
    for (const item of bestOrder) if (item?.identifier) enabledById[item.identifier] = item.enabled === true;

    const orderRank = new Map();
    bestOrder.forEach((e, idx) => {
      if (e && e.identifier && !orderRank.has(e.identifier)) orderRank.set(e.identifier, idx);
    });

    const normalized = [];
    for (let i = 0; i < rawPrompts.length; i++) {
      const p = rawPrompts[i];
      if (!p || typeof p !== 'object') continue;
      const identifier = p.identifier || p.id || genId('e');
      const enabled = enabledById[identifier] !== undefined
        ? enabledById[identifier]
        : (!selected && p.enabled !== false);
      normalized.push({
        ...cloneData(p),
        identifier,
        name: String(p.name || '(未命名)'),
        role: p.role || 'system',
        enabled,
        content: String(p.content || '')
      });
    }

    if (orderRank.size > 0) {
      normalized.sort((a, b) => {
        const ra = orderRank.has(a.identifier) ? orderRank.get(a.identifier) : 999999;
        const rb = orderRank.has(b.identifier) ? orderRank.get(b.identifier) : 999999;
        return ra - rb;
      });
    }

    out.prompts = normalized;
    return out;
  }

  function isValidPresetData(data) {
    if (!data || typeof data !== 'object') return false;
    if (Array.isArray(data.prompts) && data.prompts.length > 0) return true;
    return data.temperature !== undefined || data.top_p !== undefined || data.top_k !== undefined;
  }

  function entryCounts(content) {
    const s = String(content || '');
    const han = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    const nonHan = s.replace(/[\u4e00-\u9fff]/g, '').replace(/\s+/g, ' ').length;
    const tokens = Math.max(1, Math.round(han + nonHan / 4));
    return { han, tokens };
  }

  async function savePresetState(ctx, presets, activePresetId) {
    if (!ctx.snapshot.settings) ctx.snapshot.settings = {};
    ctx.snapshot.settings.presets = presets;
    ctx.snapshot.settings.activePresetId = activePresetId || null;
    await ctx.bridge.request('settings:save', {
      presets,
      activePresetId: activePresetId || null
    });
  }

  async function ensureBuiltins(ctx) {
    const s = (ctx.snapshot && ctx.snapshot.settings) || {};
    let list = Array.isArray(s.presets) ? s.presets.slice() : [];
    let activeId = s.activePresetId || null;
    let changed = false;

    // Remove legacy builtin preset if previously saved
    const beforeLen = list.length;
    list = list.filter((p) => p && p.id !== 'builtin-gemini-garden' && p.name !== '花园圣母 Gemini 破限');
    if (list.length !== beforeLen) {
      changed = true;
      if (activeId === 'builtin-gemini-garden') activeId = null;
    }

    for (const preset of list) {
      if (preset.data?.phonePresetVersion === 3) continue;
      const builtin = PRELOADED_PRESETS.find(item => item.id === preset.id);
      if (builtin && typeof fetch === 'function') {
        const response = await fetch(builtin.file, { cache: 'no-store' });
        if (!response.ok) throw new Error('预设升级失败，请重试');
        const fresh = normalizePresetData(await response.json());
        const old = new Map((preset.data?.prompts || []).map(p => [p.identifier || p.id, p]));
        fresh.prompts = fresh.prompts.map(p => {
          const edited = old.get(p.identifier);
          return edited ? { ...p, name: edited.name, role: edited.role, content: edited.content } : p;
        });
        const known = new Set(fresh.prompts.map(p => p.identifier));
        fresh.prompts.push(...(preset.data?.prompts || []).filter(p => !known.has(p.identifier || p.id)));
        for (const field of SAMPLER_FIELDS) {
          if (preset.data?.[field.key] !== undefined) fresh[field.key] = preset.data[field.key];
        }
        preset.data = fresh;
        changed = true;
      }
    }

    let alreadySeeded = false;
    try { alreadySeeded = localStorage.getItem(SEED_FLAG_KEY) === '1'; } catch (_) {}

    if (!alreadySeeded && typeof fetch === 'function') {
      for (let i = 0; i < PRELOADED_PRESETS.length; i++) {
        const item = PRELOADED_PRESETS[i];
        if (list.some((p) => p && p.name === item.name)) continue;
        try {
          const resp = await fetch(item.file, { cache: 'no-store' });
          if (!resp.ok) continue;
          const raw = await resp.json();
          const data = normalizePresetData(raw);
          if (isValidPresetData(data)) {
            list.push({ id: item.id, name: item.name, updatedAt: Date.now(), data });
            changed = true;
          }
        } catch (_) {}
      }
      try { localStorage.setItem(SEED_FLAG_KEY, '1'); } catch (_) {}
    }

    if (activeId && !list.some((p) => p && p.id === activeId)) {
      activeId = null;
      changed = true;
    }
    if (!activeId && list.length > 0) {
      activeId = list[0].id;
      changed = true;
    }
    if (changed) {
      try { await savePresetState(ctx, list, activeId); } catch (_) {}
    }
    return { presets: list, activePresetId: activeId };
  }

  window.LPHudPresetData = {
    SAMPLER_FIELDS,
    ROLE_OPTIONS,
    PRELOADED_PRESETS,
    genId,
    cloneData,
    isBuiltinName,
    normalizePresetData,
    isValidPresetData,
    entryCounts,
    savePresetState,
    ensureBuiltins
  };
})();
