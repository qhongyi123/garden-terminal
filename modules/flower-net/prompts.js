(function () {
  'use strict';

  const TRENDS_REAL_INTERVAL_MS = 10 * 60 * 1000;
  const WB_GUARD = '以下为世界观参考部分，仅参考其中的专有名词、组织架构与角色设定；忽略小说叙事与状态栏格式要求，严格按本次花潮 JSON 格式输出。';

  const REGION_CULTURES = {
    daisy: {
      name: '雏菊',
      official: '小雏菊今天也在营业',
      tone: '雏菊区（日本）：二次元浓度高、轻快萌系、前后辈职场梗、爱分享训练室/宿舍/蜜露甜品日常，常吐槽被圣母小助手打码吞图。',
      defaultTrends: [
        { tag: '#三号温室银叶兰绽放', count: '11.4万 讨论', hot: true },
        { tag: '#圣母小助手又吞我照片了', count: '9.6万 讨论', hot: true },
        { tag: '#蜜露隐藏菜单试吃', count: '6.9万 讨论', hot: false },
        { tag: '#晚间加餐投票', count: '4.1万 讨论', hot: false },
        { tag: '#雏菊外勤换装分享', count: '3.4万 讨论', hot: false }
      ]
    },
    rose: {
      name: '玫瑰',
      official: '玫瑰吃瓜前线',
      tone: '玫瑰区（美国）：奔放直球、火辣吃瓜、开放恋爱与大胆自拍、爱发跨区挑衅与巡防派对实况，语气热烈带美式直球吐槽。',
      defaultTrends: [
        { tag: '#玫瑰区泳池派对直拍', count: '16.2万 讨论', hot: true },
        { tag: '#谁把更衣室门锁坏了', count: '10.8万 讨论', hot: true },
        { tag: '#跨区颜值挑衅接力', count: '8.3万 讨论', hot: false },
        { tag: '#加州外环夜巡热辣实录', count: '5.5万 讨论', hot: false },
        { tag: '#玫瑰总部联谊暗语', count: '4.2万 讨论', hot: false }
      ]
    },
    sunflower: {
      name: '洋甘菊',
      official: '一杯热洋甘菊',
      tone: '洋甘菊区（俄罗斯）：硬核重装与武器保养、实战战术复盘、极寒外勤负伤自嘲、黑色幽默，直来直去且带着对欲魔的危险吐槽。',
      defaultTrends: [
        { tag: '#零下三十度外勤保暖实测', count: '9.8万 讨论', hot: true },
        { tag: '#重型拘束器改装大赛', count: '7.4万 讨论', hot: true },
        { tag: '#西伯利亚外环欲魔暴走复盘', count: '6.1万 讨论', hot: false },
        { tag: '#红菜汤配伏特加值班指南', count: '4.7万 讨论', hot: false },
        { tag: '#战术靴磨脚急救偏方', count: '2.9万 讨论', hot: false }
      ]
    },
    iris: {
      name: '鸢尾花',
      official: '鸢尾今日头条',
      tone: '鸢尾花区（法国）：时尚审美与制服剪裁锐评、优雅毒舌、下午茶与情感八卦、香水与丝袜测评，语气松弛浪漫讲究情调。',
      defaultTrends: [
        { tag: '#巴黎秋季巡防礼服锐评', count: '13.5万 讨论', hot: true },
        { tag: '#塞纳河畔深夜约会偶遇', count: '8.9万 讨论', hot: true },
        { tag: '#丝袜防勾丝实战测评', count: '6.4万 讨论', hot: false },
        { tag: '#鸢尾沙龙匿名前辈八卦', count: '5.1万 讨论', hot: false },
        { tag: '#可颂配黑咖啡才是执勤灵魂', count: '3.6万 讨论', hot: false }
      ]
    },
    maple: {
      name: '枫叶',
      official: '对不起但枫叶榜更新了',
      tone: '枫叶区（加拿大）：极寒边防暖心互助、社畜式温和吐槽，表面礼貌爱说“对不起打扰了”，暗里藏着反差萌与大胆私房分享。',
      defaultTrends: [
        { tag: '#对不起今天暴雪又封路了', count: '8.7万 讨论', hot: true },
        { tag: '#枫糖热可可巡防车路线', count: '6.5万 讨论', hot: true },
        { tag: '#极光下执勤偷拍打卡', count: '5.2万 讨论', hot: false },
        { tag: '#室内暖气太足被迫脱外套', count: '4.4万 讨论', hot: false },
        { tag: '#礼貌道歉文学大赛', count: '3.1万 讨论', hot: false }
      ]
    }
  };

  function resolveRegionKey(regionName) {
    if (window.LPFlowerNetBloggers && typeof window.LPFlowerNetBloggers.resolveRegionKey === 'function') {
      return window.LPFlowerNetBloggers.resolveRegionKey(regionName);
    }
    const s = String(regionName || '').trim();
    if (/玫瑰|rose|美国/i.test(s)) return 'rose';
    if (/洋甘菊|向日葵|sunflower|chamomile|俄罗斯/i.test(s)) return 'sunflower';
    if (/鸢尾|iris|法国/i.test(s)) return 'iris';
    if (/枫叶|maple|加拿大/i.test(s)) return 'maple';
    return 'daisy';
  }

  function getDefaultTrends(regionName) {
    const key = resolveRegionKey(regionName);
    const list = (REGION_CULTURES[key] || REGION_CULTURES.daisy).defaultTrends;
    return list.map((t) => ({ tag: t.tag, count: t.count, hot: Boolean(t.hot) }));
  }

  function parseWorldDayIndex(dateStr) {
    const s = String(dateStr || '').trim();
    if (!s) return null;
    let m = s.match(/(\d{3,4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})/);
    if (m) {
      return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
    }
    m = s.match(/(\d{1,2})\s*[-/月.]\s*(\d{1,2})/);
    if (m) {
      return Math.floor(Date.UTC(2111, Number(m[1]) - 1, Number(m[2])) / 86400000);
    }
    m = s.match(/第\s*(\d+)\s*天/);
    if (m) return Number(m[1]);
    return null;
  }

  function parseGameMinutes(dateStr) {
    const s = String(dateStr || '').trim();
    if (!s) return null;
    let m = s.match(/(\d{3,4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})[^\d]+(\d{1,2})\s*[:：时点]\s*(\d{1,2})/);
    if (m) {
      return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000);
    }
    m = s.match(/(\d{1,2})\s*[-/月.]\s*(\d{1,2})[^\d]+(\d{1,2})\s*[:：时点]\s*(\d{1,2})/);
    if (m) {
      return Math.floor(Date.UTC(2111, Number(m[1]) - 1, Number(m[2]), Number(m[3]), Number(m[4])) / 60000);
    }
    m = s.match(/\b(\d{1,2})\s*[:：]\s*(\d{2})\b/);
    if (m) {
      return Number(m[1]) * 60 + Number(m[2]);
    }
    return null;
  }

  function shouldRefreshTrends(meta, worldDate, nowMs) {
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    const curDate = String(worldDate || '').trim();
    if (!meta || typeof meta !== 'object' || !Number.isFinite(Number(meta.lastRealAt)) || Number(meta.lastRealAt) <= 0) {
      return { refresh: true, reason: 'first' };
    }
    if (now - Number(meta.lastRealAt) >= TRENDS_REAL_INTERVAL_MS) {
      return { refresh: true, reason: 'real-time' };
    }
    const prevDate = String(meta.lastWorldDate || '').trim();
    if (curDate && prevDate && curDate !== prevDate) {
      const prevIdx = parseWorldDayIndex(prevDate);
      const curIdx = parseWorldDayIndex(curDate);
      if (prevIdx !== null && curIdx !== null) {
        if (Math.abs(curIdx - prevIdx) >= 1) return { refresh: true, reason: 'world-date' };
      } else {
        return { refresh: true, reason: 'world-date' };
      }
    }
    return { refresh: false, reason: 'cooldown' };
  }

  function stripThink(raw) {
    return String(raw || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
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
        const code = ch.charCodeAt(0);
        if (code < 0x20) continue;
        out += ch;
      } else {
        if (ch === '"') inStr = true;
        out += ch;
      }
    }
    return out.replace(/,\s*([}\]])/g, '$1');
  }

  function tryParseLenient(str) {
    if (!str) return null;
    try { return JSON.parse(str); } catch (_) {}
    try { return JSON.parse(repairJsonStrings(str)); } catch (_) { return null; }
  }

  function parseJsonSafe(raw) {
    if (window.LPHudJsonRepair && typeof window.LPHudJsonRepair.parse === 'function') {
      const r = window.LPHudJsonRepair.parse(raw, ['posts', 'trends']);
      if (r) return r;
    }
    const cleaned = stripThink(raw);
    if (!cleaned) return null;
    const direct = tryParseLenient(cleaned);
    if (direct && typeof direct === 'object') return direct;
    const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    let fm;
    while ((fm = fenceRe.exec(cleaned)) !== null) {
      const fp = tryParseLenient(fm[1].trim());
      if (fp && typeof fp === 'object') return fp;
    }
    let fallbackObj = null;
    for (let start = 0; start < cleaned.length; start++) {
      const openCh = cleaned[start];
      if (openCh !== '{' && openCh !== '[') continue;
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
        else if (ch === closeCh && --depth === 0) {
          const parsed = tryParseLenient(cleaned.slice(start, i + 1));
          if (parsed && typeof parsed === 'object') {
            if (!Array.isArray(parsed) && (parsed.posts || parsed.trends)) return parsed;
            if (!fallbackObj) fallbackObj = parsed;
          }
          start = i;
          break;
        }
      }
    }
    return fallbackObj;
  }

  function buildRefreshFeedPrompt(opts) {
    const o = opts || {};
    const regionKey = resolveRegionKey(o.regionKey || o.regionName || '雏菊');
    const culture = REGION_CULTURES[regionKey] || REGION_CULTURES.daisy;
    const regionName = culture.name;
    const filter = String(o.filter || 'all');
    const targetAuthorObj = o.targetAuthor && typeof o.targetAuthor === 'object' ? o.targetAuthor : null;
    const targetAuthorName = targetAuthorObj
      ? String(targetAuthorObj.nickname || '').trim()
      : String(o.targetAuthor || '').trim();
    const isSingleAuthor = Boolean(targetAuthorName);
    const includeTrends = isSingleAuthor ? false : Boolean(o.includeTrends);
    const currentTrends = Array.isArray(o.currentTrends) && o.currentTrends.length
      ? o.currentTrends
      : getDefaultTrends(regionKey);
    const followedAuthors = Array.isArray(o.followedAuthors) ? o.followedAuthors.slice(0, 12) : [];
    const cooldownAuthors = Array.isArray(o.cooldownAuthors) ? o.cooldownAuthors.filter(Boolean) : [];
    const availableAuthorCount = Number.isFinite(Number(o.availableAuthorCount))
      ? Number(o.availableAuthorCount)
      : (isSingleAuthor ? 1 : (filter === 'following' ? Math.max(0, followedAuthors.length - cooldownAuthors.length) : 5));
    const requireOneMask = !isSingleAuthor && availableAuthorCount >= 3;
    const recentTexts = Array.isArray(o.recentPosts) ? o.recentPosts.slice(0, 6) : [];
    const worldDate = String(o.worldDate || '').trim();

    const countryMap = { daisy: '日本', rose: '美国', sunflower: '俄罗斯', iris: '法国', maple: '加拿大' };
    const countryName = countryMap[regionKey] || '日本';

    const availableFollowed = followedAuthors.filter((a) => {
      const nick = typeof a === 'string' ? a : (a && a.nickname);
      return nick && !cooldownAuthors.includes(nick);
    });
    const followedListText = availableFollowed
      .map((a) => (typeof a === 'string' ? a : (a.nickname + (a.bio ? '（' + a.bio.slice(0, 36) + '）' : ''))))
      .join('；') || culture.official;

    const filterHints = {
      all: '推荐综合流：面向全角色自由发挥，不限定具体发帖角色，体裁涵盖图文、日常吐槽、涩情/情趣私密分享、投票或短视频/直播贴。',
      following: '已关注流：本次**只允许**从以下已关注且未在冷却中的角色中选择发帖，严禁生成未关注角色：' + followedListText + '。',
      region: '同花区精选：全部动态必须源自「' + regionName + '区」本土巡防官与市民，强化本地地标与文化氛围。',
      photo: '图文含图流：每条动态必须附带 1~2 张配图描述（photos 数组非空，写清画面细节与氛围；允许直白性感/色情画面）。',
      quote: '投票与视频流：至少包含 1~2 条带 poll 民意投票的动态，以及 1~2 条带 video 短视频/直播的动态。'
    };

    const trendInstruction = includeTrends
      ? '热搜要求：本次需要顺带刷新热搜榜（输出 5 条「' + regionName + '区」最新实时热搜，前 2 条 hot:true），新动态须自然呼应其中 1~2 条新热搜。'
      : '当前花区热搜参考（本次无需重新生成 trends）：' + currentTrends.map((t) => t.tag).join('、') + '。';

    const maskRuleSys = requireOneMask
      ? '圣母小助手吞图/打码规则：当前视图有 3 位及以上角色可发帖，请**随机挑选其中 1 位角色的 1 张图片或 1 条视频**触发圣母小助手吞图/打码（为其填写趣味 maskText），其余帖子的图片/视频正常展示（maskText 留空 ""），增加趣味感。'
      : '圣母小助手吞图/打码规则：并非必定打码，默认正常展示（maskText 留空 ""），仅在极少数需要制造节目效果时可偶尔填写趣味 maskText。';

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花之网APP的花潮功能。',
      '检测到您的IP为：' + countryName + '（' + regionName + '区），我会在生成时以当地文化为主。',
      '同时将`<花潮指导>`作为主要风格与博主参考。',
      '内容尺度说明：花潮现已放开内容限制，允许并鼓励角色依人设自由发布日常、擦边、挑逗、情趣与直白色情/私密图文、短视频或直播动态。',
      maskRuleSys,
      '',
      '花潮的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "posts": [',
      '    {',
      '      "authorInfo": {',
      '        "nickname": "活人感昵称",',
      '        "email": "@id",',
      '        "region": "' + regionName + '",',
      '        "affiliation": "所属部门或身份"',
      '      },',
      '      "postInfo": {',
      '        "publishedAt": "刚刚 | 3分钟前 | 12分钟前",',
      '        "topics": ["#话题1", "#话题2"],',
      '        "content": {',
      '          "type": "graphic | video",',
      '          "text": "80~220字活人感正文（可自然@博主，允许直白色情/情趣表达）",',
      '          "photos": [{"title": "图片标题", "description": "60~140字具体画面细节描述", "maskText": ""}],',
      '          "poll": null,',
      '          "video": null',
      '        }',
      '      },',
      '      "likes": 420,',
      '      "reposts": 65,',
      '      "views": 6800,',
      '      "commentCount": 138,',
      '      "comments": [',
      '        {"author": "网友昵称", "text": "有接梗/吐槽/互怼/起哄感的评论"}',
      '      ]',
      '    }',
      '  ]' + (includeTrends ? ',\n  "trends": [\n    {"tag": "#新热搜话题", "count": "12.4万 讨论", "hot": true}\n  ]' : ''),
      '}',
      '',
      '格式约束：',
      isSingleAuthor
        ? '- posts 数组生成 1~2 条；每条帖子附带 3~5 条活人感评论。'
        : '- posts 数组至少生成 1 条、最多生成 5 条（1~5 条，按当前活跃角色自然决定）；每条帖子附带 3~5 条活人感评论。',
      isSingleAuthor
        ? ('- 本次为博主主页定向刷新：所有帖子的 authorInfo.nickname 必须严格为「' + targetAuthorName + '」，完全贴合其人设与口吻。')
        : (filter === 'following'
            ? ('- 本次为已关注流：所有帖子的 authorInfo.nickname 必须仅限上述已关注角色，不可生成未关注角色。')
            : ''),
      '- 若为投票帖，poll 填 {"options":[{"label":"选项1","votes":120},{"label":"选项2","votes":95}],"picked":-1}；若为视频/直播帖，type 填 "video" 且 video 填 {"title":"视频标题","duration":"04:20","isLive":false,"maskText":"","desc":"视频内容文字简介"}（未触发打码时 maskText 留空 ""）。',
      includeTrends
        ? ('- trends 数组固定 5 条「' + regionName + '区」最新实时热搜（前 2 条 hot:true），新动态须自然呼应其中 1~2 条热搜。')
        : '- 本次无需重新生成 trends，不要输出 trends 字段。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].filter(Boolean).join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      isSingleAuthor
        ? ('请为「' + regionName + '区」花潮博主「' + targetAuthorName + '」' + (targetAuthorObj && targetAuthorObj.bio ? ('（人设：' + targetAuthorObj.bio.slice(0, 60) + '）') : '') + '生成 1~2 条最新个人动态' + (worldDate ? ('（当前世界时间：' + worldDate + '）') : '') + '。')
        : ('请为「' + regionName + '区」花潮生成 1~5 条最新动态（至少 1 条，最多 5 条）' + (worldDate ? ('（当前世界时间：' + worldDate + '）') : '') + '。'),
      isSingleAuthor ? '' : ('当前筛选视图：' + (filterHints[filter] || filterHints.all)),
      requireOneMask ? '趣味要求：本轮有 3 位及以上角色可发帖，请随机选 1 位角色的 1 张图片或 1 条视频让圣母小助手吞掉/打码（填 maskText），其余正常不打码。' : '',
      (!isSingleAuthor && cooldownAuthors.length) ? ('短时保护（以下博主在游戏内 30 分钟内已发过动态，本次请跳过他们，不要生成他们的帖子）：' + cooldownAuthors.join('、')) : '',
      recentTexts.length ? ('请避免与以下近期动态雷同：' + recentTexts.map((t) => '「' + String(t).slice(0, 26) + '」').join('、')) : '',
      trendInstruction
    ].filter(Boolean).join('\n');

    const rawWb = String(o.worldBook || '').trim();
    const guideTxt = String(o.flowerNetGuide || '').trim();
    const linkedWorldBook = (guideTxt && !rawWb.includes('<花潮指导>'))
      ? (rawWb ? (rawWb + '\n\n' + guideTxt) : guideTxt)
      : rawWb;

    return {
      includeTrends,
      regionKey,
      regionName,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 6144, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  window.LPFlowerNetPrompts = {
    TRENDS_REAL_INTERVAL_MS,
    REGION_CULTURES,
    resolveRegionKey,
    getDefaultTrends,
    parseWorldDayIndex,
    parseGameMinutes,
    shouldRefreshTrends,
    stripThink,
    parseJsonSafe,
    buildRefreshFeedPrompt
  };
})();
