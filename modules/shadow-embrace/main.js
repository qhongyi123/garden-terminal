(function () {
  'use strict';

  const DEFAULT_TASKS = [
    {
      id: 'se-501', code: 'SE-501', source: '影子市场', grade: 'B',
      title: '灰巷冷库未登记蚀梦封装箱转运',
      client: '黑市掮客·乌鸦', place: '地下黑市三号冷库 → 外环废弃排水闸',
      deadline: '无', reward: '95 影子金币',
      brief: '子夜前将两只铅封温控箱从三号冷库转交给外环闸口接应人，接头暗号「黑雨未停」。途中避开巡防科夜班红外探头，开箱验货即刻结算，失手概不负责。'
    },
    {
      id: 'se-502', code: 'SE-502', source: '堕天使', grade: 'A',
      title: '截获东区外勤排班表与盲区密钥',
      client: '绯羽·三阶', place: '花萼层东翼中继终端',
      deadline: '无', reward: '180 影子金币 + 绯羽人情',
      brief: '我需要下周东区巡防科夜间换防路线与两处次领域监控盲区密钥。不限手段拷贝进空白晶片后放在永不凋谢的乐园西门花坛石砖下，别惊动圣母系统。'
    },
    {
      id: 'se-503', code: 'SE-503', source: '影子市场', grade: 'C',
      title: '花棘流出特种拘束器配件清点交接',
      client: '灰巷当铺', place: '旧城区废铁站二层暗门',
      deadline: '无', reward: '1400 花园币',
      brief: '一批改装过的电磁拘束器锁扣刚脱手，需懂行的人到暗门核对编号并带离废铁站，交付至指定寄存柜。全程关闭随身终端定位，切忌穿制式军装露面。'
    },
    {
      id: 'se-504', code: 'SE-504', source: '堕天使', grade: 'S',
      title: '夜雾安全屋掩护与高纯原液补给',
      client: '折翼夜莺', place: '地表南区废弃教堂地下室',
      deadline: '无', reward: '320 影子金币',
      brief: '我的一位同族刚从讨伐部队围剿中脱身，暂避在南区旧教堂地下。携三支高纯度原液补给前往，并在外围放风两小时；若遇巡防官靠近，自行想办法引开。'
    },
    {
      id: 'se-505', code: 'SE-505', source: '影子市场', grade: 'B',
      title: '黑市夜间拍卖会外围盯梢与暗号放行',
      client: '无名拍卖官', place: '影子市场 · 暗廊入口',
      deadline: '无', reward: '110 影子金币',
      brief: '今晚地下拍卖会将放出多件敏感违禁品，需一名熟悉花园巡防官作派的人在暗廊外围盯梢三小时，识别便衣暗探并按暗号放行持牌买主。'
    }
  ];

  const icons = {
    mark: 'M12 2L3 14l9 8 9-8zM12 2v20M3 14l9-4 9 4',
    close: 'M5 5l14 14M19 5L5 19',
    refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6'
  };
  const icon = (k) => '<svg class="se-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[k] + '"/></svg>';
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const key = 'shadowEmbrace.v2';

  function mount(root, ctx) {
    const vars = ctx.globals;
    const saved = vars?.get(key);
    const state = (saved && typeof saved === 'object' && Array.isArray(saved.tasks))
      ? { tasks: saved.tasks, claimed: saved.claimed && typeof saved.claimed === 'object' ? saved.claimed : {} }
      : { tasks: DEFAULT_TASKS.map((t) => ({ ...t })), claimed: {} };

    let filter = '全部';
    let busy = false;

    function save() {
      Promise.resolve(vars?.set(key, state)).catch(() => false);
    }

    async function syncMvuTask(task, claimed) {
      if (!ctx?.bridge?.request) return;
      try {
        await ctx.bridge.request('mvu:upsertTask', {
          title: '【暗影之拥】' + task.title,
          难度: ['D', 'C', 'B', 'A', 'S'].includes(task.grade) ? task.grade : 'B',
          状态: claimed ? '进行中' : '已取消',
          期限: task.deadline || '无',
          报酬: task.reward || '无',
          目标: '[' + task.source + ' · ' + task.client + ' · ' + task.place + '] ' + task.brief
        });
      } catch (_) {}
    }

    async function toggleClaim(id) {
      const task = state.tasks.find((t) => t.id === id);
      if (!task) return;
      const next = !state.claimed[id];
      if (next) state.claimed[id] = true;
      else delete state.claimed[id];
      save();
      draw();
      await syncMvuTask(task, next);
      ctx.showToast?.(next ? ('SHADOW // 已领取委托：' + task.title) : ('SHADOW // 已取消领取：' + task.title));
    }

    async function refreshTasks() {
      if (busy) return;
      const P = window.LPShadowEmbracePrompts;
      if (!ctx?.bridge?.request || !P?.buildRefreshTasksPrompt) {
        ctx.showToast?.('SHADOW // 当前为离线预览模式');
        return;
      }
      busy = true;
      draw();
      try {
        let fCtx = null;
        try { fCtx = await ctx.bridge.request('host:getForumContext', { mode: 'shadow' }); } catch (_) {}
        const sourceFilter = (filter === '影子市场' || filter === '堕天使') ? filter : '';
        const req = P.buildRefreshTasksPrompt({
          source: sourceFilter,
          count: 5,
          worldBook: (fCtx && fCtx.worldBook) || '',
          shadowGuide: (fCtx && fCtx.shadowGuide) || ''
        });
        const res = await ctx.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const parsed = P.parseJsonSafe(res && res.text);
        const rawList = Array.isArray(parsed && parsed.tasks) ? parsed.tasks : (Array.isArray(parsed) ? parsed : []);
        if (!rawList.length) throw new Error('未解析出有效委托，请重试');
        const ts = Date.now().toString(36);
        const fresh = rawList.slice(0, 8).map((item, idx) => ({
          id: 'se-' + ts + '-' + idx,
          code: String(item.code || ('SE-' + (600 + idx))),
          source: item.source === '堕天使' ? '堕天使' : '影子市场',
          grade: ['D', 'C', 'B', 'A', 'S'].includes(String(item.grade || '').toUpperCase()) ? String(item.grade).toUpperCase() : 'B',
          title: String(item.title || '地下匿名委托'),
          client: String(item.client || '匿名委托人'),
          place: String(item.place || '影子市场'),
          deadline: String(item.deadline || '无'),
          reward: String(item.reward || '100 影子金币'),
          brief: String(item.brief || '')
        }));
        // 保留已领取的委托 + 写入最新刷出的委托
        const keptClaimed = state.tasks.filter((t) => state.claimed[t.id]);
        state.tasks = keptClaimed.concat(fresh);
        save();
        ctx.showToast?.('SHADOW // 已刷新 ' + fresh.length + ' 条地下委托');
      } catch (err) {
        ctx.showToast?.('SHADOW // ' + ((err && err.message) || '刷新失败'));
      } finally {
        busy = false;
        draw();
      }
    }

    function draw() {
      const claimedCount = state.tasks.filter((t) => state.claimed[t.id]).length;
      const filters = [
        ['全部', '全部'],
        ['影子市场', '影子市场'],
        ['堕天使', '堕天使'],
        ['已领取', '已领取 (' + claimedCount + ')']
      ];
      const list = state.tasks.filter((t) => {
        if (filter === '影子市场' || filter === '堕天使') return t.source === filter;
        if (filter === '已领取') return Boolean(state.claimed[t.id]);
        return true;
      });

      root.innerHTML =
        '<header class="se-hdr">' +
          '<div class="se-brand">' + icon('mark') + '<span>暗影之拥</span><small>SHADOW EMBRACE</small></div>' +
          '<div class="se-hdr-acts">' +
            '<button type="button" class="se-ref-btn" data-se="refresh"' + (busy ? ' disabled' : '') + '>' + icon('refresh') + '<span>' + (busy ? '刷新中...' : '刷新委托') + '</span></button>' +
            '<button type="button" class="se-x-btn" data-se="exit" aria-label="关闭应用">' + icon('close') + '</button>' +
          '</div>' +
        '</header>' +
        '<div class="se-bar">' +
          filters.map(([k, lbl]) => '<button type="button" class="se-tab' + (filter === k ? ' is-on' : '') + '" data-se="filter:' + k + '">' + esc(lbl) + '</button>').join('') +
        '</div>' +
        '<main class="se-list">' +
          (list.length
            ? list.map((t) => {
                const isClaimed = Boolean(state.claimed[t.id]);
                const isAngel = t.source === '堕天使';
                return '<article class="se-card' + (isClaimed ? ' is-claimed' : '') + '">' +
                  '<div class="se-card-top">' +
                    '<span class="se-src' + (isAngel ? ' is-angel' : '') + '">' + esc(t.source) + '</span>' +
                    '<span class="se-grade">' + esc(t.grade) + '级</span>' +
                    '<span class="se-code">' + esc(t.code) + '</span>' +
                    '<span class="se-reward">' + esc(t.reward) + '</span>' +
                  '</div>' +
                  '<h2 class="se-title">' + esc(t.title) + '</h2>' +
                  '<div class="se-meta">' + esc(t.client) + ' · ' + esc(t.place) + (t.deadline && t.deadline !== '无' ? (' · 期限 ' + esc(t.deadline)) : '') + '</div>' +
                  '<p class="se-brief">' + esc(t.brief) + '</p>' +
                  '<div class="se-foot">' +
                    '<button type="button" class="se-claim-btn' + (isClaimed ? ' is-claimed' : '') + '" data-se="toggle:' + esc(t.id) + '">' +
                      (isClaimed ? '✓ 已领取（再次点击取消）' : '领取委托') +
                    '</button>' +
                  '</div>' +
                '</article>';
              }).join('')
            : '<div class="se-empty">当前筛选下暂无委托</div>') +
        '</main>';
    }

    root.onclick = (e) => {
      const b = e.target.closest('[data-se]');
      if (!b) return;
      const act = b.getAttribute('data-se') || '';
      if (act === 'exit') return closeBack();
      if (act === 'refresh') return refreshTasks();
      if (act.startsWith('filter:')) {
        filter = act.slice(7);
        draw();
        return;
      }
      if (act.startsWith('toggle:')) {
        toggleClaim(act.slice(7));
      }
    };

    draw();
  }

  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null;
  const syncOrient = () => {
    const root = portalEl?.querySelector('.se-win');
    if (root) root.dataset.orientation = window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
  };
  const setFocus = (on) => document.getElementById('ef-stage')?.classList.toggle('is-app-focus', on);
  function teardown() {
    if (!portalEl) return;
    clearTimeout(enterTimer); clearTimeout(closeTimer);
    enterTimer = closeTimer = null;
    setFocus(false);
    window.removeEventListener('resize', syncOrient);
    window.removeEventListener('orientationchange', syncOrient);
    portalEl.remove(); portalEl = hudCtxRef = null;
  }
  function closeBack() {
    if (closeTimer || !portalEl) return;
    portalEl.classList.remove('is-entering');
    portalEl.classList.add('is-closing');
    closeTimer = setTimeout(() => {
      if (hudCtxRef?.openSection) hudCtxRef.openSection('home'); else teardown();
    }, 280);
  }
  function render(_body, ctx) {
    if (typeof document === 'undefined' || !document.body) return;
    teardown(); hudCtxRef = ctx;
    portalEl = document.createElement('div');
    portalEl.id = 'se-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML = '<div class="ef-stub-bg" aria-hidden="true"></div><div class="ef-stub-win se-win"></div>';
    syncOrient();
    mount(portalEl.querySelector('.se-win'), ctx);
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
    id: 'shadow-embrace', name: '暗影之拥', routePrefix: 'se:', hideFromHome: true,
    wheel: { id: 'se:open', name: '暗影之拥\nShadow', icon: 'region', order: 80, glitchFlip: true },
    getMeta() { return { kicker: 'GHUD / SHADOW', title: '暗影之拥', code: 'SHD-01' }; },
    onEvent(event, _payload, ctx) {
      if (!portalEl) return;
      const root = portalEl.querySelector('.se-win');
      if (event === 'chat-context-changed') {
        root.replaceChildren();
        root.onclick = null;
        hudCtxRef = { ...hudCtxRef, globals: null };
      } else if (event === 'snapshot-updated' && ctx.globals && ctx.globals !== hudCtxRef.globals) {
        hudCtxRef = { ...ctx, openSection: hudCtxRef.openSection };
        mount(root, hudCtxRef);
      }
    },
    render, onLeave: teardown, destroy: teardown
  });
})();
