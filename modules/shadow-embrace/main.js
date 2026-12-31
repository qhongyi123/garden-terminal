(function () {
  'use strict';

  const DEFAULT_TASKS = [];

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
