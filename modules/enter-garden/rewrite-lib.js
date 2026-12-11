(function () {
  'use strict';

  const STORAGE_KEY = 'garden_eg_rewrite_tags_v1';

  const DEFAULT_TAGS = [
    { id: 'anti-grease', label: '去油腻', enabled: true, text: '减少刻板油腻台词与夸张感叹，保持自然克制的对话节奏。' },
    { id: 'env-detail', label: '补环境细节', enabled: false, text: '补充花园生态穹顶、光影气味与肢体微动作等具体场景细节。' },
    { id: 'stay-ic', label: '贴合人设', enabled: true, text: '严格贴合角色身份、立场与当下情绪，避免角色突然降智或 OOC。' },
    { id: 'slow-pace', label: '放慢节奏', enabled: false, text: '放慢剧情推进速度，给当下互动留足铺垫与心理留白，不要急着跳场景。' },
    { id: 'more-interact', label: '增强互动', enabled: false, text: '增加对玩家行动的细致回应，在结尾留下自然的对话或行动钩子。' }
  ];

  function loadTags() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr;
      }
    } catch (_) {}
    return DEFAULT_TAGS.map((t) => Object.assign({}, t));
  }

  function saveTags(tags) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tags)); } catch (_) {}
  }

  function toggleTag(id) {
    const tags = loadTags();
    const item = tags.find((t) => t.id === id);
    if (item) item.enabled = !item.enabled;
    saveTags(tags);
    return tags;
  }

  function addCustomTag(label, text) {
    const lbl = String(label || '').trim().slice(0, 20);
    const body = String(text || lbl).trim().slice(0, 300);
    if (!lbl || !body) return loadTags();
    const tags = loadTags();
    tags.push({ id: 'u-' + Date.now().toString(36), label: lbl, text: body, enabled: true, custom: true });
    saveTags(tags);
    return tags;
  }

  function removeTag(id) {
    const tags = loadTags().filter((t) => t.id !== id);
    saveTags(tags);
    return tags;
  }

  function buildFeedbackText(extraNote) {
    const parts = loadTags().filter((t) => t.enabled && t.text).map((t) => t.text);
    const note = String(extraNote || '').trim();
    if (note) parts.push(note);
    return parts.join('\n');
  }

  window.LPGardenRewriteLib = {
    loadTags,
    toggleTag,
    addCustomTag,
    removeTag,
    buildFeedbackText
  };
})();
