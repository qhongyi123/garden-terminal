(function () {
  'use strict';

  const TASK_KEY = 'garden_monitor_tracked_task';
  const LEGACY_TASK_KEY = 'garden_profile_tracked_task';

  const DESIRE_GRADE_META = {
    C: { epithet: '天使', cap: 128, wings: '二翼' },
    B: { epithet: '权天使', cap: 1024, wings: '四翼' },
    A: { epithet: '座天使', cap: 4096, wings: '六翼' },
    'A+': { epithet: '座天使·巅峰', cap: 4096, wings: '八翼' },
    S: { epithet: '炽天使', cap: 51200, wings: '十翼' }
  };

  const state = { tab: 'status', pendingDelete: null, invKeys: [], taskIds: [] };
  let isOpen = false;

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getDesireGradeMeta(grade, docType, identityStr) {
    const raw = String(grade || '').trim().toUpperCase();
    const isPeakA = /A.*(巅峰|\+)/i.test(raw);
    const key = isPeakA ? 'A+' : ((raw.match(/[SBAC]/) || [])[0] || '');
    const meta = DESIRE_GRADE_META[key] || { epithet: '引欲人', cap: 0, wings: '' };
    const isFallen = /邪恶以太|堕天使/.test(String(docType || '') + ' ' + String(identityStr || ''));
    return { grade: key || raw || '?', epithet: meta.epithet, cap: meta.cap, wings: meta.wings, isFallen };
  }

  function liveUser(snapshot) {
    const m = snapshot && snapshot.mvuStatus;
    return (m && m.linked && m.user) ? m.user : null;
  }

  function gradeClass(g) {
    const k = String(g || '').toLowerCase().replace('级', '').trim();
    return ['s', 'a', 'b', 'c'].includes(k) ? 'lm-grade-' + k : 'lm-grade-c';
  }

  function renderIdentityStrip(user) {
    if (!user) return '';
    const states = user.bodyState ? String(user.bodyState).split(/[、,，]/).map((s) => s.trim()).filter(Boolean) : [];
    const fakePart = (user.fakeIdentity && user.fakeIdentity !== '无')
      ? '<span class="lm-fake-tag">(' + esc(user.fakeIdentity) + ')</span>'
      : '';
    return '<div class="lm-id-strip">' +
      (user.name ? '<span class="lm-name-chip">' + esc(user.name) + '</span>' : '') +
      (user.identity ? '<span class="lm-id-tag">' + esc(user.identity) + '</span>' : '') +
      fakePart +
      states.map((s) => '<span class="lm-state-tag">' + esc(s) + '</span>').join('') +
      '</div>';
  }

  function renderDesireGrade(user) {
    if (user && user.doc && user.doc.status) {
      const pct = Math.max(0, Math.min(100, Number(user.powerPercent) || 0));
      const gm = getDesireGradeMeta(user.doc.level, user.doc.type, user.identity);
      const wingTxt = gm.isFallen && gm.wings ? (' · ' + gm.wings) : '';
      return '<div class="lm-grade-box is-click" data-goto="doc" title="点击查看 DOC 引欲协议">' +
        '<div class="lm-grade-top"><span>引欲人等级 // DESIRE RANK</span><strong class="lm-grade-val">' +
        esc(gm.grade + ' · ' + gm.epithet + wingTxt) + '</strong></div>' +
        '<div class="lm-bar"><div class="lm-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="lm-grade-sub"><span>' + esc((user.doc.type || 'DOC') + (gm.cap ? ' · 标称' + gm.cap : '')) + '</span><span>' + pct + '%</span></div></div>';
    }
    if (user) {
      return '<div class="lm-grade-box">' +
        '<div class="lm-grade-top"><span>引欲人等级 // DESIRE RANK</span><strong class="lm-grade-val">尚未引欲</strong></div>' +
        '<div class="lm-bar"><div class="lm-fill" style="width:0%"></div></div>' +
        '<div class="lm-grade-sub"><span>ACCESS DENIED</span><span>0%</span></div></div>';
    }
    return '<div class="lm-grade-box">' +
      '<div class="lm-grade-top"><span>引欲人等级 // DESIRE RANK</span><strong class="lm-grade-val">待同步</strong></div>' +
      '<div class="lm-bar"><div class="lm-fill" style="width:0%"></div></div>' +
      '<div class="lm-grade-sub"><span>未检测到 MVU 变量（stat_data.user）</span><span>--</span></div></div>';
  }

  function renderVitals(user) {
    const doc = (user && user.doc) || null;
    const active = Boolean(doc && doc.status);
    const crLbl = user && user.cravingType === 'ET' ? 'LSP渴求' : (user && user.cravingType === 'LSP' ? '以太渴求' : '渴求度');
    const crVal = active ? Math.max(0, Math.min(100, Number(user.cravingVal) || 0)) : 0;
    const en = (doc && doc.energy) || {};
    const enCap = Number(en.cap) || 0;
    const enAvail = Number(en.available) || 0;
    const enPct = (active && enCap > 0) ? Math.max(0, Math.min(100, Math.round((enAvail / enCap) * 100))) : 0;
    const doCount = (doc && Array.isArray(doc.doList)) ? doc.doList.length : 0;
    const dash = '--';
    return '<div class="lm-vitals">' +
      '<div class="lm-vital-box"><div class="lm-vital-val">' + (active ? crVal + '%' : dash) + '</div>' +
      '<div class="lm-bar"><div class="lm-crave-fill" style="width:' + crVal + '%"></div></div>' +
      '<div class="lm-vital-lbl">' + esc(crLbl) + '</div></div>' +
      '<div class="lm-vital-box"><div class="lm-vital-val">' + (active ? esc(enAvail + '/' + enCap) : dash) + '</div>' +
      '<div class="lm-bar"><div class="lm-fill" style="width:' + enPct + '%"></div></div>' +
      '<div class="lm-vital-lbl">' + esc(en.type || '能源核心') + '</div></div>' +
      '<div class="lm-vital-box is-click" data-goto="doc" title="查看欲望体寄存清单"><div class="lm-vital-val">' + (active ? doCount : dash) + '</div>' +
      '<div class="lm-vital-lbl">' + esc(((doc && doc.dp && doc.dp.type) || '欲宫') + ' 寄存') + '</div></div>' +
      '</div>';
  }

  function renderStatusTab(user, snapshot) {
    const surr = user && user.surroundings ? String(user.surroundings).split(/[,，]/).map((s) => s.trim()).filter(Boolean) : [];
    const clk = snapshot && snapshot.gardenClock && snapshot.gardenClock.available ? snapshot.gardenClock : null;
    const clkHtml = clk
      ? '<div class="lm-clock-strip' + (clk.ttk ? ' is-ttk' : '') + '">' +
        '<span>🕒 ' + esc([clk.date, clk.time || clk.rawTime].filter(Boolean).join(' ')) + '</span>' +
        '<span>' + esc([clk.location, clk.weather].filter(Boolean).join(' · ') || '位置同步中') + '</span>' +
        '<strong>' + (clk.ttk ? ('▲ TTK·' + esc(clk.stage || '战斗')) : ('● ' + esc(clk.stage || '日常'))) + '</strong></div>'
      : '';
    if (!user) {
      return clkHtml + '<div class="lm-empty">未检测到 MVU 实时状态变量（进入支持 MVU 的对话后自动同步）</div>';
    }
    return '<div class="lm-sec-box"><div class="lm-sec-title">🧠 心理活动</div><div class="lm-psyche-txt">' + esc(user.psyche || '...') + '</div></div>' +
      '<div class="lm-sec-box"><div class="lm-sec-title">📡 周围环境</div><div class="lm-chip-list">' +
      (surr.length ? surr.map((s) => '<span class="lm-surr-chip">' + esc(s) + '</span>').join('') : '<span class="lm-surr-chip">无</span>') +
      '</div></div>' + clkHtml;
  }

  function renderDocTab(user) {
    if (!user) return '<div class="lm-empty">未检测到 MVU 变量（stat_data.user.DOC）</div>';
    const doc = user.doc || {};
    if (!doc.status) return '<div class="lm-empty">⚠️ 尚未引欲 | ACCESS DENIED</div>';
    const gm = getDesireGradeMeta(doc.level, doc.type, user.identity);
    const en = doc.energy || {};
    const list = Array.isArray(doc.doList) ? doc.doList : [];
    const fieldOn = list.some((d) => d && d.status === 'awake');
    const titleStr = (doc.type || '未知') + '引欲人 [ ' + gm.grade + '·' + gm.epithet + (gm.isFallen && gm.wings ? '·' + gm.wings : '') + ' ]';
    const capNote = gm.cap ? (' · 标称' + gm.cap + (gm.isFallen ? ' (堕天使6-8×)' : '')) : '';
    return '<div class="lm-sec-box"><div class="lm-sec-title">DOC PROTOCOL // ' + esc(titleStr) + '</div>' +
      '<div class="lm-doc-grid"><div class="lm-do-item"><div class="lm-do-head"><span>ENERGY</span><span>' + esc(en.type || 'N/A') + '</span></div>' +
      '<div class="lm-do-desc">' + esc(en.available + ' / ' + en.cap + capNote) + '</div></div>' +
      '<div class="lm-do-item"><div class="lm-do-head"><span>DP CORE</span><span>' + esc((doc.dp && doc.dp.type) || '未知') + '</span></div>' +
      '<div class="lm-do-desc">寄存 ' + list.length + ' 欲望体 · ' + (fieldOn ? '⚡ 引欲立场已展开' : '💤 引欲立场休眠') + '</div></div></div></div>' +
      '<div class="lm-doc-grid">' +
      (list.length
        ? list.map((d) => '<div class="lm-do-item"><div class="lm-do-head"><span>' + esc(d.name) + '</span><span>' + (d.status === 'awake' ? '⚡ 激活' : '💤 休眠') + '</span></div><div class="lm-do-desc">' + esc(d.value) + '</div></div>').join('')
        : '<div class="lm-empty">NO MODULES DETECTED</div>') +
      '</div>';
  }

  function renderInvTab(user) {
    const inv = (user && user.inventory) || {};
    state.invKeys = Object.keys(inv);
    if (!user) return '<div class="lm-empty">未检测到 MVU 物品栏变量</div>';
    if (!state.invKeys.length) return '<div class="lm-empty">暂无物品</div>';
    const confirm = state.pendingDelete
      ? '<div class="lm-confirm-bar"><span>确定丢弃 [ ' + esc(state.pendingDelete) + ' ] 吗？不可撤销</span><span style="display:flex;gap:4px"><button type="button" class="gt-mini-btn" id="lm-inv-yes">确认丢弃</button><button type="button" class="gt-mini-btn" id="lm-inv-no">算了</button></span></div>'
      : '';
    return confirm + '<div class="lm-inv-grid">' + state.invKeys.map((k, i) => {
      const it = inv[k] || {};
      return '<div class="lm-inv-item"><span class="lm-inv-name">' + esc(k) + ' ×' + esc(it.数量 || 1) + '</span>' +
        (it.信息 ? '<span class="lm-inv-info">' + esc(it.信息) + '</span>' : '') +
        '<button type="button" class="lm-inv-del" data-lm-del="' + i + '" title="丢弃">✕</button></div>';
    }).join('') + '</div>';
  }

  function renderTasksTab(mvu) {
    const tasks = (mvu && mvu.linked && Array.isArray(mvu.tasks)) ? mvu.tasks : [];
    const questLines = (mvu && mvu.linked && Array.isArray(mvu.questLines)) ? mvu.questLines : [];
    const combined = questLines.map((ql) => Object.assign({ _isQuestLine: true }, ql)).concat(tasks);
    state.taskIds = combined.map((t) => t.id);
    if (!combined.length) return '<div class="lm-empty">当前无任务</div>';
    let tracked = '';
    try { tracked = localStorage.getItem(TASK_KEY) || localStorage.getItem(LEGACY_TASK_KEY) || ''; } catch (_) {}
    if (!state.taskIds.includes(tracked)) tracked = combined[0].id;
    const cur = combined.find((t) => t.id === tracked) || combined[0];
    return combined.map((t, i) => {
      const title = t._isQuestLine
        ? ('[任务线] ' + t.title)
        : (t.grade && t.grade !== '无' ? '[' + t.grade + '] ' + t.title : t.title);
      const dlText = t.deadlineLabel || t.deadline || '无';
      const subMeta = t._isQuestLine ? (' · 阶段 ' + (t.stage || '1')) : '';
      return '<div class="lm-task-item' + (t.id === cur.id ? ' is-active' : '') + '" data-lm-task="' + i + '">' +
        '<div class="lm-task-top"><span>' + esc(title) + '</span><span class="lm-mvu-pill" style="margin-right:0">' + esc(t.status || '—') + '</span></div>' +
        '<div class="lm-people-meta">期限: ' + esc(dlText) + esc(subMeta) + '</div></div>';
    }).join('') +
      (cur._isQuestLine
        ? ('<div class="lm-task-detail"><div>类型: <strong>阶段任务线（当前阶段 ' + esc(cur.stage || '1') + '）</strong></div>' +
          '<div>奖励: <strong style="color:#fbbf24">' + esc(cur.reward || '无') + '</strong></div>' +
          (cur.progress ? ('<div>📌 进展: ' + esc(cur.progress) + '</div>') : '') +
          '</div>')
        : ('<div class="lm-task-detail"><div>推荐等级: <strong class="' + gradeClass(cur.grade) + '">' + esc(cur.grade || '无') + '</strong></div>' +
          '<div>奖励: <strong style="color:#fbbf24">' + esc(cur.reward || '无') + '</strong></div>' +
          '<div>📄 目标: ' + esc(cur.goal || cur.brief || '无详细描述') + '</div></div>'));
  }

  function favTierLabel(c) {
    if (c && c.favTier && c.favTier.label) return c.favTier.label;
    const n = parseInt(c && c.favorability, 10);
    const fav = Number.isNaN(n) ? 0 : n;
    if (fav <= -50) return '深仇敌视';
    if (fav <= -15) return '冷淡抵触';
    if (fav <= 19) return '疏离中立';
    if (fav <= 49) return '熟络友善';
    if (fav <= 79) return '亲近信任';
    return '深度依赖';
  }

  function renderPeopleTab(mvu) {
    const people = (mvu && mvu.linked && Array.isArray(mvu.people)) ? mvu.people : [];
    if (!people.length) return '<div class="lm-empty">当前场景无主要人物</div>';
    const sorted = people.slice().sort((a, b) => {
      const pa = (a.isPresent || String(a.location || a.situation || '').trim() === '在场') ? 1 : 0;
      const pb = (b.isPresent || String(b.location || b.situation || '').trim() === '在场') ? 1 : 0;
      return pb - pa;
    });
    return sorted.map((c) => {
      const loc = c.location || c.situation || '-';
      const tier = favTierLabel(c);
      const favText = (c.favorability !== undefined && c.favorability !== '') ? (c.favorability + '（' + tier + '）') : '-';
      return '<div class="lm-people-item">' +
        '<div class="lm-people-top"><span>' + esc(c.name) + '</span><span class="lm-id-tag">' + esc(c.relationship || '-') + '</span></div>' +
        '<div class="lm-people-meta">心理: ' + esc(c.mood || '-') + ' · 好感: ' + esc(favText) + '</div>' +
        '<div class="lm-people-meta">位置: ' + esc(loc) + '</div></div>';
    }).join('');
  }

  function renderTabs(snapshot) {
    const mvu = snapshot && snapshot.mvuStatus;
    const user = liveUser(snapshot);
    const invN = user && user.inventory ? Object.keys(user.inventory).length : 0;
    const taskN = (mvu && mvu.linked && Array.isArray(mvu.tasks) ? mvu.tasks.length : 0)
      + (mvu && mvu.linked && Array.isArray(mvu.questLines) ? mvu.questLines.length : 0);
    const pplN = mvu && mvu.linked && Array.isArray(mvu.people) ? mvu.people.length : 0;
    const tabs = [
      ['status', '状态'],
      ['doc', '引欲DOC'],
      ['inv', '物品(' + invN + ')'],
      ['tasks', '任务(' + taskN + ')'],
      ['people', '人物(' + pplN + ')']
    ];
    const bar = '<div class="lm-subtabs">' + tabs.map(([id, lbl]) =>
      '<button type="button" class="lm-subtab' + (state.tab === id ? ' is-active' : '') + '" data-lmtab="' + id + '">' + lbl + '</button>'
    ).join('') + '</div>';
    let body;
    if (state.tab === 'doc') body = renderDocTab(user);
    else if (state.tab === 'inv') body = renderInvTab(user);
    else if (state.tab === 'tasks') body = renderTasksTab(mvu);
    else if (state.tab === 'people') body = renderPeopleTab(mvu);
    else body = renderStatusTab(user, snapshot);
    return bar + body;
  }

  function render(bodyEl, ctx) {
    if (!bodyEl) return;
    const snapshot = (ctx && ctx.snapshot) || {};
    const user = liveUser(snapshot);
    const dial = typeof document !== 'undefined' ? document.getElementById('ef-core-dial') : null;
    const isExp = Boolean(dial && dial.classList.contains('is-gt-expanded'));

    bodyEl.innerHTML = '<div class="lm-wrap">' +
      '<div class="lm-top-acts">' +
      '<span class="lm-mvu-pill' + (user ? ' is-live' : '') + '">' + (user ? '● MVU LIVE' : '○ 未检测到 MVU') + '</span>' +
      '<button type="button" class="gt-mini-btn" id="lm-mvu-refresh" title="刷新 MVU 变量">↻ 刷新</button>' +
      '<button type="button" class="gt-exp-btn" id="lm-btn-exp">' + (isExp ? '↙ 归盘' : '⛶ 扩屏') + '</button>' +
      '</div>' +
      '<div class="lm-card">' +
      renderIdentityStrip(user) +
      renderDesireGrade(user) +
      renderVitals(user) +
      renderTabs(snapshot) +
      '</div></div>';

    const rerender = () => { if (isOpen) render(bodyEl, ctx); };

    const expBtn = bodyEl.querySelector('#lm-btn-exp');
    if (expBtn) {
      expBtn.onclick = () => {
        if (dial) dial.classList.toggle('is-gt-expanded');
        rerender();
      };
    }

    const refBtn = bodyEl.querySelector('#lm-mvu-refresh');
    if (refBtn) {
      refBtn.onclick = async () => {
        try {
          const st = await ctx.bridge.request('mvu:getStatus', {});
          if (st && ctx.snapshot) ctx.snapshot.mvuStatus = st;
          if (ctx.showToast) ctx.showToast(st && st.linked ? 'MONITOR // MVU 变量已刷新' : 'MONITOR // 未检测到 MVU 变量');
        } catch (err) {
          if (ctx.showToast) ctx.showToast((err && err.message) || '刷新失败');
        }
        if (isOpen) render(bodyEl, ctx);
      };
    }

    bodyEl.querySelectorAll('[data-lmtab]').forEach((b) => {
      b.onclick = () => {
        state.tab = b.getAttribute('data-lmtab') || 'status';
        state.pendingDelete = null;
        rerender();
      };
    });

    bodyEl.querySelectorAll('[data-goto]').forEach((b) => {
      b.onclick = () => {
        state.tab = b.getAttribute('data-goto') || 'doc';
        state.pendingDelete = null;
        rerender();
      };
    });

    bodyEl.querySelectorAll('[data-lm-del]').forEach((b) => {
      b.onclick = () => {
        state.pendingDelete = state.invKeys[Number(b.getAttribute('data-lm-del'))] || null;
        rerender();
      };
    });

    bodyEl.querySelectorAll('[data-lm-task]').forEach((b) => {
      b.onclick = () => {
        const id = state.taskIds[Number(b.getAttribute('data-lm-task'))];
        try { if (id != null) localStorage.setItem(TASK_KEY, id); } catch (_) {}
        rerender();
      };
    });

    const yes = bodyEl.querySelector('#lm-inv-yes');
    if (yes) {
      yes.onclick = async () => {
        const name = state.pendingDelete;
        if (!name) return;
        try {
          const res = await ctx.bridge.request('mvu:deleteInventoryItem', { itemName: name });
          if (res && res.ok) {
            if (res.mvuStatus && ctx.snapshot) ctx.snapshot.mvuStatus = res.mvuStatus;
            if (ctx.showToast) ctx.showToast('MVU // 已丢弃 ' + name);
          } else if (ctx.showToast) {
            ctx.showToast((res && res.error) || '丢弃失败，请检查 MvuZod 环境');
          }
        } catch (err) {
          if (ctx.showToast) ctx.showToast((err && err.message) || '丢弃失败');
        }
        state.pendingDelete = null;
        if (isOpen) render(bodyEl, ctx);
      };
    }

    const no = bodyEl.querySelector('#lm-inv-no');
    if (no) {
      no.onclick = () => {
        state.pendingDelete = null;
        rerender();
      };
    }
  }

  window.LPLustMonitor = {
    DESIRE_GRADE_META,
    getDesireGradeMeta,
    render,
    getState: () => Object.assign({}, state)
  };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'lust-monitor',
      name: '引欲状态监控',
      exactRoute: 'lust-monitor',
      supportsExpand: true,
      hideFromHome: true,
      getMeta() {
        return { kicker: 'GHUD / DESIRE MONITOR', title: 'DESIRE MONITOR', code: 'MON-01' };
      },
      render(bodyEl, ctx) {
        isOpen = true;
        return render(bodyEl, ctx);
      },
      onLeave() {
        isOpen = false;
        const d = typeof document !== 'undefined' ? document.getElementById('ef-core-dial') : null;
        if (d) d.classList.remove('is-gt-expanded');
      },
      onEvent(ev, _payload, ctx) {
        if ((ev === 'mvu-updated' || ev === 'clock-updated' || ev === 'snapshot-updated') && isOpen && ctx && ctx.activeSection === 'lust-monitor' && ctx.bodyEl) {
          render(ctx.bodyEl, ctx);
        }
      },
      destroy() {
        isOpen = false;
      }
    });
  }
})();
