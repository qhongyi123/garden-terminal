(function () {
  'use strict';

  const CHANNEL_CATEGORIES = {
    home: ['自慰', '偷拍', '执勤'],
    hall: ['巡防官战败', '诱奸', '援交', '定制', '猥亵', '催眠']
  };

  function stripThink(raw) {
    return String(raw || '')
      .replace(/<(?:think|thinking)>[\s\S]*?<\/(?:think|thinking)>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  function parseJsonSafe(raw) {
    if (window.LPHudJsonRepair && typeof window.LPHudJsonRepair.parse === 'function') {
      const r = window.LPHudJsonRepair.parse(raw, ['videos', 'segments', 'script']);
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
    const channelName = isHall ? '会员制影厅（VIP）' : '普通影厅';
    const cats = Array.isArray(o.categories) && o.categories.length
      ? o.categories
      : (isHall ? CHANNEL_CATEGORIES.hall : CHANNEL_CATEGORIES.home);
    const pickedCat = (o.category && o.category !== '全部' && cats.includes(o.category)) ? o.category : '';
    const focusKeyword = String(o.focusKeyword || '').trim();
    const videoCount = Math.max(1, Math.min(15, Math.round(Number(o.videoCount) || 6)));
    const linkedWorldBook = attachBaojuGuide(o.worldBook, o.baojuGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用爆菊网APP的' + channelName + '片单刷新功能。',
      '同时将`<爆菊网指导>`作为主要题材与风格参考。',
      '',
      '爆菊网片单的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "videos": [',
      '    {',
      '      "title": "吸引人的影片标题",',
      '      "summary": "60~120字剧情与看点简介"',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- videos 数组固定 ' + videoCount + ' 部风格各异的影片。',
      '- 每部影片只包含 title（标题）与 summary（简介）两个字段，禁止添加编号、作者、时长、画质或播放量等额外字段。',
      '- 题材严格限定在当前影厅范围内（' + channelName + '分类：' + cats.join('、') + '）。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const userLines = [
      '圣母小助手，请你生成吧。',
      '请务必参考`<爆菊网指导>`，为「' + channelName + '」刷新 ' + videoCount + ' 部最新影片，只需输出每部影片的标题与简介。'
    ];
    if (pickedCat) {
      userLines.push('本次已选定分类「' + pickedCat + '」，请着重参考`<爆菊网指导>`中「' + pickedCat + '」这一类别的题材定位与描写要求，使所有影片标题与简介都紧扣该分类。');
    } else {
      userLines.push('本次未限定单一分类，请参考`<爆菊网指导>`均匀覆盖本影厅的各类题材（' + cats.join('、') + '）。');
    }
    if (focusKeyword) {
      userLines.push('用户要求内容必须和“' + focusKeyword + '”强相关。');
    }

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: userLines.join('\n') }],
      apiOptions: { useActivePreset: true, maxTokens: 3072, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function buildDownloadVideoPrompt(opts) {
    const o = opts || {};
    const v = o.video || {};
    const isHall = v.channel === 'hall';
    const channelName = isHall ? '会员制影厅（VIP）' : '普通影厅';
    const cats = isHall ? CHANNEL_CATEGORIES.hall : CHANNEL_CATEGORIES.home;
    const pickedCat = (v.category && v.category !== '全部' && v.category !== '综合' && cats.includes(v.category)) ? v.category : '';
    const focusKeyword = String(o.focusKeyword || v.focusKeyword || '').trim();
    const wordMin = Math.max(500, Math.min(8000, Math.round(Number(o.wordMin) || 2000)));
    const wordMax = Math.max(wordMin + 200, Math.min(10000, Math.round(Number(o.wordMax) || 3000)));
    const linkedWorldBook = attachBaojuGuide(o.worldBook, o.baojuGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用爆菊网APP的影片下载与观影功能（' + channelName + '）。',
      '同时将`<爆菊网指导>`作为主要描写尺度与风格参考。',
      '',
      '影片正片与弹幕的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "segments": [',
      '    {',
      '      "time": "00:00",',
      '      "label": "开场 / 关键剧情 / 特写",',
      '      "text": "该时间点对应的完整视频画面、动作、神态、声音与剧情描写短文",',
      '      "danmaku": [',
      '        "该时间点循环滚动的观众弹幕1",',
      '        "该时间点循环滚动的观众弹幕2",',
      '        "该时间点循环滚动的观众弹幕3",',
      '        "该时间点循环滚动的观众弹幕4"',
      '      ]',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- 将整部影片拆分为 5~7 个连续递进的时间点片段（segments），覆盖开场铺垫、关键剧情转折、重点特写镜头、高潮与收尾，全文总字数控制在 ' + wordMin + '~' + wordMax + ' 字。',
      '- time 使用递增时间戳（如 "00:00"、"04:15"、"10:30"、"17:40"、"23:10"）；label 用 2~6 字概括该节点看点。',
      '- text 需具备连贯的文本阅读器短文体验与镜头画面感，衔接自然，不出现元信息或旁白说明。',
      '- 每个时间点的 danmaku 数组提供 4~6 条紧扣该节点画面与特写的活人感短弹幕（每条 4~22 字），供阅读器在该时间点循环滚动。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const userLines = [
      '圣母小助手，请你生成吧。',
      '请务必参考`<爆菊网指导>`，根据以下影片的标题与简介，生成带关键时间点的完整视频描写短文（总字数约 ' + wordMin + '~' + wordMax + ' 字），并为每个时间点配上对应的观众弹幕：',
      '- 所属影厅：' + channelName,
      pickedCat ? ('- 所属分类：' + pickedCat) : '',
      '- 影片标题：' + (v.title || '未命名影片'),
      '- 影片简介：' + (v.summary || '无简介')
    ].filter(Boolean);
    if (pickedCat) {
      userLines.push('请着重参考`<爆菊网指导>`中「' + pickedCat + '」这一类别的题材特点与描写要求来展开本片正片与弹幕。');
    }
    if (focusKeyword) {
      userLines.push('用户要求内容必须和“' + focusKeyword + '”强相关。');
    }

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: userLines.join('\n') }],
      apiOptions: { useActivePreset: true, maxTokens: 8192, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function parseDownloadSegments(raw) {
    const cleaned = stripThink(raw);
    if (!cleaned) return [];
    const parsed = parseJsonSafe(cleaned);
    if (parsed && Array.isArray(parsed.segments) && parsed.segments.length) {
      const out = parsed.segments.map((seg, idx) => {
        if (!seg || typeof seg !== 'object') return null;
        const text = String(seg.text || seg.content || '').trim();
        if (!text) return null;
        const time = String(seg.time || ('0' + (idx * 4) + ':00')).trim().slice(0, 16);
        const label = String(seg.label || seg.title || ('节点 ' + (idx + 1))).trim().slice(0, 20);
        const dm = Array.isArray(seg.danmaku)
          ? seg.danmaku.map((x) => (typeof x === 'string' ? x : (x && x.text) || '')).map((s) => s.trim()).filter(Boolean).slice(0, 12)
          : [];
        return { time, label, text, danmaku: dm };
      }).filter(Boolean);
      if (out.length) return out;
    }
    const fallbackScript = (parsed && typeof parsed.script === 'string' && parsed.script.trim()) ? parsed.script.trim() : cleaned;
    const blocks = fallbackScript.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    if (!blocks.length) return [];
    return blocks.map((blk, idx) => {
      const m = blk.match(/^\[?(\d{1,2}:\d{2})(?:\s+([^\]\n]{1,16}))?\]?\s*([\s\S]*)$/);
      const time = m ? m[1] : String(idx * 4).padStart(2, '0') + ':00';
      const label = (m && m[2]) ? m[2].trim() : (idx === 0 ? '开场' : '片段 ' + (idx + 1));
      const text = (m && m[3]) ? m[3].trim() : blk;
      return { time, label, text, danmaku: [] };
    });
  }

  window.LPBaojuPrompts = {
    CHANNEL_CATEGORIES,
    parseJsonSafe,
    parseDownloadSegments,
    stripThink,
    buildRefreshCatalogPrompt,
    buildDownloadVideoPrompt
  };
})();
