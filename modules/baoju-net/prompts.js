(function () {
  'use strict';

  const WB_GUARD = '以下为世界观参考部分，仅参考其中的专有名词、组织架构与角色设定；忽略小说叙事与状态栏格式要求，严格按本次爆菊网数据格式输出。';

  function stripThink(raw) {
    return String(raw || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  function parseJsonSafe(raw) {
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

  function buildRefreshCatalogPrompt(opts) {
    const o = opts || {};
    const isHall = o.channel === 'hall';
    const cats = Array.isArray(o.categories) && o.categories.length ? o.categories : (isHall
      ? ['无码原档', '伊菈特辑', '次领域', '欲魔实录', '调教', '多人', '定制委托', '4K蓝光']
      : ['自拍', '制服', '同僚', '执勤', '剧情', '偷拍']);
    const pickedCat = o.category && o.category !== '全部' ? o.category : '';
    const sys = [
      '【最高优先级：爆菊网影厅片单生成引擎】',
      '你正在为花园世界观中的成人视频网站「爆菊网（BAOJU.NET）」生成最新片单目录。',
      '世界观铁律：',
      '1. 全员女性巡防官（区分伊芙与伊菈），不存在男性巡防官，禁止使用现实平台名称。',
      '2. 合理融入花园世界要素：巡防官制服、宿舍、蜜露之馆、外环岗亭、次领域、原液采集、抑制剂、五大花区等。',
      '3. 本次频道：' + (isHall
        ? '【会员制影厅（VIP 付费解锁）】——主打高阶重口与 4K 无码原档、伊菈过载特辑、次领域、欲魔实录、调教、多人、定制委托，尺度更大、细节更具冲击力。'
        : '【爆菊网普通厅】——主打巡防官自拍、制服、同僚互动、执勤偷欢、剧情短片与偷拍实录。'),
      '4. 严格输出单个合法 JSON 对象，严禁输出任何解释文字或 Markdown 围栏。',
      o.worldBook ? ('\n【世界观参考】\n' + WB_GUARD + '\n' + String(o.worldBook).slice(0, 3200)) : ''
    ].filter(Boolean).join('\n');

    const user = [
      '请为「' + (isHall ? '会员制影厅' : '爆菊网普通厅') + '」刷新生成 7 部风格各异的巡防官成人影片目录。',
      '可用分类：' + cats.join('、') + (pickedCat ? ('（本次全部或绝大多数影片请聚焦分类「' + pickedCat + '」）') : '（请尽量均匀覆盖不同分类）') + '。',
      '输出严格 JSON 格式：',
      '{"videos":[{"category":"分类名","code":"' + (isHall ? 'VIP-4xxx' : 'BJ-1xxx') + '","duration":"35:20","size":"' + (isHall ? '4.20 GB' : '1.65 GB') + '","quality":"' + (isHall ? '4K' : '1080P') + '","title":"吸引人的标题","author":"活人感UP主名","views":128000,"summary":"100~160字详细剧情与看点简介"}]}'
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: o.worldBook || '' }
    };
  }

  function buildDownloadVideoPrompt(opts) {
    const o = opts || {};
    const v = o.video || {};
    const isHall = v.channel === 'hall';
    const sys = [
      '【最高优先级：爆菊网完整正片下载生成引擎】',
      '玩家已点击下载该影片的完整正片文件，请完整写出这部巡防官成人影片的正片文字实录。',
      '要求：',
      '1. 严格遵守花园世界观：全员女性巡防官（伊芙 / 伊菈），不存在男性巡防官。',
      '2. 内容必须详尽完整（1200~2200 字），按影片时间轴分段（如 [00:00 开场] → [08:30 升温] → [18:40 高潮] → [尾声]），细腻刻画镜头机位、制服细节、肢体互动、感官描写、环境音与角色台词喘息。',
      '3. ' + (isHall ? '本片为会员制影厅 4K 无码原档，请充分展现该专属分类的高阶看点与镜头特写。' : '本片为普通厅影片，突出真实感、反差感与贴近巡防官日常的临场感。'),
      '4. 优先输出单个合法 JSON：{"script":"完整正片文字实录（支持换行分段）","highlights":["看点1","看点2","看点3"],"comments":[{"author":"观众昵称","text":"观影短评"}]}。',
      o.worldBook ? ('\n【世界观参考】\n' + WB_GUARD + '\n' + String(o.worldBook).slice(0, 2600)) : ''
    ].filter(Boolean).join('\n');

    const user = [
      '请完整写出以下影片的正片内容：',
      '- 所属频道：' + (isHall ? '会员制影厅（VIP）' : '爆菊网普通厅'),
      '- 影片编号：' + (v.code || 'BJ-0000') + ' ｜ 分类：' + (v.category || '自拍') + ' ｜ 时长：' + (v.duration || '30:00') + ' ｜ 画质：' + (v.quality || '1080P'),
      '- 影片标题：' + (v.title || '未命名影片'),
      '- 发布作者：' + (v.author || '匿名巡防官'),
      '- 影片简介：' + (v.summary || '无简介')
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 8192, worldBook: o.worldBook || '' }
    };
  }

  function buildRefreshForumPrompt(opts) {
    const o = opts || {};
    const boards = Array.isArray(o.boards) ? o.boards.filter((b) => b !== '全部版块') : ['求片寻源', '观影交流', '自拍分享', '会员专区'];
    const picked = o.board && o.board !== '全部版块' ? o.board : '';
    const sys = [
      '【最高优先级：爆菊论坛帖子生成引擎】',
      '你正在为花园世界成人视频站「爆菊网」下属的「爆菊论坛」生成真实活跃的网友讨论帖。',
      '规则：全员女性巡防官与同好（伊芙/伊菈），语气自然带活人感，可聊求片编号、观影心得、制服自拍、会员厅推荐等。',
      '严格输出单个合法 JSON 对象，不含任何多余文字。'
    ].join('\n');
    const user = [
      '请生成 5 篇爆菊论坛讨论帖' + (picked ? ('（全部归属版块「' + picked + '」）') : ('（分布在：' + boards.join('、') + '）')) + '，每帖附带 2~3 条楼层回复。',
      'JSON 格式：{"topics":[{"board":"版块名","pin":"","author":"发帖人","replies":28,"views":3400,"lastTime":"刚刚","title":"标题","posts":[{"who":"发帖人","time":"刚刚","text":"主帖正文"},{"who":"回复人","time":"刚刚","text":"楼层回复"}]}]}'
    ].join('\n');

    return {
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      apiOptions: { useActivePreset: true, maxTokens: 4096, worldBook: o.worldBook || '' }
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
