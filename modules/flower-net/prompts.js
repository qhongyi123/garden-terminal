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
    const cleaned = stripThink(raw);
    if (!cleaned) return null;
    const direct = tryParseLenient(cleaned);
    if (direct) return direct;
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
          const slice = cleaned.slice(start, i + 1);
          const parsed = tryParseLenient(slice);
          if (parsed) return parsed;
        }
      }
    }
    return null;
  }

  function buildRefreshFeedPrompt(opts) {
    const o = opts || {};
    const regionKey = resolveRegionKey(o.regionKey || o.regionName || '雏菊');
    const culture = REGION_CULTURES[regionKey] || REGION_CULTURES.daisy;
    const regionName = culture.name;
    const filter = String(o.filter || 'all');
    const includeTrends = Boolean(o.includeTrends);
    const currentTrends = Array.isArray(o.currentTrends) && o.currentTrends.length
      ? o.currentTrends
      : getDefaultTrends(regionKey);
    const followedAuthors = Array.isArray(o.followedAuthors) ? o.followedAuthors.slice(0, 8) : [];
    const recentTexts = Array.isArray(o.recentPosts) ? o.recentPosts.slice(0, 6) : [];
    const worldDate = String(o.worldDate || '').trim();

    const filterHints = {
      all: '推荐综合流：混合当地官方号/常驻博主/普通巡防官与热心市民动态，体裁涵盖图文、日常吐槽、投票或 1 条短视频/直播贴。',
      following: '已关注流：优先从已关注博主（' + (followedAuthors.map((a) => a.nickname || a).join('、') || culture.official) + '）中挑选发帖，贴合各自人设口吻。',
      region: '同花区精选：全部动态必须源自「' + regionName + '区」本土巡防官与市民，强化本地地标与文化氛围。',
      photo: '图文含图流：每条动态必须附带 1~2 张配图描述（photos 数组非空，写清画面细节与圣母小助手打码/正常观感）。',
      quote: '投票与视频流：至少包含 2 条带 poll 民意投票的动态，以及 1~2 条带 video 短视频/直播的动态。'
    };

    const trendInstruction = includeTrends
      ? '【热搜榜顺带刷新任务（本次已触发）】\n请同时在输出 JSON 中提供 `trends` 数组（5 条「' + regionName + '区」最新实时热搜，前 2 条 hot:true），格式：{"tag":"#话题名","count":"8.6万 讨论","hot":true}；新生成的动态请自然呼应其中 1~2 条新热搜。'
      : '【当前花区热搜参考（本次无需重新生成 trends）】\n当前热搜榜：' + currentTrends.map((t) => t.tag).join('、') + '。请让部分动态自然呼应这些热搜话题，不要输出 trends 字段。';

    const sys = [
      '【最高优先级：花之网 · 花潮动态生成引擎】',
      '你正在为花园世界观的社交网络「花之网（花潮）」生成真实活人感的最新动态流。',
      '【世界观铁律】',
      '1. 全员女性巡防官（区分伊芙与伊菈），不存在男性巡防官；禁止称呼“老公”；禁止出现微博/推特/X/Ins/小红书/抖音/MomoTalk等现实平台名称。',
      '2. 尺度擦边图片或视频常被「圣母小助手」风纪打码/吞图，帖子和评论区可以自然吐槽「圣母小助手」。',
      '3. 当前花区文化：' + culture.tone + '（本区官方号：' + culture.official + '）',
      '4. 禁止输出解释文字、Markdown 围栏或多余注释，严格输出单个合法 JSON 对象。',
      o.worldBook ? ('\n【世界观参考】\n' + WB_GUARD + '\n' + String(o.worldBook).slice(0, 2800)) : ''
    ].filter(Boolean).join('\n');

    const user = [
      '请为「' + regionName + '区」花潮刷新生成 4 条全新动态' + (worldDate ? ('（当前世界日期：' + worldDate + '）') : '') + '。',
      '当前筛选视图：' + (filterHints[filter] || filterHints.all),
      followedAuthors.length ? ('已关注博主参考：' + followedAuthors.map((a) => (typeof a === 'string' ? a : (a.nickname + (a.bio ? '（' + a.bio.slice(0, 36) + '）' : '')))).join('；')) : '',
      recentTexts.length ? ('请避免与以下近期动态雷同：' + recentTexts.map((t) => '「' + String(t).slice(0, 26) + '」').join('、')) : '',
      trendInstruction,
      '【严格 JSON 输出格式】',
      '{' +
        '"posts":[{' +
          '"authorInfo":{"nickname":"活人感昵称","email":"@id","region":"' + regionName + '","affiliation":"所属部门或身份"},' +
          '"postInfo":{"publishedAt":"刚刚|3分钟前|12分钟前","topics":["#话题1","#话题2"],"content":{' +
            '"type":"graphic或video","text":"80~200字活人感正文（可自然@博主）",' +
            '"photos":[{"title":"图片标题","description":"60~120字具体画面细节描述"}],' +
            '"poll":null,' +
            '"video":null' +
          '}},' +
          '"likes":420,"reposts":65,"views":6800,"commentCount":138,' +
          '"comments":[{"author":"网友昵称","text":"有接梗/吐槽/互怼感的评论"}]' +
        '}]' +
        (includeTrends ? ',"trends":[{"tag":"#新热搜话题","count":"12.4万 讨论","hot":true}]' : '') +
      '}',
      '补充规范：每条帖子需附带 3~5 条活人感评论；若为投票帖，poll 填 {"options":[{"label":"选项1","votes":120},{"label":"选项2","votes":95}],"picked":-1}；若为视频/直播帖，type 填 "video" 且 video 填 {"title":"视频标题","duration":"04:20","isLive":false,"maskText":"圣母小助手打码文案","desc":"视频内容文字简介"}。'
    ].filter(Boolean).join('\n');

    return {
      includeTrends,
      regionKey,
      regionName,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 6144, worldBook: o.worldBook || '' }
    };
  }

  window.LPFlowerNetPrompts = {
    TRENDS_REAL_INTERVAL_MS,
    REGION_CULTURES,
    resolveRegionKey,
    getDefaultTrends,
    parseWorldDayIndex,
    shouldRefreshTrends,
    stripThink,
    parseJsonSafe,
    buildRefreshFeedPrompt
  };
})();
