(function () {
  'use strict';

  function sanitizeCid(cid) {
    return String(cid || 'default').replace(/[^a-zA-Z0-9_\-:.]/g, '_').slice(0, 64) || 'default';
  }

  function createDefaultData() {
    return {
      currentFlower: 'daisy',
      announcements: [],
      posts: [],
      tasks: [],
      fortune: '',
      fortuneLevel: '',
      fortuneAdvice: '',
      lastUpdate: null,
      postCount: 4,
      selectedTags: [],
      strictTagMode: false,
      searchQuery: '',
      userPostsMode: false,
      todayRecommend: '',
      todayRecommendDate: '',
      showSamplePosts: true,
      sendEditEnabled: { country: false, tagGuide: false, prompt: false }
    };
  }

  let loadedChatId = null;
  let currentBody = null;
  let embeddedHost = null;
  let embeddedMode = false;
  let currentHudCtx = null;
  let isForumOpen = false;
  let portalEl = null;
  let shellHostEl = null;
  let flowerMenuOpen = false;
  let enterAnimTimer = null;
  let closeAnimTimer = null;

  const METEOR_SPECS = [
    { cls: 'is-emerald', mx: '88%', my: '8%', len: '170px', dur: '3.8s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '14%', len: '140px', dur: '4.6s', del: '0.8s' },
    { cls: 'is-emerald', mx: '96%', my: '28%', len: '210px', dur: '4.2s', del: '1.5s' },
    { cls: 'is-white', mx: '46%', my: '6%', len: '130px', dur: '5.1s', del: '2.1s' },
    { cls: 'is-emerald', mx: '78%', my: '46%', len: '185px', dur: '3.9s', del: '0.4s' },
    { cls: 'is-white', mx: '92%', my: '64%', len: '155px', dur: '4.8s', del: '1.9s' },
    { cls: 'is-emerald', mx: '58%', my: '76%', len: '165px', dur: '4.3s', del: '2.7s' },
    { cls: 'is-white', mx: '82%', my: '84%', len: '145px', dur: '5.2s', del: '1.1s' },
    { cls: 'is-emerald', mx: '34%', my: '20%', len: '150px', dur: '4.5s', del: '3.0s' },
    { cls: 'is-white', mx: '72%', my: '34%', len: '190px', dur: '4.0s', del: '2.4s' }
  ];

  function setHudAppFocus(on) {
    if (typeof document === 'undefined') return;
    const stage = document.getElementById('ef-stage');
    if (stage && stage.classList) stage.classList.toggle('is-app-focus', Boolean(on));
  }

  function detectOrientation() {
    if (typeof window === 'undefined') return 'portrait';
    if (window.innerWidth && window.innerHeight) {
      return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
    }
    try {
      if (window.matchMedia && window.matchMedia('(orientation: landscape)').matches) return 'landscape';
    } catch (_) {}
    return 'portrait';
  }

  function syncPortalOrientation() {
    if (!shellHostEl) return;
    const shell = shellHostEl.querySelector('.gf-shell');
    if (shell) shell.setAttribute('data-orientation', detectOrientation());
  }

  function ensurePortal() {
    if (portalEl && portalEl.parentNode && shellHostEl) return shellHostEl;
    if (typeof document === 'undefined' || !document.body) return currentBody;
    if (closeAnimTimer) { clearTimeout(closeAnimTimer); closeAnimTimer = null; }
    const existing = document.getElementById('gf-app-portal');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    portalEl = document.createElement('div');
    portalEl.id = 'gf-app-portal';
    portalEl.classList.add('is-entering');

    const bg = document.createElement('div');
    bg.className = 'gf-meteor-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = METEOR_SPECS.map((m) =>
      '<span class="gf-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>'
    ).join('');
    portalEl.appendChild(bg);

    shellHostEl = document.createElement('div');
    shellHostEl.style.display = 'contents';
    portalEl.appendChild(shellHostEl);
    portalEl.addEventListener('click', (e) => {
      if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeWithTransition();
    });

    document.body.appendChild(portalEl);
    setHudAppFocus(true);
    if (enterAnimTimer) clearTimeout(enterAnimTimer);
    enterAnimTimer = setTimeout(() => {
      enterAnimTimer = null;
      if (portalEl) portalEl.classList.remove('is-entering');
    }, 460);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', syncPortalOrientation, { passive: true });
      window.addEventListener('orientationchange', syncPortalOrientation, { passive: true });
    }
    return shellHostEl;
  }

  function removePortal() {
    if (enterAnimTimer) { clearTimeout(enterAnimTimer); enterAnimTimer = null; }
    if (closeAnimTimer) { clearTimeout(closeAnimTimer); closeAnimTimer = null; }
    setHudAppFocus(false);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', syncPortalOrientation);
      window.removeEventListener('orientationchange', syncPortalOrientation);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
    shellHostEl = null;
    flowerMenuOpen = false;
  }

  function closeWithTransition() {
    if (closeAnimTimer) return;
    setHudAppFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeAnimTimer = setTimeout(() => {
        closeAnimTimer = null;
        if (currentHudCtx && currentHudCtx.openSection) currentHudCtx.openSection('home');
        else removePortal();
      }, 280);
    } else if (currentHudCtx && currentHudCtx.openSection) {
      currentHudCtx.openSection('home');
    }
  }

  const app = {
    chatId: 'default',
    currentTab: 'announcements',
    tagPath: [],
    data: createDefaultData(),
    busy: false,
    embedExpand: null,
    tagFilterOpen: false,
    tagExpanded: {},
    lastTreeScroll: 0,
    modal: null,
    forumCtx: null,
    ipMeta: null,
    showToast(msg) { if (currentHudCtx && currentHudCtx.showToast) currentHudCtx.showToast(msg); },
    getIpMeta() {
      const D = window.LPGardenForumData;
      const shared = window.LPHudModules && typeof window.LPHudModules.getSharedState === 'function'
        ? window.LPHudModules.getSharedState('worldRegion')
        : null;
      return D.resolveIpMeta(app.data.currentFlower, shared || app.ipMeta);
    },
    getPostFallbackIp(idx) {
      const meta = app.getIpMeta();
      const fi = window.LPGardenForumData.FLOWERS[meta.flowerId] || window.LPGardenForumData.FLOWERS.daisy;
      const cities = Array.isArray(fi.ipCities) && fi.ipCities.length ? fi.ipCities : [meta.city || '总部'];
      const city = idx === 0 && meta.city ? meta.city : cities[(idx || 0) % cities.length];
      return fi.ipRegion + '(' + city + ')';
    },
    isSamplePostsEnabled() {
      if (app.data && app.data.showSamplePosts === false) return false;
      if (window.LPFlowerNet && typeof window.LPFlowerNet.getShowSamplePosts === 'function') {
        return window.LPFlowerNet.getShowSamplePosts() !== false;
      }
      return true;
    },
    getSampleBundle() {
      const flowers = window.LPGardenForumData.FLOWERS;
      const fi = flowers[app.data.currentFlower] || flowers.daisy;
      const hq = fi.hqName || ((fi.name || '') + '总部');
      const ip0 = app.getPostFallbackIp(0);
      const ip1 = app.getPostFallbackIp(1);
      const ip2 = app.getPostFallbackIp(2);
      return {
        announcements: [
          {
            isSample: true, tag: '维护',
            title: hq + '例行圣杯密封圈与采集仪检修通告',
            content: '各位巡防官请注意：\n\n为确保本季度外勤采集与次领域压制装置运行稳定，' + hq + '装备后勤处将于本周四凌晨 02:00 至 04:00 在花萼层二号检修台开放免预约快检窗口。\n1. 所有服役满 90 天的圣杯密封圈均可免费更换新批次耐压件；\n2. 采集仪读数漂移超过 3% 的小队请一并携带主机校准；\n3. 检修期间夜班外勤小队请按分组错峰前往，以免影响外环西闸轮岗。'
          },
          {
            isSample: true, tag: '通知',
            title: '蜜露之馆一层晚间巡防补贴窗口延长开放',
            content: '后勤生活科联合蜜露之馆发布最新执勤福利调整：\n\n自本日起，蜜露之馆一层巡防官专属补贴窗口的晚间供餐时间由 22:00 延长至 23:30。各位执勤结束或准备接替夜班的巡防官，只需在取餐口出示当日终端打卡记录，即可享受热食主菜与蜜露恢复饮品八折补贴，每人每晚限领两份。'
          }
        ],
        tasks: [
          {
            isSample: true,
            title: '外环三号次领域常规巡查与异常读数复核',
            难度: 'C',
            目标: '沿外环西侧通道排查近两日波动偏高的微弱次领域信号，记录波形并清理零星低阶欲魔残留。',
            期限: '2115/04/17 20:00',
            报酬: '480 花园币 + 20 工作积分',
            状态: '未接取'
          },
          {
            isSample: true,
            title: '花萼层备用储能节点例行护送',
            难度: 'B',
            目标: '协助后勤科将两箱封装好的 LSP 能量制品安全转运至东区中转站，全程保持通讯静默与警戒。',
            期限: '2115/04/14 23:00',
            报酬: '820 花园币 + 45 工作积分',
            状态: '未接取'
          }
        ],
        posts: [
          {
            isSample: true, author: '圣杯密封圈又坏了', ip: ip0, time: '9分钟前',
            title: '救命，刚领的新批次抑制剂怎么是薄荷柠檬味的？？',
            tags: ['#装备后勤', '#闲聊日常'],
            content: '刚才下早班去后勤窗口补领抑制剂，拆开一闻差点以为自己拿错了蜜露之馆的薄荷汽水……问了发药的学姐，她说这批是新改的清爽配方，顺便压一压外勤回来一身的冷风味。有没有同批领到的姐妹说说效果稳不稳啊？',
            comments: [
              { author: '花萼层摸鱼怪', ip: ip1, content: '我昨天就领到了！刚入口凉得天灵盖起飞，但稳得很，夜巡跑完两条街都没犯困。' },
              { author: '夜班咖啡续命', ip: ip2, content: '比上个月那批苦瓜味强一万倍好吗，快知足吧你！' }
            ]
          },
          {
            isSample: true, author: '东区巡逻不想加班', ip: ip1, time: '28分钟前',
            title: '实名表扬今天外环西闸顶班的蓝发前辈，出手太利落了',
            tags: ['#作战讨伐', '#采集巡防'],
            content: '下午换防前西闸口突然刷了两只爱钻通风管道的骚扰型欲魔，我们新人小队卡在拐角差点被绕后，结果前辈路过顺手两下压制阵直接控死，顺带把警戒线重新拉齐才走。连名字都没来得及问，这里有没有认识她的同僚？想请她喝蜜露一层双倍焦糖茶！',
            comments: [
              { author: '档案室透明人', ip: ip0, content: '蓝发+反手压制阵+不爱留名，八成是机动二队那位老前辈，她每天七点准时去一层抢黑椒牛排。' },
              { author: '热心吃瓜巡防官', ip: ip2, content: '直接去蜜露一层守株待兔比发帖管用，记得别买太甜，她只喝半糖去冰。' }
            ]
          },
          {
            isSample: true, author: '下班直奔蜜露一层', ip: ip2, time: '51分钟前',
            title: '【避雷/种草】新出的蜂蜜小司康和焦糖布丁到底该抢哪个',
            tags: ['#闲聊日常', '#蜜露之馆'],
            content: '刚结束三小时拉练回来饿得能吞下一整头史莱姆，窗口阿姨说今晚布丁只剩最后四份、司康刚出炉还冒热气。纠结五分钟的功夫前面两个小队已经快排完了，在线等一个懂行的帮我做决定！',
            comments: [
              { author: '风铃草', ip: ip0, content: '小孩子才做选择，先抢布丁，东门补给台那边我多烤了一盘司康留给巡防官们~' },
              { author: '铁砧', ip: ip1, content: '别听楼上两个甜党忽悠，夜巡前不吃肉两小时就腿软，直接冲红烧肉窗口。' }
            ]
          }
        ]
      };
    },
    getVisibleLists() {
      const allowSample = app.isSamplePostsEnabled();
      const samples = allowSample ? app.getSampleBundle() : { announcements: [], tasks: [], posts: [] };
      const anns = (app.data.announcements && app.data.announcements.length) ? app.data.announcements : samples.announcements;
      const tasks = (app.data.tasks && app.data.tasks.length) ? app.data.tasks : samples.tasks;
      const posts = (app.data.posts && app.data.posts.length) ? app.data.posts : samples.posts;
      return { announcements: anns, tasks, posts };
    },
    async save() {
      if (!currentHudCtx || !currentHudCtx.bridge) return;
      try {
        await currentHudCtx.bridge.request('storage:set', {
          key: 'garden_forum_' + sanitizeCid(app.chatId) + '_data',
          value: JSON.stringify(app.data)
        });
      } catch (_) {}
    },
    getTodayRecommendTag() {
      const pool = window.LPGardenForumData.RECOMMEND_TAG_POOL;
      const now = new Date();
      const dk = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
      if (app.data.todayRecommendDate !== dk || !app.data.todayRecommend) {
        app.data.todayRecommend = pool[Math.floor(Math.random() * pool.length)] || pool[0];
        app.data.todayRecommendDate = dk;
        app.save();
      }
      return app.data.todayRecommend;
    },
    isSelected(b, s) {
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      const sel = app.data.selectedTags || [];
      const hasLeaf = (themeName, tagName) => sel.some((x) => {
        const th = (x && (x.theme || x.big)) || '';
        const tg = (x && (x.tag || x.fourth || x.third || x.small)) || '';
        return th === themeName && tg === tagName;
      });
      const big = tree[b];
      if (!big || !Array.isArray(big.children)) return false;
      if (s != null) {
        const item = big.children[s];
        return Boolean(item && hasLeaf(big.name, item.name));
      }
      return big.children.length > 0 && big.children.every((item) => hasLeaf(big.name, item.name));
    },
    toggleTagSelect(b, s) {
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      const sel = app.data.selectedTags || (app.data.selectedTags = []);
      const toggleLeaf = (themeName, item, forceAdd) => {
        const idx = sel.findIndex((x) => {
          const th = (x && (x.theme || x.big)) || '';
          const tg = (x && (x.tag || x.fourth || x.third || x.small)) || '';
          return th === themeName && tg === item.name;
        });
        const entry = {
          theme: themeName,
          tag: item.name,
          big: themeName,
          fourth: item.name,
          guideIndex: item.guideIndex || 0,
          desc: item.desc || item.name
        };
        if (forceAdd === true) { if (idx < 0) sel.push(entry); }
        else if (forceAdd === false) { if (idx >= 0) sel.splice(idx, 1); }
        else if (idx >= 0) sel.splice(idx, 1);
        else sel.push(entry);
      };
      const big = tree[b];
      if (!big || !Array.isArray(big.children)) return;
      if (s != null) {
        const item = big.children[s];
        if (item) toggleLeaf(big.name, item);
      } else {
        const allOn = app.isSelected(b);
        for (const item of big.children) toggleLeaf(big.name, item, !allOn);
      }
      app.save();
      app.rerender();
    },
    selectRecommendedTag() {
      const target = app.getTodayRecommendTag();
      const tree = window.LPGardenForumData.POST_TAG_TREE || [];
      for (const big of tree) {
        for (const item of (big.children || [])) {
          if (item.name === target) {
            const sel = app.data.selectedTags || (app.data.selectedTags = []);
            if (!sel.some((x) => (x.tag || x.fourth) === target)) {
              sel.push({
                theme: big.name,
                tag: item.name,
                big: big.name,
                fourth: item.name,
                guideIndex: item.guideIndex || 0,
                desc: item.desc || item.name
              });
            }
            app.save();
            app.showToast('FORUM // 已选择今日推荐tag：' + target);
            app.rerender();
            return;
          }
        }
      }
    },
    async ensureForumContext() {
      try {
        app.forumCtx = await currentHudCtx.bridge.request('host:getForumContext', {});
      } catch (_) {
        app.forumCtx = { chatId: app.chatId, userName: '玩家', persona: null, worldTime: null, recentChatText: '', worldBook: '' };
      }
      return app.forumCtx;
    },
    async refreshAll(overrides) {
      if (app.busy) return;
      const fi = window.LPGardenForumData.FLOWERS[app.data.currentFlower] || window.LPGardenForumData.FLOWERS.daisy;
      const se = app.data.sendEditEnabled || {};
      if (!overrides && (se.country || se.tagGuide || se.prompt)) {
        const fCtx = await app.ensureForumContext();
        const parts = window.LPGardenForumPrompts.buildForumPromptParts(fi, app.data, fCtx, null, app.getIpMeta());
        app.modal = { type: 'send-edit', countryText: parts.countryText, tagGuideText: parts.tagGuideText, userPrompt: parts.userPrompt };
        app.rerender();
        return;
      }
      app.busy = true;
      app.refreshError = null;
      app.rerender();
      try {
        if (window.LPHudPresetData) await window.LPHudPresetData.ensureBuiltins(currentHudCtx);
        const fCtx = await app.ensureForumContext();
        const built = window.LPGardenForumPrompts.buildForumPromptParts(fi, app.data, fCtx, overrides, app.getIpMeta());
        const res = await currentHudCtx.bridge.request('api:call', { messages: built.messages, options: built.apiOptions });
        const parsed = window.LPGardenForumPrompts.parseAIResponse(res && res.text);
        if (!parsed) throw new Error('AI 返回格式解析失败');
        if (Array.isArray(parsed.announcements)) app.data.announcements = parsed.announcements;
        const pList = parsed.posts || parsed.messages || parsed.data;
        if (Array.isArray(pList)) app.data.posts = pList;
        if (Array.isArray(parsed.tasks)) app.data.tasks = parsed.tasks;
        if (parsed.fortune_text || parsed.fortune_level || parsed.fortune_advice) {
          app.data.fortune = parsed.fortune_text || '';
          app.data.fortuneLevel = parsed.fortune_level || '';
          app.data.fortuneAdvice = parsed.fortune_advice || '';
        } else if (parsed.fortune && typeof parsed.fortune === 'object') {
          app.data.fortune = parsed.fortune.fortune_text || parsed.fortune.text || '';
          app.data.fortuneLevel = parsed.fortune.fortune_level || parsed.fortune.level || '';
          app.data.fortuneAdvice = parsed.fortune.fortune_advice || parsed.fortune.advice || '';
        }
        app.data.lastUpdate = new Date().toISOString();
        await app.save();
        app.showToast('FORUM // ' + fi.forumName + ' 四板块已刷新');
      } catch (err) {
        const msg = (err && err.message) || '刷新失败';
        app.refreshError = { msg, at: Date.now() };
        app.showToast('FORUM // ' + msg);
      } finally {
        app.busy = false;
        app.rerender();
      }
    },
    async claimTask(idx) {
      const list = app.getVisibleLists().tasks;
      const t = list[idx];
      if (!t || t._claimed) return;
      if (t.isSample) {
        app.showToast('TASK // 这是示例委托，点击刷新获取真实委托后可接取');
        return;
      }
      const fi = window.LPGardenForumData.FLOWERS[app.data.currentFlower] || window.LPGardenForumData.FLOWERS.daisy;
      const rawGrade = String(t.难度 || t.grade || ((String(t.title || '').match(/[【\[]([SABCD]级?)[】\]]/) || [])[1]) || '无').replace(/级$/, '');
      const grade = ['无', 'D', 'C', 'B', 'A', 'S'].includes(rawGrade) ? rawGrade : '无';
      const cleanTitle = String(t.title || '未知任务').replace(/^[【\[][SABCD]级?[】\]]\s*/, '').trim() || '未知任务';
      const taskPayload = {
        title: cleanTitle,
        难度: grade,
        目标: t.目标 || t.简述 || t.brief || t.details || '',
        期限: t.期限 || t.deadline || '无',
        报酬: t.报酬 || t.reward || '无',
        状态: '进行中'
      };
      try {
        await currentHudCtx.bridge.request('host:forumAction', {
          action: 'claim-task',
          forumName: fi.forumName,
          taskTitle: t.title || cleanTitle,
          task: taskPayload
        });
        t._claimed = true;
        t.状态 = '进行中';
        await app.save();
        app.showToast('TASK // 任务已接取并同步状态栏');
        app.rerender();
      } catch (err) {
        app.showToast('TASK // ' + ((err && err.message) || '发送失败'));
      }
    },
    openImmerseModal(idx) {
      const p = app.getVisibleLists().posts[idx];
      if (!p) return;
      app.modal = { type: 'immerse', post: p, person: '' };
      app.rerender();
    },
    async confirmImmerse(timeKey) {
      const m = app.modal;
      if (!m || !m.post) return;
      const timeMap = {
        '刚刚开始': '该事件刚刚开始发生，请以帖子开头作为剧情起始点',
        '正在发生': '该事件正在发生，请以事件发生的情景作为剧情起点',
        '事后回忆': '该事件是事后发帖回忆，{{user}}正在与水友聊天中'
      };
      const personMap = {
        '第一人称': '第一人称（我）叙述，剧情以{{user}}（发帖者）的“我”视角展开',
        '第二人称': '第二人称（你）叙述，剧情以{{user}}（发帖者）的“你”视角展开',
        '第三人称': '第三人称（她）叙述，剧情以第三人称视角展开，称呼{{user}}（发帖者）为“她”'
      };
      const promptText = '生成开场白。以下是花园论坛中的某个帖子：\n━━━━━━━━━━━━━━━━━━━━━━━━\n' +
        '【帖子标题】' + (m.post.title || '') + '\n【发帖者】' + (m.post.author || '匿名巡防官') + '\n【帖子内容】' + (m.post.content || '') +
        '\n━━━━━━━━━━━━━━━━━━━━━━━━\n请你生成开场白还原帖子中的事件，时间点为：“' + (timeMap[timeKey] || '该事件正在发生') + '”。\n' +
        '使用' + (personMap[m.person] || personMap['第一人称']) + '。\n{{user}}作为发帖者。请生成开场白。';
      app.modal = null;
      app.rerender();
      try {
        await currentHudCtx.bridge.request('host:forumAction', { action: 'immerse', promptText });
        app.showToast('IMMERSE // 已进入代入体验，开场白生成中...');
      } catch (err) {
        app.showToast('IMMERSE // ' + ((err && err.message) || '指令发送失败'));
      }
    },
    rerender() { if (isForumOpen && currentBody && currentHudCtx) paint(); }
  };

  function paint() {
    if (!isForumOpen) return;
    if (embeddedMode && !embeddedHost) return;
    const isEmbedded = embeddedMode;
    const host = isEmbedded ? embeddedHost : ensurePortal();
    if (!host) return;
    const flowers = window.LPGardenForumData.FLOWERS;
    const fi = flowers[app.data.currentFlower] || flowers.daisy;
    const esc = (window.LPHudViews && window.LPHudViews.esc) || ((s) => String(s == null ? '' : s));
    const tabs = [
      { id: 'announcements', icon: '📢', lbl: '公告', full: '总部公告' },
      { id: 'posts', icon: '💬', lbl: '交流', full: '交流大厅' },
      { id: 'tasks', icon: '📋', lbl: '任务', full: '任务大厅' },
      { id: 'fortune', icon: '🔮', lbl: '占卜', full: '今日占卜' }
    ];
    const hqAnnTitle = (fi.hqName || ((fi.name || '') + '总部')) + '公告';
    const forumTitle = fi.forumName || ((fi.name || '') + '交流板');
    const eo = app.embedOpen || { ann: false, tasks: false, posts: false };
    const vis = app.getVisibleLists();
    const annCnt = vis.announcements.length;
    const taskCnt = vis.tasks.length;
    const postCnt = vis.posts.length;
    const curTabObj = tabs.find((t) => t.id === app.currentTab) || tabs[0];
    const ipMeta = app.getIpMeta();
    const hasMap = Boolean(window.LPHudModules && window.LPHudModules.get('world-map'));
    const srcLabel = ipMeta.source === 'mvu' ? '角色卡位置' : (ipMeta.source === 'map' ? '世界地图联动' : '手动切区');
    const orient = detectOrientation();

    const styleVars = [
      '--gf-primary:' + (fi.primary || '#2ecc71'),
      '--gf-header-bg:' + (fi.headerBg || '#2c3e50'),
      '--gf-page-bg:' + (fi.pageBg || 'linear-gradient(135deg,#f0f7f2,#e8f5e9)'),
      '--gf-card-bg:' + (fi.cardBg || 'linear-gradient(145deg,#ffffff,#ebf5eb)'),
      '--gf-post-bg:' + (fi.postBg || '#ffffff'),
      '--gf-cmt-bg:' + (fi.commentBg || '#f5fcf5'),
      '--gf-tag-bg:' + (fi.tagBg || '#eafaf1'),
      '--gf-btn-bg:' + (fi.buttonBg || '#27ae60'),
      '--gf-btn-hover:' + (fi.buttonHoverBg || '#2ecc71'),
      '--gf-text-dark:' + (fi.textDark || '#2c3e50'),
      '--gf-text-light:' + (fi.textLight || '#5a6a7a')
    ].join(';');

    const flowerDropdownItems = Object.keys(flowers).map((k) => {
      const f = flowers[k];
      return '<button type="button" class="gf-flower-item' + (app.data.currentFlower === k ? ' is-active' : '') + '" data-fl="' + k + '">' +
        '<span class="gf-flower-dot" style="background:' + f.primary + '"></span>' +
        '<span>' + f.emoji + ' ' + esc(f.forumName) + ' · ' + esc(f.home) + '</span></button>';
    }).join('');

    const sideFlowerBtns = Object.keys(flowers).map((k) => {
      const f = flowers[k];
      return '<button type="button" class="gf-side-fl-btn' + (app.data.currentFlower === k ? ' is-active' : '') + '" data-fl="' + k + '">' +
        f.emoji + ' ' + esc(f.name) + '</button>';
    }).join('');

    const rightExp = app.embedExpand === 'right';
    const refDis = app.busy ? ' disabled' : '';
    const embedBodyHtml =
      '<div class="gf-lay-a' + (rightExp ? ' is-expand-right' : '') + '">' +
        '<aside class="gf-lay-a-left">' +
          '<section class="gf-embed-sec">' +
            '<div class="gf-embed-sec-hdr is-static">' +
              '<h2 class="gf-section-title">📢 ' + esc(hqAnnTitle) + '</h2>' +
              '<button type="button" class="gf-hdr-ref-btn" data-gf-ref="1"' + refDis + '>' + (app.busy ? '加载中...' : '获取最新公告') + '</button>' +
            '</div>' +
            '<div class="gf-embed-sec-body is-flush" id="gf-ann-body"></div>' +
          '</section>' +
          '<section class="gf-embed-sec">' +
            '<div class="gf-embed-sec-hdr is-static">' +
              '<h2 class="gf-section-title">📋 任务大厅</h2>' +
              '<button type="button" class="gf-hdr-ref-btn" data-gf-ref="1"' + refDis + '>' + (app.busy ? '加载中...' : '获取最新任务') + '</button>' +
            '</div>' +
            '<div class="gf-embed-sec-body is-flush" id="gf-task-body"></div>' +
          '</section>' +
        '</aside>' +
        '<section class="gf-lay-a-right">' +
          '<div class="gf-embed-sec-hdr is-static">' +
            '<h2 class="gf-section-title">💬 ' + esc(forumTitle) + '</h2>' +
            '<button type="button" class="gf-embed-exp-btn' + (rightExp ? ' is-expanded' : '') + '" data-embed-expand="right" aria-expanded="' + (rightExp ? 'true' : 'false') + '" title="' + (rightExp ? '收回并恢复双栏' : '展开并占满界面') + '">' + (rightExp ? '收回' : '展开') + '</button>' +
          '</div>' +
          '<div class="gf-embed-sec-body gf-lay-a-feed" id="gf-tab-body"></div>' +
        '</section>' +
      '</div>';

    const errPopHtml = app.refreshError
      ? ('<div class="gf-err-pop" role="alert" aria-live="polite">' +
          '<div class="gf-err-pop-hd">' +
            '<span class="gf-err-pop-title">⚠️ 刷新论坛失败</span>' +
            '<button type="button" class="gf-err-pop-x" data-gf-err="close" aria-label="关闭提示">×</button>' +
          '</div>' +
          '<div class="gf-err-pop-msg">' + esc(app.refreshError.msg || '请求失败，请检查提示词或重试') + '</div>' +
          '<div class="gf-err-pop-acts">' +
            '<button type="button" class="gf-err-btn is-primary" data-gf-err="retry">重试</button>' +
            '<button type="button" class="gf-err-btn" data-gf-err="prompts">查看提示词</button>' +
          '</div>' +
        '</div>')
      : '';

    host.innerHTML = isEmbedded
      ? ('<div class="gf-shell is-embedded" data-orientation="' + orient + '" style="' + styleVars + '">' +
          embedBodyHtml +
          errPopHtml +
          '<div id="gf-modal-slot"></div>' +
        '</div>')
      : ('<div class="gf-shell" data-orientation="' + orient + '" style="' + styleVars + '">' +
        '<header class="gf-topbar">' +
          '<button type="button" class="gf-title-trigger" id="gf-fl-toggle">' + fi.emoji + ' ' + esc(fi.forumName) + ' ▾</button>' +
          '<div class="gf-top-actions">' +
            '<button type="button" class="gf-top-btn" data-gf-set="1" title="发送前编辑设置">⚙️</button>' +
            '<button type="button" class="gf-top-btn" data-gf-back="1">← 返回</button>' +
          '</div>' +
          '<div class="gf-flower-dropdown' + (flowerMenuOpen ? ' is-open' : '') + '" id="gf-fl-menu">' + flowerDropdownItems + '</div>' +
        '</header>' +
        '<div class="gf-ip-bar">' +
          '<span class="gf-ip-txt">🌐 IP属地：<strong>' + esc(ipMeta.ipLabel) + '</strong> <em class="gf-ip-src">[' + srcLabel + ']</em></span>' +
          (hasMap ? '<button type="button" class="gf-chip-btn" data-gf-map="1">🗺 地图选区</button>' : '') +
        '</div>' +
        '<nav class="gf-subnav">' +
          tabs.map((t) => '<button type="button" class="gf-tab-btn' + (app.currentTab === t.id ? ' is-active' : '') + '" data-gft="' + t.id + '"><span>' + t.icon + '</span><span>' + t.lbl + '</span></button>').join('') +
        '</nav>' +
        '<div class="gf-workspace">' +
          '<aside class="gf-sidebar">' +
            '<div class="gf-side-brand">' +
              '<div><div class="gf-side-title">' + fi.emoji + ' ' + esc(fi.forumName) + '</div><div class="gf-side-sub">' + esc(fi.home) + '</div></div>' +
            '</div>' +
            '<div><div class="gf-side-label">板块导航</div><div class="gf-side-nav">' +
              tabs.map((t) => '<button type="button" class="gf-side-tab' + (app.currentTab === t.id ? ' is-active' : '') + '" data-gft="' + t.id + '"><span>' + t.icon + '</span><span>' + t.full + '</span></button>').join('') +
            '</div></div>' +
            '<div><div class="gf-side-label">切换花区</div><div class="gf-side-flowers">' + sideFlowerBtns + '</div></div>' +
            '<div class="gf-side-ip">' +
              '<div>🌐 IP属地：<strong>' + esc(ipMeta.ipLabel) + '</strong></div>' +
              '<div style="opacity:0.7;font-size:11px">来源：' + srcLabel + '</div>' +
              (hasMap ? '<button type="button" class="gf-top-btn" data-gf-map="1" style="align-self:flex-start">🗺 地图选区</button>' : '') +
            '</div>' +
            '<div class="gf-side-foot">' +
              '<button type="button" class="gf-top-btn" data-gf-set="1">⚙️ 发送前编辑设置</button>' +
              '<button type="button" class="gf-top-btn" data-gf-back="1">← 返回主界面</button>' +
            '</div>' +
          '</aside>' +
          '<main class="gf-main-col">' +
            '<section class="gf-section-card">' +
              '<div class="gf-section-hdr">' +
                '<h2 class="gf-section-title">' + curTabObj.icon + ' ' + curTabObj.full + '</h2>' +
                '<button type="button" class="gf-refresh-btn" id="gf-ref" ' + (app.busy ? 'disabled' : '') + '>' + (app.busy ? '加载中...' : '↻ 刷新') + '</button>' +
              '</div>' +
              '<div class="gf-body" id="gf-tab-body"></div>' +
            '</section>' +
          '</main>' +
        '</div>' +
        errPopHtml +
        '<div id="gf-modal-slot"></div>' +
      '</div>');

    const flToggle = host.querySelector('#gf-fl-toggle');
    if (flToggle) flToggle.onclick = () => { flowerMenuOpen = !flowerMenuOpen; paint(); };

    host.querySelectorAll('[data-fl]').forEach((b) => {
      b.onclick = () => {
        const fl = b.getAttribute('data-fl');
        flowerMenuOpen = false;
        app.data.currentFlower = fl;
        const meta = window.LPGardenForumData.resolveIpMeta(fl, null);
        meta.source = 'forum';
        app.ipMeta = meta;
        if (window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
          window.LPHudModules.setSharedState('worldRegion', meta, currentHudCtx);
        }
        app.save();
        paint();
      };
    });
    host.querySelectorAll('[data-gf-map]').forEach((btn) => {
      btn.onclick = () => { if (currentHudCtx && currentHudCtx.openSection) currentHudCtx.openSection('wm:open'); };
    });
    host.querySelectorAll('[data-gft]').forEach((b) => {
      b.onclick = () => { app.currentTab = b.getAttribute('data-gft'); paint(); };
    });
    host.querySelectorAll('[data-gf-set]').forEach((btn) => {
      btn.onclick = () => { app.modal = app.modal && app.modal.type === 'settings' ? null : { type: 'settings' }; paint(); };
    });
    host.querySelectorAll('[data-gf-back]').forEach((btn) => {
      btn.onclick = () => closeWithTransition();
    });
    const refBtn = host.querySelector('#gf-ref');
    if (refBtn) refBtn.onclick = () => app.refreshAll();
    host.querySelectorAll('[data-gf-err]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-gf-err');
        if (act === 'close') { app.refreshError = null; paint(); return; }
        if (act === 'retry') { app.refreshError = null; app.refreshAll(); return; }
        if (act === 'prompts') {
          app.refreshError = null;
          if (currentHudCtx && typeof currentHudCtx.openPromptInspector === 'function') {
            if (isEmbedded) {
              currentHudCtx.openPromptInspector({
                label: '花之网',
                route: 'fn:open',
                onReturn: () => {
                  if (window.LPFlowerNet && typeof window.LPFlowerNet.jumpTo === 'function') {
                    window.LPFlowerNet.jumpTo('forum');
                  }
                }
              });
            } else {
              currentHudCtx.openPromptInspector({ label: '论坛', route: 'gf:open' });
            }
          } else if (currentHudCtx && typeof currentHudCtx.openSection === 'function') {
            currentHudCtx.openSection('prompts');
          }
        }
      };
    });
    host.querySelectorAll('[data-embed-fold]').forEach((btn) => {
      btn.onclick = () => {
        const k = btn.getAttribute('data-embed-fold');
        if (!app.embedOpen) app.embedOpen = { ann: false, tasks: false, posts: false };
        app.embedOpen[k] = !app.embedOpen[k];
        paint();
      };
    });
    host.querySelectorAll('[data-embed-expand]').forEach((btn) => {
      btn.onclick = () => {
        const side = btn.getAttribute('data-embed-expand');
        app.embedExpand = app.embedExpand === side ? null : side;
        paint();
      };
    });

    const views = window.LPGardenForumViews;
    views.renderModal(host.querySelector('#gf-modal-slot'), app);
    const tb = host.querySelector('#gf-tab-body');
    if (isEmbedded) {
      const annEl = host.querySelector('#gf-ann-body');
      const taskEl = host.querySelector('#gf-task-body');
      if (annEl) views.renderAnnouncements(annEl, app, { embedded: true });
      if (taskEl) views.renderTasks(taskEl, app, { embedded: true });
      if (tb && views.renderPostsLayout) views.renderPostsLayout(tb, app, 'A');
      host.querySelectorAll('[data-gf-ref]').forEach((btn) => {
        btn.onclick = () => app.refreshAll();
      });
    } else {
      if (app.currentTab === 'posts') views.renderPosts(tb, app);
      else if (app.currentTab === 'tasks') views.renderTasks(tb, app);
      else if (app.currentTab === 'fortune') views.renderFortune(tb, app);
      else views.renderAnnouncements(tb, app);
    }
  }

  function syncRegionFromSharedOrClock(hudCtx, sharedPayload) {
    const D = window.LPGardenForumData;
    const region = sharedPayload || (window.LPHudModules && typeof window.LPHudModules.getSharedState === 'function'
      ? window.LPHudModules.getSharedState('worldRegion')
      : null);
    if (region && region.flowerId && D.FLOWERS[region.flowerId]) {
      app.data.currentFlower = region.flowerId;
      app.ipMeta = region;
      return true;
    }
    const loc = hudCtx && hudCtx.snapshot && hudCtx.snapshot.gardenClock && hudCtx.snapshot.gardenClock.location;
    const det = loc ? D.detectFlowerFromLocation(loc) : null;
    if (det && D.FLOWERS[det.flowerId]) {
      app.data.currentFlower = det.flowerId;
      app.ipMeta = det;
      return true;
    }
    return false;
  }

  async function render(bodyEl, hudCtx) {
    embeddedMode = false;
    embeddedHost = null;
    currentBody = bodyEl;
    currentHudCtx = hudCtx;
    isForumOpen = true;
    const cid = sanitizeCid((hudCtx.snapshot && hudCtx.snapshot.chatId) || 'default');
    if (loadedChatId !== cid) {
      loadedChatId = cid;
      app.chatId = cid;
      app.data = createDefaultData();
      app.modal = null;
      try {
        const res = await hudCtx.bridge.request('storage:get', { key: 'garden_forum_' + cid + '_data' });
        if (res && res.value) {
          app.data = Object.assign(createDefaultData(), JSON.parse(res.value));
          if (window.LPGardenForumData && typeof window.LPGardenForumData.normalizeSelectedTags === 'function') {
            app.data.selectedTags = window.LPGardenForumData.normalizeSelectedTags(app.data.selectedTags);
          }
        }
      } catch (_) {}
    }
    if (!isForumOpen || currentBody !== bodyEl) return;
    syncRegionFromSharedOrClock(hudCtx, null);
    paint();
  }

  async function mountEmbedded(containerEl, hudCtx, tabId) {
    if (!containerEl) return;
    embeddedMode = true;
    embeddedHost = containerEl;
    currentBody = containerEl;
    currentHudCtx = hudCtx || currentHudCtx;
    isForumOpen = true;
    if (tabId && ['posts', 'tasks', 'fortune'].includes(tabId)) {
      app.currentTab = tabId;
    } else if (!['posts', 'tasks', 'fortune'].includes(app.currentTab)) {
      app.currentTab = 'posts';
    }
    const cid = sanitizeCid((currentHudCtx && currentHudCtx.snapshot && currentHudCtx.snapshot.chatId) || 'default');
    if (loadedChatId !== cid) {
      loadedChatId = cid;
      app.chatId = cid;
      app.data = createDefaultData();
      app.modal = null;
      if (currentHudCtx && currentHudCtx.bridge) {
        try {
          const res = await currentHudCtx.bridge.request('storage:get', { key: 'garden_forum_' + cid + '_data' });
          if (res && res.value) {
            app.data = Object.assign(createDefaultData(), JSON.parse(res.value));
            if (window.LPGardenForumData && typeof window.LPGardenForumData.normalizeSelectedTags === 'function') {
              app.data.selectedTags = window.LPGardenForumData.normalizeSelectedTags(app.data.selectedTags);
            }
          }
        } catch (_) {}
      }
    }
    if (!isForumOpen || embeddedHost !== containerEl) return;
    syncRegionFromSharedOrClock(currentHudCtx, null);
    paint();
  }

  function unmountEmbedded() {
    embeddedMode = false;
    embeddedHost = null;
    isForumOpen = false;
    flowerMenuOpen = false;
    app.embedExpand = null;
  }

  function getActiveTheme(hudCtx) {
    if (hudCtx) {
      currentHudCtx = hudCtx;
      syncRegionFromSharedOrClock(hudCtx, null);
    }
    const flowers = window.LPGardenForumData.FLOWERS;
    const id = flowers[app.data.currentFlower] ? app.data.currentFlower : 'daisy';
    return { flowerId: id, flower: flowers[id], ipMeta: app.getIpMeta() };
  }

  function getSendEditSettings() {
    const e = app.data.sendEditEnabled || {};
    return { country: Boolean(e.country), tagGuide: Boolean(e.tagGuide), prompt: Boolean(e.prompt) };
  }

  function toggleSendEdit(key, hudCtx) {
    if (hudCtx) currentHudCtx = hudCtx;
    if (!app.data.sendEditEnabled) app.data.sendEditEnabled = { country: false, tagGuide: false, prompt: false };
    const e = app.data.sendEditEnabled;
    if (key === 'all') {
      const nxt = !(e.country && e.tagGuide && e.prompt);
      e.country = nxt; e.tagGuide = nxt; e.prompt = nxt;
    } else if (key === 'country' || key === 'tagGuide' || key === 'prompt') {
      e[key] = !e[key];
    }
    app.save();
    return getSendEditSettings();
  }

  function setFlower(flowerId, hudCtx) {
    const D = window.LPGardenForumData;
    if (!D || !D.FLOWERS[flowerId]) return false;
    if (hudCtx) currentHudCtx = hudCtx;
    flowerMenuOpen = false;
    app.data.currentFlower = flowerId;
    const meta = D.resolveIpMeta(flowerId, null);
    meta.source = 'forum';
    app.ipMeta = meta;
    if (window.LPHudModules && typeof window.LPHudModules.setSharedState === 'function') {
      window.LPHudModules.setSharedState('worldRegion', meta, currentHudCtx);
    }
    app.save();
    if (isForumOpen) paint();
    return true;
  }

  function setShowSamplePosts(on, hudCtx) {
    if (hudCtx) currentHudCtx = hudCtx;
    app.data.showSamplePosts = Boolean(on);
    app.save();
    if (isForumOpen) paint();
    return app.data.showSamplePosts;
  }

  function getShowSamplePosts() {
    return app.isSamplePostsEnabled();
  }

  function onChatChanged() {
    loadedChatId = null;
    app.forumCtx = null;
    app.modal = null;
  }

  window.LPGardenForum = {
    render,
    mountEmbedded,
    unmountEmbedded,
    onChatChanged,
    getActiveTheme,
    getSendEditSettings,
    toggleSendEdit,
    setFlower,
    setShowSamplePosts,
    getShowSamplePosts
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'garden-forum',
      name: '花园论坛',
      routePrefix: 'gf:',
      hideFromHome: true,
      supportsExpand: true,
      getMeta() { return { kicker: 'GHUD / FORUM', title: 'GARDEN FORUM', code: 'GFM-01' }; },
      render(bodyEl, ctx) { return render(bodyEl, ctx); },
      onLeave() {
        isForumOpen = false;
        currentBody = null;
        removePortal();
      },
      onEvent(ev, payload, ctx) {
        if (ev === 'chat-context-changed') { onChatChanged(); return; }
        const liveSec = (ctx && ctx.activeSection) || '';
        if (ev === 'shared-state:worldRegion' && payload && payload.flowerId && window.LPGardenForumData.FLOWERS[payload.flowerId]) {
          app.data.currentFlower = payload.flowerId;
          app.ipMeta = payload;
          if (isForumOpen && ((liveSec.startsWith('gf:') && currentBody) || (embeddedMode && embeddedHost && embeddedHost.isConnected))) {
            paint();
          }
          return;
        }
        if (ev === 'clock-updated' && !(window.LPHudModules && window.LPHudModules.get('world-map'))) {
          const det = payload && payload.location ? window.LPGardenForumData.detectFlowerFromLocation(payload.location) : null;
          if (det) {
            app.data.currentFlower = det.flowerId;
            app.ipMeta = det;
            if (isForumOpen && liveSec.startsWith('gf:') && currentBody) {
              paint();
            }
          }
        }
      },
      destroy() {
        isForumOpen = false;
        currentBody = null;
        removePortal();
      }
    });
  }
})();
