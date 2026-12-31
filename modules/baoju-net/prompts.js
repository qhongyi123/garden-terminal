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
      const r = window.LPHudJsonRepair.parse(raw, ['videos', 'script', 'topics']);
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

  function attachBaojuGuide(worldBook, baojuGuide) {
    const wb = String(worldBook || '').trim();
    const gd = String(baojuGuide || '').trim();
    if (gd && !wb.includes('<爆菊网指导>')) {
      return wb ? (wb + '\n\n' + gd) : gd;
    }
    return wb;
  }

  function buildRefreshCatalogPrompt(opts) {
    const o = opts || {};
    const isHall = o.channel === 'hall';
    const channelName = isHall ? '会员制影厅（VIP）' : '爆菊网普通厅';
    const cats = Array.isArray(o.categories) && o.categories.length ? o.categories : (isHall
      ? ['无码原档', '伊菈特辑', '次领域', '欲魔实录', '调教', '多人', '定制委托', '4K蓝光']
      : ['自拍', '制服', '同僚', '执勤', '剧情', '偷拍']);
    const pickedCat = o.category && o.category !== '全部' ? o.category : '';
    const linkedWorldBook = attachBaojuGuide(o.worldBook, o.baojuGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用爆菊网APP的' + channelName + '片单刷新功能。',
      '同时将`<爆菊网指导>`作为主要风格与片单参考。',
      '',
      '爆菊网片单的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "videos": [',
      '    {',
      '      "category": "分类名",',
      '      "code": "' + (isHall ? 'VIP-4xxx' : 'BJ-1xxx') + '",',
      '      "duration": "35:20",',
      '      "size": "' + (isHall ? '4.20 GB' : '1.65 GB') + '",',
      '      "quality": "' + (isHall ? '4K' : '1080P') + '",',
      '      "title": "吸引人的影片标题",',
      '      "author": "活人感UP主名",',
      '      "views": 128000,',
      '      "summary": "100~160字详细剧情与看点简介"',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- videos 数组固定 7 部风格各异的影片。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      '请为「' + channelName + '」生成 7 部最新影片目录。',
      '可用分类：' + cats.join('、') + (pickedCat ? ('（本次请聚焦分类「' + pickedCat + '」）') : '（请尽量均匀覆盖不同分类）') + '。'
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function buildDownloadVideoPrompt(opts) {
    const o = opts || {};
    const v = o.video || {};
    const isHall = v.channel === 'hall';
    const channelName = isHall ? '会员制影厅（VIP）' : '爆菊网普通厅';
    const linkedWorldBook = attachBaojuGuide(o.worldBook, o.baojuGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用爆菊网APP的完整正片下载功能。',
      '同时将`<爆菊网指导>`作为主要风格与正片描写参考。',
      '',
      '爆菊网完整正片的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "script": "1200~2200字完整正片文字实录，按时间轴分段（如 [00:00 开场] → [08:30 升温] → [18:40 高潮] → [尾声]）",',
      '  "highlights": ["看点1", "看点2", "看点3"],',
      '  "comments": [',
      '    {"author": "观众昵称", "text": "观影短评"}',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- script 需详尽完整，按影片时间轴分段刻画镜头机位、制服细节、肢体互动、感官描写与角色台词喘息。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      '请完整写出以下影片的正片内容：',
      '- 所属频道：' + channelName,
      '- 影片编号：' + (v.code || 'BJ-0000') + ' ｜ 分类：' + (v.category || '自拍') + ' ｜ 时长：' + (v.duration || '30:00') + ' ｜ 画质：' + (v.quality || '1080P'),
      '- 影片标题：' + (v.title || '未命名影片'),
      '- 发布作者：' + (v.author || '匿名巡防官'),
      '- 影片简介：' + (v.summary || '无简介')
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 8192, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function buildRefreshForumPrompt(opts) {
    const o = opts || {};
    const boards = Array.isArray(o.boards) ? o.boards.filter((b) => b !== '全部版块') : ['求片寻源', '观影交流', '自拍分享', '会员专区'];
    const picked = o.board && o.board !== '全部版块' ? o.board : '';
    const linkedWorldBook = attachBaojuGuide(o.worldBook, o.baojuGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用爆菊网APP的爆菊论坛功能。',
      '同时将`<爆菊网指导>`作为主要风格与讨论参考。',
      '',
      '爆菊论坛的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "topics": [',
      '    {',
      '      "board": "版块名",',
      '      "pin": "",',
      '      "author": "发帖人",',
      '      "replies": 28,',
      '      "views": 3400,',
      '      "lastTime": "刚刚",',
      '      "title": "标题",',
      '      "posts": [',
      '        {"who": "发帖人", "time": "刚刚", "text": "主帖正文"},',
      '        {"who": "回复人", "time": "刚刚", "text": "楼层回复"}',
      '      ]',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- topics 数组固定 5 篇讨论帖，每帖 posts 内包含 1 条主帖与 2~3 条楼层回复。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      '请生成 5 篇爆菊论坛讨论帖' + (picked ? ('（全部归属版块「' + picked + '」）') : ('（分布在：' + boards.join('、') + '）')) + '。'
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  window.LPBaojuPrompts = {
    parseJsonSafe,
    stripThink,
    buildRefreshCatalogPrompt,
    buildDownloadVideoPrompt,
    buildRefreshForumPrompt
  };
})();
