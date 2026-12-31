(function () {
  'use strict';

  const FLOWERS = {
    daisy: {
      name: '雏菊', home: '雏菊总部(日本)', forumName: '雏菊交流板', primary: '#22a866', emoji: '🌼',
      headerBg: '#243832', pageBg: 'linear-gradient(145deg, #dceae0 0%, #d1e3d7 100%)',
      cardBg: 'linear-gradient(145deg, #e5efe8, #ddeae1)', postBg: '#edf4ef', commentBg: '#e1ece4', tagBg: '#d4e9dc',
      buttonBg: '#238c58', buttonHoverBg: '#29a668', textDark: '#23332d', textLight: '#546860',
      isoCode: 'JPN', hqName: '雏菊总部', ipRegion: '日本·雏菊区', ipCities: ['东京', '大阪', '京都', '熊本'],
      country: '日本地区', countryDesc: '成年巡防官群体整体年轻有活力，日常交流与同僚互动十分活跃，基地内外社交氛围浓厚'
    },
    rose: {
      name: '玫瑰', home: '玫瑰总部(美国)', forumName: '玫瑰社区', primary: '#cf4a4a', emoji: '🌹',
      headerBg: '#3b2226', pageBg: 'linear-gradient(145deg, #efe0e0 0%, #e7d4d5 100%)',
      cardBg: 'linear-gradient(145deg, #f3e7e7, #ecdcdc)', postBg: '#f7efef', commentBg: '#ece0e1', tagBg: '#ebd4d6',
      buttonBg: '#b83c42', buttonHoverBg: '#cf4a4a', textDark: '#332426', textLight: '#6b5558',
      isoCode: 'USA', hqName: '玫瑰总部', ipRegion: '美国·玫瑰区', ipCities: ['华盛顿', '纽约'],
      country: '美国地区', countryDesc: '巡防官群体较为开放，喜欢探讨自由恋爱，乱交，出轨，XP多样，药物滥用'
    },
    sunflower: {
      name: '洋甘菊', home: '洋甘菊总部(俄罗斯)', forumName: '洋甘菊之家', primary: '#d48b1c', emoji: '🌻',
      headerBg: '#3e321a', pageBg: 'linear-gradient(145deg, #efe8d5 0%, #e7dec6 100%)',
      cardBg: 'linear-gradient(145deg, #f4efe0, #ece4d0)', postBg: '#f8f4e9', commentBg: '#eee7d4', tagBg: '#ebe0c2',
      buttonBg: '#c27b14', buttonHoverBg: '#d48b1c', textDark: '#332b1d', textLight: '#695f4c',
      isoCode: 'RUS', hqName: '洋甘菊总部', ipRegion: '俄罗斯·洋甘菊区', ipCities: ['莫斯科', '圣彼得堡'],
      country: '俄罗斯地区', countryDesc: '巡防官群体存在对欲魔的性癖，喜欢被欲魔侵犯，甚至有巡防官将小型欲魔作为满足性欲的宠物'
    },
    iris: {
      name: '鸢尾花', home: '鸢尾花总部(法国)', forumName: '鸢尾花沙龙', primary: '#8752a6', emoji: '⚜️',
      headerBg: '#2f2140', pageBg: 'linear-gradient(145deg, #e7dff0 0%, #ddd2ea 100%)',
      cardBg: 'linear-gradient(145deg, #eee8f4, #e5dcf0)', postBg: '#f4f0f8', commentBg: '#e7dff0', tagBg: '#dfd2ec',
      buttonBg: '#774396', buttonHoverBg: '#8c55ad', textDark: '#2a2234', textLight: '#5e536b',
      isoCode: 'FRA', hqName: '鸢尾花总部', ipRegion: '法国·鸢尾花区', ipCities: ['巴黎', '里昂'],
      country: '法国地区', countryDesc: '法国地区的巡防官们通常比较喜欢讨论轻松的话题'
    },
    maple: {
      name: '枫叶', home: '枫叶总部(加拿大)', forumName: '枫叶联络站', primary: '#cc6c28', emoji: '🍁',
      headerBg: '#3d261a', pageBg: 'linear-gradient(145deg, #efe2d6 0%, #e6d5c5 100%)',
      cardBg: 'linear-gradient(145deg, #f3e9df, #ebddd0)', postBg: '#f7f0e9', commentBg: '#ece0d4', tagBg: '#ebd6c3',
      buttonBg: '#b85b1c', buttonHoverBg: '#cc6c28', textDark: '#33261e', textLight: '#69584d',
      isoCode: 'CAN', hqName: '枫叶总部', ipRegion: '加拿大·枫叶区', ipCities: ['渥太华', '多伦多'],
      country: '加拿大地区', countryDesc: '枫叶总部与分部管辖北美寒带花区，巡防官风格务实温和、极寒执勤吐槽与跨区调动交流活跃'
    }
  };

  function detectFlowerFromLocation(locText) {
    const raw = String(locText || '').trim();
    if (!raw || raw === '未知') return null;
    const rules = [
      { id: 'daisy', re: /日本|东京|大阪|京都|熊本|雏菊|Japan|Tokyo|JPN/i },
      { id: 'rose', re: /美国|华盛顿|纽约|玫瑰|USA|United States|America/i },
      { id: 'sunflower', re: /俄国|俄罗斯|莫斯科|圣彼得堡|洋甘菊|Russia|Moscow|RUS/i },
      { id: 'iris', re: /法国|巴黎|里昂|鸢尾花|鸢尾|France|Paris|FRA/i },
      { id: 'maple', re: /加拿大|渥太华|多伦多|温哥华|枫叶|Canada|Ottawa|CAN/i }
    ];
    for (let i = 0; i < rules.length; i++) {
      if (!rules[i].re.test(raw)) continue;
      const fi = FLOWERS[rules[i].id];
      let city = fi.ipCities[0];
      for (let c = 0; c < fi.ipCities.length; c++) {
        if (raw.indexOf(fi.ipCities[c]) >= 0) { city = fi.ipCities[c]; break; }
      }
      return { flowerId: rules[i].id, city, ipRegion: fi.ipRegion, ipLabel: fi.ipRegion + '(' + city + ')', hqName: fi.hqName, source: 'mvu', mvuLocation: raw };
    }
    return null;
  }

  function resolveIpMeta(flowerId, sharedRegion) {
    const key = FLOWERS[flowerId] ? flowerId : 'daisy';
    const fi = FLOWERS[key];
    if (sharedRegion && sharedRegion.flowerId === key) {
      return {
        flowerId: key,
        isoCode: fi.isoCode,
        hqName: fi.hqName,
        city: sharedRegion.city || fi.ipCities[0],
        ipRegion: sharedRegion.ipRegion || fi.ipRegion,
        ipLabel: sharedRegion.ipLabel || (fi.ipRegion + '(' + (sharedRegion.city || fi.ipCities[0]) + ')'),
        source: sharedRegion.source || 'map',
        mvuLocation: sharedRegion.mvuLocation || ''
      };
    }
    return {
      flowerId: key,
      isoCode: fi.isoCode,
      hqName: fi.hqName,
      city: fi.ipCities[0],
      ipRegion: fi.ipRegion,
      ipLabel: fi.ipRegion + '(' + fi.ipCities[0] + ')',
      source: 'forum',
      mvuLocation: ''
    };
  }

  function buildTree(raw) {
    let seq = 0;
    return raw.map(([themeName, themeDesc, items]) => ({
      name: themeName,
      desc: themeDesc,
      children: items.map((pair) => {
        seq += 1;
        const idx = pair.indexOf(':');
        const name = idx > 0 ? pair.slice(0, idx) : pair;
        const desc = idx > 0 ? pair.slice(idx + 1) : pair;
        return { name, desc, guideIndex: seq };
      })
    }));
  }

  // 与世界书 <论坛指导>「二、帖子主题与细分tag」保持 1:1 一致（5 主题 / 22 细分tag）
  const POST_TAG_TREE = buildTree([
    ['作战讨伐', '一线战报、翻车复盘、欲魔打法与堕天使/枯萎动向', [
      '日常战报:街头遭遇战、次领域清剿实录、高光连招与战功晒单',
      '翻车复盘:装备掉链子、支援慢半拍或被阴的丢人现场复盘与排雷',
      '欲魔情报与打法:各类欲魔出没习性、弱点、走位与速杀套路',
      '堕天使与枯萎动向:堕天使目击追踪与枯萎教会据点、蚀梦流向情报'
    ]],
    ['装备后勤', '圣杯采集仪、武器制服护理、二手置换与改装测评', [
      '圣杯与采集仪保养:圣杯封口、机械触手清理与采集辅助工具清洗排障',
      '武器制服护理:双排扣军装、黑白袜、马丁靴、终端与拘束器日常打理',
      '二手交易与置换:闲置护具、宿舍小物、配饰与退役前辈好物转让求购',
      '装备改装测评:花棘武装部新发配件与制式武器实测避雷及微调心得'
    ]],
    ['采集巡防', '巡防晒单、采集手法体位教学与奇葩采集对象', [
      '巡防执勤晒单:街头巡逻记录、收能源税与丰收之厅结算冲榜晒单',
      '采集手法与体位教学:手交口交提速、熟客省力体位与术式展示机位交流',
      '奇葩采集对象:执勤撞见的奇葩伊菈、难缠市民与社死名场面吐槽'
    ]],
    ['闲聊日常', '蜜露之馆新品测评、同僚绯闻八卦与好店玩具安利', [
      '蜜露之馆新品测评:蜜露之馆一至三层新菜甜品与现冲精液酱汁实测',
      '同僚绯闻与八卦:基地吃瓜、队内暧昧、人气榜洗牌与爆菊网流言八卦',
      '好店与玩具安利:永不凋谢的乐园商业街、乐园街店铺与情趣玩具种草'
    ]],
    ['涩涩夜聊', '私密体验与性癖玩法交流', [
      '偷情经历:背着伴侣与同僚、长官或熟客偷腥的背德实录与心理拉扯',
      '换妻玩法:扶鸾伴侣或情侣商量交换另一半的规矩、玩法与事后回味',
      '野战记录:花径、浴场角落、乐园半公开区或地表暗巷打野战的刺激经历',
      '换母玩法:巡防官之间交换双方母亲进行性爱的反差体验分享',
      '1011:巡防官与联合学校学生公共场所互动，或内部前后辈资历压制性爱体验',
      '欲魔play:寻觅或私养低阶欲魔（史莱姆、触手、动物变体等）的性爱玩法',
      'SM:前后辈、长官与搭档间的拘束器捆绑、踩踏、制服凌辱与支配臣服玩法',
      '露出癖:真空穿制服、塞跳蛋巡逻或半公开场合展露自慰的火辣刺激'
    ]]
  ]);

  const TAG_LOOKUP = (function () {
    const map = Object.create(null);
    for (const theme of POST_TAG_TREE) {
      for (const item of theme.children) {
        map[item.name] = { theme: theme.name, tag: item.name, desc: item.desc, guideIndex: item.guideIndex };
      }
    }
    return map;
  })();

  function normalizeSelectedTag(raw) {
    if (!raw) return null;
    if (typeof raw === 'string') {
      const hit = TAG_LOOKUP[raw.trim()];
      return hit ? { theme: hit.theme, tag: hit.tag, big: hit.theme, fourth: hit.tag, guideIndex: hit.guideIndex, desc: hit.desc } : null;
    }
    if (typeof raw === 'object') {
      const tagName = String(raw.tag || raw.fourth || raw.third || raw.small || '').trim();
      const hit = TAG_LOOKUP[tagName];
      if (hit) {
        return {
          theme: hit.theme,
          tag: hit.tag,
          big: hit.theme,
          fourth: hit.tag,
          guideIndex: hit.guideIndex,
          desc: raw.desc || raw.fourthDesc || hit.desc
        };
      }
      const themeOnly = String(raw.theme || raw.big || '').trim();
      if (themeOnly && POST_TAG_TREE.some((t) => t.name === themeOnly) && !tagName) {
        return { theme: themeOnly, tag: '', big: themeOnly, fourth: '', guideIndex: 0, desc: raw.desc || '' };
      }
    }
    return null;
  }

  function normalizeSelectedTags(list) {
    const out = [];
    const seen = new Set();
    for (const item of (Array.isArray(list) ? list : [])) {
      const norm = normalizeSelectedTag(item);
      if (!norm) continue;
      const k = norm.theme + '>' + norm.tag;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(norm);
    }
    return out;
  }

  function formatSelectedTagsSentence(selectedTags) {
    const list = normalizeSelectedTags(selectedTags);
    if (!list.length) return '';
    const groups = [];
    const byTheme = Object.create(null);
    for (const item of list) {
      if (!byTheme[item.theme]) {
        byTheme[item.theme] = { theme: item.theme, tags: [] };
        groups.push(byTheme[item.theme]);
      }
      if (item.tag && !byTheme[item.theme].tags.includes(item.tag)) {
        byTheme[item.theme].tags.push(item.tag);
      }
    }
    const parts = groups.map((g) => (
      g.tags.length
        ? (g.theme + '主题中的' + g.tags.join('、') + 'tag')
        : (g.theme + '主题')
    ));
    return '我选择了' + parts.join('、');
  }

  const POST_TAG_GUIDES = {
    "涩涩夜聊>偷情经历": `**基础前提**
- 发帖人是巡防官，偷情的对象是同僚——同队的后辈、其他分队的巡防官，甚至是长官。
- 偷情通常意味着至少一方已有固定伴侣（妻子或长期炮友），但并无严格限制。
- 称呼同僚一律用职阶，帖子里暴露对方身份是禁忌。地点几乎都是基地内：淋浴间、杂物间、深夜值班室。

**发帖的核心味**
- **隐秘的交集**：重点写"随时可能被发现"的紧绷感——门外有脚步声时屏住呼吸，结果是隔壁浴室有人路过。
- **对比的撕裂感**：偷情对象的体验完全不同于伴侣。
- **愧疚与继续**：事后感到愧疚或冷漠。态度无所谓对错，但写愧疚通常能收获更多评论区共鸣。
- **最忌讳**：纯写性器官。重点永远是人——你们怎么勾搭上的、为什么是她不是别人、第一次越界时谁先伸的手。
- **常见场景**：同队队友（白天执勤晚上偷情）、长官与下属、配偶的熟人（背叛感加倍，评论区热度最高）。`,
    "涩涩夜聊>换妻玩法": `**基础前提**
- 发帖人是巡防官，肯定是女性。她的伴侣是妻子，也就是扶鸾关系。
- 论坛里其他人都是巡防官姐妹，帖子里出现的"对方"大概率也是同僚，或者是同僚的老婆。
- 称呼必须严格对应扶鸾关系：
  - 一律称"我妻子"或"我老婆"。对方无论是伊芙还是伊菈，哪怕她肉棒比你前臂还粗、床上把你干到叫妈妈，她也是你老婆。阴茎跟"老公"这个称呼没有半毛钱关系。
  - 私下里可以说"我家那位""我们家那位"，但正文务必写清楚"妻子"或"老婆"。
  - 指代其他巡防官的伴侣：不确定对方姓名时用"你家那位"，或者直接问"你老婆是伊芙还是伊菈？"——这是论坛基本礼仪。问清楚之后才能继续聊玩法。
  - 巡防官同僚：按职阶来，前辈、后辈、长官，直属上下级可以叫分队长、副官。床上怎么叫是你们的事，论坛帖子里一律用职阶，这是默认的体面。
- 再重复一遍：**帖子正文中禁止"老公"这个称呼出现**。谁要是管自己的伊菈老婆叫老公，整个论坛能笑到下次欲魔潮汐。

**发帖的核心味：信赖感与背德感调出来的鸡尾酒**
论坛里能发这种帖的，默认都是圈内人或者至少基地内的同僚，信赖是入场券。真正的爽感是下面几种心理混出来的：

- **亲眼目睹**：看着自己的妻子被别的伊菈用肉棒顶得发出你从来没听过的闷哼，或者发现你家伊芙老婆在别人的舌头上化成一滩水。那种"明明是我的老婆却被别人干出我没见过的样子"的撕裂感，比爆菊网上看到自己执法录像还冲击一百倍。
- **在圣母大人的眼皮底下犯规**：执勤间隙溜回宿舍搞，或者借着训练后去淋浴间的名义集体乱来。明明指挥调度部的监控就挂在不远处，却在自己人划出的安全圈里干最私密的事。这种背德感就像偷偷用长官的采集瓶装饮料，不可能真出事，但心跳得比第一次出外勤还快。
- **比较欲与归属确认**：伊菈巡防官会暗戳戳比较谁的肉棒更大、谁让老婆叫得更失态；伊芙巡防官则比较谁被插得更深、谁把对面伊菈夹得先射了。但最上瘾的是事后，洗完澡一起瘫在休息室沙发上，发现彼此反而因为这次乱来贴得更紧了，有种"身体是混用的，家是私有的"的扭曲安心感。
- **炫耀与品评**：把老婆当最棒的私人装备，在识货的姐妹面前显摆。"我家伊芙老婆的逼，夹起来可不比谁差，我那个后辈的老婆被她夹了两分钟不到就射了。""我家那位伊菈一晚上能射十多次"看别人一边嘴硬调侃"真的假的"一边偷偷吞咽口水，那种被认可的暗爽，比丰收大厅的积分结算还让人上瘾。

**玩法等级表，新人千万别一口气全交换**
论坛老油条一看就知道发帖人是新瓜蛋子还是老江湖，关键看有没有写出试探的层级感：

- **同房不交叉（新人试水区）**：两人各自抱着自己的老婆玩自己的，但是互相可以有肢体接触和眼神接触，隔壁那家伙把手伸进你家伊芙衣服里摸奶子的时候，你是瞬间软了还是想打人？你家伊菈老婆偷偷瞄了对面那位伊菈的肉棒好几眼，你在心里是不是已经把她骂了八百遍？
- **边缘蹭蹭不进去**：除了插入动作，其他全开。接吻、指交、口交、足交都可以，唯独龟头不能进阴道或肛门。重点写那条让人发疯的边界，对方伊菈的龟头就顶在你妻子嫩穴口上磨，你妻子已经自己把腿分开了，你会不会哭着喊停？事后还会不会偷偷跟人家道谢"谢谢你最后收住了"？
- **完全入替**：真枪实弹地换。分两种常见模式，一种是当成单次任务，各自享受新鲜肉体，干完提上内裤各自归队，第二天见面装没事；另一种是直接当小队团建，所有人轮着来。
- **导演位**：发帖人完全退后当现场指挥，看着自己的老婆被其他巡防官疯狂服务。自己坐角落里一边自慰一边给指令："XX，再深一点，她特别吃这一招。""XX，你别光用手撸我家伊菈，用嘴，她最喜欢深喉。"爽点全在掌控感上，你编排的淫乱剧本被完美执行，比全员好评的采集任务还让人颅内高潮。
- **召入外部单人**：找不属于小圈子的第三人。找其他巡防官姐妹来当助攻手时，要考量她的职阶、在床上是命令型还是服务型、跟自家那位伊菈的肉棒相性如何，或者跟自家伊芙老婆被插入的耐受度匹配不匹配。筛选过程写得像面试记录一样认真又好笑，那才是论坛帖子的醍醐味。

**让帖子有活人味的诀窍：写透摸索期的一地鸡毛**
真正让人看了想评论的帖子，绝不是纯战况，是战况前那些窝在被子里吵架的破事。

- 把商量过程当故事主线："我俩在花冠层的花径上溜达到凌晨，她说最多接受别人摸胸，我用半周的早餐换她同意让我被人家肛交，结果当晚她看完对方的肉棒反悔了，非要我放对方鸽子，最后磨了半天才让她答应。"这种来回拉扯的琐碎，反而比一句"后来我们达成了共识"可信一百倍。
- 多写意外翻车：上班时间偷偷在办公室乱搞，有人敲门说是长官视察，进来看见四个人大乱操，全部送去纪律审判所，说是工作时间乱搞，罚款一星期的花园币。`,
    "涩涩夜聊>野战记录": `**基础前提**
- 发帖人是巡防官，"野战"指在非私密空间的性行为。场地须符合世界观：花冠层的花径、地表公园、废弃地下城、甚至执勤途中的某个角落。
- 必须交代如何避开他人，不写的会被当成编的。

**发帖的核心味**
- **被看见的临界线**：随时可能有人经过，一半时间在搞一半在观察周围。
- **环境即道具**：好的野战帖精确到"花冠层北区第三张长椅后面那片树丛""穹顶模拟月光刚好打不到的那个拐角"。
- **野战的独特快感**：不是性更强，是冒险的加成——明知道不该在执勤时搞但还是搞了。
- **常见场景**：基地内（花径、小巷，风险在巡防官同僚）、地表（公园、废旧建筑，风险在市民）、废弃地下城（无人区的极限，恐惧与刺激并存）。`,
    "涩涩夜聊>换母玩法": `**"换母"指两对或多人交换各自的母亲。与对方的母亲性爱，你爱的妈妈交给你了信任的友人或者单纯约好了换母的陌生人，对方的妈妈交给了你，不是乱伦却有着别样的背德感，同时也可能在换母结束后来一次与母亲的乱伦`,
    "涩涩夜聊>1011": `**基础前提**
- 分为两类体验分享：其一是巡防官与花园联合学校学生（涵盖三院学生）在街头、商圈、电车、公园、公厕或暗巷等公共场所的搭话、猥亵、偷拍或互相勾引后开干的刺激实录；其二是巡防官内部前辈与后辈在宿舍、更衣室、休息室或值班室里借带新人、查内务、抽考采集技巧名义进行的性羞辱、资历压制做爱或后辈主动反撩的实战细节。`,
    "涩涩夜聊>欲魔play": `发帖人偏好欲魔相关的幻想或玩法体验（触手、史莱姆、动物变体等）。在花园世界，欲魔是真实存在的敌人，帖子围绕寻觅落单低阶欲魔或私下偷养低威胁度欲魔的玩法记录展开，重点在于挑品种、投喂逗弄以及被溶衣包裹、触手灌满或猛干的身体感受。`,
    "涩涩夜聊>SM": `发帖人偏好施虐与受虐相关的性玩法。围绕前后辈、巡防官与长官（含不回礼默许侍奉的延伸玩法）、同队搭档之间的身份反差，细聊用特种拘束器捆绑、马丁靴踩踏、军装制服凌辱、扇耳光、控制呼吸与口头羞辱的爽点。`,
    "涩涩夜聊>露出癖": `发帖人偏好裸露或被他人窥视的刺激。围绕基地走廊、食堂周边、大浴场外围或地表执勤途中故意真空穿双排扣制服、悄悄掀裙解扣、塞跳蛋巡逻，或在半公开场合脱衣自慰、对着监控或路人暗自展露的火辣刺激。`
  };

  const POST_TAG_CATEGORY_GUIDES = {
    '作战讨伐': '【战报与情报体】写出具体出勤时段、地点、欲魔/敌情细节与交手结果（高光或翻车），口语化带复盘感（160~260字）；评论区多为同僚点评战术、避坑或调侃。',
    '装备后勤': '【装备党/交易评测】围绕圣杯与采集仪保养、武器制服护理、二手置换或改装测评，写清成色、故障、价格或实战手感，细节接地气（140~240字）。',
    '采集巡防': '【执勤晒单/技巧吐槽】围绕日常巡防成果炫耀、采集手法与体位实操复盘，或奇葩采集对象吐槽，语气鲜活接地气（150~250字）。',
    '闲聊日常': '【基地烟火气】围绕蜜露之馆新品测评、同僚绯闻吃瓜或宝藏好店与玩具安利，轻松俏皮、带生活气息与互动梗（140~240字）。',
    '涩涩夜聊': '【深夜树洞】口语化真实分享巡防官私密体验或 XP 交流，注重心理拉扯、场景细节与圈内人默契（160~280字）。'
  };

  const RECOMMEND_TAG_POOL = ['换妻玩法', '1011', '换母玩法'];

  window.LPGardenForumData = {
    FLOWERS,
    POST_TAG_TREE,
    POST_TAG_GUIDES,
    POST_TAG_CATEGORY_GUIDES,
    RECOMMEND_TAG_POOL,
    TAG_LOOKUP,
    normalizeSelectedTag,
    normalizeSelectedTags,
    formatSelectedTagsSentence,
    detectFlowerFromLocation,
    resolveIpMeta
  };
})();
