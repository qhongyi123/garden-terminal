(function () {
  'use strict';

  function stripThink(raw) {
    return String(raw || '')
      .replace(/<(?:think|thinking)>[\s\S]*?<\/(?:think|thinking)>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  function parseJsonSafe(raw) {
    if (window.LPHudJsonRepair && typeof window.LPHudJsonRepair.parse === 'function') {
      const r = window.LPHudJsonRepair.parse(raw, ['tasks']);
      if (r) return r;
    }
    const cleaned = stripThink(raw);
    if (!cleaned) return null;
    try { return JSON.parse(cleaned); } catch (_) {}
    const start = cleaned.search(/[\{\[]/);
    if (start < 0) return null;
    const openCh = cleaned[start];
    const closeCh = openCh === '{' ? '}' : ']';
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === openCh) depth++;
      else if (ch === closeCh) {
        depth--;
        if (depth === 0) {
          const slice = cleaned.slice(start, i + 1).replace(/,\s*([}\]])/g, '$1');
          try { return JSON.parse(slice); } catch (_) { return null; }
        }
      }
    }
    return null;
  }

  function attachShadowGuide(worldBook, shadowGuide) {
    const wb = String(worldBook || '').trim();
    const gd = String(shadowGuide || '').trim();
    if (gd && !wb.includes('<暗影之拥指导>')) {
      return wb ? (wb + '\n\n' + gd) : gd;
    }
    return wb;
  }

  function buildRefreshTasksPrompt(opts) {
    const o = opts || {};
    const filter = (o.source === '影子市场' || o.source === '堕天使') ? o.source : '';
    const count = Math.max(1, Math.min(8, Number(o.count) || 5));
    const linkedWorldBook = attachShadowGuide(o.worldBook, o.shadowGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用暗影之拥APP的地下委托刷新功能。',
      '同时将`<暗影之拥指导>`作为主要风格与委托参考。',
      '',
      '暗影之拥委托的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "tasks": [',
      '    {',
      '      "code": "SE-401",',
      '      "source": "影子市场 | 堕天使",',
      '      "grade": "D | C | B | A | S",',
      '      "title": "简短有地下悬赏感的委托标题",',
      '      "client": "发布人代号",',
      '      "place": "具体交接或执行地点",',
      '      "deadline": "YYYY/MM/DD HH:MM 或 无",',
      '      "reward": "如 120 影子金币 或 1800 花园币",',
      '      "brief": "70~140字具体委托目标、暗号与风险说明"',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- tasks 数组固定 ' + count + ' 条委托；source 严格取 "影子市场" 或 "堕天使"。',
      '- deadline 严禁使用模糊时间词，使用 "YYYY/MM/DD HH:MM" 或 "无"。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      filter
        ? ('请为暗影之拥生成 ' + count + ' 条最新的「' + filter + '」地下委托。')
        : ('请为暗影之拥生成 ' + count + ' 条最新的影子市场与堕天使地下委托。')
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  window.LPShadowEmbracePrompts = {
    stripThink,
    parseJsonSafe,
    buildRefreshTasksPrompt
  };
})();
