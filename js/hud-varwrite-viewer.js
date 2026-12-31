(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function safeJson(val, limit) {
    try {
      const s = JSON.stringify(val, null, 2);
      if (limit && s && s.length > limit) return s.slice(0, limit) + '\n…（已截断，共 ' + s.length + ' 字符）';
      return s || 'null';
    } catch (_) {
      return String(val);
    }
  }

  function nowClock() {
    return new Date().toLocaleTimeString('zh-CN', { hour12: false });
  }

  const extraAppSpecs = [];
  function registerAppSpec(spec) {
    if (!spec || !spec.id) return false;
    const idx = extraAppSpecs.findIndex((x) => x.id === spec.id);
    if (idx >= 0) extraAppSpecs[idx] = spec;
    else extraAppSpecs.push(spec);
    return true;
  }

  const BUILTIN_APP_CONTRACTS = [
    {
      id: 'miel-go', app: '🍱 蜜露速递 (miel-go)', file: 'web-hud/modules/miel-go/main.js',
      target: 'stat_data.小手机.待触发事件[id] + stat_data.经济.花园币 + stat_data.小手机.近期动态(仅玩家可见)',
      rpc: 'mvu:adjustEconomy / mvu:upsertPhoneEvent',
      triggers: [
        '下单结算：先调 mvu:adjustEconomy 实时扣除花园币（余额不足拦截），再按世界时间 + 随机 20~40 分钟生成精确预计送达时刻，写入 类型="外卖配送"、状态="待触发"',
        '三楼预约：自动将相对时段折算为 YYYY/MM/DD HH:MM 写入 类型="服务预约"、状态="待触发"',
        '确认收货 / 取消订单 / AI 完结：自动归档至 近期动态（仅玩家状态栏可见）并从 待触发事件 删除，逾期超过 3 天自动失效清理',
        '反向回写：监听 mvu-updated，若事件被 AI remove 或归档清理，自动同步本地订单为已送达/已取消/已失效'
      ]
    },
    {
      id: 'pollen-date', app: '🌸 花粉 (pollen-date)', file: 'web-hud/modules/pollen-date/main.js',
      target: 'stat_data.小手机.持续状态.花粉邀约信号 + 待触发事件[dateId] + ctx.globals["pollenDate.v2"]',
      rpc: 'mvu:updatePhoneState / mvu:upsertPhoneEvent',
      triggers: [
        '发布/撤回今晚邀约信号：写入 持续状态.花粉邀约信号（撤回或过夜后写回 "无"）',
        '对方确认赴约：将时段折算为 YYYY/MM/DD HH:MM 写入 待触发事件[dateId]，类型="花粉约见"、状态="待触发"',
        '取消约见 / AI 完结：自动移出 待触发事件 并归档至仅玩家可见的 近期动态，逾期超过 3 天自动清理'
      ]
    },
    {
      id: 'flower-net', app: '🌷 花之网 (flower-net)', file: 'web-hud/modules/flower-net/main.js',
      target: 'stat_data.小手机.近期动态(仅玩家可见) + 持续状态.花之网热度 + ctx.globals["flowerNet.v2"]',
      rpc: 'mvu:updatePhoneState',
      triggers: [
        '快捷发帖 / 完整发布图文或视频：写入 recentPost 推入 近期动态（最多保留最新 12 条，仅玩家状态栏可见、不注入 AI）',
        '同步更新 持续状态.花之网热度（含当前粉丝数与活跃描述，供 AI 承接舆论反响）',
        '全量帖子/粉丝/评论持久化在 ctx.globals["flowerNet.v2"]'
      ]
    },
    {
      id: 'garden-forum', app: '📋 花园论坛 (garden-forum)', file: 'web-hud/modules/garden-forum/main.js',
      target: 'stat_data.任务[title] + storage:garden_forum_<chatId>_data',
      rpc: 'host:forumAction (claim-task) / mvu:upsertTask',
      triggers: [
        '任务大厅接取任务：通过 host:forumAction(claim-task) 写入 stat_data.任务（难度/简述/期限/报酬/状态="进行中"）并通知酒馆',
        '各花区公告/交流帖/任务/运势缓存至 storage:garden_forum_<chatId>_data'
      ]
    },
    {
      id: 'world-map', app: '🗺️ 世界地图 (world-map)', file: 'web-hud/modules/world-map/main.js',
      target: 'ctx.globals["worldRegion"]',
      rpc: 'ctx.globals.set("worldRegion", payload)',
      triggers: [
        '手动切换花区或恢复自动定位：写入 worldRegion（flowerId/isoCode/city/ipLabel/mode/source）',
        '广播 shared-state:worldRegion 事件，论坛与终端即时同步 IP 属地（不改写角色真实剧情地点）'
      ]
    },
    {
      id: 'baoju-net', app: '🎬 爆菊网 (baoju-net)', file: 'web-hud/modules/baoju-net/main.js',
      target: 'stat_data.经济.花园币 + ctx.globals["baojuNet.v1"]',
      rpc: 'mvu:adjustEconomy / ctx.globals.set("baojuNet.v1", state)',
      triggers: [
        '解锁会员制影厅：调 mvu:adjustEconomy 一次性扣除 1000 花园币（requireSufficient:true），成功后持久化 vipUnlocked=true',
        '刷新影片 / 下载完整正片 / 论坛发帖与回帖 / 发布视频与收藏：按当前 chatId 持久化在 ctx.globals["baojuNet.v1"]'
      ]
    },
    {
      id: 'garden-terminal', app: '💬 花园终端 (garden-terminal)', file: 'web-hud/modules/garden-terminal/store.js',
      target: 'worldbook:[花园终端]* + storage:garden_terminal_*',
      rpc: 'worldbook:syncGardenChat / storage:set',
      triggers: [
        '私聊/群聊新增消息：按存档和会话同步至关闭的聊天记录总库，切换话题时另存上一话题摘要至聊天记忆库',
        '联系人/草稿/表情/朋友圈按 chatId 隔离保存在 storage:garden_terminal_*'
      ]
    },
    {
      id: 'enter-garden', app: '⚔️ 进入花园 (enter-garden)', file: 'web-hud/modules/enter-garden/combat-ui.js',
      target: 'stat_data.战斗（状态/交战态度/队伍） + 正文楼层',
      rpc: 'mvu:setCombatAttitude / mvu:resetCombat / host:sendChatMessage / host:rewriteChatFloor',
      triggers: [
        '迎战面板点选标准战斗态度时：联动 mvu:setCombatAttitude 同步写入 stat_data.战斗.交战态度，与状态栏双向互通',
        '战斗结算发回战报后：调用 mvu:resetCombat 将 stat_data.战斗 重置为「未交战」、态度重置为「稳重周全」并清空双方队伍'
      ]
    }
  ];

  const NAV_ITEMS = [
    { id: 'live-feed', icon: '⚡', name: '实时写入流', group: '实时监控' },
    { id: 'mvu-economy', icon: '💰', name: '经济变量', group: 'MVU · 经济' },
    { id: 'phone-events', icon: '📱', name: '待触发事件', group: 'MVU · 小手机' },
    { id: 'phone-state', icon: '📡', name: '持续状态与动态', group: 'MVU · 小手机' },
    { id: 'mvu-tasks', icon: '📋', name: '任务档案写入', group: 'MVU · 任务' },
    { id: 'mvu-combat', icon: '⚔️', name: '战局与物品栏', group: 'MVU · 其他' },
    { id: 'globals-edit', icon: '🔗', name: '共享变量调试', group: 'ctx.globals' },
    { id: 'contracts', icon: '🧩', name: '各 APP 写入契约', group: '开发参考' }
  ];

  function fieldTable(rows) {
    return '<div class="dv-kv-grid">' + rows.map((r) => (
      '<div class="dv-kv-row">' +
        '<span class="dv-kv-k">' + esc(r[0]) + '</span>' +
        '<span class="dv-kv-v"><b>' + esc(r[1]) + '</b>' + (r[2] ? (' — ' + esc(r[2])) : '') + '</span>' +
      '</div>'
    )).join('') + '</div>';
  }

  function open(ctx) {
    if (typeof document === 'undefined' || !document.body) return;
    const prev = document.getElementById('ef-vw-modal');
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    let activeTab = 'phone-events';
    let feedFilter = 'all';
    let closed = false;

    const state = {
      mvu: (ctx && ctx.snapshot && ctx.snapshot.mvuStatus) || {},
      globals: (window.LPHudModules && window.LPHudModules.globals && window.LPHudModules.globals())
        ? window.LPHudModules.globals().list() : {},
      lastSync: nowClock(),
      busy: false
    };

    const drafts = {
      economy: { 花园币: 3000, 工作积分: 0, 影子金币: 0, deltaGardenCoins: '', deltaWorkPoints: '', deltaShadowCoins: '', reason: '' },
      event: { id: 'evt-custom-01', 类型: '其他日程', 来源: '小手机', 触发时机: '稍后', 地点: '花园基地 · 花冠层', 对象: '无', 摘要: '', 状态: '待触发' },
      phoneState: { 花粉邀约信号: '无', 花之网热度: '无', recentPost: '' },
      task: { title: '自定义巡防任务', 难度: 'C', 状态: '进行中', 期限: '2115/04/15 22:00', 报酬: '400 花园币', 目标: '', 线索: '' },
      combatAttitude: '稳重周全',
      invDelete: '',
      globalKey: 'customApp.v1',
      globalJson: '{\n  "enabled": true,\n  "note": "新 APP 调试变量"\n}'
    };

    const COMBAT_ATTITUDE_OPTS = ['稳重周全', '全力死战', '伺机脱身', '交涉周旋', '魅惑勾引', '示弱屈从'];

    function syncDraftsFromMvu(force) {
      const ph = (state.mvu && state.mvu.phone) || {};
      const st = ph.持续状态 || {};
      const ec = (state.mvu && state.mvu.economy) || {};
      const cb = (state.mvu && state.mvu.combat) || {};
      if (force) {
        drafts.phoneState.花粉邀约信号 = st.花粉邀约信号 || '无';
        drafts.phoneState.花之网热度 = st.花之网热度 || '无';
        drafts.economy.花园币 = ec.花园币 != null ? ec.花园币 : 3000;
        drafts.economy.工作积分 = ec.工作积分 != null ? ec.工作积分 : 0;
        drafts.economy.影子金币 = ec.影子金币 != null ? ec.影子金币 : 0;
        if (cb.attitude && COMBAT_ATTITUDE_OPTS.includes(cb.attitude)) drafts.combatAttitude = cb.attitude;
      }
    }
    syncDraftsFromMvu(true);

    const mask = document.createElement('div');
    mask.id = 'ef-vw-modal';
    mask.className = 'bp-mask';
    document.body.appendChild(mask);

    const unsubLog = (window.LPHudWriteLog && typeof window.LPHudWriteLog.subscribe === 'function')
      ? window.LPHudWriteLog.subscribe(() => {
          if (closed) return;
          const g = window.LPHudModules && window.LPHudModules.globals && window.LPHudModules.globals();
          if (g) state.globals = g.list();
          state.lastSync = nowClock();
          paint(false);
        })
      : () => {};

    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => {
      closed = true;
      window.removeEventListener('keydown', onKey);
      unsubLog();
      if (mask.parentNode) mask.parentNode.removeChild(mask);
    };
    window.addEventListener('keydown', onKey);
    mask.addEventListener('click', (e) => { if (e.target === mask) close(); });

    if (ctx && ctx.bridge && typeof ctx.bridge.onEvent === 'function') {
      ctx.bridge.onEvent('mvu-updated', (mvuData) => {
        if (closed) return;
        if (mvuData) state.mvu = mvuData;
        state.lastSync = nowClock();
        paint(false);
      });
    }

    function copyText(txt, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(txt || '')).then(
          () => ctx && ctx.showToast && ctx.showToast(msg || 'COPIED // 已复制'),
          () => ctx && ctx.showToast && ctx.showToast('复制失败，请手动框选复制')
        );
      } else if (ctx && ctx.showToast) {
        ctx.showToast('请直接框选内容复制');
      }
    }

    async function refreshState(silent) {
      if (closed) return;
      const g = window.LPHudModules && window.LPHudModules.globals && window.LPHudModules.globals();
      if (g) state.globals = g.list();
      if (ctx && ctx.bridge && typeof ctx.bridge.request === 'function') {
        const res = await ctx.bridge.request('mvu:getStatus', {}).catch(() => null);
        if (res) {
          state.mvu = res;
          syncDraftsFromMvu(true);
        }
      }
      state.lastSync = nowClock();
      if (!silent && ctx && ctx.showToast) ctx.showToast('VARWRITE // 已同步最新变量快照');
      if (!closed) paint(false);
    }

    function buildEconomyPayload() {
      const p = {};
      if (String(drafts.economy.deltaGardenCoins).trim() !== '') p.deltaGardenCoins = Number(drafts.economy.deltaGardenCoins);
      else p.花园币 = Number(drafts.economy.花园币) || 0;
      if (String(drafts.economy.deltaWorkPoints).trim() !== '') p.deltaWorkPoints = Number(drafts.economy.deltaWorkPoints);
      else p.工作积分 = Number(drafts.economy.工作积分) || 0;
      if (String(drafts.economy.deltaShadowCoins).trim() !== '') p.deltaShadowCoins = Number(drafts.economy.deltaShadowCoins);
      else p.影子金币 = Number(drafts.economy.影子金币) || 0;
      if (String(drafts.economy.reason || '').trim()) p.reason = String(drafts.economy.reason).trim();
      return p;
    }

    function getPreviewInfo() {
      const phone = (state.mvu && state.mvu.phone) || { 待触发事件: {}, 持续状态: {}, 近期动态: [] };
      if (activeTab === 'mvu-economy') {
        const p = buildEconomyPayload();
        return {
          title: 'mvu:adjustEconomy 载荷',
          payload: p,
          code: "await ctx.bridge.request('mvu:adjustEconomy', " + safeJson(p) + ');',
          liveTitle: '当前 stat_data.经济',
          liveVal: (state.mvu && state.mvu.economy) || { 花园币: 3000, 工作积分: 0, 影子金币: 0 }
        };
      }

      if (activeTab === 'phone-events') {
        const p = Object.assign({}, drafts.event);
        return {
          title: 'mvu:upsertPhoneEvent 载荷',
          payload: p,
          code: "await ctx.bridge.request('mvu:upsertPhoneEvent', " + safeJson(p) + ');',
          liveTitle: '当前 stat_data.小手机.待触发事件',
          liveVal: phone.待触发事件 || {}
        };
      }
      if (activeTab === 'phone-state') {
        const p = { 花粉邀约信号: drafts.phoneState.花粉邀约信号, 花之网热度: drafts.phoneState.花之网热度 };
        if (drafts.phoneState.recentPost.trim()) p.recentPost = drafts.phoneState.recentPost.trim();
        return {
          title: 'mvu:updatePhoneState 载荷',
          payload: p,
          code: "await ctx.bridge.request('mvu:updatePhoneState', " + safeJson(p) + ');',
          liveTitle: '当前 stat_data.小手机.(持续状态 + 近期动态)',
          liveVal: { 持续状态: phone.持续状态 || {}, 近期动态: phone.近期动态 || [] }
        };
      }
      if (activeTab === 'mvu-tasks') {
        const p = Object.assign({}, drafts.task);
        if (!String(p.线索 || '').trim()) delete p.线索;
        return {
          title: 'mvu:upsertTask 载荷',
          payload: p,
          code: "await ctx.bridge.request('mvu:upsertTask', " + safeJson(p) + ');',
          liveTitle: '当前 stat_data.任务',
          liveVal: (state.mvu && state.mvu.tasks) || []
        };
      }
      if (activeTab === 'mvu-combat') {
        return {
          title: 'mvu:setCombatAttitude / mvu:resetCombat / mvu:deleteInventoryItem',
          payload: drafts.invDelete ? { itemName: drafts.invDelete } : { attitude: drafts.combatAttitude },
          code: drafts.invDelete
            ? ("await ctx.bridge.request('mvu:deleteInventoryItem', { itemName: " + JSON.stringify(drafts.invDelete) + ' });')
            : ("await ctx.bridge.request('mvu:setCombatAttitude', { attitude: " + JSON.stringify(drafts.combatAttitude) + ' });'),
          liveTitle: '当前 stat_data.(战斗 / 物品栏 / 特殊界面)',
          liveVal: {
            战斗: (state.mvu && state.mvu.combat) || {},
            物品栏: (state.mvu && state.mvu.user && state.mvu.user.inventory) || {},
            特殊界面: (state.mvu && state.mvu.special) || null
          }
        };
      }
      if (activeTab === 'globals-edit') {
        let parsed = drafts.globalJson;
        try { parsed = JSON.parse(drafts.globalJson); } catch (_) { parsed = '(JSON 语法尚未闭合)'; }
        return {
          title: 'ctx.globals.set 写入载荷',
          payload: { key: drafts.globalKey, value: parsed },
          code: 'await ctx.globals.set(' + JSON.stringify(drafts.globalKey) + ', ' + (typeof parsed === 'string' ? drafts.globalJson : safeJson(parsed)) + ');',
          liveTitle: '当前 ctx.globals 全量快照',
          liveVal: state.globals || {}
        };
      }
      return {
        title: '全量 MVU + 共享变量快照',
        payload: { phone, tasks: (state.mvu && state.mvu.tasks) || [], globalsKeys: Object.keys(state.globals || {}) },
        code: "// 任意新 APP 注册自定义写入契约：\nwindow.LPHudVarWriteViewer.registerAppSpec({ id: 'my-app', app: '新APP', file: '...', target: '...', rpc: '...', triggers: ['...'] });",
        liveTitle: '当前 stat_data.小手机',
        liveVal: phone
      };
    }

    function renderMiddle() {
      const phone = (state.mvu && state.mvu.phone) || { 待触发事件: {}, 持续状态: {}, 近期动态: [] };
      const allLogs = (window.LPHudWriteLog && window.LPHudWriteLog.getAll()) || [];

      if (activeTab === 'live-feed') {
        const filtered = feedFilter === 'all' ? allLogs : allLogs.filter((x) => x.channel === feedFilter);
        const filterBar = ['all', 'mvu', 'globals', 'worldbook', 'storage', 'host'].map((ch) => (
          '<button type="button" class="bp-opt-chip' + (feedFilter === ch ? ' is-on' : '') + '" data-vw-filt="' + ch + '">' +
            (ch === 'all' ? '全部' : ch.toUpperCase()) +
          '</button>'
        )).join('');
        const listHtml = filtered.length ? filtered.map((it) => (
          '<section class="bp-part-card">' +
            '<div class="bp-part-hdr">' +
              '<div class="bp-part-l"><span class="bp-role-tag ' + (it.ok ? 'is-sys' : 'is-usr') + '">' + esc(String(it.channel || 'rpc').toUpperCase()) + '</span><strong>' + esc(it.target || it.method) + '</strong></div>' +
              '<span class="bp-req-tag">' + esc(it.time) + (it.ok ? ' · OK' : ' · ERR') + '</span>' +
            '</div>' +
            '<div class="dv-card-body">' +
              '<div class="dv-sub-meta">' + esc(it.method) + ' — ' + esc(it.summary) + (it.error ? ('｜错误：' + esc(it.error)) : '') + '</div>' +
              '<pre class="bp-part-pre">' + esc(safeJson(it.payload, 900)) + '</pre>' +
            '</div>' +
          '</section>'
        )).join('') : '<div class="dv-empty">本次会话暂未捕获到匹配通道的变量写入记录。任意 APP 执行写入、或在本面板中点击「立即写入」后都会实时显示在此。</div>';

        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">LIVE</span><strong>实时写入通道筛选（共 ' + allLogs.length + ' 条）</strong></div>' +
            '<button type="button" class="bp-copy-btn" id="vw-clear-log">清空记录</button></div>' +
          '<div class="bp-opt-row" style="padding-bottom:10px">' + filterBar + '</div>' +
        '</section>' + listHtml;
      }

      if (activeTab === 'mvu-economy') {
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">SCHEMA</span><strong>独立经济变量（stat_data.经济）</strong></div><span class="bp-req-tag">mvu:adjustEconomy</span></div>' +
          '<div class="dv-card-body">' + fieldTable([
            ['花园币', '非负整数 (默认 3000)', '全球通用电子货币，基层巡防官基本月薪 3000'],
            ['工作积分', '非负整数 (默认 0)', '花园体制内绩效与专控权限点，不可用花园币直接买'],
            ['影子金币', '非负整数 (默认 0)', '影子市场实体硬通货（常态 1 枚 ≈ 100 花园币）']
          ]) + '</div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">EDITOR</span><strong>实时设置绝对余额或输入增减量（增量优先）</strong></div></div>' +
          '<div class="vw-form">' +
            '<label><span>花园币（绝对值）</span><input type="number" min="0" data-vw-ec="花园币" value="' + esc(drafts.economy.花园币) + '"></label>' +
            '<label><span>花园币增减（如 -45 / +300）</span><input data-vw-ec="deltaGardenCoins" placeholder="留空则按左侧绝对值写入" value="' + esc(drafts.economy.deltaGardenCoins) + '"></label>' +
            '<label><span>工作积分（绝对值）</span><input type="number" min="0" data-vw-ec="工作积分" value="' + esc(drafts.economy.工作积分) + '"></label>' +
            '<label><span>工作积分增减（如 +15）</span><input data-vw-ec="deltaWorkPoints" placeholder="留空则按左侧绝对值写入" value="' + esc(drafts.economy.deltaWorkPoints) + '"></label>' +
            '<label><span>影子金币（绝对值）</span><input type="number" min="0" data-vw-ec="影子金币" value="' + esc(drafts.economy.影子金币) + '"></label>' +
            '<label><span>影子金币增减（如 +2）</span><input data-vw-ec="deltaShadowCoins" placeholder="留空则按左侧绝对值写入" value="' + esc(drafts.economy.deltaShadowCoins) + '"></label>' +
            '<label class="is-full"><span>事由备注（写入日志与小信箱）</span><input data-vw-ec="reason" placeholder="例：蜜露速递点单 / 爆菊网开通会员" value="' + esc(drafts.economy.reason) + '"></label>' +
          '</div>' +
          '<div class="vw-acts"><button type="button" class="bp-tab is-on" id="vw-write-econ">💰 立即写入经济变量</button></div>' +
        '</section>';
      }

      if (activeTab === 'phone-events') {
        const existingKeys = Object.keys(phone.待触发事件 || {});
        const chipsHtml = existingKeys.length
          ? '<div class="bp-opt-row" style="padding-bottom:8px">' + existingKeys.map((k) => (
              '<button type="button" class="bp-opt-chip' + (drafts.event.id === k ? ' is-on' : '') + '" data-vw-pick-evt="' + esc(k) + '">' + esc(k) + '</button>'
            )).join('') + '</div>'
          : '<div class="dv-empty" style="margin:6px 11px 10px">当前无已存事件，可直接填写下方表单写入一条新事件。</div>';

        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">SCHEMA</span><strong>字段约束（stat_data.小手机.待触发事件[id]）</strong></div><span class="bp-req-tag">mvu:upsertPhoneEvent</span></div>' +
          '<div class="dv-card-body">' + fieldTable([
            ['id / key', 'string (≤64)', '事件唯一标识，重复写入将原地合并更新'],
            ['类型', 'enum', '外卖配送 | 服务预约 | 花粉约见 | 其他日程'],
            ['来源 / 对象', 'string', '触发该事件的 APP 名与关联人物/NPC'],
            ['触发时机 / 地点', 'string', '剧情何时何地触发（供 AI 叙事读取）'],
            ['摘要', 'string (≤180)', '具体内容、备注、边界默契等核心信息'],
            ['状态', 'enum', '待触发 | 进行中 | 已完结 | 已取消（AI 改为已完结会反向同步蜜露速递）']
          ]) + '</div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">EDITOR</span><strong>点选已有事件或实时编辑写入</strong></div></div>' +
          chipsHtml +
          '<div class="vw-form">' +
            '<label><span>事件 ID</span><input data-vw-evt="id" value="' + esc(drafts.event.id) + '"></label>' +
            '<label><span>类型</span><select data-vw-evt="类型">' + ['外卖配送', '服务预约', '花粉约见', '其他日程'].map((o) => '<option value="' + o + '"' + (drafts.event.类型 === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
            '<label><span>来源</span><input data-vw-evt="来源" value="' + esc(drafts.event.来源) + '"></label>' +
            '<label><span>状态</span><select data-vw-evt="状态">' + ['待触发', '进行中', '已完结', '已取消'].map((o) => '<option value="' + o + '"' + (drafts.event.状态 === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
            '<label><span>触发时机</span><input data-vw-evt="触发时机" value="' + esc(drafts.event.触发时机) + '"></label>' +
            '<label><span>地点</span><input data-vw-evt="地点" value="' + esc(drafts.event.地点) + '"></label>' +
            '<label><span>对象</span><input data-vw-evt="对象" value="' + esc(drafts.event.对象) + '"></label>' +
            '<label class="is-full"><span>摘要（≤180字）</span><textarea rows="2" data-vw-evt="摘要">' + esc(drafts.event.摘要) + '</textarea></label>' +
          '</div>' +
          '<div class="vw-acts">' +
            '<button type="button" class="bp-tab is-on" id="vw-write-evt">⚡ 立即写入待触发事件</button>' +
            '<button type="button" class="bp-close" id="vw-del-evt">🗑 移除该 ID 事件</button>' +
          '</div>' +
        '</section>';
      }

      if (activeTab === 'phone-state') {
        const recList = Array.isArray(phone.近期动态) ? phone.近期动态 : [];
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">SCHEMA</span><strong>字段约束（持续状态 &amp; 近期动态）</strong></div><span class="bp-req-tag">mvu:updatePhoneState</span></div>' +
          '<div class="dv-card-body">' + fieldTable([
            ['花粉邀约信号', 'string', '花粉 APP 发布的今晚匿名邀约（空/撤回写回 "无"）'],
            ['花之网热度', 'string', '花之网发帖后的实时热度与粉丝描述（空写回 "无"）'],
            ['recentPost', 'string (≤140)', '单条追加至 近期动态 头部，自动去重并截断保留最新 12 条（与状态栏日志共享）']
          ]) + '</div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">EDITOR</span><strong>实时调整持续状态与推送近期动态</strong></div></div>' +
          '<div class="vw-form">' +
            '<label class="is-full"><span>花粉邀约信号</span><input data-vw-ps="花粉邀约信号" value="' + esc(drafts.phoneState.花粉邀约信号) + '"></label>' +
            '<label class="is-full"><span>花之网热度</span><input data-vw-ps="花之网热度" value="' + esc(drafts.phoneState.花之网热度) + '"></label>' +
            '<label class="is-full"><span>追加一条近期动态（留空则仅更新上方两项）</span><input data-vw-ps="recentPost" placeholder="例：【新APP】刚完成一次紧急巡防打卡" value="' + esc(drafts.phoneState.recentPost) + '"></label>' +
          '</div>' +
          '<div class="vw-acts">' +
            '<button type="button" class="bp-tab is-on" id="vw-write-ps">⚡ 立即写入持续状态 / 动态</button>' +
            '<button type="button" class="bp-close" id="vw-clear-recent">🧹 清空近期动态 (' + recList.length + ')</button>' +
          '</div>' +
        '</section>';
      }

      if (activeTab === 'mvu-tasks') {
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">SCHEMA</span><strong>字段约束（stat_data.任务[title]）</strong></div><span class="bp-req-tag">mvu:upsertTask</span></div>' +
          '<div class="dv-card-body">' + fieldTable([
            ['title', 'string (≤80)', '任务名称（主键，同名覆盖）'],
            ['难度 / 状态', 'enum', '难度：无|D|C|B|A|S ｜ 状态：进行中|已完成|失败|搁置'],
            ['期限 / 报酬 / 目标', 'string', '期限为无或 YYYY/MM/DD HH:MM；同步展示于状态栏「任务档案」（超过 3 个进行中自动搁置最早）'],
            ['线索（可选）', 'string', '可选线索提示；更新已有任务若留空不传，则自动保留原线索']
          ]) + '</div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">EDITOR</span><strong>实时写入 / 更新 MVU 任务</strong></div></div>' +
          '<div class="vw-form">' +
            '<label class="is-full"><span>任务名称</span><input data-vw-task="title" value="' + esc(drafts.task.title) + '"></label>' +
            '<label><span>难度</span><select data-vw-task="难度">' + ['无', 'D', 'C', 'B', 'A', 'S'].map((o) => '<option value="' + o + '"' + (drafts.task.难度 === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
            '<label><span>状态</span><select data-vw-task="状态">' + ['进行中', '已完成', '失败', '搁置'].map((o) => '<option value="' + o + '"' + (drafts.task.状态 === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
            '<label><span>期限</span><input data-vw-task="期限" value="' + esc(drafts.task.期限) + '"></label>' +
            '<label><span>报酬</span><input data-vw-task="报酬" value="' + esc(drafts.task.报酬) + '"></label>' +
            '<label class="is-full"><span>目标</span><textarea rows="2" data-vw-task="目标">' + esc(drafts.task.目标 || '') + '</textarea></label>' +
            '<label class="is-full"><span>线索（可选，留空保留原线索）</span><input data-vw-task="线索" placeholder="例：先查阅档案室的封存记录" value="' + esc(drafts.task.线索 || '') + '"></label>' +
          '</div>' +
          '<div class="vw-acts"><button type="button" class="bp-tab is-on" id="vw-write-task">⚡ 立即写入 MVU 任务</button></div>' +
        '</section>';
      }

      if (activeTab === 'mvu-combat') {
        const invKeys = Object.keys((state.mvu && state.mvu.user && state.mvu.user.inventory) || {});
        const curAtt = (state.mvu && state.mvu.combat && state.mvu.combat.attitude) || '稳重周全';
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">MVU</span><strong>交战态度切换（stat_data.战斗.交战态度）</strong></div><span class="bp-req-tag">mvu:setCombatAttitude</span></div>' +
          '<div class="dv-card-body"><div class="dv-sub-meta">当前交战态度：<b>' + esc(curAtt) + '</b>（与状态栏战局面板及世界书日志实时同步）</div></div>' +
          '<div class="bp-opt-row">' + COMBAT_ATTITUDE_OPTS.map((att) => '<button type="button" class="bp-opt-chip' + (drafts.combatAttitude === att ? ' is-on' : '') + '" data-vw-pick-att="' + esc(att) + '">' + esc(att) + '</button>').join('') + '</div>' +
          '<div class="vw-acts"><button type="button" class="bp-tab is-on" id="vw-write-att">🎯 立即写入交战态度</button></div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">MVU</span><strong>战斗状态重置（stat_data.战斗）</strong></div><span class="bp-req-tag">mvu:resetCombat</span></div>' +
          '<div class="dv-card-body"><div class="dv-sub-meta">将 stat_data.战斗.状态 重置为「未交战」、交战态度重置为「稳重周全」，并清空 我方队伍 与 敌方队伍。</div></div>' +
          '<div class="vw-acts"><button type="button" class="bp-tab is-on" id="vw-reset-combat">⚔️ 立即重置战斗状态</button></div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">MVU</span><strong>主角物品栏删除（stat_data.主角.物品栏）</strong></div><span class="bp-req-tag">mvu:deleteInventoryItem</span></div>' +
          '<div class="bp-opt-row">' + (invKeys.length ? invKeys.map((k) => '<button type="button" class="bp-opt-chip' + (drafts.invDelete === k ? ' is-on' : '') + '" data-vw-pick-inv="' + esc(k) + '">' + esc(k) + '</button>').join('') : '<span class="dv-empty">当前物品栏为空</span>') + '</div>' +
          '<div class="vw-form"><label class="is-full"><span>目标物品名</span><input data-vw-inv="1" value="' + esc(drafts.invDelete) + '" placeholder="点击上方物品标签或手动输入"></label></div>' +
          '<div class="vw-acts"><button type="button" class="bp-close" id="vw-del-inv">🗑 从物品栏移除该物品</button></div>' +
        '</section>';
      }

      if (activeTab === 'globals-edit') {
        const gKeys = Object.keys(state.globals || {});
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">GLOBALS</span><strong>小手机共享变量实时编辑（按 chatId 隔离）</strong></div><span class="bp-req-tag">ctx.globals</span></div>' +
          '<div class="bp-opt-row">' + (gKeys.length ? gKeys.map((k) => '<button type="button" class="bp-opt-chip' + (drafts.globalKey === k ? ' is-on' : '') + '" data-vw-pick-g="' + esc(k) + '">' + esc(k) + '</button>').join('') : '<span class="dv-empty">当前存档暂无共享变量键，可直接新建</span>') + '</div>' +
          '<div class="vw-form">' +
            '<label class="is-full"><span>变量键名（支持点分组，如 myApp.v1）</span><input data-vw-gk="1" value="' + esc(drafts.globalKey) + '"></label>' +
            '<label class="is-full"><span>JSON 值（支持实时编辑并广播 shared-state:&lt;key&gt;）</span><textarea rows="8" class="vw-mono" data-vw-gv="1">' + esc(drafts.globalJson) + '</textarea></label>' +
          '</div>' +
          '<div class="vw-acts">' +
            '<button type="button" class="bp-tab is-on" id="vw-write-global">💾 立即写入共享变量</button>' +
            '<button type="button" class="bp-close" id="vw-del-global">🗑 删除该共享变量</button>' +
          '</div>' +
        '</section>';
      }

      const allContracts = BUILTIN_APP_CONTRACTS.concat(extraAppSpecs);
      return allContracts.map((c) => (
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">APP</span><strong>' + esc(c.app) + '</strong></div><span class="bp-req-tag">' + esc(c.rpc) + '</span></div>' +
          '<div class="dv-card-body">' +
            '<div class="dv-sub-meta">目标路径：<b>' + esc(c.target) + '</b> ｜ 源码：' + esc(c.file) + '</div>' +
            '<div class="dv-list">' + (c.triggers || []).map((t, idx) => '<div class="dv-list-row"><span>' + (idx + 1) + '.</span><span>' + esc(t) + '</span></div>').join('') + '</div>' +
          '</div>' +
        '</section>'
      )).join('');
    }

    function updatePreviewOnly() {
      const info = getPreviewInfo();
      const pEl = mask.querySelector('#vw-prev-payload');
      const cEl = mask.querySelector('#vw-prev-code');
      if (pEl) pEl.textContent = safeJson(info.payload);
      if (cEl) cEl.textContent = info.code;
    }

    function paint(resetScroll) {
      if (closed) return;
      const prevNavTop = mask.querySelector('.bp-nav')?.scrollTop || 0;
      const prevMidTop = resetScroll ? 0 : (mask.querySelector('.bp-builder-list')?.scrollTop || 0);
      const prevRightTop = resetScroll ? 0 : (mask.querySelector('.bp-prev-scroll')?.scrollTop || 0);

      const curNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
      const info = getPreviewInfo();
      const recentLogs = ((window.LPHudWriteLog && window.LPHudWriteLog.getAll()) || []).slice(0, 8);

      const navHtml = NAV_ITEMS.map((n) => (
        '<button type="button" class="bp-nav-item' + (n.id === activeTab ? ' is-on' : '') + '" data-vw-nav="' + n.id + '">' +
          '<span class="bp-nav-ico">' + n.icon + '</span>' +
          '<span class="bp-nav-txt"><b>' + esc(n.name) + '</b><small>' + esc(n.group) + '</small></span>' +
        '</button>'
      )).join('');

      const recentHtml = recentLogs.length
        ? recentLogs.map((l) => '[' + l.time + '] ' + (l.ok ? 'OK ' : 'ERR ') + l.method + ' → ' + l.summary).join('\n')
        : '(本次会话尚无写入记录)';

      mask.innerHTML =
        '<div class="bp-dlg" role="dialog" aria-label="写入变量查看器">' +
          '<header class="bp-hdr">' +
            '<div class="bp-hdr-l"><strong>🧬 写入变量查看器</strong><span class="bp-hdr-sub">查看各 APP 变量写入契约、实时拦截写入流并支持在线调试调整 · 同步于 ' + esc(state.lastSync) + '</span></div>' +
            '<div class="bp-hdr-tabs">' +
              '<button type="button" class="bp-tab" id="vw-refresh">🔄 刷新实时状态</button>' +
              '<button type="button" class="bp-tab is-on" id="vw-copy-code">📋 复制调用代码</button>' +
              '<button type="button" class="bp-close" id="vw-close">✕ 关闭</button>' +
            '</div>' +
          '</header>' +
          '<div class="bp-body is-3col">' +
            '<aside class="bp-nav">' + navHtml + '</aside>' +
            '<section class="bp-builder">' +
              '<div class="bp-col-hdr"><strong>' + curNav.icon + ' ' + esc(curNav.group + ' · ' + curNav.name) + '</strong><small>修改表单即实时联动右侧载荷</small></div>' +
              '<div class="bp-builder-list">' + renderMiddle() + '</div>' +
            '</section>' +
            '<section class="bp-preview">' +
              '<div class="bp-col-hdr">' +
                '<strong>📤 实时载荷与目标变量状态</strong>' +
                '<div class="bp-prev-acts">' +
                  '<button type="button" class="bp-copy-btn" id="vw-copy-payload">复制载荷</button>' +
                  '<button type="button" class="bp-copy-btn" id="vw-copy-live">复制当前值</button>' +
                '</div>' +
              '</div>' +
              '<div class="bp-prev-scroll">' +
                '<div class="bp-prev-blk is-sys"><div class="bp-prev-lbl">' + esc(info.title) + '</div><pre class="bp-var-pre" id="vw-prev-payload">' + esc(safeJson(info.payload)) + '</pre></div>' +
                '<div class="bp-prev-blk is-usr"><div class="bp-prev-lbl">可复制 JS 调用代码</div><pre class="bp-var-pre" id="vw-prev-code">' + esc(info.code) + '</pre></div>' +
                '<div class="bp-prev-blk is-sys"><div class="bp-prev-lbl">📡 ' + esc(info.liveTitle) + '</div><pre class="bp-var-pre">' + esc(safeJson(info.liveVal, 4000)) + '</pre></div>' +
                '<div class="bp-prev-blk is-usr"><div class="bp-prev-lbl">🧾 近期实时写入记录（最新 8 条）</div><pre class="bp-var-pre">' + esc(recentHtml) + '</pre></div>' +
              '</div>' +
            '</section>' +
          '</div>' +
        '</div>';

      const n1 = mask.querySelector('.bp-nav');
      const n2 = mask.querySelector('.bp-builder-list');
      const n3 = mask.querySelector('.bp-prev-scroll');
      if (n1) n1.scrollTop = prevNavTop;
      if (n2) n2.scrollTop = prevMidTop;
      if (n3) n3.scrollTop = prevRightTop;

      mask.querySelector('#vw-close').onclick = close;
      mask.querySelector('#vw-refresh').onclick = () => refreshState(false);
      mask.querySelector('#vw-copy-code').onclick = () => copyText(getPreviewInfo().code, '已复制变量写入调用代码');
      mask.querySelector('#vw-copy-payload').onclick = () => copyText(safeJson(getPreviewInfo().payload), '已复制写入载荷 JSON');
      mask.querySelector('#vw-copy-live').onclick = () => copyText(safeJson(getPreviewInfo().liveVal), '已复制当前变量实时值');

      mask.querySelectorAll('[data-vw-nav]').forEach((b) => {
        b.onclick = () => { activeTab = b.getAttribute('data-vw-nav'); paint(true); };
      });
      mask.querySelectorAll('[data-vw-filt]').forEach((b) => {
        b.onclick = () => { feedFilter = b.getAttribute('data-vw-filt') || 'all'; paint(false); };
      });
      const clrLog = mask.querySelector('#vw-clear-log');
      if (clrLog) clrLog.onclick = () => { window.LPHudWriteLog?.clear?.(); paint(false); };

      mask.querySelectorAll('[data-vw-ec]').forEach((el) => {
        const key = el.getAttribute('data-vw-ec');
        el.oninput = () => { drafts.economy[key] = el.value; updatePreviewOnly(); };
      });
      const wEcon = mask.querySelector('#vw-write-econ');
      if (wEcon) wEcon.onclick = async () => {
        const res = await ctx.bridge.request('mvu:adjustEconomy', buildEconomyPayload());
        if (res && res.ok === false) ctx.showToast?.('写入失败：' + (res.error || '未知错误'));
        else {
          if (res && res.mvuStatus) { state.mvu = res.mvuStatus; syncDraftsFromMvu(true); }
          drafts.economy.deltaGardenCoins = '';
          drafts.economy.deltaWorkPoints = '';
          drafts.economy.deltaShadowCoins = '';
          const ec = (state.mvu && state.mvu.economy) || {};
          ctx.showToast?.('已更新经济变量：花园币 ' + ec.花园币 + ' ｜ 积分 ' + ec.工作积分 + ' ｜ 影子金币 ' + ec.影子金币);
          paint(false);
        }
      };

      mask.querySelectorAll('[data-vw-pick-evt]').forEach((b) => {
        b.onclick = () => {
          const k = b.getAttribute('data-vw-pick-evt');
          const ev = state.mvu?.phone?.待触发事件?.[k];
          if (ev) { drafts.event = Object.assign({ id: k }, ev); paint(false); }
        };
      });
      mask.querySelectorAll('[data-vw-evt]').forEach((el) => {
        const key = el.getAttribute('data-vw-evt');
        const onChange = () => { drafts.event[key] = el.value; updatePreviewOnly(); };
        el.oninput = onChange;
        el.onchange = onChange;
      });
      const wEvt = mask.querySelector('#vw-write-evt');
      if (wEvt) wEvt.onclick = async () => {
        const res = await ctx.bridge.request('mvu:upsertPhoneEvent', Object.assign({}, drafts.event));
        if (res && res.ok === false) ctx.showToast?.('写入失败：' + (res.error || '未知错误'));
        else { if (res && res.mvuStatus) state.mvu = res.mvuStatus; ctx.showToast?.('已写入 stat_data.小手机.待触发事件.' + drafts.event.id); paint(false); }
      };
      const dEvt = mask.querySelector('#vw-del-evt');
      if (dEvt) dEvt.onclick = async () => {
        const res = await ctx.bridge.request('mvu:upsertPhoneEvent', { id: drafts.event.id, remove: true });
        if (res && res.ok === false) ctx.showToast?.('移除失败：' + (res.error || '未知错误'));
        else { if (res && res.mvuStatus) state.mvu = res.mvuStatus; ctx.showToast?.('已移除事件：' + drafts.event.id); paint(false); }
      };

      mask.querySelectorAll('[data-vw-ps]').forEach((el) => {
        const key = el.getAttribute('data-vw-ps');
        el.oninput = () => { drafts.phoneState[key] = el.value; updatePreviewOnly(); };
      });
      const wPs = mask.querySelector('#vw-write-ps');
      if (wPs) wPs.onclick = async () => {
        const patch = { 花粉邀约信号: drafts.phoneState.花粉邀约信号, 花之网热度: drafts.phoneState.花之网热度 };
        if (drafts.phoneState.recentPost.trim()) patch.recentPost = drafts.phoneState.recentPost.trim();
        const res = await ctx.bridge.request('mvu:updatePhoneState', patch);
        if (res && res.ok === false) ctx.showToast?.('写入失败：' + (res.error || '未知错误'));
        else {
          if (res && res.mvuStatus) state.mvu = res.mvuStatus;
          drafts.phoneState.recentPost = '';
          ctx.showToast?.('已更新 stat_data.小手机 持续状态 / 近期动态');
          paint(false);
        }
      };
      const clrRec = mask.querySelector('#vw-clear-recent');
      if (clrRec) clrRec.onclick = async () => {
        const res = await ctx.bridge.request('mvu:updatePhoneState', { 近期动态: [] });
        if (res && res.mvuStatus) state.mvu = res.mvuStatus;
        ctx.showToast?.('已清空 stat_data.小手机.近期动态');
        paint(false);
      };

      mask.querySelectorAll('[data-vw-task]').forEach((el) => {
        const key = el.getAttribute('data-vw-task');
        const onChange = () => { drafts.task[key] = el.value; updatePreviewOnly(); };
        el.oninput = onChange;
        el.onchange = onChange;
      });
      const wTask = mask.querySelector('#vw-write-task');
      if (wTask) wTask.onclick = async () => {
        const payload = Object.assign({}, drafts.task);
        if (!String(payload.线索 || '').trim()) delete payload.线索;
        const res = await ctx.bridge.request('mvu:upsertTask', payload);
        if (res && res.ok === false) ctx.showToast?.('写入失败：' + (res.error || '未知错误'));
        else { if (res && res.mvuStatus) state.mvu = res.mvuStatus; ctx.showToast?.('已写入任务：' + drafts.task.title); paint(false); }
      };

      mask.querySelectorAll('[data-vw-pick-att]').forEach((b) => {
        b.onclick = () => { drafts.combatAttitude = b.getAttribute('data-vw-pick-att') || '稳重周全'; paint(false); };
      });
      const wAtt = mask.querySelector('#vw-write-att');
      if (wAtt) wAtt.onclick = async () => {
        const res = await ctx.bridge.request('mvu:setCombatAttitude', { attitude: drafts.combatAttitude });
        if (res && res.ok === false) ctx.showToast?.('写入失败：' + (res.error || '未知错误'));
        else {
          if (res && res.mvuStatus) state.mvu = res.mvuStatus;
          ctx.showToast?.('已更新交战态度为「' + drafts.combatAttitude + '」');
          paint(false);
        }
      };

      const rCombat = mask.querySelector('#vw-reset-combat');
      if (rCombat) rCombat.onclick = async () => {
        const res = await ctx.bridge.request('mvu:resetCombat', {});
        if (res && res.mvuStatus) { state.mvu = res.mvuStatus; syncDraftsFromMvu(true); }
        ctx.showToast?.('已重置 stat_data.战斗 为「未交战」（态度：稳重周全）');
        paint(false);
      };
      mask.querySelectorAll('[data-vw-pick-inv]').forEach((b) => {
        b.onclick = () => { drafts.invDelete = b.getAttribute('data-vw-pick-inv') || ''; paint(false); };
      });
      const invIn = mask.querySelector('[data-vw-inv]');
      if (invIn) invIn.oninput = () => { drafts.invDelete = invIn.value; updatePreviewOnly(); };
      const dInv = mask.querySelector('#vw-del-inv');
      if (dInv) dInv.onclick = async () => {
        if (!drafts.invDelete.trim()) return ctx.showToast?.('请先选择或输入物品名称');
        const res = await ctx.bridge.request('mvu:deleteInventoryItem', { itemName: drafts.invDelete.trim() });
        if (res && res.ok === false) ctx.showToast?.('删除失败：' + (res.error || '物品不存在'));
        else { if (res && res.mvuStatus) state.mvu = res.mvuStatus; drafts.invDelete = ''; ctx.showToast?.('已从物品栏移除'); paint(false); }
      };

      mask.querySelectorAll('[data-vw-pick-g]').forEach((b) => {
        b.onclick = () => {
          const k = b.getAttribute('data-vw-pick-g') || '';
          drafts.globalKey = k;
          drafts.globalJson = safeJson(state.globals[k]);
          paint(false);
        };
      });
      const gkIn = mask.querySelector('[data-vw-gk]');
      const gvIn = mask.querySelector('[data-vw-gv]');
      if (gkIn) gkIn.oninput = () => { drafts.globalKey = gkIn.value; updatePreviewOnly(); };
      if (gvIn) gvIn.oninput = () => { drafts.globalJson = gvIn.value; updatePreviewOnly(); };
      const wGlob = mask.querySelector('#vw-write-global');
      if (wGlob) wGlob.onclick = async () => {
        const g = window.LPHudModules && window.LPHudModules.globals && window.LPHudModules.globals();
        if (!g) return ctx.showToast?.('共享变量句柄尚未就绪');
        const key = String(drafts.globalKey || '').trim();
        if (!key) return ctx.showToast?.('变量键名不能为空');
        let val;
        try { val = JSON.parse(drafts.globalJson); }
        catch (err) { return ctx.showToast?.('JSON 格式错误：' + err.message); }
        try {
          await g.set(key, val);
          state.globals = g.list();
          ctx.showToast?.('已写入共享变量：' + key);
          paint(false);
        } catch (err) {
          ctx.showToast?.('写入失败：' + (err && err.message ? err.message : '未知错误'));
        }
      };
      const dGlob = mask.querySelector('#vw-del-global');
      if (dGlob) dGlob.onclick = async () => {
        const g = window.LPHudModules && window.LPHudModules.globals && window.LPHudModules.globals();
        const key = String(drafts.globalKey || '').trim();
        if (!g || !key) return;
        await g.remove(key);
        state.globals = g.list();
        ctx.showToast?.('已删除共享变量：' + key);
        paint(false);
      };
    }

    paint(true);
    refreshState(true);
  }

  window.LPHudVarWriteViewer = { open, registerAppSpec };
})();
