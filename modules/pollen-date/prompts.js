(function () {
  'use strict';

  const REGION_META = {
    daisy: { key: 'daisy', name: '雏菊区', country: '日本' },
    rose: { key: 'rose', name: '玫瑰区', country: '美国' },
    sunflower: { key: 'sunflower', name: '洋甘菊区', country: '俄罗斯' },
    iris: { key: 'iris', name: '鸢尾花区', country: '法国' },
    maple: { key: 'maple', name: '枫叶区', country: '加拿大' }
  };

  function resolveRegionMeta(regionInput) {
    const s = String(regionInput || '').trim();
    if (/玫瑰|rose|美国|usa|纽约|华盛顿/i.test(s)) return REGION_META.rose;
    if (/洋甘菊|向日葵|sunflower|chamomile|俄罗斯|俄国|莫斯科/i.test(s)) return REGION_META.sunflower;
    if (/鸢尾|iris|法国|巴黎/i.test(s)) return REGION_META.iris;
    if (/枫叶|maple|加拿大|渥太华|多伦多/i.test(s)) return REGION_META.maple;
    return REGION_META.daisy;
  }

  function stripThink(raw) {
    return String(raw || '')
      .replace(/<(?:think|thinking)>[\s\S]*?<\/(?:think|thinking)>/gi, '')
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
        if (ch.charCodeAt(0) < 0x20) continue;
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
    try { return JSON.parse(repairJsonStrings(str)); } catch (_) {}
    return null;
  }

  function parseJsonSafe(raw) {
    if (window.LPHudJsonRepair && typeof window.LPHudJsonRepair.parse === 'function') {
      const r = window.LPHudJsonRepair.parse(raw, ['profiles', 'reply', 'archiveText', 'accepted']);
      if (r) return r;
    }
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
          const parsed = tryParseLenient(cleaned.slice(start, i + 1));
          if (parsed) return parsed;
        }
      }
    }
    return null;
  }

  function attachPollenGuide(worldBook, pollenGuide) {
    const wb = String(worldBook || '').trim();
    const gd = String(pollenGuide || '').trim();
    if (gd && !wb.includes('<花粉指导>')) {
      return wb ? (wb + '\n\n' + gd) : gd;
    }
    return wb;
  }

  function attachCharacterCreationGuide(worldBook, guide) {
    const wb = String(worldBook || '').trim();
    const gd = String(guide || '').trim();
    if (gd && !wb.includes('<人物创作指导>')) {
      return wb ? (wb + '\n\n' + gd) : gd;
    }
    return wb;
  }

  const BASE_BODY_PARTS = ['小穴', '菊穴', '阴茎', '乳房'];
  const EXTRA_BODY_PARTS = [
    { key: 'bodyPartFoot', label: '脚' },
    { key: 'bodyPartArmpit', label: '腋下' },
    { key: 'bodyPartMouth', label: '嘴巴' }
  ];
  const POLLEN_PREF_TAGS = ['单人', '多人', '仅口交', '仅手交', '仅肛交', '仅性交'];
  const POLLEN_VENUE_TAGS = ['娱乐区', '宿舍区', '野战', '面谈'];

  function resolveExtraBodyParts(opts) {
    const o = opts || {};
    if (Array.isArray(o.extraBodyParts)) {
      return o.extraBodyParts.filter((p) => p === '脚' || p === '腋下' || p === '嘴巴');
    }
    const s = o.settings || {};
    return EXTRA_BODY_PARTS.filter((item) => Boolean(s[item.key])).map((item) => item.label);
  }

  function resolveSelectedBodyParts(opts) {
    const o = opts || {};
    const extra = resolveExtraBodyParts(o);
    const available = BASE_BODY_PARTS.concat(extra);
    if (Array.isArray(o.selectedBodyParts)) {
      return o.selectedBodyParts.filter((p) => available.includes(p));
    }
    return available;
  }

  function resolveProfileCount(rawCount, isBlindBox) {
    if (isBlindBox) {
      const n = Number(rawCount);
      if (Number.isFinite(n) && n >= 1) return Math.max(1, Math.min(12, Math.round(n)));
      return Math.floor(Math.random() * 5) + 6; // 盲盒固定随机 6~10 个
    }
    if (rawCount === 'auto' || rawCount === undefined || rawCount === null || rawCount === '') {
      return Math.floor(Math.random() * 3) + 6; // 默认随机 6~8 个
    }
    const n = Number(rawCount);
    if (!Number.isFinite(n) || n <= 0) return Math.floor(Math.random() * 3) + 6;
    return Math.max(1, Math.min(12, Math.round(n)));
  }

  // 一、花粉人物档案制作提示词（对应 <花粉指导> 的人物档案制作部分）
  function buildGenerateProfilesPrompt(opts) {
    const o = opts || {};
    const reg = resolveRegionMeta(o.region || o.regionKey);
    const isBlindBox = Boolean(o.blindBox);
    const count = resolveProfileCount(o.count, isBlindBox);
    const sexFlt = isBlindBox ? 'all' : ((o.sexFlt === '伊菈' || o.sexFlt === '伊芙') ? o.sexFlt : 'all');
    const paceFlt = isBlindBox ? '' : ((o.paceFlt && o.paceFlt !== 'all') ? String(o.paceFlt).trim() : '');
    const venueFlt = isBlindBox ? '' : ((o.venueFlt && o.venueFlt !== 'all') ? String(o.venueFlt).trim() : '');
    const selectedParts = isBlindBox
      ? resolveSelectedBodyParts({ settings: o.settings, extraBodyParts: o.extraBodyParts })
      : resolveSelectedBodyParts(o);
    const existingNames = Array.isArray(o.existingNames) ? o.existingNames.filter(Boolean).slice(0, 20) : [];
    const linkedWorldBook = attachPollenGuide(o.worldBook, o.pollenGuide);

    const bodyPartsRule = selectedParts.length
      ? ('- bodyPhotos（身体关键部位照片文字描述）：本次允许且仅允许描写以下已选中部位：「' + selectedParts.join('、') + '」（请按角色性型与生理特征自然匹配其中对应部位，如伊芙不写阴茎、伊菈按设定描写对应部位）；未在列表中的部位禁止出现。')
      : '- bodyPhotos（身体关键部位照片文字描述）：玩家当前未选中任何偏好部位，bodyPhotos 请输出空数组 []。';

    const bodyPhotoSchema = selectedParts.length
      ? ('      "bodyPhotos": [\n        {\n          "part": "' + selectedParts.join(' | ') + '",\n          "description": "40~90字该部位的直观照片文字描述（色泽、形态、细节质感、拍摄角度与私密氛围）"\n        }\n      ],')
      : '      "bodyPhotos": [],';

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花粉APP的推荐与偶遇功能。',
      '检测到您的IP为：' + reg.country + '（' + reg.name + '），我会在生成时以当地现实人名风格与花园成员为主。',
      '同时将`<花粉指导>`作为主要人物档案制作参考。',
      '',
      '花粉人物档案的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "profiles": [',
      '    {',
      '      "nickname": "贴合' + reg.country + '（' + reg.name + '）现实人名或日常网名风格的昵称",',
      '      "realName": "符合' + reg.country + '文化风格的女性实名",',
      '      "sexType": "伊菈 | 伊芙",',
      '      "appearance": "身高 / 发型发色 / 约炮时准备的着装（如 145cm / 栗色微卷齐肩发 / 黑色蕾丝吊带裙配过膝丝袜）",',
      bodyPhotoSchema,
      '      "personalRequest": "40~100字角色的个人要求（第一人称的几句话，直白说出想怎么玩、偏好与态度）",',
      '      "tags": ["从下方两类花粉标签中选1~2个"]',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- profiles 数组严格输出 ' + count + ' 位风格各异的女性角色档案；不要输出多余字段。',
      '- nickname 必须贴合' + reg.country + '当地现实人名/网名习惯，不要套用千篇一律的“花名+#编号”格式。',
      '- sexType 仅可填 "伊菈" 或 "伊芙"。',
      bodyPartsRule,
      '- tags（花粉标签）：必须且仅从以下两类分类标签中选择 1~2 个作为该角色可接受或想要的标签（无需包含身体部位）：',
      '  · 偏好类：' + POLLEN_PREF_TAGS.join('、'),
      '  · 场地类：' + POLLEN_VENUE_TAGS.join('、'),
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const customPref = isBlindBox ? '' : String(o.customPreference || (o.settings && o.settings.customPreference) || '').trim();
    const user = isBlindBox
      ? [
          '圣母小助手，请你生成吧。',
          '请为「' + reg.name + '」花粉盲盒区随机生成 ' + count + ' 位新的人物档案。',
          '盲盒偶遇全随机模式：不设任何性型、偏好、场地或自定义筛选要求，请完全随机搭配伊菈与伊芙、不同性格与外形风格、玩法偏好及场地标签。',
          selectedParts.length ? ('可用身体关键部位范围：' + selectedParts.join('、') + '（请按角色性型自然随机搭配）。') : '',
          existingNames.length ? ('请避免与以下已有角色重名或雷同：' + existingNames.join('、')) : ''
        ].filter(Boolean).join('\n')
      : [
          '圣母小助手，请你生成吧。',
          '请为「' + reg.name + '」花粉生成 ' + count + ' 位新的人物档案。',
          sexFlt !== 'all' ? ('性型筛选要求：本次生成的角色必须全部为「' + sexFlt + '」。') : '性型筛选要求：无要求（伊菈与伊芙自然搭配）。',
          paceFlt ? ('偏好筛选要求：本次生成的角色需接受或想要「' + paceFlt + '」，并在 tags 中包含该标签。') : '',
          venueFlt ? ('场地筛选要求：本次生成的角色需接受或偏好「' + venueFlt + '」，并在 tags 中包含该标签。') : '',
          customPref ? ('玩家自定义偏好要求：' + customPref) : '',
          selectedParts.length ? ('当前选中的偏好部位：' + selectedParts.join('、') + '。') : '当前未选中偏好部位（bodyPhotos 留空）。',
          existingNames.length ? ('请避免与以下已有角色重名或雷同：' + existingNames.join('、')) : ''
        ].filter(Boolean).join('\n');

    return {
      regionKey: reg.key,
      count,
      selectedBodyParts: selectedParts,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 6144, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  // 二、花粉私聊回复提示词（对应 <花粉指导> 的私聊指导部分）
  function buildChatReplyPrompt(opts) {
    const o = opts || {};
    const partner = o.partner || {};
    const chat = o.chat || {};
    const myProfile = o.myProfile || {};
    const reg = resolveRegionMeta(o.region || partner.region || o.regionKey);
    const revealed = Boolean(chat.revealed || partner.revealed);
    const partnerTitle = revealed ? (partner.realName || partner.alias || '对方') : (partner.alias || '对方');
    const userRealName = String(o.userName || myProfile.name || '').trim();
    const userAlias = String(myProfile.alias || '').trim();
    const userLabel = revealed ? (userRealName || userAlias || '我') : (userAlias || '我');
    const history = Array.isArray(chat.messages) ? chat.messages.slice(-14) : [];
    const linkedWorldBook = attachPollenGuide(o.worldBook, o.pollenGuide);

    const historyLines = history.map((m) => {
      const who = m.from === 'me' ? userLabel : partnerTitle;
      if (m.invite) {
        return who + '：[发送私密约见卡｜地点：' + (m.invite.venue || '') + '｜时间：' + (m.invite.time || '') + '｜边界：' + (m.invite.boundary || '') + (m.invite.note ? ('｜备注：' + m.invite.note) : '') + ']';
      }
      return who + '：' + String(m.text || '').trim();
    }).filter(Boolean);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花粉APP的私聊功能。',
      '检测到您的IP为：' + reg.country + '（' + reg.name + '），我会在生成时严格贴合对方的人物档案与当前私聊氛围。',
      '同时将`<花粉指导>`作为主要私聊回复参考。',
      '',
      '【当前聊天对象档案】',
      '- 昵称：' + (partner.nickname || partner.alias || '未知对象') + (revealed ? ('（已互透真名，实名：' + (partner.realName || '') + '）') : '（尚未互透真名，聊天中禁止直接报出实名）'),
      '- 性型：' + (partner.sexType || partner.constitution || '伊芙'),
      partner.appearance ? ('- 外形：' + partner.appearance) : '',
      Array.isArray(partner.bodyPhotos) && partner.bodyPhotos.length
        ? ('- 身体关键部位照片：' + partner.bodyPhotos.map((bp) => bp.part + '（' + bp.description + '）').join('；'))
        : '',
      (partner.personalRequest || partner.quote) ? ('- 个人要求：' + (partner.personalRequest || partner.quote)) : '',
      Array.isArray(partner.tags) && partner.tags.length ? ('- 花粉标签：' + partner.tags.join('、')) : '',
      partner.characterProfile ? ('\n【当前聊天对象独立人物档案】\n' + String(partner.characterProfile).trim()) : '',
      partner.characterProfile && !revealed ? '注意：双方尚未互透真名，即使档案中写有实名，聊天中也严禁主动透漏实名。' : '',
      '',
      '花粉私聊回复的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "reply": "对方发出的自然口语化私聊回复（1~3句，贴合人设与聊天节奏，不带姓名冒号前缀与旁白）"',
      '}',
      '',
      '格式约束：',
      '- reply 必须为第一人称口语化即时消息，自然承接玩家刚刚发来的内容。',
      '- 所有键名与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].filter(Boolean).join('\n');

    const myProfileLine = revealed
      ? ('我的花粉资料：真名「' + (userRealName || userAlias || '巡防官') + '」' + (userAlias && userAlias !== userRealName ? ('（花瓣代号：' + userAlias + '）') : '') + '（已互透真名｜' + (myProfile.constitution || '伊芙') + '）' + (myProfile.bio ? ('｜' + myProfile.bio) : ''))
      : (userAlias ? ('我的花粉资料：' + userAlias + '（尚未互透真名｜' + (myProfile.constitution || '伊芙') + '）' + (myProfile.bio ? ('｜' + myProfile.bio) : '')) : '');

    const user = [
      '圣母小助手，请你生成吧。',
      '请以「' + partnerTitle + '」的身份回复我的最新私聊消息。',
      revealed && userRealName ? ('双方已互透真名，我的名称是「' + userRealName + '」。') : '',
      myProfileLine,
      historyLines.length ? ('【近期私聊记录】\n' + historyLines.join('\n')) : '',
      o.userText ? ('【我刚刚发送的消息】\n' + String(o.userText).trim()) : ''
    ].filter(Boolean).join('\n');

    return {
      regionKey: reg.key,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 1024, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function parseChatReply(raw) {
    const parsed = parseJsonSafe(raw);
    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return parsed.reply.trim();
    }
    const cleaned = stripThink(raw);
    return cleaned || '';
  }

  // 三、通用独立人物档案创作提示词（引用世界书 <人物创作指导>）
  function buildCharacterCreationPrompt(opts) {
    const o = opts || {};
    const partner = o.partner || {};
    const reg = resolveRegionMeta(o.region || partner.region || o.regionKey);
    const sourceApp = String(o.sourceApp || 'pollen').trim();
    const realName = String(partner.realName || partner.nickname || partner.alias || '未命名角色').trim();
    const nickname = String(partner.nickname || partner.alias || '').trim();
    const sexType = (partner.sexType === '伊菈' || partner.constitution === '伊菈') ? '伊菈' : '伊芙';
    const linkedWorldBook = attachCharacterCreationGuide(o.worldBook, o.characterCreationGuide);

    const knownLines = [
      '- 实名：' + realName,
      nickname ? ('- 花粉昵称/网名：' + nickname) : '',
      '- 性型：' + sexType,
      '- 所属花区：' + (partner.region || reg.name) + '（' + reg.country + '）',
      partner.appearance ? ('- 外形与约会装：' + partner.appearance) : '',
      Array.isArray(partner.bodyPhotos) && partner.bodyPhotos.length
        ? ('- 身体关键部位照片描述：' + partner.bodyPhotos.map((bp) => bp.part + '（' + bp.description + '）').join('；'))
        : '',
      (partner.personalRequest || partner.quote) ? ('- 花粉个人要求：' + (partner.personalRequest || partner.quote)) : '',
      Array.isArray(partner.tags) && partner.tags.length ? ('- 花粉偏好与场地标签：' + partner.tags.join('、')) : ''
    ].filter(Boolean);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在执行人物独立档案创建申请（来源：' + (sourceApp === 'terminal' ? '花园终端APP' : '花粉APP') + '）。',
      '检测到您的IP为：' + reg.country + '（' + reg.name + '），我将以`<人物创作指导>`作为主要创作规范，结合角色已有资料补全一份通用、精炼、可跨场景复用的独立人物档案。',
      '',
      '【角色既有资料（必须完整继承、自然融入，严禁篡改或矛盾）】',
      knownLines.join('\n'),
      '',
      '独立人物档案的输出格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "archiveText": "<' + realName + '_档案>\\n基础坐标：\\n- 姓名：' + realName + '｜性别：女（' + sexType + '）｜年龄：...\\n- 昵称：花粉APP内昵称：' + (nickname || '无') + '｜花园终端内昵称：...\\n- 身份：...｜常驻：...\\n- 引欲类型：未引欲/以太引欲人/LSP引欲人，引欲等级：无/D/C/B/A/S，引欲等级百分比：无/0%~100%（如67%）\\n...（严格遵循 <人物创作指导> 通用模板，360~460字，包含基础坐标、外貌与着装、生活与处境、性格反差与边界、表达与体态、使用APP时的表现[含使用花园终端时与使用花粉APP时]、身体与亲密）\\n</' + realName + '_档案>",',
      '  "summary": {',
      '    "realName": "' + realName + '",',
      '    "pollenNickname": "' + (nickname || '无') + '",',
      '    "terminalNickname": "花园终端内昵称（无则写无）",',
      '    "sexType": "' + sexType + '",',
      '    "age": "年龄（如 23岁）",',
      '    "identity": "所属阵营/组织/职业",',
      '    "desireType": "未引欲 | 以太引欲人 | LSP引欲人",',
      '    "desireGrade": "无 | D | C | B | A | S",',
      '    "desirePercent": "无 | 0%~100%（如 67%）",',
      '    "residence": "常驻地区与常见场所",',
      '    "appTerminalStyle": "使用花园终端时的表现摘要（1句）",',
      '    "appPollenStyle": "使用花粉APP时的表现摘要（1句）"',
      '  }',
      '}',
      '',
      '格式约束：',
      '- archiveText 必须严格遵循 `<人物创作指导>` 的通用精简模板，且严禁写入“当前好感度、是否已互透真名、与玩家当前关系阶段、临时约会事件”等动态状态。',
      '- 姓名后严禁用括号附带昵称，必须单独起行写「花粉APP内昵称」与「花园终端内昵称」（无则写无）；身份后严禁直接写“能力：xxx”，必须单独起行写「引欲类型：未引欲/以太引欲人/LSP引欲人，引欲等级：...，引欲等级百分比：...」（未引欲时等级与百分比填无）。',
      '- 必须完整保留并自然吸收上方既有资料（实名、昵称、性型、外形、关键部位、个人要求与标签），同时补足脱离玩家后的日常工作/生活处境与自然反差。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      '请根据「' + (nickname || realName) + '」在花粉中的既有资料，遵循 `<人物创作指导>` 通用模板（包含「使用花园终端时」「使用花粉APP时」「身体与亲密」），生成该角色的独立人物档案。'
    ].join('\n');

    return {
      regionKey: reg.key,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 2048, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function parseCharacterCreationResult(raw, partner) {
    const parsed = parseJsonSafe(raw);
    if (parsed && typeof parsed === 'object') {
      const text = String(parsed.archiveText || parsed.profile || parsed.archive || '').trim();
      if (text) {
        return {
          archiveText: text,
          summary: (parsed.summary && typeof parsed.summary === 'object') ? parsed.summary : {}
        };
      }
    }
    const cleaned = stripThink(raw);
    const m = cleaned.match(/<[^<>\n]+_档案>[\s\S]*?<\/[^<>\n]+_档案>/);
    if (m && m[0]) {
      return { archiveText: m[0].trim(), summary: {} };
    }
    return null;
  }

  // 四、花粉约见邀请回复提示词（附带历史聊天记录、地点、具体时间与附带私信）
  function buildInviteReplyPrompt(opts) {
    const o = opts || {};
    const partner = o.partner || {};
    const chat = o.chat || {};
    const myProfile = o.myProfile || {};
    const invite = o.invite || {};
    const reg = resolveRegionMeta(o.region || partner.region || o.regionKey);
    const revealed = Boolean(chat.revealed || partner.revealed);
    const partnerTitle = revealed ? (partner.realName || partner.alias || '对方') : (partner.alias || '对方');
    const userRealName = String(o.userName || myProfile.name || '').trim();
    const userAlias = String(myProfile.alias || '').trim();
    const userLabel = revealed ? (userRealName || userAlias || '我') : (userAlias || '我');
    const history = Array.isArray(chat.messages) ? chat.messages.slice(-14) : [];
    const linkedWorldBook = attachPollenGuide(o.worldBook, o.pollenGuide);

    const historyLines = history.map((m) => {
      const who = m.from === 'me' ? userLabel : partnerTitle;
      if (m.invite) {
        return who + '：[发送约见邀请｜地点：' + (m.invite.venue || '') + '｜时间：' + (m.invite.time || '') + (m.invite.note ? ('｜附带私信：' + m.invite.note) : '') + ']';
      }
      return who + '：' + String(m.text || '').trim();
    }).filter(Boolean);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花粉APP的私聊约见功能。',
      '检测到您的IP为：' + reg.country + '（' + reg.name + '），我会在生成时严格贴合对方的人物档案、近期聊天记录与约见细节。',
      '同时将`<花粉指导>`作为主要私聊回复参考。',
      '',
      '【当前聊天对象档案】',
      '- 昵称：' + (partner.nickname || partner.alias || '未知对象') + (revealed ? ('（已互透真名，实名：' + (partner.realName || '') + '）') : '（尚未互透真名，聊天中禁止直接报出实名）'),
      '- 性型：' + (partner.sexType || partner.constitution || '伊芙'),
      partner.appearance ? ('- 外形：' + partner.appearance) : '',
      Array.isArray(partner.bodyPhotos) && partner.bodyPhotos.length
        ? ('- 身体关键部位照片：' + partner.bodyPhotos.map((bp) => bp.part + '（' + bp.description + '）').join('；'))
        : '',
      (partner.personalRequest || partner.quote) ? ('- 个人要求：' + (partner.personalRequest || partner.quote)) : '',
      Array.isArray(partner.tags) && partner.tags.length ? ('- 花粉标签：' + partner.tags.join('、')) : '',
      partner.characterProfile ? ('\n【当前聊天对象独立人物档案】\n' + String(partner.characterProfile).trim()) : '',
      partner.characterProfile && !revealed ? '注意：双方尚未互透真名，即使档案中写有实名，聊天中也严禁主动透漏实名。' : '',
      '',
      '花粉约见回复的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "accepted": true,',
      '  "reply": "对方发出的自然口语化私聊回复（1~3句，贴合人设回应约见地点、时间与附带私信，不带姓名冒号前缀与旁白）"',
      '}',
      '',
      '格式约束：',
      '- accepted 为布尔值：根据角色人设、偏好与近期聊天氛围判断是否答应此次约见（答应填 true，婉拒或要求改地点/时间填 false）。',
      '- reply 必须为第一人称口语化即时消息，自然回应地点、时间与附带私信。',
      '- 所有键名与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].filter(Boolean).join('\n');

    const myProfileLine = revealed
      ? ('我的花粉资料：真名「' + (userRealName || userAlias || '巡防官') + '」' + (userAlias && userAlias !== userRealName ? ('（花瓣代号：' + userAlias + '）') : '') + '（已互透真名｜' + (myProfile.constitution || '伊芙') + '）' + (myProfile.bio ? ('｜' + myProfile.bio) : ''))
      : (userAlias ? ('我的花粉资料：' + userAlias + '（尚未互透真名｜' + (myProfile.constitution || '伊芙') + '）' + (myProfile.bio ? ('｜' + myProfile.bio) : '')) : '');

    const user = [
      '圣母小助手，请你生成吧。',
      '请以「' + partnerTitle + '」的身份回应我刚刚发出的花粉约见邀请。',
      revealed && userRealName ? ('双方已互透真名，我的名称是「' + userRealName + '」。') : '',
      myProfileLine,
      historyLines.length ? ('【近期私聊记录】\n' + historyLines.join('\n')) : '【近期私聊记录】\n（暂无历史对话）',
      '【我刚刚发出的约见邀请】',
      '约见地点：' + String(invite.venue || '未指定').trim(),
      '约见时间：' + String(invite.time || '未指定').trim(),
      '附带私信：' + (String(invite.note || '').trim() || '（无）')
    ].filter(Boolean).join('\n');

    return {
      regionKey: reg.key,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 1024, worldBook: linkedWorldBook, includeGardenWorldbook: false }
    };
  }

  function parseInviteReply(raw) {
    const parsed = parseJsonSafe(raw);
    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return {
        accepted: parsed.accepted !== false,
        reply: parsed.reply.trim()
      };
    }
    const cleaned = stripThink(raw);
    return cleaned ? { accepted: true, reply: cleaned } : null;
  }

  window.LPPollenDatePrompts = {
    resolveRegionMeta,
    parseJsonSafe,
    parseChatReply,
    buildGenerateProfilesPrompt,
    buildChatReplyPrompt,
    buildCharacterCreationPrompt,
    parseCharacterCreationResult,
    buildInviteReplyPrompt,
    parseInviteReply
  };
})();
