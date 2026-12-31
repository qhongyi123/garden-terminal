(function () {
  'use strict';

  const KEY = 'flowerNet.v2';
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICONS = {
    flower: 'M12 4c2.2 2.4 2.2 5.4 0 8-2.2-2.6-2.2-5.6 0-8Zm0 8c2.6-2.2 5.6-2.2 8 0-2.4 2.2-5.4 2.2-8 0Zm0 0c2.2 2.6 2.2 5.6 0 8-2.2-2.4-2.2-5.4 0-8Zm0 0c-2.6 2.2-5.6 2.2-8 0 2.4-2.2 5.4-2.2 8 0Z',
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    video: 'M3 6h18v12H3z M10 9.5 15.5 12 10 14.5z',
    crown: 'M3 18h18l-1.5-9-4.5 4L12 6l-3 7-4.5-4z',
    me: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 20a8 8 0 0 1 16 0',
    plus: 'M12 5v14M5 12h14',
    back: 'M15 6l-6 6 6 6',
    heart: 'M12 20.5s-7.5-4.7-9.2-9.5a5.2 5.2 0 0 1 9.2-3.3 5.2 5.2 0 0 1 9.2 3.3c-1.7 4.8-9.2 9.5-9.2 9.5z',
    reply: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12.5 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z',
    repost: 'M17 2l4 4-4 4 M3 11V9a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v2a4 4 0 0 1-4 4H3',
    bookmark: 'M6 4h12v17l-6-4-6 4z',
    share: 'M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7 M16 6l-4-4-4 4 M12 2v13',
    gift: 'M20 12v9H4v-9 M2 7h20v5H2z M12 21V7 M12 7c-2-3-5.5-2.5-5.5 0S12 7 12 7s5.5-2.5 5.5 0S14 10 12 7z',
    poll: 'M4 7h10M4 12h16M4 17h7',
    img: 'M3 5h18v14H3z M3 16l5-5 4 4 3.5-3.5L21 17 M8.5 9.5a1.2 1.2 0 1 1 0 .1',
    thread: 'M7 5v14M11 7h9M11 12h9M11 17h7',
    play: 'M7 5l12 7-12 7z',
    pause: 'M7 5h4v14H7z M13 5h4v14h-4z',
    pin: 'M12 17v5 M9 3h6l1 7 3 3H5l3-3z',
    spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
    check: 'M5 12.5l4.2 4.2L19 7'
  };
  const ico = (name, cls) => '<svg' + (cls ? ' class="' + esc(cls) + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[name] || ICONS.spark) + '"/></svg>';

  function hashStr(s) {
    let h = 0;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  const VIDEO_MASKS = [
    '视频已被圣母小助手打码保护',
    '视频已打码，请自行脑补画面',
    '圣母小助手巡查路过，已暂时隐藏该视频',
    '画面触发圣母小助手风纪保护，已自动打码'
  ];
  const PHOTO_MASKS = [
    '照片已被圣母小助手吞图保护',
    '照片已打码，请自行脑补画面',
    '圣母小助手触发风纪盾，已暂时隐藏该图片',
    '画面触发圣母小助手风纪保护，已自动打码'
  ];

  function pickMaskText(kind, seed) {
    const pool = kind === 'video' ? VIDEO_MASKS : PHOTO_MASKS;
    return pool[hashStr(seed) % pool.length];
  }

  function isRealUploadedImage(src) {
    if (typeof src !== 'string' || !src) return false;
    return /^data:image\/(?!svg\+xml)/i.test(src) || /^https?:\/\//i.test(src);
  }

  function formatEmail(v) {
    const s = String(v || '').trim();
    if (!s) return '@patrol';
    return s.startsWith('@') ? s : '@' + s;
  }

  function formatRegionName(r) {
    const map = { daisy: '雏菊', rose: '玫瑰', sunflower: '洋甘菊', chamomile: '洋甘菊', iris: '鸢尾花', maple: '枫叶' };
    const s = String(r || '').trim();
    if (!s) return '雏菊';
    if (map[s]) return map[s];
    return s.replace(/区$/, '') || '雏菊';
  }

  function resolvePhotoItem(raw, idx, fallbackTitle) {
    const n = (idx || 0) + 1;
    if (raw && typeof raw === 'object') {
      const src = typeof raw.src === 'string' ? raw.src : '';
      const title = String(raw.title || fallbackTitle || ('图片 ' + n)).trim();
      const description = String(raw.description || raw.desc || raw.caption || ('画面记录了「' + title + '」的现场细节。')).trim();
      return {
        title,
        description,
        masked: raw.masked !== undefined ? Boolean(raw.masked) : false,
        maskText: raw.maskText !== undefined ? String(raw.maskText || '') : pickMaskText('photo', title + ':' + n),
        src,
        isRealImg: isRealUploadedImage(src)
      };
    }
    const src = typeof raw === 'string' ? raw : '';
    const title = String(fallbackTitle || ('图片 ' + n)).trim();
    return {
      title,
      description: '画面记录了「' + title + '」的现场细节。',
      maskText: pickMaskText('photo', title + ':' + n),
      src,
      isRealImg: isRealUploadedImage(src)
    };
  }

  function normalizePost(p) {
    if (!p || typeof p !== 'object') return null;
    const rawAuthor = p.authorInfo || {};
    const rawInfo = p.postInfo || {};
    const rawContent = rawInfo.content || {};
    const nickname = rawAuthor.nickname || p.author || '巡防官';
    const account = rawAuthor.account || p.account || ('FN-' + String(10000 + (hashStr(nickname) % 89999)));
    const email = formatEmail(rawAuthor.email || p.handle || 'patrol');
    const region = formatRegionName(rawAuthor.region || p.region || '雏菊');
    const affiliation = rawAuthor.affiliation || p.badge || '外勤巡防科';
    const publishedAt = rawInfo.publishedAt || p.time || '刚刚';
    const topics = Array.isArray(rawInfo.topics) ? rawInfo.topics : (Array.isArray(p.tags) ? p.tags : []);
    const contentType = rawContent.type || (p.videoId || p.kind === 'video' ? 'video' : 'graphic');
    const text = rawContent.text != null ? String(rawContent.text) : String(p.body || '');
    const photos = contentType === 'graphic'
      ? (Array.isArray(rawContent.photos) ? rawContent.photos : (Array.isArray(p.photos) ? p.photos : []))
      : [];
    const poll = contentType === 'graphic' ? (rawContent.poll !== undefined ? rawContent.poll : (p.poll || null)) : null;
    const videoId = contentType === 'video' ? (rawContent.videoId || p.videoId || null) : null;
    const cmts = Array.isArray(p.comments) ? p.comments : [];
    const likes = Number(p.likes) || 0;
    const explicitCnt = Number(p.commentCount);
    const commentCount = (p.commentCount !== undefined && p.commentCount !== null && Number.isFinite(explicitCnt) && explicitCnt >= 0)
      ? explicitCnt
      : (p.isMine ? cmts.length : Math.max(cmts.length, Math.round(likes * 0.24) + 120));
    return {
      ...p,
      likes,
      commentCount,
      comments: cmts,
      authorInfo: { nickname, account, email, region, affiliation },
      postInfo: {
        publishedAt,
        topics,
        content: {
          type: contentType,
          text,
          photos,
          poll,
          videoId
        }
      }
    };
  }

  function makeAvatar(name) {
    const reg = window.LPHudAssets && window.LPHudAssets.getCharacterAvatar
      ? window.LPHudAssets.getCharacterAvatar(name)
      : '';
    if (reg) return reg;
    const ch = String(name || '花').trim().slice(0, 1).toUpperCase() || '花';
    const tones = [
      ['#e0eefb', '#1b568e'], ['#fdeaf1', '#b53263'], ['#dff2e5', '#1d6b42'],
      ['#fdf1da', '#9c610c'], ['#ece8fb', '#543b9e'], ['#dff3f5', '#166670']
    ];
    const [bg, fg] = tones[hashStr(name) % tones.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">' +
      '<rect width="80" height="80" rx="22" fill="' + bg + '"/>' +
      '<circle cx="62" cy="18" r="18" fill="' + fg + '" fill-opacity="0.08"/>' +
      '<text x="40" y="49" text-anchor="middle" font-family="\'PingFang SC\',\'Noto Sans SC\',sans-serif" font-size="30" font-weight="700" fill="' + fg + '">' + esc(ch) + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function makeSceneArt(title, tag, tone, ratio) {
    const isVert = ratio === '9:16';
    const w = isVert ? 360 : 640, h = isVert ? 640 : 360;
    const pals = {
      sky: ['#1e568d', '#4998db', '#f5c0d4'],
      sakura: ['#8f2c56', '#df6696', '#ffdca8'],
      mint: ['#175b44', '#399e71', '#f6e7b8'],
      amber: ['#7e4414', '#db8a35', '#ffe5a3'],
      night: ['#13243a', '#2c537e', '#92d2ff']
    };
    const [a, b, c] = pals[tone] || pals.sky;
    const label = esc(String(title || '').slice(0, 10));
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/>' +
      '<circle cx="' + Math.round(w * 0.78) + '" cy="' + Math.round(h * 0.24) + '" r="' + Math.round(w * 0.24) + '" fill="' + c + '" fill-opacity="0.28"/>' +
      '<circle cx="' + Math.round(w * 0.22) + '" cy="' + Math.round(h * 0.78) + '" r="' + Math.round(w * 0.3) + '" fill="#ffffff" fill-opacity="0.1"/>' +
      '<text x="50%" y="' + Math.round(h * 0.52) + '" text-anchor="middle" font-family="\'PingFang SC\',\'Noto Sans SC\',sans-serif" font-size="' + (isVert ? 20 : 24) + '" font-weight="800" fill="#ffffff">' + label + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function makeVideoMaskArt(notice, sub, variant) {
    const isGarden = variant === 'garden';
    const bgA = isGarden ? '#0c2119' : '#0d1117';
    const bgB = isGarden ? '#163b2d' : '#181e28';
    const accent = isGarden ? '#38c98a' : '#4fa8ef';
    const badgeTxt = isGarden ? '花园风纪打码' : 'SIGNAL MASKED';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">' +
      '<defs><linearGradient id="mbg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + bgA + '"/><stop offset="1" stop-color="' + bgB + '"/></linearGradient></defs>' +
      '<rect width="640" height="360" fill="url(#mbg)"/>' +
      '<text x="320" y="74" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="' + accent + '">' + esc(badgeTxt) + '</text>' +
      '<text x="320" y="138" text-anchor="middle" font-family="\'PingFang SC\',\'Noto Sans SC\',sans-serif" font-size="25" font-weight="800" fill="#ffffff">' + esc(notice || '视频被彩花吃掉了') + '</text>' +
      '<text x="320" y="172" text-anchor="middle" font-family="\'PingFang SC\',\'Noto Sans SC\',sans-serif" font-size="13.5" font-weight="600" fill="#cdd9e5">' + esc(sub || '仅保留数据与评论区') + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function createSampleVideos() {
    return [
      {
        id: 'sv-live-1', isSample: true, category: '探店直播',
        author: '琥珀茶', handle: 'amber_tea', isLive: true, liveViewers: '3,240 在线',
        title: '【现场直播】蜜露之馆晚间隐藏菜单试吃与巡防官点单实况',
        duration: '直播中', views: 31700, likes: 2490, liked: false, time: '正在直播',
        maskText: '直播画面已打码（彩花把镜头挡得严严实实）',
        desc: '正在蜜露之馆一层试吃 6 道晚间隐藏甜品与恢复套餐，下班路过的姐妹报巡防编号可加双倍焦糖。',
        superChats: [{ sender: '夜巡二队小队长', amount: 150, text: '先给我们留三份黑椒牛排！马上交班过来！' }],
        comments: [{ author: '花萼层摸鱼怪', text: '别光顾着拍焦糖布丁，帮我看看窗口还有没有冰镇柠檬茶！', liked: false }]
      },
      {
        id: 'sv-vlog-2', isSample: true, category: '执勤花絮',
        author: '白昼灯', handle: 'daylight_arch', isLive: false,
        title: '三号温室晨间巡检直拍｜附封面女孩公式照幕后花絮',
        duration: '08:15', views: 24800, likes: 1960, liked: true, time: '1小时前',
        maskText: '视频被彩花吃掉了',
        desc: '档案馆影像室跟拍早班养护与摄影棚彩排，完整收录风铃草对着镜头比花苞笑场的名场面。',
        superChats: [{ sender: '画报头号粉', amount: 300, text: '影像室鸡腿加满！直拍多来点！' }],
        comments: [{ author: '风铃草', text: '喂！说好把那段笑场剪掉的怎么还留在正片里！', liked: true }]
      }
    ];
  }

  function createSamplePosts() {
    return [
      {
        id: 'sp-graphic-img', isSample: true, isMine: false, pinned: false, following: true,
        authorInfo: {
          nickname: '风铃草',
          account: 'FN-10428',
          email: '@bellflower_03',
          region: '雏菊',
          affiliation: '花萼层·温室养护科'
        },
        postInfo: {
          publishedAt: '12分钟前',
          topics: ['#三号温室', '#晨间执勤'],
          content: {
            type: 'graphic',
            text: '早班刚调完三号穹顶的雾化喷头，一抬头整片玻璃棚顶都在泛晨蓝微光，顺手拍了两张留档。另外在东门补给台留了刚烤好的蜂蜜小司康，下班路过的巡防官可以顺手拿走~',
            photos: [
              {
                title: '三号穹顶晨雾泛蓝实拍',
                description: '清晨六点半的玻璃穹顶下飘着细密水雾，折射出淡青与湖蓝交错的光晕；左下角能看见半截银色雾化喷头和挂在栏杆上的巡防官铭牌。',
                maskText: '彩花吃掉了这张照片'
              },
              {
                title: '东门补给台的蜂蜜小司康',
                description: '浅木色托盘里码着六块刚出炉的微焦司康，旁边摆着一小罐琥珀色蜜露和一张手写便利贴：“辛苦啦，记得趁热吃”。',
                maskText: '照片已打码（彩花正盯着托盘流口水）'
              }
            ],
            poll: null,
            videoId: null
          }
        },
        likes: 642, reposts: 84, views: 8920, liked: false, repostedByMe: false, saved: false,
        comments: [
          { author: '糖霜小巡防', text: '居然还有热乎小司康！这就申请把巡逻路线绕去东门！', liked: true },
          { author: '白昼灯', text: '替我留一块，整理完晨班影像日志马上到。', liked: false }
        ]
      },
      {
        id: 'sp-graphic-poll', isSample: true, isMine: false, pinned: false, following: false,
        authorInfo: {
          nickname: '蜜露前厅菌',
          account: 'FN-20015',
          email: '@miel_hall',
          region: '雏菊',
          affiliation: '蜜露之馆·一层前厅部'
        },
        postInfo: {
          publishedAt: '35分钟前',
          topics: ['#蜜露一层', '#晚间加餐投票'],
          content: {
            type: 'graphic',
            text: '紧急民意调查！今晚一层大食堂加餐窗口只能加推一道硬菜，各位刚下班和准备夜巡的巡防官投给谁？半小时后按最高票直接起锅！',
            photos: [],
            poll: {
              options: [
                { label: '慢炖黑椒红烧肉（配溏心蛋）', votes: 842 },
                { label: '焦糖海盐舒芙蕾（双倍蜜露）', votes: 615 },
                { label: '冰镇蜂蜜柠檬猪排饭', votes: 309 }
              ],
              picked: -1
            },
            videoId: null
          }
        },
        likes: 318, reposts: 52, views: 12400, liked: false, repostedByMe: false, saved: false,
        comments: [
          { author: '铁砧', text: '必须是红烧肉，夜巡外环不吃点扎实的根本扛不住。', liked: false }
        ]
      },
      {
        id: 'sp-video-live', isSample: true, isMine: false, pinned: false, following: true,
        authorInfo: {
          nickname: '琥珀茶',
          account: 'FN-40219',
          email: '@amber_tea',
          region: '鸢尾花',
          affiliation: '后勤补给科·茶水间'
        },
        postInfo: {
          publishedAt: '25分钟前',
          topics: ['#蜜露隐藏菜单', '#现场直播'],
          content: {
            type: 'video',
            text: '正在蜜露之馆一层开启隐藏菜单试吃直播！想看今晚限定甜品和体力恢复套餐实测的巡防官直接戳下方链接进来蹲点~',
            photos: [],
            poll: null,
            videoId: 'sv-live-1'
          }
        },
        likes: 745, reposts: 96, views: 14600, liked: false, repostedByMe: false, saved: false,
        comments: [
          { author: '三叶', text: '虽然画面被彩花挡住了，但听声音就知道焦糖布丁超级脆！', liked: true }
        ]
      },
      {
        id: 'sp-graphic-text', isSample: true, isMine: false, pinned: false, following: true,
        authorInfo: {
          nickname: '花萼层摸鱼怪',
          account: 'FN-30891',
          email: '@calyx_slacker',
          region: '玫瑰',
          affiliation: '外勤局·东区巡防二队'
        },
        postInfo: {
          publishedAt: '58分钟前',
          topics: ['#执勤吐槽', '#终端使用须知'],
          content: {
            type: 'graphic',
            text: '友情提醒各位新入职的巡防官：交外勤日志时千万别往备注栏塞猫猫表情包！刚才档案科姐姐复核的时候差点把三只猫猫头当成欲魔目击标记直接上报了，整间值班室憋笑憋到内伤……',
            photos: [],
            poll: null,
            videoId: null
          }
        },
        likes: 904, reposts: 211, views: 15800, liked: false, repostedByMe: false, saved: false,
        comments: [
          { author: '巡林客', text: '哈哈哈难道上周被退回重写的那份“疑似三花猫欲魔”就是你写的？', liked: true }
        ]
      },
      {
        id: 'sp-video-vlog', isSample: true, isMine: false, pinned: false, following: true,
        authorInfo: {
          nickname: '白昼灯',
          account: 'FN-50107',
          email: '@daylight_arch',
          region: '雏菊',
          affiliation: '中心档案馆·影像室'
        },
        postInfo: {
          publishedAt: '1小时前',
          topics: ['#封面女孩打榜', '#幕后花絮'],
          content: {
            type: 'video',
            text: '本期封面女孩公式照拍摄幕后剪好了！风铃草对着镜头比花苞笑场那段我一帧都没舍得剪，大家自己点开听原声吧。',
            photos: [],
            poll: null,
            videoId: 'sv-vlog-2'
          }
        },
        likes: 516, reposts: 73, views: 6340, liked: true, repostedByMe: false, saved: true,
        comments: [
          { author: '后排应援菌', text: '影像室太懂大家想看什么了，花瓣已经投满！', liked: false }
        ]
      }
    ];
  }

  function resolveSyncedUserAvatar(ctx) {
    return (ctx && ctx.snapshot && ctx.snapshot.userAvatarUrl)
      || (window.LPHudAssets && window.LPHudAssets.getSyncedUserAvatarUrl && window.LPHudAssets.getSyncedUserAvatarUrl())
      || '';
  }

  function createDefaultState(ctx) {
    const meName = ctx?.snapshot?.userName || '巡防官 · 林栖';
    const region = formatRegionName(ctx?.globals?.get('worldRegion')?.flowerId || '雏菊');
    const syncedAvatar = resolveSyncedUserAvatar(ctx);
    return {
      schemaVersion: 2,
      settings: {
        showSamplePosts: true
      },
      profile: {
        name: meName,
        account: 'FN-00108',
        handle: 'patrol_linxi',
        email: '@patrol_linxi',
        badge: '外勤局·巡防官',
        affiliation: '外勤局·机动巡防科',
        bio: '按时巡检三号温室，下班顺路去蜜露之馆加餐。',
        region,
        followers: 18420,
        following: 68,
        settledCoins: 1400,
        avatar: syncedAvatar || makeAvatar(meName)
      },
      stories: [
        { id: 'st1', author: '风铃草', region: '雏菊', time: '18分钟前', caption: '银叶兰今天抽新芽啦，特意在玻璃穹顶下留了半壶花草茶。', maskText: '彩花偷吃掉了这条快拍画面', seen: false, likes: 312 },
        { id: 'st2', author: '铁砧', region: '洋甘菊', time: '1小时前', caption: '刚换完夜班岗，西闸外环起雾了，巡逻队伍注意开示廓灯。', maskText: '快拍画面已打码', seen: false, likes: 245 },
        { id: 'st3', author: '白昼灯', region: '雏菊', time: '2小时前', caption: '翻到五年前初代封面女孩专刊，当年的排版居然全是纯手工！', maskText: '彩花把快拍叼回窝里了', seen: true, likes: 189 },
        { id: 'st4', author: '琥珀茶', region: '鸢尾花', time: '3小时前', caption: '蜂蜜柚子热饮第二杯半价，巡防官出示终端直接加双份珍珠。', maskText: '快拍画面触发风纪打码', seen: true, likes: 401 }
      ],
      posts: (window.LPFlowerNetBloggers ? window.LPFlowerNetBloggers.getBuiltinPosts() : []).concat(createSamplePosts()),
      followedAuthors: (function () {
        const off = window.LPFlowerNetBloggers ? window.LPFlowerNetBloggers.getOfficialForRegion(region) : null;
        return off ? [off.nickname] : [];
      })(),
      videos: createSampleVideos(),
      candidates: [
        { id: 'c1', name: '风铃草', title: '三号温室守望者', region: '雏菊', baseScore: 28400, quote: '让每朵夜开的花都顺利见到黎明。', bio: '温室养护科骨干，以治愈日常与温室记录稳居人气榜前列。' },
        { id: 'c2', name: meName, title: '人气蹿升巡防官', region, baseScore: 24600, quote: '可可爱爱执勤，稳稳当当冲榜！', bio: '近一周凭借高产执勤动态人气飙升的黑马巡防官。', isMe: true },
        { id: 'c3', name: '白昼灯', title: '深夜档案整理师', region: '雏菊', baseScore: 21900, quote: '每条旧通讯背后都有人记得。', bio: '中心档案馆影像室成员，擅长剪辑执勤幕后花絮。' },
        { id: 'c4', name: '琥珀茶', title: '补给站治愈店长', region: '鸢尾花', baseScore: 18500, quote: '热茶一直温着，随时来歇脚。', bio: '总给夜班巡防员加料的补给站人气主播。' },
        { id: 'c5', name: '铁砧', title: '西闸硬核门神', region: '洋甘菊', baseScore: 16200, quote: '少说话，多干活，顺手清完外环。', bio: '凭借反差萌夜巡记录入围封面候选榜的实力派前辈。' }
      ],
      tips: [
        { id: 't1', sender: '三号穹顶铁粉', gift: '醒目打赏', source: '视频', amount: 300, playerShare: 210, hqShare: 90, time: '2小时前', note: '总部抽成 30% 用于维持生态穹顶照明' },
        { id: 't2', sender: '应援团长', gift: '双倍鎏金花束', source: '图文动态', amount: 200, playerShare: 140, hqShare: 60, time: '3小时前', note: '执勤日常图文打赏分成（70% 到手）' }
      ],
      trends: (window.LPFlowerNetPrompts && window.LPFlowerNetPrompts.getDefaultTrends)
        ? window.LPFlowerNetPrompts.getDefaultTrends(region)
        : [
            { tag: '#三号温室银叶兰绽放', count: '11.4万 讨论', hot: true },
            { tag: '#圣母小助手又吞我照片了', count: '9.6万 讨论', hot: true },
            { tag: '#蜜露隐藏菜单试吃', count: '6.9万 讨论', hot: false },
            { tag: '#晚间加餐投票', count: '4.1万 讨论', hot: false },
            { tag: '#雏菊外勤换装分享', count: '3.4万 讨论', hot: false }
          ],
      regionTrends: {},
      trendsMeta: {},
      drafts: []
    };
  }

  function loadState(ctx) {
    const def = createDefaultState(ctx);
    const saved = ctx?.globals?.get(KEY, null);
    if (!saved || typeof saved !== 'object' || saved.schemaVersion !== 2) return def;
    const merged = Object.assign(def, saved);
    merged.settings = Object.assign({ showSamplePosts: true }, saved.settings || {});
    merged.profile = Object.assign(def.profile, saved.profile || {});
    const syncedAvatar = resolveSyncedUserAvatar(ctx);
    if (syncedAvatar && (!merged.profile.avatar || merged.profile.avatar.indexOf('data:image/svg+xml') === 0)) {
      merged.profile.avatar = syncedAvatar;
    }
    ['stories', 'posts', 'videos', 'candidates', 'tips', 'trends', 'drafts'].forEach((k) => {
      if (!Array.isArray(merged[k])) merged[k] = def[k];
    });
    if (!Array.isArray(merged.followedAuthors)) merged.followedAuthors = def.followedAuthors.slice();
    if (!merged.trendsMeta || typeof merged.trendsMeta !== 'object') merged.trendsMeta = {};
    if (!merged.regionTrends || typeof merged.regionTrends !== 'object') merged.regionTrends = {};
    if (!merged.authorLastPostMin || typeof merged.authorLastPostMin !== 'object') merged.authorLastPostMin = {};
    const B = window.LPFlowerNetBloggers;
    if (B) {
      const builtinMap = new Map(B.getBuiltinPosts().map((p) => [p.id, p]));
      const existingIds = new Set();
      merged.posts = merged.posts.map((p) => {
        if (p && builtinMap.has(p.id)) {
          existingIds.add(p.id);
          const bp = builtinMap.get(p.id);
          if (p.commentCount == null && bp.commentCount != null) p.commentCount = bp.commentCount;
        }
        return p;
      });
      const missingBuiltin = B.getBuiltinPosts().filter((p) => !existingIds.has(p.id));
      if (missingBuiltin.length) merged.posts = missingBuiltin.concat(merged.posts);
      const off = B.getOfficialForRegion(merged.profile.region || def.profile.region);
      if (off && !merged.followedAuthors.includes(off.nickname)) {
        merged.followedAuthors.unshift(off.nickname);
      }
    }
    merged.posts = merged.posts.map(normalizePost).filter(Boolean);
    return merged;
  }

  function saveState(ctx, state) {
    if (!ctx?.globals) return Promise.resolve(false);
    return Promise.resolve(ctx.globals.set(KEY, state)).catch(() => false);
  }

  function computePlayerBonus(state) {
    const myPosts = state.posts.filter((p) => p.isMine);
    const myVideos = state.videos.filter((v) => v.isMine);
    const likes = myPosts.reduce((s, p) => s + (p.likes || 0), 0) + myVideos.reduce((s, v) => s + (v.likes || 0), 0);
    const tips = state.tips.reduce((s, t) => s + (t.amount || 0), 0);
    return myPosts.length * 120 + myVideos.length * 240 + likes + tips * 3;
  }

  function getRanking(state) {
    const bonus = computePlayerBonus(state);
    return state.candidates.map((c) => ({
      ...c,
      score: c.baseScore + (c.isMe ? bonus : 0) + (c.cheerBoost || 0)
    })).sort((a, b) => b.score - a.score);
  }

  function recordTip(state, amount, sender, gift, source) {
    const total = Math.max(10, Math.round(Number(amount) || 100));
    const playerShare = Math.round(total * 0.7);
    const hqShare = total - playerShare;
    const entry = {
      id: 'tip-' + Date.now().toString(36),
      sender: sender || '热心市民',
      gift: gift || '花瓣应援礼',
      source: source || '花之网',
      amount: total,
      playerShare,
      hqShare,
      time: '刚刚',
      note: '七三分成自动入账（个人70% / 总部30%生态维护）'
    };
    state.tips.unshift(entry);
    state.profile.settledCoins = (state.profile.settledCoins || 0) + playerShare;
    state.profile.followers = (state.profile.followers || 0) + Math.max(3, Math.round(total / 25));
    return entry;
  }

  function generateFanReplies(text, authorName) {
    const s = String(text || '');
    if (s.includes('蜜露') || s.includes('吃') || s.includes('布丁')) {
      return [
        { author: '干饭先锋队', text: '刚想点外卖就刷到这条，今天一层见！', liked: false },
        { author: '后勤营养师', text: '巡防官多吃点，晚上巡逻才有劲头呀~', liked: false }
      ];
    }
    if (s.includes('打榜') || s.includes('封面') || s.includes('票')) {
      return [
        { author: '封面应援团', text: '收到指令！全群花瓣马上安排上！', liked: false },
        { author: '路过画报粉', text: '这期封面稳了，已经顺手转发安利给同小队！', liked: false }
      ];
    }
    return [
      { author: '东区值守粉', text: authorName + ' 今天营业也很稳定嘛，赞一个！', liked: false },
      { author: '温室小透明', text: '前排围观！顺手投一朵花瓣支持一下~', liked: false }
    ];
  }

  function pickImage(opts) {
    const maxSize = (opts && opts.maxSize) || 640;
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

  function getOfficialNickname(region) {
    const B = window.LPFlowerNetBloggers;
    const off = B ? B.getOfficialForRegion(region) : null;
    return off ? off.nickname : '';
  }

  function ensureOfficialFollowed(state, region) {
    if (!state) return '';
    if (!Array.isArray(state.followedAuthors)) state.followedAuthors = [];
    const offName = getOfficialNickname(region);
    if (offName && !state.followedAuthors.includes(offName)) {
      state.followedAuthors.unshift(offName);
    }
    return offName;
  }

  function isAuthorFollowed(state, nickname, region) {
    const nm = String(nickname || '').trim();
    if (!nm) return false;
    const offName = ensureOfficialFollowed(state, region);
    if (offName && nm === offName) return true;
    return Array.isArray(state?.followedAuthors) && state.followedAuthors.includes(nm);
  }

  function toggleFollowAuthor(state, nickname, region) {
    const nm = String(nickname || '').trim();
    if (!nm) return { ok: false, followed: false };
    const offName = ensureOfficialFollowed(state, region);
    if (offName && nm === offName) return { ok: false, locked: true, followed: true };
    const idx = state.followedAuthors.indexOf(nm);
    if (idx >= 0) {
      state.followedAuthors.splice(idx, 1);
      return { ok: true, followed: false };
    }
    state.followedAuthors.push(nm);
    return { ok: true, followed: true };
  }

  function getAuthorProfile(state, nickname, region) {
    const nm = String(nickname || '').trim();
    const B = window.LPFlowerNetBloggers;
    const builtin = B ? B.findBuiltinAuthor(nm) : null;
    const posts = (state?.posts || []).map(normalizePost).filter((p) => p && p.authorInfo.nickname === nm);
    const first = posts[0] ? posts[0].authorInfo : null;
    const offName = getOfficialNickname(region);
    return {
      nickname: nm,
      account: (builtin && builtin.account) || (first && first.account) || 'FN-' + String(hashStr(nm) % 90000 + 10000),
      email: (builtin && builtin.email) || (first && first.email) || '@' + nm.slice(0, 12),
      affiliation: (builtin && builtin.affiliation) || (first && first.affiliation) || '花园巡防官',
      region: (builtin && builtin.region) || (first && first.region) || formatRegionName(region),
      bio: (builtin && builtin.bio) || '认证花园巡防官博主，欢迎关注互动~',
      followers: (builtin && builtin.followers) || (8200 + (hashStr(nm) % 42000)),
      isOfficial: Boolean((builtin && builtin.isOfficial) || (offName && nm === offName)),
      postCount: posts.length,
      posts
    };
  }

  function getFollowedAuthorProfiles(state, region) {
    const offName = ensureOfficialFollowed(state, region);
    const names = [];
    if (offName) names.push(offName);
    (state?.followedAuthors || []).forEach((nm) => {
      if (nm && !names.includes(nm)) names.push(nm);
    });
    return names.map((nm) => getAuthorProfile(state, nm, region));
  }

  function isBlogger(state, nickname) {
    const nm = String(nickname || '').trim();
    if (!nm) return false;
    const B = window.LPFlowerNetBloggers;
    if (B && B.findBuiltinAuthor(nm)) return true;
    return (state?.posts || []).some((raw) => {
      const p = normalizePost(raw);
      return p && !p.isMine && p.authorInfo.nickname === nm;
    });
  }

  function resolveRegionKey(region) {
    if (window.LPFlowerNetBloggers && window.LPFlowerNetBloggers.resolveRegionKey) {
      return window.LPFlowerNetBloggers.resolveRegionKey(region);
    }
    if (window.LPFlowerNetPrompts && window.LPFlowerNetPrompts.resolveRegionKey) {
      return window.LPFlowerNetPrompts.resolveRegionKey(region);
    }
    return 'daisy';
  }

  function getTrendsForRegion(state, region) {
    const rKey = resolveRegionKey(region);
    const stored = state && state.regionTrends && Array.isArray(state.regionTrends[rKey]) && state.regionTrends[rKey].length
      ? state.regionTrends[rKey]
      : null;
    if (stored) return stored;
    if (window.LPFlowerNetPrompts && window.LPFlowerNetPrompts.getDefaultTrends) {
      return window.LPFlowerNetPrompts.getDefaultTrends(rKey);
    }
    return Array.isArray(state && state.trends) ? state.trends : [];
  }

  function setTrendsForRegion(state, region, trends, worldDate, nowMs) {
    if (!state) return;
    const rKey = resolveRegionKey(region);
    if (!state.regionTrends || typeof state.regionTrends !== 'object') state.regionTrends = {};
    if (!state.trendsMeta || typeof state.trendsMeta !== 'object') state.trendsMeta = {};
    const clean = (Array.isArray(trends) ? trends : [])
      .filter((t) => t && String(t.tag || t.title || '').trim())
      .slice(0, 6)
      .map((t, idx) => {
        const rawTag = String(t.tag || t.title || '').trim();
        return {
          tag: rawTag.startsWith('#') ? rawTag : ('#' + rawTag),
          count: String(t.count || (Math.max(1.2, (12 - idx * 1.7)).toFixed(1) + '万 讨论')).slice(0, 24),
          hot: t.hot !== undefined ? Boolean(t.hot) : idx < 2
        };
      });
    if (clean.length) {
      state.regionTrends[rKey] = clean;
      state.trends = clean;
      state.trendsMeta[rKey] = {
        lastRealAt: Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now(),
        lastWorldDate: String(worldDate || '').trim()
      };
    }
  }

  window.LPFlowerNetData = {
    KEY, esc, ico, pickMaskText, resolvePhotoItem, normalizePost, formatEmail, formatRegionName,
    makeAvatar, makeSceneArt, makeVideoMaskArt, createSamplePosts, createSampleVideos,
    createDefaultState, loadState, saveState, getRanking, recordTip, generateFanReplies, pickImage,
    ensureOfficialFollowed, isAuthorFollowed, toggleFollowAuthor, getAuthorProfile, getFollowedAuthorProfiles, isBlogger,
    resolveRegionKey, getTrendsForRegion, setTrendsForRegion
  };
})();
