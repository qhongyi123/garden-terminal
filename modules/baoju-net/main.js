(function () {
  'use strict';

  const key = 'baojuNet.v2';
  const legacyKey = 'baojuNet.v1';
  const sections = { home: '普通影厅', hall: '会员制影厅' };
  const channelCategories = {
    home: ['自慰', '偷拍', '执勤'],
    hall: ['巡防官战败', '诱奸', '援交', '定制', '猥亵', '催眠']
  };
  const VIP_PRICE = 1000;

  const art = {
    home: 'M4 5h16v14H4z M10 9l5 3-5 3z',
    hall: 'M3 7l5 4 4-7 4 7 5-4-2 11H5z M6 21h12',
    back: 'M10 5l-7 7 7 7M4 12h17',
    refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
    download: 'M12 3v12m0 0-4-4m4 4 4-4M4 19h16',
    play: 'M6 4l14 8-14 8z',
    danmaku: 'M3 6h18M3 12h12M3 18h15',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z'
  };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + art[k] + '"/></svg>';
  const logo = '<svg class="bj-logo" viewBox="-20 -20 40 40" aria-hidden="true">' +
    Array.from({ length: 12 }, (_, i) => '<path transform="rotate(' + i * 30 + ')" d="M-1-8Q-5-16 2-19L3-10Z" fill="hsl(' + (264 + i * 5) + ' 100% 73%)"/>').join('') +
    '<path fill="white" d="M-4-6 6 0-4 6Z"/></svg>';
  const btn = (action, text, cls = '', label = '', disabled = false) =>
    '<button type="button" data-bj="' + esc(action) + '" class="' + cls + '"' +
    (label ? ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' : '') +
    (disabled ? ' disabled' : '') + '>' + text + '</button>';
  const catsFor = (ch) => channelCategories[ch === 'hall' ? 'hall' : 'home'];

  // 默认示例片单（仅含标题与简介，按新分类分布）
  const examples = [
    ['home', '自慰', '夜班回宿舍忘拉窗帘？雏菊外勤前辈洗完澡后的镜前自慰实录', '刚交完执勤报告回到宿舍，身体还带着未散的燥热。对着穿衣镜解开领扣，第一视角近景收音，记录从克制轻抚到彻底腿软的全过程。'],
    ['home', '偷拍', '蜜露之馆三层包厢门缝实录：两位巡防官换装间隙的私密瞬间', '隐蔽机位偶然拍下的更衣与换装间隙，略微晃动的镜头里夹杂着走廊脚步声与压低的笑语，毫无防备的松弛反差感拉满。'],
    ['home', '执勤', '暴雨夜西闸岗亭值守：制服湿透后在值班室里按捺不住的暗涌', '突降暴雨困在狭小岗亭，紧身执勤服被雨水浸透紧贴身体。对讲机滋滋作响的间隙里，理智在庄重制服与滚烫体温之间一点点失守。'],
    ['hall', '巡防官战败', '【战败实录】外环废墟以太耗尽：精英巡防官落入欲魔巢穴的失守全记录', '孤身清剿遗留区却误入埋伏，装备损毁、力量见底后被黏腻触手步步缠紧。从咬牙硬撑到防线彻底崩塌的战损制服特写实录。'],
    ['hall', '诱奸', '深夜补习变调：借核对巡防报告为由被前辈步步设局灌醉后的沦陷', '以为只是寻常的夜间复盘，却在微醺的酒意与温柔话术中逐渐失去警惕。半推半就的心理拉扯与越界瞬间的近距离记录。'],
    ['hall', '援交', '玫瑰区高阶会所私约：用稀缺以太配额换来的整夜专属陪伴实拍', '明码标价的私下交易，从礼貌疏离的职业假面到镜头前逐渐动摇的真实喘息，记录这场各取所需的秘密约拍。'],
    ['hall', '定制', '【匿名金主定制】按纸条脚本逐条执行：破损制服跪姿点名互动片', '严格遵循委托人写下的台词、服装与机位要求拍摄，全程直视镜头回应指定称呼，服从张力与特写细节拉满。'],
    ['hall', '猥亵', '末班环线拥挤车厢：被紧贴在门边却不敢出声的十二分钟暗中侵犯', '车厢晃动、人声嘈杂，四周随时可能转过头来的乘客目光让空气绷紧到极致，压抑在喉咙里的细碎喘息与颤抖一览无余。'],
    ['hall', '催眠', '怀表滴答与常识改写：冷面教官被植入开关后的眼神失焦与听令服从', '随着轻缓节拍与低声指令落定，平日一丝不苟的教官眼神骤然迷离。打响指瞬间在清醒羞耻与本能顺从之间反复切换。']
  ].map(([channel, category, title, summary], i) => ({
    id: 'bj-sample-' + i,
    channel,
    category,
    title,
    summary
  }));

  function normalizeDownload(dl) {
    if (!dl || typeof dl !== 'object') return null;
    if (Array.isArray(dl.segments) && dl.segments.length) return dl;
    if (typeof dl.script === 'string' && dl.script.trim() && window.LPBaojuPrompts) {
      const segs = window.LPBaojuPrompts.parseDownloadSegments(dl.script);
      if (segs.length) return Object.assign({}, dl, { segments: segs });
    }
    return null;
  }

  function mount(root, ctx) {
    const vars = ctx.globals;
    const raw = (vars && (vars.get(key) || vars.get(legacyKey))) || {};
    const data = {
      vipUnlocked: Boolean(raw.vipUnlocked),
      catalog: (raw.catalog && typeof raw.catalog === 'object') ? {
        home: Array.isArray(raw.catalog.home) ? raw.catalog.home : null,
        hall: Array.isArray(raw.catalog.hall) ? raw.catalog.hall : null
      } : { home: null, hall: null },
      downloads: (raw.downloads && typeof raw.downloads === 'object') ? raw.downloads : {},
      settings: Object.assign({ videoCount: 6, wordMin: 2000, wordMax: 3000 }, raw.settings || {})
    };
    data.settings.videoCount = Math.max(1, Math.min(15, Math.round(Number(data.settings.videoCount) || 6)));
    data.settings.wordMin = Math.max(500, Math.min(8000, Math.round(Number(data.settings.wordMin) || 2000)));
    data.settings.wordMax = Math.max(data.settings.wordMin + 200, Math.min(10000, Math.round(Number(data.settings.wordMax) || 3000)));

    let gardenCoins = Number(ctx.snapshot?.mvuStatus?.economy?.花园币 ?? 3000);
    if (!Number.isFinite(gardenCoins)) gardenCoins = 3000;

    let tab = 'home';
    let category = '全部';
    let view = null; // null | { page: 'reader', id: string }
    let activeSegIdx = 0;
    let danmakuOn = true;
    let settingsOpen = false;
    let listScroll = 0;
    let busyAction = '';
    let noticeTimer = null;

    const channelCatalog = (ch) => (Array.isArray(data.catalog[ch]) && data.catalog[ch].length)
      ? data.catalog[ch]
      : examples.filter((v) => v.channel === ch);
    const findVideo = (id) => channelCatalog('home').concat(channelCatalog('hall')).find((v) => v.id === id)
      || examples.find((v) => v.id === id);

    root.__bjSyncCoins = (ec) => {
      if (ec && ec.花园币 != null && Number.isFinite(Number(ec.花园币))) {
        gardenCoins = Number(ec.花园币);
        const w = root.querySelector('.bj-wallet');
        if (w) w.textContent = '💰 ' + gardenCoins + ' 花园币';
      }
    };

    function notify(message) {
      const box = root.querySelector('.bj-notice');
      if (!box || !root.isConnected) return;
      box.textContent = message;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { box.textContent = ''; }, 2800);
    }

    async function persist(message) {
      const saved = await vars?.set(key, data).catch(() => false);
      if (root.isConnected && root.isSameNode(portalEl?.querySelector('.bj-win')) && ctx.globals === vars && vars === hudCtxRef?.globals) {
        if (message) notify(saved ? message : '当前更改未写入存档');
      }
    }

    async function fetchWorldBook(isHall) {
      const mode = isHall ? 'baoju-vip' : 'baoju-normal';
      try {
        const f = await ctx.bridge?.request?.('host:getForumContext', { mode });
        return { worldBook: (f && f.worldBook) || '', baojuGuide: (f && f.baojuGuide) || '' };
      } catch (_) {
        return { worldBook: '', baojuGuide: '' };
      }
    }

    async function unlockVip() {
      if (busyAction || data.vipUnlocked) return;
      busyAction = 'vip';
      draw();
      try {
        const res = await ctx.bridge?.request?.('mvu:adjustEconomy', {
          deltaGardenCoins: -VIP_PRICE,
          requireSufficient: true,
          reason: '爆菊网开通会员制影厅'
        });
        if (!res || res.ok === false) {
          const errMsg = (res && res.error) || ('花园币不足，需要 ' + VIP_PRICE + ' 花园币');
          notify(errMsg);
          ctx.showToast?.('爆菊网 // ' + errMsg);
          return;
        }
        if (res.economy && res.economy.花园币 != null) gardenCoins = Number(res.economy.花园币);
        data.vipUnlocked = true;
        await persist('👑 会员制影厅已永久解锁！');
        ctx.showToast?.('爆菊网 // 已支付 ' + VIP_PRICE + ' 花园币，永久解锁「会员制影厅」');
      } catch (err) {
        const msg = (err && err.message) || '支付失败';
        notify(msg);
        ctx.showToast?.('爆菊网 // 会员解锁失败：' + msg);
      } finally {
        busyAction = '';
        draw();
      }
    }

    async function refreshCatalog(ch) {
      if (busyAction) return;
      const P = window.LPBaojuPrompts;
      if (!P) { notify('提示词模块未加载'); return; }
      busyAction = 'refresh-' + ch;
      draw();
      try {
        const isHall = ch === 'hall';
        const wbCtx = await fetchWorldBook(isHall);
        const cats = catsFor(ch);
        const req = P.buildRefreshCatalogPrompt({
          channel: ch,
          category,
          categories: cats,
          videoCount: data.settings.videoCount,
          worldBook: wbCtx.worldBook,
          baojuGuide: wbCtx.baojuGuide
        });
        const res = await ctx.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const parsed = P.parseJsonSafe(res && res.text);
        const arr = Array.isArray(parsed?.videos) ? parsed.videos : (Array.isArray(parsed) ? parsed : []);
        if (!arr.length) throw new Error('未解析出有效片单，请重试');
        const ts = Date.now().toString(36);
        const assignedCat = (category && category !== '全部' && cats.includes(category)) ? category : '';
        data.catalog[ch] = arr.slice(0, Math.max(data.settings.videoCount, 12)).map((it, idx) => ({
          id: ch + '-' + ts + '-' + idx,
          channel: ch,
          category: assignedCat || (cats.includes(it?.category) ? it.category : ''),
          title: String(it?.title || '未命名影片').trim().slice(0, 100),
          summary: String(it?.summary || '').trim().slice(0, 600)
        }));
        await persist('已刷新 ' + data.catalog[ch].length + ' 部影片');
        ctx.showToast?.('爆菊网 // 已为「' + sections[ch] + '」刷新 ' + data.catalog[ch].length + ' 部影片');
      } catch (err) {
        const msg = (err && err.message) || '刷新影片失败';
        notify(msg);
        ctx.showToast?.('爆菊网 // 刷新影片失败：' + msg);
      } finally {
        busyAction = '';
        draw();
      }
    }

    async function downloadAndWatch(vid, forceRegen) {
      const v = findVideo(vid);
      if (!v || busyAction) return;
      const cached = normalizeDownload(data.downloads[vid]);
      if (cached && !forceRegen) {
        data.downloads[vid] = cached;
        openReader(vid);
        return;
      }
      const P = window.LPBaojuPrompts;
      if (!P) { notify('提示词模块未加载'); return; }
      busyAction = 'dl-' + vid;
      draw(root.querySelector('.bj-main')?.scrollTop || 0);
      try {
        const wbCtx = await fetchWorldBook(v.channel === 'hall');
        const req = P.buildDownloadVideoPrompt({
          video: v,
          wordMin: data.settings.wordMin,
          wordMax: data.settings.wordMax,
          worldBook: wbCtx.worldBook,
          baojuGuide: wbCtx.baojuGuide
        });
        const res = await ctx.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const segs = P.parseDownloadSegments(res && res.text);
        if (!segs.length) throw new Error('未能解析出完整影片正文，请重试');
        data.downloads[vid] = {
          segments: segs,
          downloadedAt: Date.now()
        };
        await persist('下载完成，进入观影阅读器');
        ctx.showToast?.('爆菊网 // 下载完成：「' + v.title.slice(0, 24) + '」');
        openReader(vid);
      } catch (err) {
        const msg = (err && err.message) || '下载失败';
        notify(msg);
        ctx.showToast?.('爆菊网 // 下载失败：' + msg);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
      } finally {
        busyAction = '';
        draw(view?.page === 'reader' ? 0 : (root.querySelector('.bj-main')?.scrollTop || 0));
      }
    }

    function openReader(vid) {
      if (!view) listScroll = root.querySelector('.bj-main')?.scrollTop || 0;
      view = { page: 'reader', id: vid };
      activeSegIdx = 0;
      root.onchange = (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'bj-cfg-count') {
        const n = Math.max(1, Math.min(15, Math.round(Number(t.value) || 6)));
        data.settings.videoCount = n;
        t.value = String(n);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('已设为每次刷新 ' + n + ' 部影片');
      } else if (t.id === 'bj-cfg-wmin' || t.id === 'bj-cfg-wmax') {
        const minIn = root.querySelector('#bj-cfg-wmin');
        const maxIn = root.querySelector('#bj-cfg-wmax');
        const lo = Math.max(500, Math.min(8000, Math.round(Number(minIn?.value) || 2000)));
        const hi = Math.max(lo + 200, Math.min(10000, Math.round(Number(maxIn?.value) || 3000)));
        data.settings.wordMin = lo;
        data.settings.wordMax = hi;
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('正片字数已设为 ' + lo + '~' + hi + ' 字');
      }
    };

    draw(0);
    }

    function renderDanmakuTracks(seg) {
      const list = (seg && Array.isArray(seg.danmaku) && seg.danmaku.length)
        ? seg.danmaku
        : ['前方高能预警', '这个镜头细节绝了', '进度条撑住啊', '弹幕护体'];
      const lanes = [[], [], []];
      list.forEach((txt, i) => lanes[i % 3].push(txt));
      return lanes.map((lane, li) => {
        if (!lane.length) return '';
        const dur = 14 + li * 3;
        const items = lane.concat(lane).map((txt) => '<span class="bj-dm-pill">' + esc(txt) + '</span>').join('');
        return '<div class="bj-dm-lane" style="--dm-dur:' + dur + 's"><div class="bj-dm-track">' + items + '</div></div>';
      }).join('');
    }

    function renderVipGate() {
      const enough = gardenCoins >= VIP_PRICE;
      return '<section class="bj-vip-gate">' +
        '<div class="bj-kicker">' + icon('hall') + 'VIP ACCESS REQUIRED</div>' +
        '<h2>👑 会员制影厅 · 永久通行证</h2>' +
        '<p>解锁后即可进入「会员制影厅」，浏览并按需下载 6 大高阶专属分类影片，支持刷新片单与带时间点弹幕的完整观影阅读器。</p>' +
        '<div class="bj-vip-cats">' + channelCategories.hall.map((c) => '<span>' + esc(c) + '</span>').join('') + '</div>' +
        '<div class="bj-vip-foot">' +
          '<div><strong>一次性解锁费用：' + VIP_PRICE + ' 花园币</strong><br><small>当前余额：' + gardenCoins + ' 花园币' +
            (enough ? '（余额充足，支付后当前存档永久生效）' : '（还差 ' + (VIP_PRICE - gardenCoins) + ' 花园币）') + '</small></div>' +
          btn('unlock-vip', busyAction === 'vip' ? '支付处理中…' : '👑 支付 ' + VIP_PRICE + ' 花园币立即解锁', 'bj-primary', '', busyAction === 'vip') +
        '</div></section>';
    }

    function renderChannel() {
      if (tab === 'hall' && !data.vipUnlocked) return renderVipGate();
      const cats = catsFor(tab);
      const list = channelCatalog(tab).filter((v) => category === '全部' || !v.category || v.category === category);
      const refreshing = busyAction === 'refresh-' + tab;

      const catChips = ['全部', ...cats].map((c) =>
        btn('cat:' + c, esc(c), 'bj-cat-chip' + (category === c ? ' is-on' : ''), '', Boolean(busyAction))
      ).join('');

      const cards = list.length ? list.map((v) => {
        const dl = normalizeDownload(data.downloads[v.id]);
        const isDlBusy = busyAction === 'dl-' + v.id;
        return '<article class="bj-v-card">' +
          '<div class="bj-v-head">' +
            '<h3>' + esc(v.title) + '</h3>' +
            '<div class="bj-v-badges">' +
              (v.category ? '<span class="bj-v-cat">' + esc(v.category) + '</span>' : '') +
              (dl ? '<span class="bj-dl-badge">已下载</span>' : '') +
            '</div>' +
          '</div>' +
          '<p class="bj-v-summary">' + esc(v.summary || '暂无简介') + '</p>' +
          '<footer class="bj-v-foot">' +
            btn('watch:' + v.id,
              isDlBusy ? '⏳ 正在下载并生成正片…' : (dl ? (icon('play') + '<span>直接观看</span>') : (icon('download') + '<span>下载并观看</span>')),
              'bj-primary bj-watch-btn',
              '',
              Boolean(busyAction)
            ) +
          '</footer>' +
        '</article>';
      }).join('') : '<div class="bj-empty">当前分类下暂无影片，点击「刷新影片」拉取最新片单。</div>';

      const settingsPanel = settingsOpen ? (
        '<section class="bj-gen-cfg" aria-label="生成设置">' +
          '<div class="bj-cfg-row">' +
            '<label><span>每次刷新影片数</span>' +
              '<div class="bj-cfg-ctrl">' +
                [4, 6, 8, 10].map((n) => btn('set-cnt:' + n, n + ' 部', 'bj-cfg-chip' + (data.settings.videoCount === n ? ' is-on' : ''))).join('') +
                '<input type="number" class="bj-cfg-num" id="bj-cfg-count" min="1" max="15" value="' + data.settings.videoCount + '" aria-label="自定义影片数量">' +
              '</div>' +
            '</label>' +
          '</div>' +
          '<div class="bj-cfg-row">' +
            '<label><span>正片总字数范围</span>' +
              '<div class="bj-cfg-ctrl">' +
                [[1200, 2000, '短篇 1200~2000'], [2000, 3000, '默认 2000~3000'], [3000, 4500, '长篇 3000~4500']].map(([lo, hi, lbl]) =>
                  btn('set-words:' + lo + '-' + hi, lbl, 'bj-cfg-chip' + (data.settings.wordMin === lo && data.settings.wordMax === hi ? ' is-on' : ''))
                ).join('') +
                '<span class="bj-cfg-range"><input type="number" class="bj-cfg-num" id="bj-cfg-wmin" min="500" max="8000" step="100" value="' + data.settings.wordMin + '" aria-label="最小字数"> ~ <input type="number" class="bj-cfg-num" id="bj-cfg-wmax" min="700" max="10000" step="100" value="' + data.settings.wordMax + '" aria-label="最大字数"> 字</span>' +
              '</div>' +
            '</label>' +
          '</div>' +
        '</section>'
      ) : '';

      return '<section class="bj-channel">' +
        '<div class="bj-channel-bar">' +
          '<div class="bj-cat-chips" role="group" aria-label="影厅分类">' + catChips + '</div>' +
          '<div class="bj-bar-acts">' +
            btn('refresh-cat', refreshing ? '⏳ 刷新中…' : (icon('refresh') + '<span>刷新影片</span>'), 'bj-refresh-btn', '刷新片单', Boolean(busyAction)) +
            btn('toggle-cfg', icon('gear'), 'bj-gear-btn' + (settingsOpen ? ' is-on' : ''), '生成数量与字数设置', Boolean(busyAction)) +
          '</div>' +
        '</div>' +
        settingsPanel +
        '<div class="bj-v-grid">' + cards + '</div>' +
      '</section>';
    }

    function renderReader(v) {
      const dl = v && normalizeDownload(data.downloads[v.id]);
      if (!v || !dl) {
        return '<div class="bj-reader-top">' + btn('back', icon('back') + '返回片单', 'bj-back') + '</div>' +
          '<div class="bj-empty">影片尚未下载，请返回片单点击「下载并观看」。</div>';
      }
      const segs = dl.segments;
      if (activeSegIdx < 0 || activeSegIdx >= segs.length) activeSegIdx = 0;
      const curSeg = segs[activeSegIdx];
      const dlBusy = busyAction === 'dl-' + v.id;

      const timelineHtml = segs.map((s, idx) =>
        btn('seg:' + idx, '<b>' + esc(s.time) + '</b><span>' + esc(s.label) + '</span>', 'bj-tl-btn' + (idx === activeSegIdx ? ' is-on' : ''))
      ).join('');

      const bodyHtml = segs.map((s, idx) =>
        '<section class="bj-seg' + (idx === activeSegIdx ? ' is-active' : '') + '" data-seg-idx="' + idx + '">' +
          '<header class="bj-seg-hd"><span class="bj-seg-time">' + esc(s.time) + '</span><strong>' + esc(s.label) + '</strong></header>' +
          '<div class="bj-seg-text">' + esc(s.text) + '</div>' +
        '</section>'
      ).join('');

      return '<div class="bj-reader">' +
        '<div class="bj-reader-bar">' +
          btn('back', icon('back') + '<span>返回</span>', 'bj-back') +
          '<div class="bj-reader-title"><strong>' + esc(v.title) + '</strong><small>' + esc(sections[v.channel] + (v.category ? ' · ' + v.category : '')) + '</small></div>' +
          '<div class="bj-reader-acts">' +
            btn('toggle-dm', icon('danmaku') + '<span>' + (danmakuOn ? '弹幕：开' : '弹幕：关') + '</span>', 'bj-soft' + (danmakuOn ? ' is-dm-on' : '')) +
            btn('redownload:' + v.id, dlBusy ? '⏳ 重下中…' : '🔄 重新下载', 'bj-soft', '', Boolean(busyAction)) +
            btn('copy-dl:' + v.id, '📋 复制全文', 'bj-soft') +
          '</div>' +
        '</div>' +
        (danmakuOn
          ? '<div class="bj-dm-stage" aria-label="当前时间点滚动弹幕">' +
              '<div class="bj-dm-meta">当前时间点：<b>' + esc(curSeg.time + ' · ' + curSeg.label) + '</b></div>' +
              '<div class="bj-dm-viewport" id="bj-dm-viewport">' + renderDanmakuTracks(curSeg) + '</div>' +
            '</div>'
          : '') +
        '<div class="bj-timeline" role="tablist" aria-label="时间点目录">' + timelineHtml + '</div>' +
        '<div class="bj-reader-scroll" id="bj-reader-scroll">' + bodyHtml + '</div>' +
      '</div>';
    }

    function syncActiveSegmentUI(idx, dl) {
      if (!dl || !Array.isArray(dl.segments) || idx === activeSegIdx) return;
      if (idx < 0 || idx >= dl.segments.length) return;
      activeSegIdx = idx;
      const seg = dl.segments[idx];
      root.querySelectorAll('.bj-tl-btn').forEach((b, i) => b.classList.toggle('is-on', i === idx));
      root.querySelectorAll('.bj-seg').forEach((el, i) => el.classList.toggle('is-active', i === idx));
      const meta = root.querySelector('.bj-dm-meta b');
      if (meta) meta.textContent = seg.time + ' · ' + seg.label;
      const vp = root.querySelector('#bj-dm-viewport');
      if (vp) vp.innerHTML = renderDanmakuTracks(seg);
    }

    function bindReaderScroll() {
      if (view?.page !== 'reader') return;
      const v = findVideo(view.id);
      const dl = v && normalizeDownload(data.downloads[v.id]);
      const scroller = root.querySelector('#bj-reader-scroll');
      if (!scroller || !dl) return;
      let ticking = false;
      scroller.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          const topRef = scroller.getBoundingClientRect().top + 48;
          const nodes = scroller.querySelectorAll('.bj-seg');
          let best = 0;
          for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].getBoundingClientRect().top <= topRef) best = i;
          }
          syncActiveSegmentUI(best, dl);
        });
      }, { passive: true });
    }

    function draw(y = 0) {
      const topHtml = '<header class="bj-top">' +
        '<div class="bj-brand">' + logo + '<b>BAOJU<span>.NET</span></b></div>' +
        '<span class="bj-wallet" title="当前花园币余额">💰 ' + gardenCoins + ' 花园币</span>' +
        btn('exit', icon('back') + '<span>返回主界面</span>', 'bj-exit', '返回主界面') +
      '</header>';
      const navHtml = '<nav class="bj-nav" aria-label="爆菊网影厅">' +
        Object.entries(sections).map(([id, label]) =>
          btn('tab:' + id, icon(id) + '<span>' + label + '</span>', tab === id ? 'is-on' : '')
        ).join('') +
      '</nav>';
      const mainCls = view?.page === 'reader' ? 'bj-main is-reader' : 'bj-main';
      const content = view?.page === 'reader' ? renderReader(findVideo(view.id)) : renderChannel();
      root.dataset.tab = tab;
      root.innerHTML = topHtml + navHtml + '<main class="' + mainCls + '">' + content + '</main><div class="bj-notice" role="status"></div>';
      const mainEl = root.querySelector('.bj-main');
      if (mainEl && view?.page !== 'reader') mainEl.scrollTop = y;
      bindReaderScroll();
    }

    root.onclick = (e) => {
      const button = e.target.closest('button[data-bj]');
      if (!button || button.disabled) return;
      const rawAct = button.dataset.bj;
      const colonIdx = rawAct.indexOf(':');
      const action = colonIdx >= 0 ? rawAct.slice(0, colonIdx) : rawAct;
      const arg = colonIdx >= 0 ? rawAct.slice(colonIdx + 1) : '';

      switch (action) {
        case 'exit': closeBack(); return;
        case 'tab':
          tab = arg === 'hall' ? 'hall' : 'home';
          category = '全部';
          view = null;
          root.onchange = (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'bj-cfg-count') {
        const n = Math.max(1, Math.min(15, Math.round(Number(t.value) || 6)));
        data.settings.videoCount = n;
        t.value = String(n);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('已设为每次刷新 ' + n + ' 部影片');
      } else if (t.id === 'bj-cfg-wmin' || t.id === 'bj-cfg-wmax') {
        const minIn = root.querySelector('#bj-cfg-wmin');
        const maxIn = root.querySelector('#bj-cfg-wmax');
        const lo = Math.max(500, Math.min(8000, Math.round(Number(minIn?.value) || 2000)));
        const hi = Math.max(lo + 200, Math.min(10000, Math.round(Number(maxIn?.value) || 3000)));
        data.settings.wordMin = lo;
        data.settings.wordMax = hi;
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('正片字数已设为 ' + lo + '~' + hi + ' 字');
      }
    };

    draw(0);
          return;
        case 'cat':
          category = arg || '全部';
          root.onchange = (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'bj-cfg-count') {
        const n = Math.max(1, Math.min(15, Math.round(Number(t.value) || 6)));
        data.settings.videoCount = n;
        t.value = String(n);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('已设为每次刷新 ' + n + ' 部影片');
      } else if (t.id === 'bj-cfg-wmin' || t.id === 'bj-cfg-wmax') {
        const minIn = root.querySelector('#bj-cfg-wmin');
        const maxIn = root.querySelector('#bj-cfg-wmax');
        const lo = Math.max(500, Math.min(8000, Math.round(Number(minIn?.value) || 2000)));
        const hi = Math.max(lo + 200, Math.min(10000, Math.round(Number(maxIn?.value) || 3000)));
        data.settings.wordMin = lo;
        data.settings.wordMax = hi;
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('正片字数已设为 ' + lo + '~' + hi + ' 字');
      }
    };

    draw(0);
          return;
        case 'back':
          view = null;
          draw(listScroll);
          return;
        case 'unlock-vip':
          unlockVip();
          return;
        case 'toggle-cfg':
          settingsOpen = !settingsOpen;
          draw(root.querySelector('.bj-main')?.scrollTop || 0);
          return;
        case 'set-cnt': {
          const n = Math.max(1, Math.min(15, Math.round(Number(arg) || 6)));
          data.settings.videoCount = n;
          draw(root.querySelector('.bj-main')?.scrollTop || 0);
          persist('已设为每次刷新 ' + n + ' 部影片');
          return;
        }
        case 'set-words': {
          const [lo, hi] = String(arg || '').split('-').map(Number);
          if (Number.isFinite(lo) && Number.isFinite(hi)) {
            data.settings.wordMin = Math.max(500, Math.min(8000, Math.round(lo)));
            data.settings.wordMax = Math.max(data.settings.wordMin + 200, Math.min(10000, Math.round(hi)));
            draw(root.querySelector('.bj-main')?.scrollTop || 0);
            persist('正片字数已设为 ' + data.settings.wordMin + '~' + data.settings.wordMax + ' 字');
          }
          return;
        }
        case 'refresh-cat':
          refreshCatalog(tab === 'hall' ? 'hall' : 'home');
          return;
        case 'watch':
          downloadAndWatch(arg, false);
          return;
        case 'redownload':
          downloadAndWatch(arg, true);
          return;
        case 'toggle-dm':
          danmakuOn = !danmakuOn;
          root.onchange = (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'bj-cfg-count') {
        const n = Math.max(1, Math.min(15, Math.round(Number(t.value) || 6)));
        data.settings.videoCount = n;
        t.value = String(n);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('已设为每次刷新 ' + n + ' 部影片');
      } else if (t.id === 'bj-cfg-wmin' || t.id === 'bj-cfg-wmax') {
        const minIn = root.querySelector('#bj-cfg-wmin');
        const maxIn = root.querySelector('#bj-cfg-wmax');
        const lo = Math.max(500, Math.min(8000, Math.round(Number(minIn?.value) || 2000)));
        const hi = Math.max(lo + 200, Math.min(10000, Math.round(Number(maxIn?.value) || 3000)));
        data.settings.wordMin = lo;
        data.settings.wordMax = hi;
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('正片字数已设为 ' + lo + '~' + hi + ' 字');
      }
    };

    draw(0);
          return;
        case 'seg': {
          const idx = Number(arg);
          const v = view && findVideo(view.id);
          const dl = v && normalizeDownload(data.downloads[v.id]);
          if (dl && Number.isInteger(idx) && idx >= 0 && idx < dl.segments.length) {
            syncActiveSegmentUI(idx, dl);
            const target = root.querySelector('.bj-seg[data-seg-idx="' + idx + '"]');
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        case 'copy-dl': {
          const dl = normalizeDownload(data.downloads[arg]);
          if (dl && navigator.clipboard?.writeText) {
            const fullText = dl.segments.map((s) => '[' + s.time + ' ' + s.label + ']\n' + s.text).join('\n\n');
            navigator.clipboard.writeText(fullText).then(() => notify('已复制完整正片'), () => notify('复制失败，请手动框选'));
          } else {
            notify('请手动框选正文复制');
          }
          return;
        }
        default: return;
      }
    };

    root.onchange = (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      if (t.id === 'bj-cfg-count') {
        const n = Math.max(1, Math.min(15, Math.round(Number(t.value) || 6)));
        data.settings.videoCount = n;
        t.value = String(n);
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('已设为每次刷新 ' + n + ' 部影片');
      } else if (t.id === 'bj-cfg-wmin' || t.id === 'bj-cfg-wmax') {
        const minIn = root.querySelector('#bj-cfg-wmin');
        const maxIn = root.querySelector('#bj-cfg-wmax');
        const lo = Math.max(500, Math.min(8000, Math.round(Number(minIn?.value) || 2000)));
        const hi = Math.max(lo + 200, Math.min(10000, Math.round(Number(maxIn?.value) || 3000)));
        data.settings.wordMin = lo;
        data.settings.wordMax = hi;
        draw(root.querySelector('.bj-main')?.scrollTop || 0);
        persist('正片字数已设为 ' + lo + '~' + hi + ' 字');
      }
    };

    draw(0);
  }

  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null;
  const syncOrient = () => {
    const root = portalEl?.querySelector('.bj-win');
    if (root) root.dataset.orientation = window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
  };
  const setFocus = (on) => document.getElementById('ef-stage')?.classList.toggle('is-app-focus', on);
  function teardown() {
    if (!portalEl) return;
    clearTimeout(enterTimer);
    clearTimeout(closeTimer);
    enterTimer = closeTimer = null;
    setFocus(false);
    window.removeEventListener('resize', syncOrient);
    window.removeEventListener('orientationchange', syncOrient);
    portalEl.remove();
    portalEl = hudCtxRef = null;
  }
  function closeBack() {
    if (closeTimer || !portalEl) return;
    portalEl.classList.remove('is-entering');
    portalEl.classList.add('is-closing');
    closeTimer = setTimeout(() => {
      if (hudCtxRef?.openSection) hudCtxRef.openSection('home');
      else teardown();
    }, 280);
  }
  function render(_body, ctx) {
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    hudCtxRef = ctx;
    portalEl = document.createElement('div');
    portalEl.id = 'bj-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML = '<div class="ef-stub-bg" aria-hidden="true"></div><div class="ef-stub-win bj-win"></div>';
    syncOrient();
    mount(portalEl.querySelector('.bj-win'), ctx);
    portalEl.addEventListener('click', (e) => {
      if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack();
    });
    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => portalEl?.classList.remove('is-entering'), 460);
    window.addEventListener('resize', syncOrient, { passive: true });
    window.addEventListener('orientationchange', syncOrient, { passive: true });
  }

  window.LPHudModules?.register({
    id: 'baoju-net',
    name: '爆菊网',
    routePrefix: 'bj:',
    wheel: { id: 'bj:open', name: '爆菊网\nBaojuNet', icon: 'forum', order: 70 },
    getMeta() { return { kicker: 'GHUD / BAOJU', title: '爆菊网', code: 'BJN-01' }; },
    onEvent(event, _payload, ctx) {
      if (!portalEl) return;
      const root = portalEl.querySelector('.bj-win');
      if (event === 'mvu-updated' && _payload && _payload.economy) {
        if (typeof root.__bjSyncCoins === 'function') root.__bjSyncCoins(_payload.economy);
        return;
      }
      if (event === 'chat-context-changed') {
        root.replaceChildren();
        root.onclick = null;
        hudCtxRef = { ...hudCtxRef, globals: null };
      } else if (event === 'snapshot-updated' && ctx.globals && ctx.globals !== hudCtxRef.globals) {
        hudCtxRef = { ...ctx, openSection: hudCtxRef.openSection };
        mount(root, hudCtxRef);
      }
    },
    render,
    onLeave: teardown,
    destroy: teardown
  });
})();
