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

  const BASE_ADDR = {
    地表: {
      label: '地表',
      zones: {
        地表接待处: { label: '地表接待处', needDetail: false, spots: [] }
      }
    },
    地下: {
      label: '地下',
      zones: {
        花冠层: {
          label: '花冠层',
          needDetail: true,
          spots: ['花苞之巢', '园丁之家', '知海之庭', '滋养院', '蜜露之馆', '割麦小屋', '丰收之厅', '永不凋谢的乐园', '静默病房']
        },
        花萼层: {
          label: '花萼层',
          needDetail: true,
          spots: ['中央大厅', '高层办公室', '后勤与维护区', '中央情报分析所', '综合职能区']
        }
      }
    }
  };

  function pad2(n) { return String(n).padStart(2, '0'); }

  function buildInviteAddrText(iv) {
    if (!iv || !iv.level1 || !BASE_ADDR[iv.level1]) return '';
    if (iv.level1 === '地表') {
      const z = iv.level2 || '地表接待处';
      const detail = String(iv.level3 || '').trim();
      return detail ? ('地表 · ' + z + ' · ' + detail) : ('地表 · ' + z);
    }
    const zoneObj = BASE_ADDR[iv.level1].zones[iv.level2];
    if (!zoneObj) return '';
    if (!zoneObj.needDetail) return iv.level1 + ' · ' + iv.level2;
    const loc = String(iv.level3 || '').trim();
    return loc ? (iv.level1 + ' · ' + iv.level2 + ' · ' + loc) : '';
  }

  function parseWorldDateTime(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    const m = s.match(/(\d{3,4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})(?:[^\d]+(\d{1,2})\s*[:：时点]\s*(\d{1,2}))?/);
    if (!m) return null;
    const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
    const hour = m[4] !== undefined ? Number(m[4]) : 12;
    const minute = m[5] !== undefined ? Number(m[5]) : 0;
    if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const utcMs = Date.UTC(year, month - 1, day, hour, minute);
    const d = new Date(utcMs);
    const y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate(), hh = d.getUTCHours(), mm = d.getUTCMinutes();
    return {
      year: y, month: mo, day: da, hour: hh, minute: mm,
      dateStr: String(y).padStart(4, '0') + '-' + pad2(mo) + '-' + pad2(da),
      timeStr: pad2(hh) + ':' + pad2(mm),
      display: String(y).padStart(4, '0') + '/' + pad2(mo) + '/' + pad2(da) + ' ' + pad2(hh) + ':' + pad2(mm),
      utcMs
    };
  }

  function formatDateTimeParts(dateStr, timeStr) {
    const dm = String(dateStr || '').trim().match(/^(\d{3,4})-(\d{1,2})-(\d{1,2})$/);
    const tm = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{1,2})/);
    if (!dm || !tm) return null;
    const year = Number(dm[1]), month = Number(dm[2]), day = Number(dm[3]);
    const hour = Number(tm[1]), minute = Number(tm[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const utcMs = Date.UTC(year, month - 1, day, hour, minute);
    const d = new Date(utcMs);
    const y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate(), hh = d.getUTCHours(), mm = d.getUTCMinutes();
    return {
      dateStr: String(y).padStart(4, '0') + '-' + pad2(mo) + '-' + pad2(da),
      timeStr: pad2(hh) + ':' + pad2(mm),
      display: String(y).padStart(4, '0') + '/' + pad2(mo) + '/' + pad2(da) + ' ' + pad2(hh) + ':' + pad2(mm),
      utcMs
    };
  }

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

    return {
      schemaVersion: 2,
      profile: {
        name: meName,
        alias: '晨露雏菊 #108',
        constitution: '伊芙',
        seeking: '不限（伊芙 / 伊菈）',
        region,
        freeTonight: true,
        myPrefs: [],
        bio: '执勤认真可靠，下班只想找位同频的姐妹逛逛「永不凋谢的乐园」。',
        avatar: syncedAvatar || makeAvatar(meName)
      },
      settings: {
        anonDefault: true,
        sameRegionFirst: true,
        leftSwipeAutoFriend: false,
        generateCount: 'auto',
        customPreference: '',
        bodyPartFoot: false,
        bodyPartArmpit: false,
        bodyPartMouth: false
      },
      mySignal: null,
      profiles: [],
      recommendIds: [],
      deckIds: [],
      shortlistIds: [],
      passedIds: [],
      chats: [],
      dates: []
    };
  }

  const LEGACY_SAMPLE_IDS = new Set(['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8']);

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
    merged.profiles = merged.profiles.filter((p) => p && !LEGACY_SAMPLE_IDS.has(p.id));
    merged.recommendIds = merged.recommendIds.filter((id) => !LEGACY_SAMPLE_IDS.has(id));
    const recSet = new Set(merged.recommendIds);
    merged.deckIds = merged.deckIds.filter((id) => !LEGACY_SAMPLE_IDS.has(id) && !recSet.has(id));
    merged.shortlistIds = merged.shortlistIds.filter((id) => !LEGACY_SAMPLE_IDS.has(id));
    merged.passedIds = merged.passedIds.filter((id) => !LEGACY_SAMPLE_IDS.has(id));
    merged.chats = merged.chats.filter((c) => c && !LEGACY_SAMPLE_IDS.has(c.id));
    merged.dates = merged.dates.filter((d) => d && d.id !== 'd1' && !LEGACY_SAMPLE_IDS.has(d.personId));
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
    if (s.includes('揭面') || s.includes('真名') || s.includes('名字') || s.includes('是谁')) {
      return '想看我摘下匿名徽章吗？可以直接点右上角的「互透真名」，我也很好奇你是哪位姐妹呀~';
    }
    return nm + '：收到你的消息啦~ 换防后直接定好房间和暗号吧！';
  }

  function buildTavernPrompt(dateItem, person, state) {
    const partner = displayName(person, state.chats.find((c) => c.id === person?.id));
    const me = state.profile.name || '巡防官';
    const meType = state.profile.constitution || '伊芙';
    const pType = person?.constitution || '伊菈';
    return '/sendas name="花粉约见" "【花粉私密约见已达成】' + me + '（' + meType + '）与' + partner + '（' + pType + '·' + (person?.role || '花园同伴') + '）在『' + dateItem.venue + '』会面。时间：' + dateItem.time + (dateItem.boundary ? '；边界默契：' + dateItem.boundary : '') + (dateItem.note ? '；附带私信：' + dateItem.note : '') + '。请直接展开两人赴约见面的细腻互动剧情。"';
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
    KEY, esc, ico, BASE_ADDR, buildInviteAddrText, parseWorldDateTime, formatDateTimeParts,
    VENUES, TIME_SLOTS, BOUNDARIES, ICEBREAKERS,
    PACE_FILTERS, VENUE_FILTERS, BASE_BODY_PARTS, EXTRA_BODY_PART_SETTINGS, getAvailableBodyParts,
    INTENT_PRESETS, LIVE_SIGNALS,
    makeAvatar, createDefaultState, loadState, saveState,
    displayName, generateReply, buildTavernPrompt, pickImage
  };
})();
