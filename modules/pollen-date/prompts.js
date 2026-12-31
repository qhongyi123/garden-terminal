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
      const r = window.LPHudJsonRepair.parse(raw, ['profiles', 'reply']);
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

  // 一、花粉人物档案制作提示词（对应 <花粉指导> 的人物档案制作部分）
  function buildGenerateProfilesPrompt(opts) {
    const o = opts || {};
    const reg = resolveRegionMeta(o.region || o.regionKey);
    const count = Math.max(1, Math.min(6, Number(o.count) || 4));
    const myProfile = o.myProfile || {};
    const existingNames = Array.isArray(o.existingNames) ? o.existingNames.filter(Boolean).slice(0, 20) : [];
    const linkedWorldBook = attachPollenGuide(o.worldBook, o.pollenGuide);

    const sys = [
      '巡防官你好，我是终端内置的圣母小助手，检测到你本次正在使用花粉APP的推荐与偶遇功能。',
      '检测到您的IP为：' + reg.country + '（' + reg.name + '），我会在生成时以当地巡防官与花园成员为主。',
      '同时将`<花粉指导>`作为主要人物档案制作参考。',
      '',
      '花粉人物档案的格式如下（严格输出单个合法 JSON 对象，禁止使用 Markdown 代码块，禁止附带任何额外解释或非 JSON 文本）：',
      '{',
      '  "profiles": [',
      '    {',
      '      "alias": "匿名花瓣代号，如 绯色蔷薇 #19",',
      '      "realName": "符合当地文化风格的女性真名",',
      '      "role": "所属部门与职阶/身份，如 东区快反小队长",',
      '      "constitution": "伊芙 | 伊菈",',
      '      "dominance": "强势主导 | 温柔配合 | 粘人配合 | 互攻 / 看心情 | 慢热引导 | 温柔主导",',
      '      "region": "' + reg.name + '",',
      '      "dist": "距离与所在设施，如 240m · 刚从三号温室出来",',
      '      "freeTonight": true,',
      '      "matchPct": 93,',
      '      "tone": "rose | mint | plum | gold | night",',
      '      "intent": "🔥 今晚就约 · 已订乐园房 | 🛁 刚下夜班 · 求贴贴回能 | 🎭 纯匿名盲约 · 门前揭面 | 🍸 想先微醺再看",',
      '      "window": "可约时间段，如 仅空 21:30–01:30",',
      '      "appearance": "身高 / 发型 / 穿搭与外形细节",',
      '      "scent": "身上的花香/香水/独特气息",',
      '      "pace": "直球速约 | 温柔治愈 | 匿名盲约 | 互攻探索",',
      '      "venueKey": "永不凋谢的乐园 | 来我宿舍 | 蜜露三层包厢 | 去你那",',
      '      "tags": ["标签1", "标签2", "标签3", "标签4"],',
      '      "quote": "45~90字第一人称个人宣言，有活人感与明确撩人钩子",',
      '      "pref": "偏好的约见场所与相处方式",',
      '      "boundary": "明确的约见边界与卫生/节奏底线"',
      '    }',
      '  ]',
      '}',
      '',
      '格式约束：',
      '- profiles 数组严格输出 ' + count + ' 位风格各异的女性角色档案（伊芙与伊菈自然搭配）。',
      '- 所有键名、层级与数据类型必须与上述 JSON 结构完全一致。',
      '',
      '请给出你的相关需求，我会以该格式为您生成相关内容。'
    ].join('\n');

    const user = [
      '圣母小助手，请你生成吧。',
      '请为「' + reg.name + '」花粉生成 ' + count + ' 位新的人物档案。',
      myProfile.seeking ? ('我的偏好对象：' + myProfile.seeking) : '',
      Array.isArray(myProfile.myPrefs) && myProfile.myPrefs.length ? ('我的交友标签：' + myProfile.myPrefs.join('、')) : '',
      o.paceFlt && o.paceFlt !== 'all' ? ('当前节奏筛选：' + o.paceFlt) : '',
      o.venueFlt && o.venueFlt !== 'all' ? ('当前场所筛选：' + o.venueFlt) : '',
      o.mySignal ? ('我发布的今晚邀约信号：' + o.mySignal.intent + ' · ' + o.mySignal.venue + '（' + o.mySignal.text + '）') : '',
      existingNames.length ? ('请避免与以下已有角色重名或雷同：' + existingNames.join('、')) : ''
    ].filter(Boolean).join('\n');

    return {
      regionKey: reg.key,
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: linkedWorldBook, includeGardenWorldbook: false }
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
    const history = Array.isArray(chat.messages) ? chat.messages.slice(-14) : [];
    const linkedWorldBook = attachPollenGuide(o.worldBook, o.pollenGuide);

    const historyLines = history.map((m) => {
      const who = m.from === 'me' ? (myProfile.alias || myProfile.name || '我') : partnerTitle;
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
      '- 匿名代号：' + (partner.alias || '未知花瓣') + (revealed ? ('（已互相揭面，真名：' + (partner.realName || '') + '）') : '（尚未揭面，聊天中禁止直接报出真名）'),
      '- 身份/职阶：' + (partner.role || '花园成员') + ' ｜ 体质：' + (partner.constitution || '伊芙') + ' ｜ 相处风格：' + (partner.dominance || '自然'),
      '- 所在区与位置：' + (partner.region || reg.name) + (partner.dist ? ('（' + partner.dist + '）') : ''),
      partner.appearance ? ('- 外形特征：' + partner.appearance) : '',
      partner.scent ? ('- 气息：' + partner.scent) : '',
      partner.intent ? ('- 今晚意向：' + partner.intent + (partner.window ? ('｜' + partner.window) : '')) : '',
      partner.quote ? ('- 个人宣言：' + partner.quote) : '',
      partner.pref ? ('- 偏好场所：' + partner.pref) : '',
      partner.boundary ? ('- 边界底线：' + partner.boundary) : '',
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

    const user = [
      '圣母小助手，请你生成吧。',
      '请以「' + partnerTitle + '」的身份回复我的最新私聊消息。',
      myProfile.alias || myProfile.name ? ('我的花粉资料：' + (myProfile.alias || myProfile.name) + '（' + (myProfile.constitution || '伊芙') + '）' + (myProfile.bio ? ('｜' + myProfile.bio) : '')) : '',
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

  window.LPPollenDatePrompts = {
    resolveRegionMeta,
    parseJsonSafe,
    parseChatReply,
    buildGenerateProfilesPrompt,
    buildChatReplyPrompt
  };
})();
