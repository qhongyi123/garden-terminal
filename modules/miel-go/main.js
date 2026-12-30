(function () {
  'use strict';
  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' }
  ];
  let portalEl = null, hudCtxRef = null, activeInstance = null, enterTimer = null, closeTimer = null;
  const orient = () => (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  const syncOrient = () => { const w = portalEl && portalEl.querySelector('.ef-stub-win'); if (w) w.setAttribute('data-orientation', orient()); };
  const setFocus = (on) => { const s = typeof document !== 'undefined' && document.getElementById('ef-stage'); if (s && s.classList) s.classList.toggle('is-app-focus', Boolean(on)); };
  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    activeInstance = null;
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) { window.removeEventListener('resize', syncOrient); window.removeEventListener('orientationchange', syncOrient); }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }
  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering'); portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => { closeTimer = null; if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home'); else teardown(); }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
  }
  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    portalEl = document.createElement('div');
    portalEl.id = 'mg-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' + METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') + '</div>' +
      '<div class="ef-stub-win mg-win" data-orientation="' + orient() + '"></div>';
    mount(portalEl.querySelector('.mg-win'), ctx);
    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });

    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('resize', syncOrient, { passive: true }); window.addEventListener('orientationchange', syncOrient, { passive: true }); }
  }

  const STORAGE_KEY = 'mielGo.preview.v1';
  const pad2 = n => String(n).padStart(2, '0');
  function parseWorldDate(str, isNow) {
    const m = String(str || '').trim().match(/(\d{3,4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})(?:[^\d]+(\d{1,2})\s*[:：时点]\s*(\d{1,2}))?/);
    if (!m) return null;
    const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
    const hour = m[4] !== undefined ? Number(m[4]) : (isNow ? 12 : 23);
    const minute = m[5] !== undefined ? Number(m[5]) : (isNow ? 0 : 59);
    const utcMs = Date.UTC(year, month - 1, day, hour, minute);
    const dayNum = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    return { year, month, day, hour, minute, utcMs, dayNum };
  }
  function formatWorldDate(utcMs) {
    const d = new Date(utcMs);
    return d.getUTCFullYear() + '/' + pad2(d.getUTCMonth() + 1) + '/' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  }
  const DEFAULT_COURIER_INFO = '蜜露速递外卖员';
  function formatDeliveryAddress(addrText, addrParts) {
    const raw = String(addrText || '').trim();
    if (!raw) return '{{user}}指定的位置';
    const hasLevel3 = Boolean((addrParts && String(addrParts.level3 || '').trim()) || raw.split('·').length >= 3);
    return hasLevel3 ? raw : (raw + ' · {{user}}指定的位置');
  }
  function extractOrderHM(worldDateStr) {
    const p = parseWorldDate(worldDateStr, true);
    if (!p) return '';
    const d = new Date(p.utcMs);
    return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  }
  function mergeOrderLines(baseLines, addLines) {
    const map = new Map();
    const order = [];
    const pushLine = (l) => {
      if (!l || !l.name) return;
      const key = String(l.id || l.name);
      const qty = Math.max(1, Number(l.qty) || 1);
      if (map.has(key)) {
        map.get(key).qty += qty;
      } else {
        const entry = { id: l.id || l.name, name: l.name, qty };
        map.set(key, entry);
        order.push(entry);
      }
    };
    (Array.isArray(baseLines) ? baseLines : []).forEach(pushLine);
    (Array.isArray(addLines) ? addLines : []).forEach(pushLine);
    return order;
  }
  function buildDeliverySummary(opts) {
    const lines = Array.isArray(opts.lines) ? opts.lines : [];
    const itemsText = lines.map((l) => l.name + ' × ' + l.qty).join('、');
    const timePart = opts.orderHM ? ((opts.crossDay ? '于当日深夜' : '于当日') + opts.orderHM) : '';
    const notePart = opts.note ? ('，备注：' + opts.note) : '';
    return '{{user}}' + timePart + '在终端上使用APP蜜露速递订购了' + itemsText + '（共' + opts.total + '花园币，已完成扣费' + notePart + '），外卖将送至【' + opts.displayAddr + '】';
  }
  function randomDeliveryMinutes() {
    return 20 + Math.floor(Math.random() * 21);
  }
  function addMinutesToWorldDate(worldDateStr, addMin) {
    const p = parseWorldDate(worldDateStr, true);
    if (!p) return '';
    return formatWorldDate(p.utcMs + addMin * 60000);
  }
  function resolveRelativeSlot(worldDateStr, slotText) {
    const raw = String(slotText || '').trim();
    if (!raw) return '稍后';
    if (parseWorldDate(raw, false)) return raw;
    const now = parseWorldDate(worldDateStr, true);
    if (!now) return raw;
    const tm = raw.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
    const hh = tm ? Number(tm[1]) : 19;
    const mm = tm ? Number(tm[2]) : 0;
    let offsetDays = 0;
    if (/后天|后日/.test(raw)) offsetDays = 2;
    else if (/明天|明日|明晚|次日/.test(raw)) offsetDays = 1;
    else if (/周末/.test(raw)) {
      const dow = new Date(Date.UTC(now.year, now.month - 1, now.day)).getUTCDay();
      offsetDays = dow === 6 ? 0 : (6 - dow);
    } else if (/今晚|今日|今天/.test(raw)) {
      offsetDays = (hh < 5 && now.hour >= 18) ? 1 : 0;
    }
    const targetMs = Date.UTC(now.year, now.month - 1, now.day + offsetDays, hh, mm);
    return formatWorldDate(targetMs) + '（' + raw + '）';
  }
  function evalOrderTiming(worldDateStr, o) {
    if (!o) return { phase: 'cooking', visual: 'cooking', statusText: '制作中', bannerText: '', bannerCls: '' };
    if (o.delivery === 'cancelled') {
      return { phase: 'cancelled', visual: 'exception', statusText: '已取消', bannerText: '该订单已取消，记录已归档至玩家日志。', bannerCls: 'is-cancel' };
    }
    if (o.delivery === 'expired') {
      return { phase: 'expired', visual: 'exception', statusText: '已失效', bannerText: '该订单逾期超过 3 天未签收，系统已自动失效清理。', bannerCls: 'is-cancel' };
    }
    if (o.delivery === 'delivered' || o.stage >= 1) {
      return { phase: 'delivered', visual: 'delivered', statusText: '已送达', bannerText: o.stage >= 1 ? '已确认签收，感谢光临蜜露速递。' : '餐品已送达，点击下方按钮确认签收或等待剧情衔接。', bannerCls: 'is-done' };
    }
    const etaMin = Number(o.etaMin) || 30;
    const etaAt = String(o.etaAt || '').trim();
    const now = parseWorldDate(worldDateStr, true);
    const due = parseWorldDate(etaAt || o.whenText, false);
    if (now && due) {
      const diffMin = Math.round((due.utcMs - now.utcMs) / 60000);
      const dayDiff = now.dayNum - due.dayNum;
      if (dayDiff > 3) {
        return { phase: 'expired', visual: 'exception', statusText: '已失效', bannerText: '已逾期超过 3 天未签收，该事件已自动失效清理。', bannerCls: 'is-cancel' };
      }
      if (dayDiff >= 1) {
        return { phase: 'overdue', visual: 'delivered', statusText: '已逾期第 ' + dayDiff + ' 天', bannerText: '⚠️ 已逾期第 ' + dayDiff + ' 天（原预计 ' + (etaAt || o.whenText) + ' 送达）· 逾期事件保留 3 天，可在剧情中处理或手动签收。', bannerCls: 'is-overdue', overdueDays: dayDiff, diffMin };
      }
      if (diffMin <= 0) {
        return { phase: 'due', visual: 'delivered', statusText: '已到点待签收', bannerText: '🔔 预计送达时间已到（' + (etaAt || o.whenText) + '），蜜露速递员即将敲门，亦可直接确认签收。', bannerCls: 'is-done', overdueDays: 0, diffMin };
      }
      const visual = diffMin > Math.round(etaMin * 0.65) ? 'cooking' : 'riding';
      return {
        phase: visual,
        visual,
        statusText: visual === 'cooking' ? '制作中' : '配送中',
        bannerText: '✅ 外卖事件已发出 · 预计约 ' + diffMin + ' 分钟后送达' + (etaAt ? ('（' + etaAt + '）') : '') + ' · 已同步至状态栏与剧情变量',
        bannerCls: '',
        overdueDays: 0,
        diffMin
      };
    }
    return {
      phase: 'cooking',
      visual: 'cooking',
      statusText: '制作中',
      bannerText: '✅ 外卖事件已发出 · 预计约 ' + etaMin + ' 分钟左右送达' + (etaAt ? ('（' + etaAt + '）') : '') + ' · 已同步至状态栏与剧情变量',
      bannerCls: ''
    };
  }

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

  const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svg = (body, box = '0 0 100 100') => '<svg aria-hidden="true" viewBox="' + box + '">' + body + '</svg>';
  const icons = {
    home: 'M3 11L12 3l9 8v10h-6v-7H9v7H3Z',
    cart: 'M2 4h3l3 12h11l3-9H6M10 20h.1m7 0h.1',
    orders: 'M5 3h14v19l-4-2-3 2-3-2-4 2ZM9 9h6m-6 5h5',
    me: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
    pin: 'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    back: 'M15 4l-8 8 8 8'
  };
  const icon = k => svg('<path d="' + icons[k] + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>', '0 0 24 24');
  const bee = svg('<g stroke="#562b14" stroke-width="3" stroke-linecap="round"><path fill="#fffcee" d="M63 39C48-7 97 4 71 39C109 10 103 60 69 53"/><path d="M25 37Q12 18 9 29M41 32Q37 12 31 18" fill="none"/><ellipse cx="50" cy="55" rx="37" ry="27" fill="#ffcb29"/><path fill="#562b14" d="M56 29Q72 52 58 81L66 79Q80 55 65 30M78 39Q84 56 76 74Q96 55 78 39"/><path d="M25 47v4m18-4v4m-14 7q5 6 10 0" fill="none"/><path d="M17 71Q37 79 56 69L61 76Q37 90 17 77Z" fill="#ff681a"/></g><circle cx="21" cy="56" r="3" fill="#fa8552"/>');

  function mount(root, ctx) {
    const M = window.LPMielGoMenu || {};
    const FLOORS = M.FLOORS || ['全部', '食堂一楼', '食堂二楼', '食堂三楼'];
    const FLOOR1_WINDOWS = M.FLOOR1_WINDOWS || [];
    const SHOPS = M.SHOPS || [];
    const FOODS = M.FOODS || [];
    const BOOKING_TYPES = M.BOOKING_TYPES || [];
    const art = f => (M.renderDishArt ? M.renderDishArt(f) : '');
    const shopArt = s => (M.renderShopArt ? M.renderShopArt(s) : '');
    const findFood = id => FOODS.find(f => f.id === id);
    const findShop = id => SHOPS.find(s => s.id === id);
    const validIds = new Set(FOODS.map(f => f.id));

    const vars = ctx.globals, key = STORAGE_KEY;
    const data = vars?.get(key) || { cart: {}, orders: [], reservations: [], address: '', addressParts: null, note: '', favorites: [] };
    if (!data.cart || typeof data.cart !== 'object') data.cart = {};
    Object.keys(data.cart).forEach(k => { if (!validIds.has(k)) delete data.cart[k]; });
    data.favorites = Array.isArray(data.favorites) ? data.favorites.filter(id => validIds.has(id)) : [];
    if (!Array.isArray(data.orders)) data.orders = [];
    if (!Array.isArray(data.reservations)) data.reservations = [];

    let tab = 'home', floor = '全部', favOnly = false, activeShop = '', q = '', detail = null, score = 5, review = '';
    const shelfOffsets = {};
    let addrDraft = { level1: '', level2: '', level3: '' };
    let bookingDraft = { serviceId: (BOOKING_TYPES[0] && BOOKING_TYPES[0].id) || 'private-dinner', slot: '今晚 19:00', guests: 2, note: '' };

    const initAddrDraft = () => {
      const p = data.addressParts;
      if (p && BASE_ADDR[p.level1]) {
        const z = BASE_ADDR[p.level1].zones[p.level2] ? p.level2 : '';
        addrDraft = { level1: p.level1, level2: z, level3: String(p.level3 || '') };
        return;
      }
      addrDraft = { level1: '', level2: '', level3: '' };
    };
    const buildAddrText = (d) => {
      if (!d.level1 || !BASE_ADDR[d.level1]) return '';
      const zoneObj = BASE_ADDR[d.level1].zones[d.level2];
      if (!zoneObj) return '';
      if (!zoneObj.needDetail) return d.level1 + ' · ' + d.level2;
      const loc = String(d.level3 || '').trim();
      return loc ? (d.level1 + ' · ' + d.level2 + ' · ' + loc) : '';
    };

    const btn = (k, label, cls = '') => '<button type="button" class="' + cls + '" data-mg="' + k + '">' + label + '</button>';
    const pic = f => '<span class="mg-pic" style="background:' + f.bg + '">' + art(f) + '</span>';
    const money = n => '<b class="mg-price">' + n + ' <small>花园币</small></b>';
    const qty = f => '<div class="mg-step">' + (data.cart[f.id] ? btn('minus:' + f.id, '−') + '<strong>' + data.cart[f.id] + '</strong>' : '') + btn('plus:' + f.id, '＋') + '</div>';
    const selected = () => FOODS.filter(f => data.cart[f.id]);
    const address = () => btn('address', icon('pin') + '<span>' + esc(data.address || '设置送餐地址（仅限花园基地）') + '</span> ›', 'mg-place');
    const save = async () => {
      try { if (await vars?.set(key, data)) return; } catch (_) {}
      if (root.isConnected) ctx.showToast?.('本次修改未能持久保存');
    };
    const tabs = { home: '点餐', cart: '购物车', orders: '订单', me: '我的' };

    function dishSubLabel(f, showShopName) {
      if (f.floor === '食堂一楼') return f.cat || '';
      if (showShopName && f.shop) return f.shop + (f.cat ? (' · ' + f.cat) : '');
      return f.cat || '';
    }

    function renderDishCards(items, opts) {
      const showShopName = Boolean(opts && opts.showShopName);
      const showDesc = Boolean(opts && opts.showDesc);
      return items.map(f => {
        const isFav = data.favorites.includes(f.id);
        const sub = dishSubLabel(f, showShopName);
        return '<article class="mg-dish-card' + (showDesc ? ' is-store-dish' : '') + '">' +
          '<button type="button" class="mg-fav-corner' + (isFav ? ' is-fav' : '') + '" data-mg="favorite:' + esc(f.id) + '" title="' + (isFav ? '取消收藏' : '收藏餐品') + '" aria-label="' + (isFav ? '取消收藏' : '收藏餐品') + '">' + (isFav ? '★' : '☆') + '</button>' +
          btn('dish:' + f.id,
            pic(f) +
            '<span><strong>' + esc(f.name) + (f.isLsp ? ' <em class="mg-lsp-tag">LSP</em>' : '') + '</strong>' +
            (sub ? '<small>' + esc(sub) + '</small>' : '') +
            (showDesc && f.desc ? '<em class="mg-dish-desc">' + esc(f.desc) + '</em>' : '') + '</span>',
            'mg-food') +
          '<footer>' + money(f.price) + qty(f) + '</footer>' +
        '</article>';
      }).join('') || '<p class="mg-empty">没找到符合条件的餐品</p>';
    }

    function filterFoods() {
      const kw = q.trim();
      return FOODS.filter(f => {
        if (favOnly && !data.favorites.includes(f.id)) return false;
        if (!favOnly && floor !== '全部' && f.floor !== floor) return false;
        if (!favOnly && floor === '食堂二楼' && activeShop && f.shopId !== activeShop) return false;
        if (!kw) return true;
        const winObj = f.windowId ? FLOOR1_WINDOWS.find(w => w.id === f.windowId) : null;
        return (f.name + (f.shop || '') + (winObj ? winObj.name : '') + f.floor + f.cat + f.desc).includes(kw);
      });
    }

    function renderFloor1Content() {
      const f1Foods = FOODS.filter(f => f.floor === '食堂一楼');
      const sections = FLOOR1_WINDOWS.map(w => {
        const items = f1Foods.filter(f => f.windowId === w.id);
        if (!items.length) return '';
        return '<section class="mg-window-shelf">' +
          '<div class="mg-window-head">' +
            '<span class="mg-window-ico" style="background:' + esc(w.bg || '#ffefc2') + '">' + esc(w.icon || '🍽️') + '</span>' +
            '<div class="mg-window-meta">' +
              '<div class="mg-window-title"><strong>' + esc(w.name) + '</strong><span class="mg-window-cnt">全部 ' + items.length + ' 款</span></div>' +
              '<p>' + esc(w.desc || '') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="mg-grid">' + renderDishCards(items, { showShopName: false }) + '</div>' +
        '</section>';
      }).filter(Boolean).join('');
      return '<div class="mg-window-shelves">' + sections + '</div>';
    }

    function renderShopShelves() {
      return '<div class="mg-shop-shelves">' + SHOPS.map(s => {
        const shopFoods = FOODS.filter(f => f.shopId === s.id);
        const total = shopFoods.length;
        const maxOff = Math.max(0, total - 3);
        const off = Math.max(0, Math.min(maxOff, Number(shelfOffsets[s.id]) || 0));
        shelfOffsets[s.id] = off;
        const visibleItems = shopFoods.slice(off, off + 3);
        const canPage = total > 3;
        return '<section class="mg-shop-shelf" style="--shop-accent:' + esc(s.accent || '#ff7a1a') + ';--shop-bg:' + esc(s.bg || '#fff2d6') + '">' +
          '<div class="mg-shelf-head">' +
            '<button type="button" class="mg-shelf-shop-btn" data-mg="shop:' + esc(s.id) + '">' +
              '<span class="mg-shop-ico" style="background:' + esc(s.bg) + '">' + shopArt(s) + '</span>' +
              '<div class="mg-shop-meta">' +
                '<div class="mg-shop-head"><strong>' + esc(s.name) + '</strong><span class="mg-shop-badge' + (s.isLsp ? ' is-lsp' : '') + '">' + esc(s.badge) + '</span></div>' +
                '<p>' + esc(s.desc) + '</p>' +
              '</div>' +
            '</button>' +
            '<div class="mg-shelf-ops">' +
              (canPage
                ? ('<div class="mg-shelf-arrows">' +
                    '<button type="button" class="mg-shelf-arr" data-mg="shelfPrev:' + esc(s.id) + '" aria-label="上一批"' + (off <= 0 ? ' disabled' : '') + '>‹</button>' +
                    '<button type="button" class="mg-shelf-arr" data-mg="shelfNext:' + esc(s.id) + '" aria-label="下一批"' + (off >= maxOff ? ' disabled' : '') + '>›</button>' +
                  '</div>')
                : '') +
              btn('shop:' + s.id, '查看全部 (' + total + ') ›', 'mg-shelf-more') +
            '</div>' +
          '</div>' +
          '<div class="mg-shelf-grid">' + renderDishCards(visibleItems, { showShopName: false }) + '</div>' +
        '</section>';
      }).join('') + '</div>';
    }

    function renderStorefront(s) {
      const items = FOODS.filter(f => f.shopId === s.id);
      const minPrice = items.length ? Math.min(...items.map(f => f.price)) : 0;
      const inShopCount = items.reduce((n, f) => n + (data.cart[f.id] || 0), 0);
      return '<div class="mg-storefront" style="--shop-accent:' + esc(s.accent || '#ff7a1a') + ';--shop-bg:' + esc(s.bg || '#fff2d6') + '">' +
        '<section class="mg-store-hero">' +
          '<div class="mg-store-awning" aria-hidden="true"></div>' +
          '<div class="mg-store-top">' +
            btn('shopBack', icon('back') + '返回二楼', 'mg-store-back') +
            '<div class="mg-store-status"><span class="mg-live-dot"></span>营业中 · 食堂二楼</div>' +
          '</div>' +
          '<div class="mg-store-main">' +
            '<span class="mg-store-logo" style="background:' + esc(s.bg) + '">' + shopArt(s) + '</span>' +
            '<div class="mg-store-meta">' +
              '<div class="mg-shop-head"><h2>' + esc(s.name) + '</h2><span class="mg-shop-badge' + (s.isLsp ? ' is-lsp' : '') + '">' + esc(s.badge) + '</span></div>' +
              '<p>' + esc(s.desc) + '</p>' +
              '<div class="mg-store-facts">' +
                '<span>招牌 ' + items.length + ' 款</span>' +
                '<span>' + minPrice + ' 花园币起</span>' +
                '<span>' + (s.isLsp ? '支持备注原液浓度' : '现点现做 · 20-40 分钟送达') + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<div class="mg-store-menu-head"><strong>本店招牌菜单</strong><span>' + (inShopCount ? ('本店已选 ' + inShopCount + ' 份') : ('共 ' + items.length + ' 款')) + '</span></div>' +
        '<div class="mg-store-grid">' + renderDishCards(items, { showShopName: false, showDesc: true }) + '</div>' +
      '</div>';
    }

    function renderFloor2Content() {
      const kw = q.trim();
      if (activeShop) {
        const s = findShop(activeShop);
        if (s) return renderStorefront(s);
      }
      if (!kw) return renderShopShelves();
      const shopBar = '<div class="mg-shop-strip">' + SHOPS.map(s => btn('shop:' + s.id, esc(s.name), 'mg-outline')).join('') + '</div>';
      return shopBar + '<div class="mg-grid">' + renderDishCards(filterFoods(), { showShopName: true }) + '</div>';
    }

    function renderFloor3Entry() {
      const listHtml = data.reservations.length
        ? '<div class="mg-l3-list"><h3>我的三楼预约 (' + data.reservations.length + ')</h3>' +
            data.reservations.map((r, idx) =>
              '<div class="mg-res-item">' +
                '<div><strong>' + esc(r.serviceName) + '</strong>' +
                '<small>' + esc(r.slot) + ' · ' + esc(r.guests) + ' 位' + (r.note ? ' · 备注：' + esc(r.note) : '') + '</small></div>' +
                btn('cancelBooking:' + idx, '取消预约', 'mg-outline') +
              '</div>'
            ).join('') +
          '</div>'
        : '';
      return '<section class="mg-l3-card">' +
        '<div class="mg-l3-entry">' +
          '<span class="mg-shop-badge is-lsp">蜜露私享阁 · 仅限预约</span>' +
          '<h2>食堂三楼 · 专属服务预约</h2>' +
          '<p>三楼为高阶私密包间与定制服务区域，不提供外卖配送。可提前预约私密包间晚宴、小队庆功长桌席、专属侍应陪餐或定制滋补私宴。</p>' +
          btn('openBooking', '立即预约三楼服务 ›', 'mg-go') +
        '</div>' +
        listHtml +
      '</section>';
    }

    function renderBookingForm() {
      const slots = ['今晚 19:00', '今晚 21:00', '明日午间 12:30', '明日晚间 19:30'];
      return '<h2>三楼服务预约</h2>' +
        '<div class="mg-addr-card">' +
          '<div class="mg-addr-step">' +
            '<div class="mg-addr-lbl">1. 选择预约服务项目</div>' +
            '<div class="mg-booking-opts">' +
              BOOKING_TYPES.map(b =>
                '<button type="button" class="mg-booking-opt' + (bookingDraft.serviceId === b.id ? ' on' : '') + '" data-mg="bkSvc:' + esc(b.id) + '">' +
                  '<div class="mg-shop-head"><strong>' + esc(b.name) + '</strong><small>' + esc(b.priceHint) + '</small></div>' +
                  '<p>' + esc(b.desc) + '</p>' +
                '</button>'
              ).join('') +
            '</div>' +
          '</div>' +
          '<div class="mg-addr-step">' +
            '<div class="mg-addr-lbl">2. 选择到店时段</div>' +
            '<div class="mg-chips">' + slots.map(s => btn('bkSlot:' + s, s, bookingDraft.slot === s ? 'on' : '')).join('') + '</div>' +
            '<input id="mg-bk-slot" maxlength="30" placeholder="可自定义预约时段" value="' + esc(bookingDraft.slot) + '">' +
          '</div>' +
          '<div class="mg-addr-step">' +
            '<div class="mg-addr-lbl">3. 到店人数与补充备注</div>' +
            '<div class="mg-bk-guests"><span>预约人数</span><div class="mg-step">' +
              btn('bkGuest:-1', '−') + '<strong>' + bookingDraft.guests + ' 位</strong>' + btn('bkGuest:1', '＋') +
            '</div></div>' +
            '<textarea id="mg-bk-note" maxlength="160" placeholder="忌口、偏好包间、是否需要 LSP 佐餐或指定侍应风格…">' + esc(bookingDraft.note) + '</textarea>' +
          '</div>' +
        '</div>' +
        btn('submitBooking', '确认提交三楼预约', 'mg-go');
    }

    let checkoutBusy = false;
    const getWorldDate = () => String((ctx.snapshot && ctx.snapshot.mvuStatus && ctx.snapshot.mvuStatus.world && ctx.snapshot.mvuStatus.world.date) || '').trim();
    const orderTiming = o => evalOrderTiming(getWorldDate(), o);
    const formatHmOnly = (dateStr) => {
      const m = String(dateStr || '').trim().match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
      return m ? (pad2(Number(m[1])) + ':' + m[2]) : '';
    };
    function computeTopDishes() {
      const byName = new Map();
      let validOrders = 0;
      let totalServings = 0;
      const addLine = (name, qty, foodId, orderIdx) => {
        const cleanName = String(name || '').trim();
        const n = Math.max(1, Number(qty) || 1);
        if (!cleanName) return;
        totalServings += n;
        const matched = (foodId && findFood(foodId)) || FOODS.find(f => f.name === cleanName) || null;
        const keyName = matched ? matched.name : cleanName;
        const prev = byName.get(keyName);
        if (prev) {
          prev.qty += n;
          if (!prev.food && matched) prev.food = matched;
        } else {
          byName.set(keyName, { name: keyName, qty: n, food: matched, firstSeen: orderIdx });
        }
      };
      data.orders.forEach((o, orderIdx) => {
        if (!o || o.delivery === 'cancelled') return;
        validOrders += 1;
        if (Array.isArray(o.lines) && o.lines.length) {
          o.lines.forEach(ln => addLine(ln && ln.name, ln && ln.qty, ln && ln.id, orderIdx));
        } else if (o.items) {
          String(o.items).split(/[、,，]/).forEach(part => {
            const p = part.trim();
            if (!p) return;
            const m = p.match(/^(.+?)\s*[×xX*]\s*(\d+)$/);
            if (m) addLine(m[1], Number(m[2]), '', orderIdx);
            else addLine(p, 1, '', orderIdx);
          });
        }
      });
      const ranked = Array.from(byName.values()).sort((a, b) => (b.qty - a.qty) || (a.firstSeen - b.firstSeen));
      return {
        validOrders,
        totalServings,
        uniqueCount: ranked.length,
        top: ranked.slice(0, 3)
      };
    }
    function renderTopDishesBoard() {
      const stats = computeTopDishes();
      const maxQty = stats.top.length ? stats.top[0].qty : 1;
      const listHtml = stats.top.length
        ? '<div class="mg-fav-list">' + stats.top.map((item, idx) => {
            const pct = Math.max(18, Math.round((item.qty / maxQty) * 100));
            const rankCls = idx === 0 ? ' is-top1' : (idx === 1 ? ' is-top2' : '');
            const icoHtml = item.food
              ? '<span class="mg-fav-ico" style="background:' + item.food.bg + '">' + art(item.food) + '</span>'
              : '';
            const inner = '<span class="mg-fav-rank">' + (idx + 1) + '</span>' + icoHtml +
              '<span class="mg-fav-info">' +
                '<span class="mg-fav-row"><span class="mg-fav-name">' + esc(item.name) + '</span><span class="mg-fav-qty">×' + item.qty + '</span></span>' +
                '<span class="mg-fav-bar"><i style="width:' + pct + '%"></i></span>' +
              '</span>';
            if (item.food) {
              return '<button type="button" class="mg-fav-item' + rankCls + '" data-mg="dish:' + esc(item.food.id) + '" title="查看「' + esc(item.name) + '」">' + inner + '</button>';
            }
            return '<button type="button" class="mg-fav-item' + rankCls + '" disabled>' + inner + '</button>';
          }).join('') + '</div>'
        : '<div class="mg-fav-empty">暂无点单记录<br>下单后自动统计常点美味</div>';
      const footHtml = stats.uniqueCount
        ? '<div class="mg-fav-foot"><span>已尝 ' + stats.uniqueCount + ' 款</span><span>累计 ' + stats.totalServings + ' 份</span></div>'
        : '';
      return '<aside class="mg-fav-board" aria-label="常点菜品记录">' +
        '<div class="mg-fav-head"><strong>👑 常点美食</strong><span>' + stats.validOrders + ' 单</span></div>' +
        listHtml + footHtml +
      '</aside>';
    }
    function renderOrderCard(o, idx) {
      const t = orderTiming(o);
      let action = '';
      if (t.phase === 'cancelled' || t.phase === 'expired') {
        action = '<b>' + esc(t.statusText) + '</b>';
      } else if (o.stage === 2) {
        action = '<b>已评价　' + '★'.repeat(o.score) + '</b>';
      } else if (o.stage === 1) {
        action = btn('rate:' + idx, '评价餐品', 'mg-go');
      } else if (t.phase === 'delivered' || t.phase === 'due' || t.phase === 'overdue') {
        action = '<div class="mg-order-acts">' + btn('cancelOrder:' + idx, '取消订单', 'mg-outline') + btn('receive:' + idx, '确认收货', 'mg-go') + '</div>';
      } else {
        action = btn('cancelOrder:' + idx, '取消订单', 'mg-outline');
      }
      const etaHm = formatHmOnly(o.etaAt || o.whenText);
      const etaMinVal = Number(o.etaMin) || 30;
      const etaLine = etaHm
        ? ('预计送达　' + esc(etaHm) + '（预计' + etaMinVal + '分钟）')
        : ('预计送达　（预计' + etaMinVal + '分钟）');
      const stateCls = (t.phase === 'cancelled' || t.phase === 'expired') ? ' is-muted' : (t.phase === 'overdue' ? ' is-overdue' : '');
      return '<article class="mg-order' + stateCls + '"><footer><b>' + esc(t.statusText) + '</b><small>订单 #' + (data.orders.length - idx) + ' · ' + esc(o.time) + '</small></footer>' +
        '<h3>' + esc(o.items) + '</h3><p>' + etaLine + '</p><p>送至　' + esc(o.address) + '</p><p>备注　' + esc(o.note || '无') + '</p><footer>' + money(o.total) + action + '</footer>' +
        (o.review ? '<p>评价　' + esc(o.review) + '</p>' : '') + '</article>';
    }
    function ordersView() {
      const scene = '<canvas width="192" height="80" role="img" aria-label="蜜露速递配送动画"></canvas>';
      const cardsHtml = data.orders.map((o, idx) => renderOrderCard(o, idx)).join('');
      return '<div class="mg-track"><div class="mg-switcher"><strong>我的订单</strong><span class="mg-orders-cnt">共 ' + data.orders.length + ' 笔</span></div>' +
        '<div class="mg-order-stage">' + renderTopDishesBoard() + '<div class="mg-pixels">' + scene + '</div></div>' +
        '<div class="mg-orders-list">' + cardsHtml + '</div></div>';
    }

    function draw(keep = false) {
      const top = keep ? root.querySelector('main')?.scrollTop : 0;
      const count = selected().reduce((n, f) => n + data.cart[f.id], 0);
      const total = selected().reduce((n, f) => n + data.cart[f.id] * f.price, 0);
      const bar = '<header><strong>' + bee + '蜜露速递 <small>MIEL GO</small></strong>' + btn('exit', '返回主界面') + '</header>';
      const nav = '<nav>' + Object.entries(tabs).map(([k, v]) => btn(k, icon(k) + v + (k === 'cart' && count ? '<i>' + count + '</i>' : ''), k === tab ? 'active' : '')).join('') + '</nav>';
      let body = '', foot = '';
      if (detail === 'address') {
        const lv1Obj = BASE_ADDR[addrDraft.level1] || null;
        const lv2Obj = lv1Obj && lv1Obj.zones[addrDraft.level2] || null;
        const previewAddr = buildAddrText(addrDraft);
        const lv1Html = '<div class="mg-addr-step"><div class="mg-addr-lbl">1. 选择区域层级（仅限花园基地，最远至地表接待处）</div><div class="mg-chips">'
          + Object.keys(BASE_ADDR).map(k => btn('addr1:' + k, k, addrDraft.level1 === k ? 'on' : '')).join('')
          + '</div></div>';
        const lv2Html = lv1Obj
          ? ('<div class="mg-addr-step"><div class="mg-addr-lbl">2. 选择' + esc(addrDraft.level1) + '层区</div><div class="mg-chips">'
            + Object.keys(lv1Obj.zones).map(z => btn('addr2:' + z, z, addrDraft.level2 === z ? 'on' : '')).join('')
            + '</div></div>')
          : '';
        const lv3Html = (lv2Obj && lv2Obj.needDetail)
          ? ('<div class="mg-addr-step"><div class="mg-addr-lbl">3. 选择或填写' + esc(addrDraft.level2) + '具体地点</div>'
            + '<div class="mg-chips is-spots">' + lv2Obj.spots.map(s => btn('addr3:' + s, s, addrDraft.level3 === s ? 'on' : '')).join('') + '</div>'
            + '<label>具体位置 / 房间号<input maxlength="40" id="mg-addr-detail" placeholder="例如 ' + esc(lv2Obj.spots[0] || '具体地点') + '（可补充房号）" value="' + esc(addrDraft.level3) + '"></label></div>')
          : '';
        body = '<h2>送餐地址</h2><div class="mg-addr-card">' + lv1Html + lv2Html + lv3Html
          + '<div class="mg-addr-preview"><span>配送至：</span><strong>' + esc(previewAddr || '请按层级选择基地内地址') + '</strong></div></div>'
          + btn('saveAddress', '保存地址', 'mg-go');
      } else if (detail === 'booking') {
        body = renderBookingForm();
      } else if (detail?.startsWith('dish:')) {
        const f = findFood(detail.slice(5));
        if (f) {
          const metaSub = dishSubLabel(f, f.floor !== '食堂一楼');
          body = '<div class="mg-detail">' + pic(f) + '<h2>' + esc(f.name) + (f.isLsp ? ' <em class="mg-lsp-tag">LSP 特调</em>' : '') + '</h2>' + (metaSub ? '<small>' + esc(metaSub) + '</small>' : '') + '<p>' + esc(f.desc) + '</p>' + btn('favorite:' + f.id, data.favorites.includes(f.id) ? '★ 已收藏' : '☆ 收藏餐品', 'mg-outline') + '<footer>' + money(f.price) + qty(f) + '</footer></div>';
          if (count) foot = btn('cart', '查看购物车 · ' + count + ' 份', 'mg-go');
        }
      } else if (detail?.startsWith('rate:')) {
        const order = data.orders[+detail.split(':')[1]];
        body = '<h2>评价餐品</h2><p>' + esc(order.items) + '</p><div class="mg-stars">' + [1, 2, 3, 4, 5].map(i => btn('score:' + i, i <= score ? '★' : '☆')).join('') + '</div><textarea id="mg-review" maxlength="240" placeholder="这餐吃得怎么样？">' + esc(review) + '</textarea>' + btn('submit', '提交评价', 'mg-go');
      } else if (tab === 'home') {
        const heroDish = findFood('f1-hongshaorou') || FOODS[0];
        const isL3 = !favOnly && floor === '食堂三楼';
        const inShop = !favOnly && floor === '食堂二楼' && Boolean(activeShop);
        const searchBox = isL3
          ? '<span class="mg-l3-hint">三楼仅支持到店服务预约</span>'
          : '<label>' + icon('search') + '<input id="mg-search" type="search" placeholder="搜索餐品、店铺" value="' + esc(q) + '"></label>';
        const heroHtml = heroDish
          ? btn('dish:' + heroDish.id, '<span><small>蜜露之馆　/　今日推荐</small><strong>' + esc(heroDish.name) + '</strong><em>今日推荐　' + heroDish.price + ' 花园币 ›</em></span>' + art(heroDish), 'mg-hero')
          : '';
        const favLabel = '★ 收藏' + (data.favorites.length ? (' ' + data.favorites.length) : '');
        const floorBar = '<div class="mg-chips">' +
          FLOORS.map(fl => btn('floor:' + fl, fl, (!favOnly && fl === floor) ? 'on' : '')).join('') +
          btn('favTab', favLabel, 'mg-fav-tab' + (favOnly ? ' on' : '')) +
        '</div>';
        let contentHtml = '';
        if (favOnly) {
          contentHtml = '<div class="mg-grid">' + renderDishCards(filterFoods(), { showShopName: true }) + '</div>';
        } else if (isL3) {
          contentHtml = renderFloor3Entry();
        } else if (q.trim()) {
          contentHtml = '<div class="mg-grid">' + renderDishCards(filterFoods(), { showShopName: true }) + '</div>';
        } else if (floor === '食堂二楼') {
          contentHtml = renderFloor2Content();
        } else if (floor === '食堂一楼') {
          contentHtml = renderFloor1Content();
        } else {
          contentHtml =
            '<div class="mg-floor-sec-title"><strong>食堂一楼 · 窗口自选</strong><span>全部 20 款</span></div>' +
            renderFloor1Content() +
            '<div class="mg-floor-sec-title"><strong>食堂二楼 · 特色店铺</strong><span>5 家精选店铺</span></div>' +
            renderShopShelves();
        }
        body = (inShop ? '' : ('<div class="mg-tools">' + address() + searchBox + '</div>' + heroHtml + floorBar)) + '<div id="mg-home-content">' + contentHtml + '</div>';
        if (inShop && count) {
          foot = '<strong>共 ' + count + ' 份<br>' + money(total) + '</strong>' + btn('cart', '去结算 · ' + count + ' 份', 'mg-go');
        }
      } else if (tab === 'cart') {
        body = '<h2>购物车</h2>' + (!count ? '<div class="mg-empty">' + bee + '还没有选好餐品' + btn('home', '去点餐', 'mg-outline') + '</div>' :
          address() + selected().map(f => '<div class="mg-line">' + pic(f) + '<span>' + esc(f.name) + money(f.price * data.cart[f.id]) + '</span>' + qty(f) + '</div>').join('') +
          '<label>订单备注<input id="mg-note" maxlength="100" value="' + esc(data.note) + '" placeholder="口味偏好、LSP 浓度、配送说明"></label><p>当前余额：<strong>' + Number(ctx.snapshot?.mvuStatus?.economy?.花园币 ?? 3000) + ' 花园币</strong> · 下单将实时扣除花园币并同步至终端变量</p>');
        if (count) foot = '<strong>共 ' + count + ' 份<br>' + money(total) + '</strong>' + btn('checkout', data.address ? '支付并下单' : '填写地址', 'mg-go');
      } else if (tab === 'orders') {
        body = data.orders.length ? ordersView() : '<h2>我的订单</h2><div class="mg-empty">' + bee + '暂无订单' + btn('home', '去点餐', 'mg-outline') + '</div>';
      } else {
        const syncedAvatar = (ctx.snapshot && ctx.snapshot.userAvatarUrl)
          || (window.LPHudAssets && window.LPHudAssets.getSyncedUserAvatarUrl && window.LPHudAssets.getSyncedUserAvatarUrl())
          || '';
        const avatarHtml = syncedAvatar
          ? '<img src="' + esc(syncedAvatar) + '" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex:0 0 40px;border:1.5px solid rgba(180,120,40,0.22);">'
          : bee;
        body = '<h2>我的</h2><div class="mg-user">' + avatarHtml + esc(ctx.snapshot?.userName || '巡防官') + '</div>' + address() +
          btn('saved', '收藏餐品　' + data.favorites.length + ' ›', 'mg-row') +
          btn('orders', '历史订单　' + data.orders.length + ' ›', 'mg-row') +
          btn('goL3', '三楼预约记录　' + data.reservations.length + ' ›', 'mg-row');
      }
      root.innerHTML = bar + '<div class="mg-wrap">' + nav + '<div class="mg-area"><main>' + (detail ? btn('return', icon('back') + '返回', 'mg-return') : '') + body + '</main>' + (foot ? '<aside>' + foot + '</aside>' : '') + '</div></div>';
      root.classList.toggle('mg-filtered', !!q.trim() || floor !== '全部' || favOnly || !!activeShop);
      const canvas = root.querySelector('.mg-pixels canvas');
      if (canvas && window.MielPixel) {
        if (typeof window.MielPixel.playLoop === 'function') {
          window.MielPixel.playLoop(canvas, ['cooking', 'riding', 'delivered'], 2000);
        } else if (data.orders[0]) {
          window.MielPixel.play(canvas, orderTiming(data.orders[0]).visual);
        }
      }
      if (top) root.querySelector('main').scrollTop = top;
    }

    root.oninput = ev => {
      const { id, value } = ev.target;
      if (id === 'mg-search') {
        q = value;
        root.classList.toggle('mg-filtered', !!q.trim() || floor !== '全部' || favOnly || !!activeShop);
        const box = root.querySelector('#mg-home-content');
        if (box) {
          if (q.trim() || favOnly) {
            box.innerHTML = '<div class="mg-grid">' + renderDishCards(filterFoods(), { showShopName: true }) + '</div>';
          } else if (floor === '食堂二楼') {
            box.innerHTML = renderFloor2Content();
          } else if (floor === '食堂一楼') {
            box.innerHTML = renderFloor1Content();
          } else {
            box.innerHTML =
              '<div class="mg-floor-sec-title"><strong>食堂一楼 · 窗口自选</strong><span>全部 20 款</span></div>' +
              renderFloor1Content() +
              '<div class="mg-floor-sec-title"><strong>食堂二楼 · 特色店铺</strong><span>5 家精选店铺</span></div>' +
              renderShopShelves();
          }
        } else {
          draw(true);
        }
      }
      if (id === 'mg-addr-detail') {
        addrDraft.level3 = value;
        const pv = root.querySelector('.mg-addr-preview strong');
        if (pv) pv.textContent = buildAddrText(addrDraft) || '请按层级选择基地内地址';
      }
      if (id === 'mg-bk-slot') bookingDraft.slot = value;
      if (id === 'mg-bk-note') bookingDraft.note = value;
      if (id === 'mg-note') { data.note = value; save(); }
      if (id === 'mg-review') review = value;
    };

    root.onclick = async ev => {
      const b = ev.target.closest('[data-mg]');
      if (!b) return;
      const action = b.dataset.mg, sep = action.indexOf(':'), k = sep < 0 ? action : action.slice(0, sep), v = sep < 0 ? '' : action.slice(sep + 1), i = Number(v);
      let keep = false, changed = false;
      if (k === 'exit') return closeBack();
      if (Object.hasOwn(tabs, k)) { tab = k; detail = null; }
      else if (k === 'return') detail = null;
      else if (k === 'floor') { floor = v; favOnly = false; activeShop = ''; if (v === '食堂三楼') q = ''; }
      else if (k === 'favTab') { favOnly = !favOnly; activeShop = ''; }
      else if (k === 'shop') { floor = '食堂二楼'; favOnly = false; activeShop = v; q = ''; }
      else if (k === 'shopBack') { activeShop = ''; }
      else if (k === 'shelfPrev') { shelfOffsets[v] = Math.max(0, (Number(shelfOffsets[v]) || 0) - 1); keep = true; }
      else if (k === 'shelfNext') {
        const cnt = FOODS.filter(f => f.shopId === v).length;
        shelfOffsets[v] = Math.min(Math.max(0, cnt - 3), (Number(shelfOffsets[v]) || 0) + 1);
        keep = true;
      }
      else if (k === 'saved') { favOnly = true; activeShop = ''; q = ''; tab = 'home'; }
      else if (k === 'goL3') { floor = '食堂三楼'; favOnly = false; activeShop = ''; q = ''; tab = 'home'; detail = null; }
      else if (k === 'openBooking') { detail = 'booking'; }
      else if (k === 'bkSvc') { bookingDraft.serviceId = v; keep = true; }
      else if (k === 'bkSlot') { bookingDraft.slot = v; keep = true; }
      else if (k === 'bkGuest') { bookingDraft.guests = Math.max(1, Math.min(8, (bookingDraft.guests || 2) + i)); keep = true; }
      else if (k === 'submitBooking') {
        const svc = BOOKING_TYPES.find(x => x.id === bookingDraft.serviceId) || BOOKING_TYPES[0];
        const slotTxt = String(bookingDraft.slot || '').trim() || '今晚 19:00';
        const resId = '三楼预约·' + String(svc ? svc.name : '专属服务').slice(0, 10) + '-' + String(Date.now()).slice(-4);
        const noteTxt = String(bookingDraft.note || '').trim();
        const worldDate = getWorldDate();
        const resolvedSlot = resolveRelativeSlot(worldDate, slotTxt);
        const evRes = await ctx.bridge?.request?.('mvu:upsertPhoneEvent', {
          id: resId,
          类型: '服务预约',
          来源: '蜜露之馆三楼',
          触发时机: resolvedSlot,
          地点: '地下 · 花冠层 · 蜜露之馆三楼',
          对象: '蜜露之馆三楼侍应',
          摘要: (svc ? svc.name : '三楼专属预约') + '（' + (bookingDraft.guests || 2) + '人' + (noteTxt ? '，备注：' + noteTxt : '') + '）',
          状态: '待触发'
        }).catch((err) => ({ ok: false, error: (err && err.message) || '同步预约事件失败' }));
        if (evRes && evRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = evRes.mvuStatus;
        data.reservations.unshift({
          id: resId,
          serviceId: svc ? svc.id : 'private-dinner',
          serviceName: svc ? svc.name : '三楼专属预约',
          slot: resolvedSlot,
          guests: bookingDraft.guests || 2,
          note: noteTxt,
          eventSynced: !(evRes && evRes.ok === false)
        });
        bookingDraft.note = '';
        detail = null;
        floor = '食堂三楼';
        tab = 'home';
        changed = true;
        if (evRes && evRes.ok === false) {
          ctx.showToast?.('蜜露之馆三楼 // 预约已保存本地，但变量同步失败：' + (evRes.error || '请确认已进入剧情'));
        } else {
          ctx.showToast?.('已提交三楼预约（' + resolvedSlot + '）并同步至终端变量：' + (svc ? svc.name : '专属服务'));
        }
      } else if (k === 'cancelBooking') {
        const removed = data.reservations.splice(i, 1)[0];
        if (removed && removed.id) {
          const cRes = await ctx.bridge?.request?.('mvu:upsertPhoneEvent', { id: removed.id, 状态: '已取消' }).catch(() => null);
          if (cRes && cRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = cRes.mvuStatus;
        }
        changed = keep = true;
        ctx.showToast?.('已取消该条三楼预约');
      } else if (k === 'address') { initAddrDraft(); detail = 'address'; }
      else if (k === 'dish' || k === 'rate') { detail = action; score = 5; review = ''; }
      else if (k === 'addr1') {
        addrDraft.level1 = v;
        const zoneKeys = Object.keys(BASE_ADDR[v]?.zones || {});
        addrDraft.level2 = zoneKeys.length === 1 ? zoneKeys[0] : '';
        addrDraft.level3 = '';
      } else if (k === 'addr2') {
        addrDraft.level2 = v;
        addrDraft.level3 = '';
      } else if (k === 'addr3') {
        addrDraft.level3 = v;
      } else if (k === 'saveAddress') {
        const finalAddr = buildAddrText(addrDraft);
        if (!finalAddr) {
          ctx.showToast?.('请依次完成花园基地内的地址选择');
          const inp = root.querySelector('#mg-addr-detail');
          if (inp) inp.focus();
          return;
        }
        data.address = finalAddr;
        data.addressParts = { level1: addrDraft.level1, level2: addrDraft.level2, level3: String(addrDraft.level3 || '').trim() };
        detail = null; changed = true;
      } else if (k === 'favorite') {
        data.favorites = data.favorites.includes(v) ? data.favorites.filter(id => id !== v) : [v, ...data.favorites]; changed = keep = true;
      } else if (k === 'plus' || k === 'minus') {
        const n = Math.min(99, (data.cart[v] || 0) + (k === 'plus' ? 1 : -1));
        if (n > 0) data.cart[v] = n; else delete data.cart[v];
        changed = keep = true;
      } else if (k === 'checkout') {
        if (!data.address) { initAddrDraft(); detail = 'address'; }
        else if (selected().length) {
          if (checkoutBusy) return;
          checkoutBusy = true;
          try {
            const picked = selected();
            const total = picked.reduce((n, f) => n + f.price * data.cart[f.id], 0);
            const orderLines = picked.map(f => ({ id: f.id, name: f.name, qty: data.cart[f.id] }));
            const orderNote = String(data.note || '').trim();
            const payRes = await ctx.bridge?.request?.('mvu:adjustEconomy', {
              deltaGardenCoins: -total,
              requireSufficient: true,
              reason: '蜜露速递点单'
            }).catch((err) => ({ ok: false, error: (err && err.message) || '扣款失败' }));
            if (payRes && payRes.ok === false) {
              ctx.showToast?.('蜜露速递 // ' + (payRes.error || '花园币不足，无法下单'));
              return;
            }
            if (payRes && payRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = payRes.mvuStatus;
            const etaMin = randomDeliveryMinutes();
            const worldDate = (payRes && payRes.mvuStatus && payRes.mvuStatus.world && payRes.mvuStatus.world.date) || getWorldDate();
            const etaAt = addMinutesToWorldDate(worldDate, etaMin);
            const pendingMap = (ctx.snapshot && ctx.snapshot.mvuStatus && ctx.snapshot.mvuStatus.phone && ctx.snapshot.mvuStatus.phone.待触发事件) || {};
            const activeOrder = data.orders.find((o) => {
              if (!o || !o.mvuId || o.eventSynced === false) return false;
              if (o.delivery === 'delivered' || o.delivery === 'cancelled' || o.delivery === 'expired') return false;
              const liveEv = pendingMap[o.mvuId];
              if (liveEv && (liveEv.状态 === '已完成' || liveEv.状态 === '已完结' || liveEv.状态 === '已送达' || liveEv.状态 === '已取消')) return false;
              return true;
            });

            const mvuId = activeOrder ? activeOrder.mvuId : ('蜜露速递外卖-' + String(Date.now()).slice(-4));
            const mergedLines = activeOrder ? mergeOrderLines(activeOrder.lines, orderLines) : orderLines;
            const mergedItems = mergedLines.map(l => l.name + ' × ' + l.qty).join('、');
            const mergedTotal = activeOrder ? ((Number(activeOrder.total) || 0) + total) : total;
            const mergedNote = activeOrder
              ? [String(activeOrder.note || '').trim(), orderNote].filter(Boolean).filter((v, idx, arr) => arr.indexOf(v) === idx).join('；')
              : orderNote;
            const baseWorldDate = (activeOrder && activeOrder.orderedWorldDate && parseWorldDate(activeOrder.orderedWorldDate, true))
              ? activeOrder.orderedWorldDate
              : worldDate;

            let bestEtaAt = etaAt;
            let bestEtaMin = etaMin;
            if (activeOrder) {
              const prevMs = parseWorldDate(activeOrder.etaAt, false)?.utcMs || 0;
              const curMs = parseWorldDate(etaAt, false)?.utcMs || 0;
              if (prevMs && curMs) {
                if (prevMs >= curMs) {
                  bestEtaAt = activeOrder.etaAt;
                  bestEtaMin = Math.max(Number(activeOrder.etaMin) || 0, etaMin);
                } else {
                  bestEtaAt = etaAt;
                  bestEtaMin = Math.max(Number(activeOrder.etaMin) || 0, etaMin);
                }
              } else if (prevMs && !curMs) {
                bestEtaAt = activeOrder.etaAt;
                bestEtaMin = Math.max(Number(activeOrder.etaMin) || 0, etaMin);
              } else {
                bestEtaMin = Math.max(Number(activeOrder.etaMin) || 0, etaMin);
              }
            }
            const whenText = bestEtaAt ? ('约' + bestEtaAt + '送达') : ('约' + bestEtaMin + '分钟后送达');
            const displayAddr = formatDeliveryAddress(data.address, data.addressParts);
            const orderParsed = parseWorldDate(baseWorldDate, true);
            const etaParsed = parseWorldDate(bestEtaAt, false);
            const crossDay = Boolean(orderParsed && etaParsed && etaParsed.dayNum > orderParsed.dayNum);
            const summaryText = buildDeliverySummary({
              orderHM: extractOrderHM(baseWorldDate),
              crossDay,
              lines: mergedLines,
              total: mergedTotal,
              displayAddr,
              note: mergedNote
            });

            const evRes = await ctx.bridge?.request?.('mvu:upsertPhoneEvent', {
              id: mvuId,
              类型: '外卖配送',
              来源: '蜜露速递',
              触发时机: whenText,
              地点: data.address,
              对象: DEFAULT_COURIER_INFO,
              摘要: summaryText,
              状态: '待触发'
            }).catch((err) => ({ ok: false, error: (err && err.message) || '同步外卖事件失败' }));
            if (evRes && evRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = evRes.mvuStatus;
            const eventSynced = !(evRes && evRes.ok === false);
            if (activeOrder) {
              activeOrder.items = mergedItems;
              activeOrder.lines = mergedLines;
              activeOrder.total = mergedTotal;
              activeOrder.address = data.address;
              activeOrder.note = mergedNote;
              activeOrder.etaMin = bestEtaMin;
              activeOrder.etaAt = bestEtaAt;
              activeOrder.whenText = whenText;
              activeOrder.orderedWorldDate = baseWorldDate;
              activeOrder.eventSynced = eventSynced;
            } else {
              data.orders.unshift({
                mvuId,
                delivery: 'cooking',
                items: mergedItems,
                lines: mergedLines,
                total: mergedTotal,
                address: data.address,
                note: mergedNote,
                time: baseWorldDate || new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
                etaMin: bestEtaMin,
                etaAt: bestEtaAt,
                whenText,
                orderedWorldDate: baseWorldDate,
                eventSynced,
                stage: 0
              });
            }
            data.cart = {};
            data.note = '';
            tab = 'orders';
            await save();
            const leftCoins = payRes && payRes.economy ? payRes.economy.花园币 : (ctx.snapshot?.mvuStatus?.economy?.花园币 ?? '');
            if (!eventSynced) {
              ctx.showToast?.('蜜露速递 // 扣款成功，但事件写入失败：' + (evRes.error || '请确认已开启变量系统'));
            } else if (activeOrder) {
              ctx.showToast?.('蜜露速递 // 已合并至当前配送订单（' + whenText + '），本次扣 ' + total + ' 花园币' + (leftCoins !== '' ? ('（余额 ' + leftCoins + '）') : ''));
            } else {
              ctx.showToast?.('蜜露速递 // 下单成功，' + whenText + '，已扣 ' + total + ' 花园币' + (leftCoins !== '' ? ('（余额 ' + leftCoins + '）') : ''));
            }
          } finally {
            checkoutBusy = false;
          }
        }
      } else if (k === 'cancelOrder') {
        const targetOrder = data.orders[i];
        if (targetOrder) {
          targetOrder.delivery = 'cancelled';
          if (targetOrder.mvuId) {
            const cRes = await ctx.bridge?.request?.('mvu:upsertPhoneEvent', { id: targetOrder.mvuId, 状态: '已取消' }).catch(() => null);
            if (cRes && cRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = cRes.mvuStatus;
          }
          changed = keep = true;
          ctx.showToast?.('蜜露速递 // 订单已取消');
        }
      } else if (k === 'receive') {
        const targetOrder = data.orders[i];
        if (targetOrder) {
          targetOrder.delivery = 'delivered';
          targetOrder.stage = 1;
          if (targetOrder.mvuId) {
            const rRes = await ctx.bridge?.request?.('mvu:upsertPhoneEvent', { id: targetOrder.mvuId, 状态: '已完成' }).catch(() => null);
            if (rRes && rRes.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = rRes.mvuStatus;
          }
          changed = keep = true;
          ctx.showToast?.('蜜露速递 // 已确认收货，状态已更新为已完成');
        }
      }
      else if (k === 'score') { score = i; keep = true; }
      else if (k === 'submit') {
        Object.assign(data.orders[Number(detail.split(':')[1])], { stage: 2, score, review });
        detail = null; changed = true;
      }
      draw(keep);
      if (changed) save();
    };
    activeInstance = {
      syncFromMvu(mvuData) {
        if (!mvuData || checkoutBusy) return;
        if (ctx.snapshot) ctx.snapshot.mvuStatus = mvuData;
        const pendingMap = (mvuData.phone && mvuData.phone.待触发事件) || {};
        const recentList = (mvuData.phone && Array.isArray(mvuData.phone.近期动态)) ? mvuData.phone.近期动态 : [];
        let dirty = false;
        data.orders.forEach((o) => {
          if (!o || !o.mvuId || o.eventSynced === false) return;
          if (o.delivery === 'delivered' || o.delivery === 'cancelled' || o.delivery === 'expired') return;
          const ev = pendingMap[o.mvuId];
          if (!ev) {
            const snippet = String(o.items || '').slice(0, 12);
            const isCancelled = snippet && recentList.some((ln) => ln.includes('[已取消]') && ln.includes(snippet));
            const isExpired = snippet && recentList.some((ln) => ln.includes('[已过期]') && ln.includes(snippet));
            o.delivery = isCancelled ? 'cancelled' : (isExpired ? 'expired' : 'delivered');
            dirty = true;
          } else if (ev.状态 === '已完成' || ev.状态 === '已完结' || ev.状态 === '已送达') {
            o.delivery = 'delivered';
            dirty = true;
          } else if (ev.状态 === '已取消') {
            o.delivery = 'cancelled';
            dirty = true;
          }
        });
        if (dirty) save();
        if (root.isConnected && (tab === 'orders' || tab === 'cart')) draw(true);
      }
    };
    draw();
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'miel-go', name: '蜜露速递', routePrefix: 'mg:',
      wheel: { id: 'mg:open', name: '蜜露速递\nMielGo', icon: 'storage', order: 50 },
      getMeta() { return { kicker: 'GHUD / MIELGO', title: '蜜露速递', code: 'MGO-01' }; },
      onEvent(event, data, ctx) {
        if (event === 'chat-context-changed' && portalEl) {
          activeInstance = null;
          portalEl.querySelector('.mg-win').replaceChildren();
        }
        if (event === 'mvu-updated' && data && ctx?.globals) {
          if (ctx.snapshot) ctx.snapshot.mvuStatus = data;
          if (activeInstance) {
            activeInstance.syncFromMvu(data);
          } else {
            const saved = ctx.globals.get(STORAGE_KEY);
            const pendingMap = (data.phone && data.phone.待触发事件) || {};
            const recentList = (data.phone && Array.isArray(data.phone.近期动态)) ? data.phone.近期动态 : [];
            if (saved && Array.isArray(saved.orders)) {
              let dirty = false;
              saved.orders.forEach((o) => {
                if (!o || !o.mvuId || o.eventSynced === false) return;
                if (o.delivery === 'delivered' || o.delivery === 'cancelled' || o.delivery === 'expired') return;
                const ev = pendingMap[o.mvuId];
                if (!ev) {
                  const snippet = String(o.items || '').slice(0, 12);
                  const isCancelled = snippet && recentList.some((ln) => ln.includes('[已取消]') && ln.includes(snippet));
                  const isExpired = snippet && recentList.some((ln) => ln.includes('[已过期]') && ln.includes(snippet));
                  o.delivery = isCancelled ? 'cancelled' : (isExpired ? 'expired' : 'delivered');
                  dirty = true;
                } else if (ev.状态 === '已完成' || ev.状态 === '已完结' || ev.状态 === '已送达') {
                  o.delivery = 'delivered';
                  dirty = true;
                } else if (ev.状态 === '已取消') {
                  o.delivery = 'cancelled';
                  dirty = true;
                }
              });
              if (dirty) ctx.globals.set(STORAGE_KEY, saved);
            }
          }
        }
        if (event === 'snapshot-updated' && portalEl && ctx.globals && hudCtxRef?.globals !== ctx.globals) {
          hudCtxRef = ctx;
          mount(portalEl.querySelector('.mg-win'), ctx);
        }
      },
      render, onLeave: teardown, destroy: teardown
    });
  }
})();
