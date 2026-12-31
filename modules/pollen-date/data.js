(function () {
  'use strict';

  const KEY = 'pollenDate.v2';
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICONS = {
    pollen: 'M12 4c2.1 2.2 2.1 5.2 0 8-2.1-2.8-2.1-5.8 0-8Zm0 8c2.4-2.1 5.4-2.1 8 0-2.6 2.1-5.6 2.1-8 0Zm0 0c2.1 2.5 2.1 5.5 0 8-2.1-2.5-2.1-5.5 0-8Zm0 0c-2.5 2.1-5.5 2.1-8 0 2.5-2.1 5.5-2.1 8 0Z',
    spark: 'M12 3l1.7 5.2L19 10l-5.3 1.8L12 17l-1.7-5.2L5 10l5.3-1.8z',
    cards: 'M5 7h11v13H5z M9 4h10v13h-3',
    chat: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12.5 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z',
    me: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 20a8 8 0 0 1 16 0',
    heart: 'M12 20.5s-7.5-4.7-9.2-9.5a5.2 5.2 0 0 1 9.2-3.3 5.2 5.2 0 0 1 9.2 3.3c-1.7 4.8-9.2 9.5-9.2 9.5z',
    close: 'M6 6l12 12M18 6L6 18',
    undo: 'M9 14l-5-5 5-5 M4 9h10a5 5 0 1 1 0 10h-3',
    refresh: 'M20 11a8 8 0 1 0 2 5.3 M20 4v7h-7',
    shield: 'M12 3l7 3v5c0 4.6-3 8.5-7 10-4-1.5-7-5.4-7-10V6z',
    pin: 'M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    calendar: 'M4 6h16v14H4z M8 3v4 M16 3v4 M4 10h16',
    send: 'M21 3L10 14 M21 3l-6.5 18-3.8-7.7L3 9.5z',
    back: 'M15 6l-6 6 6 6',
    check: 'M5 12.5l4.2 4.2L19 7',
    eye: 'M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    sliders: 'M4 7h16M8 7v0M4 17h16M16 17v0 M8 4v6M16 14v6',
    plus: 'M12 5v14M5 12h14',
    flip: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4 0a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z'
  };
  const ico = (name, cls) => '<svg' + (cls ? ' class="' + esc(cls) + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[name] || ICONS.spark) + '"/></svg>';

  const VENUES = [
    { id: 'v1', name: '永不凋谢的乐园 · 雾蓝玻璃花房', zone: '花冠层', tag: '私密隔音 · 含双人花草茶席', tone: 'rose' },
    { id: 'v2', name: '永不凋谢的乐园 · 夜樱温泉套间', zone: '花冠层', tag: '恒温雾池 · 刷手环无感入内', tone: 'gold' },
    { id: 'v3', name: '永不凋谢的乐园 · 穹顶星幕阁', zone: '花冠层', tag: '双人卧榻 · 专属夜灯调光', tone: 'plum' },
    { id: 'v4', name: '蜜露之馆 · 三层静谧包厢', zone: '花冠层', tag: '配焦糖布丁 · 巡防优惠八折', tone: 'mint' }
  ];
  const TIME_SLOTS = ['今晚 20:30（夜班前小聚）', '今晚 22:15（换防后宵夜）', '明晚 19:40（休假专场）', '周末午后 15:00（花房下午茶）'];
  const BOUNDARIES = ['先喝热茶聊聊不急着推进', '匿名戴徽章赴约到门前揭面', '直球亲昵但遵守安全词', '默契互换信息素与以太/LSP感温'];
  const ICEBREAKERS = [
    '刚核对完今晚的巡防路线，要不要直接去「永不凋谢的乐园」？',
    '看到你的外形速写和气息标签好心动，今晚还空着吗？',
    '正好同在花冠层，下班顺路一起微醺一下再回房？'
  ];

  const PACE_FILTERS = ['单人', '多人', '仅口交', '仅手交', '仅肛交', '仅性交'];
  const VENUE_FILTERS = ['娱乐区', '宿舍区', '野战', '面谈'];
  const BASE_BODY_PARTS = ['小穴', '菊穴', '阴茎', '乳房'];
  const EXTRA_BODY_PART_SETTINGS = [
    { key: 'bodyPartFoot', label: '脚' },
    { key: 'bodyPartArmpit', label: '腋下' },
    { key: 'bodyPartMouth', label: '嘴巴' }
  ];
  function getAvailableBodyParts(settings) {
    const s = settings || {};
    const extra = EXTRA_BODY_PART_SETTINGS.filter((it) => Boolean(s[it.key])).map((it) => it.label);
    return BASE_BODY_PARTS.concat(extra);
  }
  const INTENT_PRESETS = [
    '🔥 今晚就约 · 已订乐园房',
    '🛁 刚下夜班 · 求贴贴回能',
    '🍸 想先微醺再看',
    '🎭 纯匿名盲约 · 门前揭面'
  ];
  const LIVE_SIGNALS = [
    { id: 'ls1', text: '有人刚在「永不凋谢的乐园」开了夜樱温泉套间，缺一位伊芙搭档（20分钟内有效）', time: '刚刚', tag: '乐园直约' },
    { id: 'ls2', text: '花冠层花苞之巢附近 · 刚下晚班的伊菈姐姐求一起贴贴回能，自带蜜露甜品', time: '2分钟前', tag: '同层速约' },
    { id: 'ls3', text: '玫瑰区匿名巡防官发出「多人/交换」深夜局信号，限 2 位熟手姐妹私聊暗号', time: '5分钟前', tag: '深夜局' },
    { id: 'ls4', text: '蜜露三层包厢刚空出 22:00 档，想找位带薄荷/雪松气息的姐妹边喝边聊', time: '8分钟前', tag: '微醺约局' }
  ];

  function hashStr(s) {
    let h = 0;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function makeAvatar(name) {
    const reg = window.LPHudAssets && window.LPHudAssets.getCharacterAvatar
      ? window.LPHudAssets.getCharacterAvatar(name)
      : '';
    if (reg) return reg;
    const ch = String(name || '花').trim().slice(0, 1).toUpperCase() || '花';
    const tones = [
      ['#fae4e9', '#9c324a'], ['#fdf1dc', '#996112'], ['#efe8fc', '#643fa3'],
      ['#dff2e8', '#1b6e48'], ['#e2eefb', '#23598f'], ['#fbe8df', '#a3462a']
    ];
    const [bg, fg] = tones[hashStr(name) % tones.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">' +
      '<rect width="80" height="80" rx="22" fill="' + bg + '"/>' +
      '<circle cx="62" cy="18" r="18" fill="' + fg + '" fill-opacity="0.09"/>' +
      '<text x="40" y="49" text-anchor="middle" font-family="\'PingFang SC\',\'Noto Sans SC\',sans-serif" font-size="29" font-weight="700" fill="' + fg + '">' + esc(ch) + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function resolveSyncedUserAvatar(ctx) {
    return (ctx && ctx.snapshot && ctx.snapshot.userAvatarUrl)
      || (window.LPHudAssets && window.LPHudAssets.getSyncedUserAvatarUrl && window.LPHudAssets.getSyncedUserAvatarUrl())
      || '';
  }

  function createDefaultState(ctx) {
    const meName = ctx?.snapshot?.userName || '巡防官 · 林栖';
    const region = ctx?.globals?.get('worldRegion')?.flowerId || '雏菊区';
    const syncedAvatar = resolveSyncedUserAvatar(ctx);
    const profiles = [
      {
        id: 'u2', alias: '绯色蔷薇 #19', realName: '赤芍', role: '东区快反小队长', constitution: '伊菈',
        dominance: '强势主导', region: '雏菊区', dist: '180m · 同在花冠层', freeTonight: true, matchPct: 97, tone: 'rose',
        intent: '🔥 今晚就约 · 已订乐园房', window: '仅空 21:30–01:30',
        appearance: '174cm / 高马尾黑丝执勤服 / 锁骨有颗红痣 / 说话带点沙哑',
        scent: '冷调雪松 + 微醺红酒香',
        pace: '直球速约', venueKey: '永不凋谢的乐园',
        tags: ['直球速约', '强势支配', '永不凋谢的乐园', '体力充沛'],
        quote: '白班刚收队，手里已经刷开了「永不凋谢的乐园」夜樱温泉套间。洗完澡穿浴袍等你，30分钟内能到就直接敲我。',
        pref: '偏好「永不凋谢的乐园 · 夜樱温泉套间」，喜欢直球推进不拖泥带水。',
        boundary: '进门先确认安全词，不喜欢中途接工作电话。',
        revealed: false
      },
      {
        id: 'u1', alias: '夜露铃兰 #07', realName: '风铃草', role: '温室养护科首席', constitution: '伊芙',
        dominance: '温柔配合', region: '雏菊区', dist: '240m · 刚从三号温室出来', freeTonight: true, matchPct: 95, tone: 'mint',
        intent: '🛁 刚下夜班 · 求贴贴回能', window: '仅空 20:30–23:30',
        appearance: '165cm / 浅亚麻微卷发 / 宽松针织衫露半边肩 / 指尖温软',
        scent: '雨后铃兰 + 温热白茶',
        pace: '温柔治愈', venueKey: '永不凋谢的乐园',
        tags: ['温柔治愈', '永不凋谢的乐园', '嗅觉控', '慢慢熟悉'],
        quote: '刚调完三号穹顶的雾化喷头，身上还带着水汽。想找个温暖的怀抱靠在一起慢慢亲吻，顺便把今晚的疲惫都揉散。',
        pref: '偏好「永不凋谢的乐园 · 雾蓝玻璃花房」或安静的贴贴拥抱。',
        boundary: '节奏温柔一点，喜欢多一点耳边低语和安抚。',
        revealed: true
      },
      {
        id: 'u8', alias: '绛红曼珠 #55', realName: '霜刃', role: '情报科外勤专员', constitution: '伊菈',
        dominance: '强势主导', region: '玫瑰区', dist: '420m · 花萼层电梯口', freeTonight: true, matchPct: 94, tone: 'plum',
        intent: '🎭 纯匿名盲约 · 门前揭面', window: '30分钟内可到乐园',
        appearance: '176cm / 利落短发 / 黑色高领紧身衣配皮手套 / 眼神很有压迫感',
        scent: '烟熏玫瑰 + 淡淡硝烟味',
        pace: '强势支配', venueKey: '永不凋谢的乐园',
        tags: ['强势支配', '直球速约', '永不凋谢的乐园', '蒙眼盲约'],
        quote: '比起在花之网上被围观，更享受在花粉里匿名挑一位合拍的猎物。门关上之前别问我是谁，门关上之后听我指挥就行。',
        pref: '穹顶星幕阁，欢迎愿意放心交付、或者想来场势均力敌拉扯的姐妹。',
        boundary: '全程保密不拍不录，出房门各自归队互不打扰。',
        revealed: false
      },
      {
        id: 'u5', alias: '蜜琥珀茶 #23', realName: '琥珀茶', role: '补给站甜品主理人', constitution: '伊芙',
        dominance: '粘人配合', region: '雏菊区', dist: '310m · 蜜露之馆二楼', freeTonight: true, matchPct: 92, tone: 'gold',
        intent: '🍸 想先微醺再看', window: '22:00 后可过夜',
        appearance: '162cm / 蜜糖棕丸子头 / 围裙下是蕾丝吊带裙 / 笑起来有梨涡',
        scent: '温热蜜桃 + 焦糖朗姆酒',
        pace: '慢热调情', venueKey: '蜜露三层包厢',
        tags: ['慢热调情', '蜜露三层包厢', '温柔治愈', '甜品投喂'],
        quote: '今晚调了两杯加了微醺原液的蜂蜜酒，一个人喝太寂寞啦。要不要来蜜露三层包厢陪我微醺一下，喝完回我那也可以~',
        pref: '先在蜜露三层静谧包厢吃甜品微醺，看气氛回宿舍或去乐园。',
        boundary: '不接受太粗暴的玩法，喜欢黏黏糊糊的亲密感。',
        revealed: false
      },
      {
        id: 'u3', alias: '晨曦向日葵 #42', realName: '炽阳', role: '外环重装突击手', constitution: '伊菈',
        dominance: '互攻 / 看心情', region: '玫瑰区', dist: '680m · 花苞之巢东翼', freeTonight: true, matchPct: 91, tone: 'gold',
        intent: '🔥 今晚就约 · 来我宿舍', window: '今晚 22:00–03:00',
        appearance: '178cm / 阳光小麦肌 / 运动背心露马甲线 / 反差感超强',
        scent: '青柠海盐 + 刚洗完澡的沐浴香',
        pace: '多人/交换', venueKey: '来我宿舍',
        tags: ['多人/交换', '直球速约', '来我宿舍', '反差萌'],
        quote: '别看我执勤时拎着重盾凶巴巴的，下班私底下玩得很开！今晚宿舍隔音开满，1v1 或叫上你搭档一起开黑都行~',
        pref: '来我宿舍（花苞之巢独立单间）或去乐园大套间，气氛到位什么都能聊。',
        boundary: '所有参与者提前说清偏好与底线，拒绝强迫。',
        revealed: false
      },
      {
        id: 'u4', alias: '纸页紫罗兰 #88', realName: '白昼灯', role: '中心档案馆整理师', constitution: '伊芙',
        dominance: '慢热引导', region: '玫瑰区', dist: '520m · 知海之庭', freeTonight: false, matchPct: 89, tone: 'plum',
        intent: '🎭 纯匿名盲约 · 门前揭面', window: '明晚 20:00–00:00',
        appearance: '169cm / 细框金丝眼镜 / 白衬衫解开两颗扣子 / 声线清冷爱吐槽',
        scent: '旧书纸香 + 清冽白薄荷',
        pace: '慢热调情', venueKey: '去你那',
        tags: ['慢热调情', '去你那', '戴面赴约', '高默契'],
        quote: '在档案馆守夜写了一整天报告，急需一场不谈工作的成年人解压。我可以自带薄荷酒敲你房门，先把灯调暗再聊天。',
        pref: '去你那或雾蓝玻璃花房，喜欢先匿名文字调情热身再见面。',
        boundary: '拒绝大声喧哗，喜欢克制又暗流涌动的氛围。',
        revealed: false
      },
      {
        id: 'u7', alias: '雪绒百合 #61', realName: '青瓷', role: '医疗站以太调理师', constitution: '伊芙',
        dominance: '温柔主导', region: '百合区', dist: '390m · 滋养院旁', freeTonight: true, matchPct: 93, tone: 'mint',
        intent: '🛁 刚下夜班 · 求贴贴回能', window: '21:00–01:00 可约',
        appearance: '167cm / 乌黑长直发 / 医疗站浅蓝制服裙 / 手指修长微凉',
        scent: '白麝香 + 淡淡草本精油',
        pace: '温柔治愈', venueKey: '来我宿舍',
        tags: ['温柔治愈', '来我宿舍', '精油推拿', '互换感温'],
        quote: '精通肩颈与全身以太舒缓推拿，刚出完外勤浑身紧绷的巡防官，要不要来我这儿躺下，让我从头到脚帮你把力气松开？',
        pref: '来我宿舍（备有恒温床与花香精油）或永不凋谢的乐园温泉套间。',
        boundary: '注重卫生与事前沐浴，喜欢慢慢升温的触碰。',
        revealed: false
      },
      {
        id: 'u6', alias: '寒星铁兰 #04', realName: '铁砧', role: '西闸夜间门神', constitution: '伊菈',
        dominance: '沉稳护短', region: '洋甘菊区', dist: '850m · 外环西闸换防', freeTonight: false, matchPct: 86, tone: 'night',
        intent: '🍸 想先微醺再看', window: '周末全天可约',
        appearance: '180cm / 银灰狼尾短发 / 黑色战术夹克 / 话少但臂力惊人',
        scent: '冷杉松木 + 烈酒余韵',
        pace: '直球速约', venueKey: '蜜露三层包厢',
        tags: ['直球速约', '蜜露三层包厢', '强势支配', '护食系'],
        quote: '不擅长在软件上打一堆废话，合眼缘就直接约蜜露三层喝两杯。你要是喝醉了走不动，我可以直接把你抱回房。',
        pref: '蜜露三层包厢或去你那，偏好干脆直接的相处方式。',
        boundary: '不喜欢同时约很多人，一旦约好就专心陪你一晚。',
        revealed: false
      }
    ];

    return {
      schemaVersion: 2,
      profile: {
        name: meName,
        alias: '晨露雏菊 #108',
        constitution: '伊芙',
        seeking: '不限（伊芙 / 伊菈）',
        region,
        freeTonight: true,
        myPrefs: ['直球速约', '永不凋谢的乐园', '温柔治愈', '强势支配'],
        bio: '执勤认真可靠，下班只想找位同频的姐妹逛逛「永不凋谢的乐园」。',
        avatar: syncedAvatar || makeAvatar(meName)
      },
      settings: {
        anonDefault: true,
        sameRegionFirst: true,
        leftSwipeAutoFriend: false,
        generateCount: 'auto',
        bodyPartFoot: false,
        bodyPartArmpit: false,
        bodyPartMouth: false
      },
      mySignal: null,
      profiles,
      recommendIds: ['u2', 'u1', 'u8', 'u5', 'u3', 'u7'],
      deckIds: ['u2', 'u8', 'u1', 'u5', 'u3', 'u7', 'u4', 'u6'],
      shortlistIds: ['u5'],
      passedIds: [],
      chats: [
        {
          id: 'u2',
          revealed: false,
          unread: 1,
          messages: [
            { id: 'm1', from: 'them', text: '刚才刷到你的花瓣代号啦，居然都在' + region + '值班！夜樱温泉套间我已经刷开了，今晚来不来？', time: '18:10' }
          ]
        },
        {
          id: 'u1',
          revealed: true,
          unread: 0,
          messages: [
            { id: 'm2', from: 'them', text: '我已经点好两壶蓝风铃花草茶了，你换班过来可以直接敲雾蓝花房的门~', time: '17:42' }
          ]
        }
      ],
      dates: [
        {
          id: 'd1', personId: 'u1', venue: '永不凋谢的乐园 · 雾蓝玻璃花房',
          time: '今晚 20:30（夜班前小聚）', boundary: '先喝热茶聊聊不急着推进',
          note: '换防后顺路带一盒蜜露杏仁酥过去', status: '已确认赴约'
        }
      ]
    };
  }

  function loadState(ctx) {
    const def = createDefaultState(ctx);
    const saved = ctx?.globals?.get(KEY, null);
    if (!saved || typeof saved !== 'object' || saved.schemaVersion !== 2) return def;
    const merged = Object.assign(def, saved);
    merged.profile = Object.assign(def.profile, saved.profile || {});
    const syncedAvatar = resolveSyncedUserAvatar(ctx);
    if (syncedAvatar && (!merged.profile.avatar || merged.profile.avatar.indexOf('data:image/svg+xml') === 0)) {
      merged.profile.avatar = syncedAvatar;
    }
    if (!Array.isArray(merged.profile.myPrefs)) merged.profile.myPrefs = def.profile.myPrefs.slice();
    merged.settings = Object.assign(def.settings, saved.settings || {});
    ['profiles', 'recommendIds', 'deckIds', 'shortlistIds', 'passedIds', 'chats', 'dates'].forEach((k) => {
      if (!Array.isArray(merged[k])) merged[k] = def[k];
    });
    return merged;
  }

  function saveState(ctx, state) {
    if (!ctx?.globals) return Promise.resolve(false);
    return Promise.resolve(ctx.globals.set(KEY, state)).catch(() => false);
  }

  function displayName(person, chat) {
    if (!person) return '未知花瓣';
    const isRev = chat ? Boolean(chat.revealed) : Boolean(person.revealed);
    return isRev ? person.realName : person.alias;
  }

  function generateReply(person, text, chat) {
    const s = String(text || '');
    const nm = displayName(person, chat);
    if (s.includes('乐园') || s.includes('喝') || s.includes('约') || s.includes('房')) {
      return '好呀，我这会儿正好得空！如果去「永不凋谢的乐园」，我可以先用巡防手环把房刷开等你~';
    }
    if (s.includes('累') || s.includes('班') || s.includes('辛苦')) {
      return '辛苦啦，下班后别紧绷着神经，过来靠在我怀里慢慢放松吧。';
    }
    if (s.includes('揭面') || s.includes('名字') || s.includes('是谁')) {
      return '想看我摘下匿名徽章吗？可以直接点右上角的「申请揭面」，我也很好奇你是哪位姐妹呀~';
    }
    return nm + '：收到你的消息啦~ 换防后直接定好房间和暗号吧！';
  }

  function buildTavernPrompt(dateItem, person, state) {
    const partner = displayName(person, state.chats.find((c) => c.id === person?.id));
    const me = state.profile.name || '巡防官';
    const meType = state.profile.constitution || '伊芙';
    const pType = person?.constitution || '伊菈';
    return '/sendas name="花粉约见" "【花粉私密约见已达成】' + me + '（' + meType + '）与' + partner + '（' + pType + '·' + (person?.role || '花园同伴') + '）在『' + dateItem.venue + '』会面。时段：' + dateItem.time + '；边界默契：' + dateItem.boundary + (dateItem.note ? '；备注：' + dateItem.note : '') + '。请直接展开两人赴约见面的细腻互动剧情。"';
  }

  function pickImage(opts) {
    const maxSize = (opts && opts.maxSize) || 256;
    const quality = (opts && opts.quality) || 0.78;
    return new Promise((resolve, reject) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = () => {
        const file = inp.files && inp.files[0];
        if (!file) { resolve(''); return; }
        const rd = new FileReader();
        rd.onerror = () => reject(new Error('图片读取失败'));
        rd.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('图片格式无效'));
          img.onload = () => {
            const scale = Math.min(1, maxSize / Math.max(img.width, img.height, 1));
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * scale));
            c.height = Math.max(1, Math.round(img.height * scale));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/webp', quality));
          };
          img.src = String(rd.result || '');
        };
        rd.readAsDataURL(file);
      };
      inp.click();
    });
  }

  window.LPPollenDateData = {
    KEY, esc, ico, VENUES, TIME_SLOTS, BOUNDARIES, ICEBREAKERS,
    PACE_FILTERS, VENUE_FILTERS, BASE_BODY_PARTS, EXTRA_BODY_PART_SETTINGS, getAvailableBodyParts,
    INTENT_PRESETS, LIVE_SIGNALS,
    makeAvatar, createDefaultState, loadState, saveState,
    displayName, generateReply, buildTavernPrompt, pickImage
  };
})();
