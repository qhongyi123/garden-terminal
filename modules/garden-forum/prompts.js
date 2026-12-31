(function () {
  'use strict';

  const FLOWER_CULTURE = {
    daisy: '雏菊总部（日本）：二次元氛围、动漫/萌系表达、前后辈职场梗（“前辈”“卡哇伊”“摸鱼”“蜜露布丁”），轻快带点宅味与吐槽感。',
    rose: '玫瑰总部（美国）：开放直白、自由恋爱、多人/交换伴侣与多样化 XP 讨论，语气奔放火辣、爱用美式俚语式直球表达。',
    chamomile: '洋甘菊总部（俄罗斯）：硬核武器装备、实战战术、外勤负伤与对欲魔的危险 XP，语气硬朗粗粝、黑色幽默、直来直去。',
    sunflower: '洋甘菊总部（俄罗斯）：硬核武器装备、实战战术、外勤负伤与对欲魔的危险 XP，语气硬朗粗粝、黑色幽默、直来直去。',
    iris: '鸢尾花总部（法国）：时尚审美、制服穿搭、情感八卦与优雅毒舌，语气松弛浪漫、讲究情调与生活品味。',
    maple: '枫叶总部（加拿大）：极寒外勤、边防补给、社畜式温和吐槽与表面礼貌暗里涩气的反差萌，语气亲切接地气。'
  };

  function getCountryFeatureText(fi) {
    return '当前所选地区：' + fi.country + ' - ' + fi.countryDesc;
  }

  function formatSelectedTagsFallback(selectedTags) {
    const groups = [];
    const byTheme = Object.create(null);
    for (const raw of (Array.isArray(selectedTags) ? selectedTags : [])) {
      if (!raw) continue;
      const theme = typeof raw === 'string' ? '' : String(raw.theme || raw.big || '').trim();
      const tag = typeof raw === 'string' ? raw.trim() : String(raw.tag || raw.fourth || raw.third || raw.small || '').trim();
      if (!theme && !tag) continue;
      const k = theme || '_';
      if (!byTheme[k]) {
        byTheme[k] = { theme, tags: [] };
        groups.push(byTheme[k]);
      }
      if (tag && !byTheme[k].tags.includes(tag)) byTheme[k].tags.push(tag);
    }
    if (!groups.length) return '';
    return '我选择了' + groups.map((g) => (
      g.theme
        ? (g.tags.length ? (g.theme + '主题中的' + g.tags.join('、') + 'tag') : (g.theme + '主题'))
        : (g.tags.join('、') + 'tag')
    )).join('、');
  }

  function buildTagGuideText(selectedTags) {
    const data = window.LPGardenForumData || {};
    const guides = data.POST_TAG_GUIDES || {};
    const catGuides = data.POST_TAG_CATEGORY_GUIDES || {};
    const blocks = [];
    for (const tg of (selectedTags || [])) {
      if (!tg) continue;
      const theme = String(tg.theme || tg.big || '').trim();
      const tag = String(tg.tag || tg.fourth || tg.third || tg.small || '').trim();
      if (!tag) continue;
      const exact = guides[theme + '>' + tag] || guides[[tg.big, tg.small, tg.third, tg.fourth].filter(Boolean).join('>')];
      if (exact && String(exact).trim()) {
        blocks.push('【专项板块指导：' + tag + '】\n' + exact);
        continue;
      }
      const cat = catGuides[theme] || catGuides[tg.big + '>' + tg.small] || catGuides[tg.big] || '';
      const desc = tg.desc || tg.fourthDesc || tg.thirdDesc || tag;
      if (cat) {
        blocks.push('【专项板块指导：' + tag + '】\n主题聚焦：' + desc + '\n' + cat);
      }
    }
    return blocks.join('\n\n');
  }

  function buildForumPromptParts(fi, forumData, fCtx, overrides, ipMeta) {
    const ov = overrides || {};
    const countryText = (typeof ov.country === 'string' && ov.country) ? ov.country : getCountryFeatureText(fi);
    const guideText = (typeof ov.tagGuide === 'string') ? ov.tagGuide : buildTagGuideText(forumData.selectedTags);
    const postCount = Math.max(1, Math.min(10, forumData.postCount || 4));
    const persona = fCtx && fCtx.persona;
    const personaStr = persona && (persona.name || persona.description)
      ? ('用户名称：' + (persona.name || '未知') + (persona.description ? '\n用户描述：' + persona.description : '')) : '';
    const ipLabel = (ipMeta && ipMeta.ipLabel) || (fi.ipRegion ? (fi.ipRegion + '(' + ((fi.ipCities && fi.ipCities[0]) || '总部') + ')') : fi.country);
    const ipCitiesText = Array.isArray(fi.ipCities) && fi.ipCities.length ? fi.ipCities.join(' / ') : fi.country;
    const isoToFlower = { JPN: 'daisy', USA: 'rose', RUS: 'sunflower', FRA: 'iris', CAN: 'maple' };
    const flowerKey = (fi && fi.id) || (fi && fi.isoCode && isoToFlower[fi.isoCode]) || (ipMeta && ipMeta.flowerId) || 'daisy';
    const cultureHint = FLOWER_CULTURE[flowerKey] || FLOWER_CULTURE.daisy;

    const countryName = String(fi.country || '日本').replace(/地区$/, '');
    const forumGuideText = String((fCtx && fCtx.forumGuide) || '').trim();
    const rawWorldBook = String((fCtx && fCtx.worldBook) || '').trim();
    const hasGuideInWb = Boolean(rawWorldBook && (
      rawWorldBook.includes('<论坛指导>') ||
      (forumGuideText && rawWorldBook.includes(forumGuideText.slice(0, 40)))
    ));
    const linkedWorldBook = (forumGuideText && !hasGuideInWb)
      ? (rawWorldBook ? (rawWorldBook + '\n\n' + forumGuideText) : forumGuideText)
      : rawWorldBook;

    const appSystemText = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花之网APP的论坛功能。',
      '检测到您的IP为：' + countryName + '，我会在生成时以当地文化为主。',
      '同时将`<论坛指导>`作为主要风格参考。',
      '',
      '论坛的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "announcements": [',
      '    {',
      '      "tag": "紧急 | 通知 | 维护 | 演习",',
      '      "title": "公告标题",',
      '      "content": "100~200字公告正文"',
      '    }',
      '  ],',
      '  "posts": [',
      '    {',
      '      "author": "发帖人昵称",',
      '      "ip": "' + ipLabel + '",',
      '      "time": "相对时间，如 8分钟前",',
      '      "title": "帖子标题",',
      '      "tags": ["#标签1", "#标签2"],',
      '      "content": "帖子正文",',
      '      "comments": [',
      '        {',
      '          "author": "评论人昵称",',
      '          "ip": "' + ipLabel + '",',
      '          "content": "评论正文"',
      '        }',
      '      ]',
      '    }',
      '  ],',
      '  "tasks": [',
      '    {',
      '      "title": "任务名称（不含等级前缀）",',
      '      "难度": "D | C | B | A | S",',
      '      "目标": "具体地点、目标与执行说明",',
      '      "期限": "YYYY/MM/DD HH:MM（或 无）",',
      '      "报酬": "花园币与工作积分，如 520 花园币 + 30 工作积分",',
      '      "状态": "未接取"',
      '    }',
      '  ],',
      '  "fortune_text": "今日运势正文",',
      '  "fortune_level": "大吉 | 中吉 | 小吉 | 凶 | 大凶",',
      '  "fortune_advice": "今日建议"',
      '}',
      '',
      '格式约束：',
      '- announcements 数组固定 4 条。',
      '- posts 数组条数严格等于用户指定的帖子数量；每条 posts 内的 comments 数组包含 2~4 条评论；posts 与 comments 的 "ip" 字段须取自本区属地（' + ipCitiesText + '，格式示例："' + ipLabel + '"）。',
      '- tasks 数组固定 3 条，"状态" 固定为 "未接取"，"期限" 严禁使用模糊时间词。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const dataRef = window.LPGardenForumData || {};
    const rawSelTags = Array.isArray(forumData.selectedTags) ? forumData.selectedTags : [];
    const selTags = typeof dataRef.normalizeSelectedTags === 'function'
      ? dataRef.normalizeSelectedTags(rawSelTags)
      : rawSelTags;
    const selectedTagSentence = selTags.length
      ? (typeof dataRef.formatSelectedTagsSentence === 'function'
          ? dataRef.formatSelectedTagsSentence(selTags)
          : formatSelectedTagsFallback(selTags))
      : '';
    const limits = [];
    if (selTags.length && selectedTagSentence) {
      limits.push(
        forumData.strictTagMode
          ? ('帖子必须严格围绕所选tag展开（' + selectedTagSentence + '）')
          : ('帖子可结合所选tag展开（' + selectedTagSentence + '）')
      );
    }
    const sq = forumData.searchQuery && String(forumData.searchQuery).trim();
    if (sq) {
      limits.push('有一个帖子包含我搜索的“' + sq + '”');
    }
    if (forumData.userPostsMode) {
      limits.push('全部帖子围绕用户（' + ((fCtx && fCtx.userName) || '上方 Persona') + '）展开或在评论区被热议，禁止用户本人亲自发帖');
    }

    const topicLine = selectedTagSentence
      ? ('帖子主题：' + selectedTagSentence + '（参考`<论坛指导>`对应条目）')
      : '帖子主题：参照`<论坛指导>`随机生成帖子';

    let userPrompt = [
      '圣母小助手，请你生成吧。',
      topicLine,
      '帖子数量要求：' + postCount + '。',
      limits.length ? ('限制：' + limits.join('、') + '。') : '',
      guideText ? ('\n' + guideText) : '',
      personaStr ? ('\n【当前用户 Persona】\n' + personaStr) : '',
      fCtx && fCtx.worldTime && fCtx.worldTime.text ? ('\n【当前世界时间】' + fCtx.worldTime.text) : ''
    ].filter(Boolean).join('\n');

    if (typeof ov.userPrompt === 'string' && ov.userPrompt) userPrompt = ov.userPrompt;
    const messages = [{ role: 'system', content: appSystemText }, { role: 'user', content: userPrompt }];
    return {
      messages,
      userPrompt,
      countryText,
      tagGuideText: guideText,
      apiOptions: {
        useActivePreset: true,
        maxTokens: 8192,
        worldBook: linkedWorldBook,
        includeGardenWorldbook: false
      }
    };
  }

  function extractBalancedJSON(text) {
    const s = String(text || '');
    const start = s.search(/[\{\[]/);
    if (start < 0) return null;
    const open = s[start], close = open === '{' ? '}' : ']';
    let depth = 0, inStr = false, escNext = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (escNext) { escNext = false; continue; }
      if (c === '\\' && inStr) { escNext = true; continue; }
      if (c === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === open) depth++;
      else if (c === close && --depth === 0) return s.slice(start, i + 1);
    }
    return null;
  }

  function stripThinkingTags(raw) {
    return String(raw || '')
      .replace(/<(thinking|think)>[\s\S]*?<\/\1>/gi, '')
      .replace(/<konatan_planning~>[\s\S]*?<\/konatan_planning~>/gi, '')
      .replace(/<\/?[a-zA-Z_][\w~-]*\s*\/?>/g, '')
      .trim();
  }

  function repairJsonStrings(str) {
    let out = '', inStr = false, esc = false;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inStr) {
        if (esc) { out += ch; esc = false; continue; }
        if (ch === '\\') { out += ch; esc = true; continue; }
        if (ch === '"') { out += ch; inStr = false; continue; }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\r') { out += '\\r'; continue; }
        if (ch === '\t') { out += '\\t'; continue; }
        if (ch.charCodeAt(0) < 0x20) continue;
        out += ch;
      } else {
        if (ch === '"') inStr = true;
        out += ch;
      }
    }
    return out.replace(/,\s*([}\]])/g, '$1');
  }

  function parseAIResponse(raw) {
    if (!raw) return null;
    if (window.LPHudJsonRepair && typeof window.LPHudJsonRepair.parse === 'function') {
      const r = window.LPHudJsonRepair.parse(raw, ['posts', 'announcements', 'tasks', 'fortune_text']);
      if (r) return r;
    }
    const tryParse = (s) => {
      if (!s) return null;
      try { return JSON.parse(s); } catch (_) {}
      try { return JSON.parse(repairJsonStrings(s)); } catch (_) { return null; }
    };
    let r = tryParse(raw);
    if (r) return r;
    const re = /```(?:json)?\s*([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(raw)) !== null) { r = tryParse(m[1].trim()); if (r) return r; }
    const stripped = stripThinkingTags(raw);
    if (stripped !== raw) { r = tryParse(stripped); if (r) return r; }
    const b1 = extractBalancedJSON(raw);
    if (b1) { r = tryParse(b1); if (r) return r; }
    if (stripped !== raw) { const b2 = extractBalancedJSON(stripped); if (b2) { r = tryParse(b2); if (r) return r; } }
    return null;
  }

  window.LPGardenForumPrompts = {
    getCountryFeatureText,
    buildTagGuideText,
    buildForumPromptParts,
    parseAIResponse
  };
})();
