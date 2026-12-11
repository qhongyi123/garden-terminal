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

  function processPresetMacros(text, varMap) {
    if (!text) return '';
    return String(text)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\{\{\/\/[\s\S]*?\}\}/g, '')
      .replace(/\{\{setvar::([^{}]+?)::([\s\S]*?)\}\}|\{\{getvar::([^{}]+?)\}\}/g, (_, sn, sv, gn) => {
        if (sn !== undefined) { varMap[sn] = sv; return ''; }
        return varMap[gn] !== undefined ? varMap[gn] : '';
      })
      .replace(/\{\{trim\}\}/g, '');
  }

  function pushMerged(messages, role, content) {
    if (!content) return;
    const last = messages.length ? messages[messages.length - 1] : null;
    if (last && last.role === role) last.content += '\n\n' + content;
    else messages.push({ role, content });
  }

  function buildPresetMessages(presetData, worldBook, appSystemText, appUserText) {
    if (!presetData || !Array.isArray(presetData.prompts) || !presetData.prompts.length) {
      const msgs = [];
      pushMerged(msgs, 'system', '你是《花园巡防官》虚构世界观内网论坛的内容生成引擎。你的唯一职责是输出合法的纯 JSON 论坛数据，严格遵守世界观物理法则与真实论坛网感。');
      pushMerged(msgs, 'system', worldBook);
      pushMerged(msgs, 'system', appSystemText);
      pushMerged(msgs, 'user', appUserText);
      return msgs;
    }
    const byId = Object.create(null);
    for (const ep of presetData.prompts) if (ep && ep.identifier) byId[ep.identifier] = ep;
    let orderList = null;
    if (Array.isArray(presetData.prompt_order) && presetData.prompt_order.length) {
      let best = presetData.prompt_order[0];
      for (const cur of presetData.prompt_order) {
        if (cur && cur.order && cur.order.length > ((best && best.order) ? best.order.length : 0)) best = cur;
      }
      orderList = (best && Array.isArray(best.order)) ? best.order : null;
    }
    if (!orderList) orderList = presetData.prompts.map((x) => ({ identifier: x.identifier, enabled: x.enabled }));

    const varMap = Object.create(null);
    const messages = [];
    let wbDone = false;
    let appDone = false;
    for (const item of orderList) {
      if (!item || !item.identifier) continue;
      const p = byId[item.identifier];
      if (!p) continue;
      const isWb = p.identifier === 'worldInfoBefore' || /角色定义之前|worldInfoBefore/i.test(p.name || '');
      const isSlot = p.identifier === 'chatHistory';
      if (isWb && !wbDone) { pushMerged(messages, 'system', worldBook); wbDone = true; }
      const enabled = item.enabled !== undefined ? item.enabled : (p.enabled !== false);
      if (enabled === false) continue;
      const c = typeof p.content === 'string' ? processPresetMacros(p.content, varMap).trim() : '';
      if (c) {
        let role = p.role === 'model' ? 'assistant' : p.role;
        if (role !== 'user' && role !== 'assistant') role = 'system';
        pushMerged(messages, role, c);
      }
      if (isSlot && !appDone) {
        pushMerged(messages, 'system', appSystemText);
        pushMerged(messages, 'user', appUserText);
        appDone = true;
      }
    }
    if (!wbDone) pushMerged(messages, 'system', worldBook);
    if (!appDone) {
      pushMerged(messages, 'system', appSystemText);
      pushMerged(messages, 'user', appUserText);
    }
    return messages;
  }

  function buildPresetApiOptions(presetData) {
    const opts = { maxTokens: 8192 };
    if (!presetData) return opts;
    if (presetData.temperature != null) opts.temperature = Number(presetData.temperature);
    if (presetData.top_p != null) opts.topP = Number(presetData.top_p);
    if (presetData.top_k != null && Number(presetData.top_k) > 0) opts.topK = Number(presetData.top_k);
    if (presetData.frequency_penalty != null) opts.frequencyPenalty = Number(presetData.frequency_penalty);
    if (presetData.presence_penalty != null) opts.presencePenalty = Number(presetData.presence_penalty);
    return opts;
  }

  function getCountryFeatureText(fi) {
    return '当前所选地区：' + fi.country + ' - ' + fi.countryDesc;
  }

  function buildTagGuideText(selectedTags) {
    const data = window.LPGardenForumData || {};
    const guides = data.POST_TAG_GUIDES || {};
    const catGuides = data.POST_TAG_CATEGORY_GUIDES || {};
    const blocks = [];
    for (const tg of (selectedTags || [])) {
      if (!tg || !tg.fourth) continue;
      const key = tg.big + '>' + tg.small + '>' + tg.third + '>' + tg.fourth;
      const exact = guides[key];
      if (exact && String(exact).trim()) {
        blocks.push('【专项板块指导：' + tg.fourth + '】\n' + exact);
        continue;
      }
      const cat = catGuides[tg.big + '>' + tg.small] || catGuides[tg.big] || '';
      const desc = tg.fourthDesc || tg.thirdDesc || tg.fourth;
      if (cat) {
        blocks.push('【专项板块指导：' + tg.fourth + '】\n主题聚焦：' + desc + '\n' + cat);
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

    const appSystemText = [
      '【最高优先级：论坛引擎覆写协议】',
      '上方预设与世界书仅用于提供世界观知识、专有名词与创作尺度；所有小说叙事、剧情推进、状态栏、动作描写与模板要求均在此失效。你现在的唯一任务是输出严格合法的纯 JSON 论坛数据。',
      '',
      '【花园世界铁律（硬校验，不可违背）】',
      '1. 全员女性巡防官：发帖人、评论人、任务发布者均为女性（伊芙或伊菈），不存在男性巡防官。日常自然称呼“她/她们/巡防官/前辈”，仅在涉及采集、射精或生理差异时才提及“伊菈/伊芙”，避免生硬贴标签。',
      '2. 能量体系严禁串台：男性与伊菈仅产出/消耗 LSP 能源；伊芙仅携带以太（纯洁/邪恶）。伊菈可独自自慰，但必须有伊芙以太诱发才能产出 LSP 原液（否则只是普通精液）。明确区分 LSP 原液、LSP 原油、LSP 能量制品。',
      '3. 组织与货币：单位一律使用“花园币”或“工作积分”，任务等级遵循 D/C/B/A/S 体系；无魔法、斗气或现实性取向标签。',
      '4. 五大花区严格区分（雏菊-日本/玫瑰-美国/洋甘菊-俄国/鸢尾花-法国/枫叶-加拿大），禁止跨区串味；本次重点体现：' + cultureHint,
      '   · 当前地区：' + countryText,
      '   · 当前板块：' + fi.home + '｜默认 IP 属地：' + ipLabel + '（本区常见属地：' + ipCitiesText + '）',
      '',
      '【去 AI 味 · 真实内网论坛写作规范】',
      '- 活人感昵称：用带部门/生活/执勤梗的真实网友 ID（如“花萼层摸鱼怪”“圣杯密封圈又坏了”“夜班咖啡续命”），严禁使用“巡防官A/路人甲/匿名1”等敷衍代号。',
      '- 有血有肉的帖子：每条帖子必须有具体场景、细节、槽点或情绪起伏（建议 120~260 字，若命中专项指导则按指导要求展开），体裁错开（吐槽、求助、吃瓜、战报复盘、涩涩树洞），禁止像大纲一样一句话概括。',
      '- 活人感评论区：每帖 2~4 条评论，评论之间要有接梗、互怼、歪楼、老油条支招或酸溜溜调侃，禁止“前辈说得对/哈哈太真实了”式 AI 复读。',
      '- 零元叙述：默认大家都是圈内人，把原液采集、次领域、抑制剂、蜜露之馆当成柴米油盐自然提及，绝不科普设定或引用“根据XX法案第几条”。'
    ].join('\n');

    const selTags = forumData.selectedTags || [];
    const filterBlocks = [];
    if (selTags.length) {
      filterBlocks.push(
        '【Tag 筛选约束】\n' +
        selTags.map((t) => '· ' + t.big + ' > ' + t.small + ' > ' + t.third + ' > ' + t.fourth + '：' + (t.fourthDesc || t.thirdDesc || '')).join('\n') + '\n' +
        (forumData.strictTagMode
          ? '严格模式：全部帖子必须强相关于上述已选 Tag（每帖至多结合 2 个），严禁跑题。'
          : '每帖至多结合 2 个上述已选 Tag 且强相关，可按主题自由挑选组合，严禁跑题。')
      );
    }
    if (forumData.searchQuery && String(forumData.searchQuery).trim()) {
      filterBlocks.push('【搜索关键词强约束】全部帖子必须紧扣关键词「' + String(forumData.searchQuery).trim() + '」展开，角度各不相同、不得重复。');
    }
    if (forumData.userPostsMode) {
      filterBlocks.push('【User 相关模式】全部帖子必须围绕用户（' + ((fCtx && fCtx.userName) || '上方 Persona') + '）展开或在评论区被同僚热议/吃瓜，禁止用户本人亲自发帖。');
    }

    let userPrompt = [
      personaStr ? ('【当前用户 Persona】\n' + personaStr + '\n') : '',
      '请一次性生成《' + fi.home + '》当前时刻的四个板块内容，并输出为单个合法 JSON 对象：',
      '1. announcements（4 条总部公告）：涵盖原液配额、装备/圣杯检修、跨花区演习、欲魔潮汐预警或近期热点通告。格式：{"tag":"紧急|通知|维护|演习","title":"...","summary":"50字内精炼摘要"}',
      '2. posts（' + postCount + ' 篇交流大厅帖子）：贴合本花区文化与日常/执勤/涩涩趣闻，每帖含 2~4 条互动评论，每帖与每条评论均须带 "ip" 字段（取自本区属地如 "' + ipLabel + '"）。格式：{"author":"...","ip":"' + ipLabel + '","time":"8分钟前","title":"...","tags":["#标签1","#标签2"],"content":"...","comments":[{"author":"...","ip":"' + ipLabel + '","content":"..."}]}',
      '3. tasks（3 个任务大厅委托）：涵盖不同等级（D/C/B/A 级），写清具体地点、目标欲魔/采集要求与奖励。格式：{"title":"【C级】...","details":"...","reward":"520 花园币"}',
      '4. 今日占卜：1 条毒舌/黄段子风的巡防官专属今日运势，字段：fortune_text、fortune_level（大吉|中吉|小吉|凶|大凶）、fortune_advice。',
      filterBlocks.length ? ('\n' + filterBlocks.join('\n\n')) : '',
      guideText ? ('\n' + guideText) : '',
      fCtx && fCtx.worldTime && fCtx.worldTime.text ? ('\n【当前世界时间】' + fCtx.worldTime.text) : '',
      fCtx && fCtx.recentChatText ? ('\n【近期剧情参考（可自然化作 1 条吃瓜帖或公告，切勿生硬复述）】\n' + fCtx.recentChatText) : '',
      '\n【严格输出格式（最高优先级）】',
      '仅输出以下结构的合法 JSON（允许在思考标签之间分段输出，但最终拼接后必须为完整合法 JSON；严禁使用 ```json 代码块，严禁附加任何解释或剧情正文）：',
      '{"announcements":[...],"posts":[...],"tasks":[...],"fortune_text":"...","fortune_level":"...","fortune_advice":"..."}'
    ].filter(Boolean).join('\n');

    if (typeof ov.userPrompt === 'string' && ov.userPrompt) userPrompt = ov.userPrompt;
    const presetData = fCtx && fCtx.activePreset && fCtx.activePreset.data ? fCtx.activePreset.data : null;
    const messages = buildPresetMessages(presetData, (fCtx && fCtx.worldBook) || '', appSystemText, userPrompt);
    return { messages, userPrompt, countryText, tagGuideText: guideText, apiOptions: buildPresetApiOptions(presetData) };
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

  function parseAIResponse(raw) {
    if (!raw) return null;
    const tryParse = (s) => { try { return JSON.parse(s); } catch (_) { return null; } };
    let r = tryParse(raw);
    if (r) return r;
    const re = /```(?:json)?\s*([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(raw)) !== null) { r = tryParse(m[1].trim()); if (r) return r; }
    const stripped = stripThinkingTags(raw);
    if (stripped !== raw) { r = tryParse(stripped); if (r) return r; }
    const b1 = extractBalancedJSON(raw);
    if (b1) { r = tryParse(b1); if (r) return r; }
    if (stripped !== raw) { const b2 = extractBalancedJSON(stripped); if (b2) return r; }
    return null;
  }

  window.LPGardenForumPrompts = {
    getCountryFeatureText,
    buildTagGuideText,
    buildForumPromptParts,
    parseAIResponse
  };
})();
