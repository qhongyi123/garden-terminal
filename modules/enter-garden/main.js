(function () {
  'use strict';

  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '8%', len: '170px', dur: '3.8s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '14%', len: '140px', dur: '4.6s', del: '0.8s' },
    { cls: 'is-emerald', mx: '96%', my: '28%', len: '210px', dur: '4.2s', del: '1.5s' },
    { cls: 'is-white', mx: '46%', my: '6%', len: '130px', dur: '5.1s', del: '2.1s' },
    { cls: 'is-emerald', mx: '78%', my: '46%', len: '185px', dur: '3.9s', del: '0.4s' },
    { cls: 'is-white', mx: '92%', my: '64%', len: '155px', dur: '4.8s', del: '1.9s' },
    { cls: 'is-emerald', mx: '58%', my: '76%', len: '165px', dur: '4.3s', del: '2.7s' }
  ];

  let portalEl = null;
  let hudCtxRef = null;
  let theatreTurn = null;
  function observeTheatreReply(res, last) {
    const turn = theatreTurn;
    if (!turn || !turn.sent || !isOpen || res.chatId !== turn.g.chatId || turn.g !== hudCtxRef?.globals) return;
    if (!last || last.isUser || last.isSystem || !last.text?.trim() || last.index <= turn.before) return;
    if (!res.messages.some(m => m.isUser && m.index >= turn.before && m.index < last.index)) return;
    if (turn.text === last.text && turn.index === last.index) {
      if (Date.now()-turn.changedAt<1000) return;
      theatreTurn = null;
      if (window.GardenTheatre.follow(turn.g,last)) hudCtxRef.showToast?.('剧场提示词已收录 · 在菜单中点「查看剧场」');
      return;
    }
    turn.changedAt=Date.now();
    turn.text=last.text;
    turn.index=last.index;
    setTimeout(()=>{if(theatreTurn===turn && isOpen)fetchMessages(false);},1100);
  }
  let isOpen = false;
  let enterTimer = null;
  let closeTimer = null;
  let waitPollTimer = null;

  const state = {
    view: 'hub',
    chatId: 'default',
    characterName: '花园巡防官',
    userName: '玩家',
    total: 0,
    messages: [],
    waitingReply: false,
    sending: false,
    genError: false,
    rewritingFloor: -1,
    optimizeFloor: -1,
    optimizeSelected: [],
    optimizeNote: '',
    showPlotSettings: false,
    showExpandInput: false,
    actsCollapsed: false,
    composerCollapsed: false,
    draft: ''
  };

  const COMPOSER_POS_KEY = 'garden_eg_composer_pos_v1';
  const DRAFT_STORAGE_KEY = 'garden_eg_draft_v1';
  const ACTS_COLLAPSE_KEY = 'garden_eg_acts_collapsed_v1';
  const COMP_COLLAPSE_KEY = 'garden_eg_comp_collapsed_v1';

  function loadInitialComposerCollapsed() {
    try { return localStorage.getItem(COMP_COLLAPSE_KEY) === '1'; } catch (_) { return false; }
  }

  function loadInitialActsCollapsed() {
    try {
      const saved = localStorage.getItem(ACTS_COLLAPSE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch (_) {}
    return (typeof window !== 'undefined') && (window.innerWidth <= 960 || window.innerHeight <= 540);
  }

  function loadSavedDraft() {
    try { return String(localStorage.getItem(DRAFT_STORAGE_KEY) || ''); } catch (_) { return ''; }
  }

  function saveDraft(val) {
    state.draft = String(val || '');
    try {
      if (state.draft) localStorage.setItem(DRAFT_STORAGE_KEY, state.draft);
      else localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (_) {}
  }

  state.draft = loadSavedDraft();

  function clampComposerToViewport(composerEl) {
    if (!composerEl || composerEl.style.display === 'none') return;
    if (window.getComputedStyle(composerEl).position !== 'fixed') return;
    if (!composerEl.style.left || composerEl.style.left === 'auto') return;
    const pad = 12;
    const rect = composerEl.getBoundingClientRect();
    const w = rect.width || composerEl.offsetWidth || 310;
    const h = rect.height || composerEl.offsetHeight || 140;
    const parentRect = (composerEl.offsetParent && composerEl.offsetParent !== document.body && composerEl.offsetParent !== document.documentElement)
      ? composerEl.offsetParent.getBoundingClientRect()
      : { left: 0, top: 0 };
    const clampedVpLeft = Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), rect.left));
    const clampedVpTop = Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), rect.top));
    composerEl.style.left = Math.round(clampedVpLeft - parentRect.left) + 'px';
    composerEl.style.top = Math.round(clampedVpTop - parentRect.top) + 'px';
    composerEl.style.right = 'auto';
    composerEl.style.bottom = 'auto';
  }

  function bindComposerDrag(composerEl, handleEl, toggleBtnEl) {
    if (!composerEl || !handleEl) return;
    try {
      const saved = JSON.parse(localStorage.getItem(COMPOSER_POS_KEY) || 'null');
      if (saved && typeof saved.left === 'number' && typeof saved.top === 'number') {
        composerEl.style.left = saved.left + 'px';
        composerEl.style.top = saved.top + 'px';
        composerEl.style.right = 'auto';
        composerEl.style.bottom = 'auto';
      }
    } catch (_) {}

    function attachDragTarget(targetEl, onlyWhenCollapsed) {
      if (!targetEl) return;
      let dragging = false;
      let moved = false;
      let startX = 0, startY = 0, origVpL = 0, origVpT = 0;

      targetEl.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        if (onlyWhenCollapsed && !composerEl.classList.contains('is-collapsed')) return;
        dragging = true;
        moved = false;
        const rect = composerEl.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        origVpL = rect.left;
        origVpT = rect.top;
        if (targetEl.setPointerCapture) targetEl.setPointerCapture(e.pointerId);
      });
      targetEl.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        const pad = 12;
        const rect = composerEl.getBoundingClientRect();
        const w = rect.width || composerEl.offsetWidth || 100;
        const h = rect.height || composerEl.offsetHeight || 40;
        const parentRect = (composerEl.offsetParent && composerEl.offsetParent !== document.body && composerEl.offsetParent !== document.documentElement)
          ? composerEl.offsetParent.getBoundingClientRect()
          : { left: 0, top: 0 };
        const targetVpL = Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), origVpL + dx));
        const targetVpT = Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), origVpT + dy));
        composerEl.style.left = Math.round(targetVpL - parentRect.left) + 'px';
        composerEl.style.top = Math.round(targetVpT - parentRect.top) + 'px';
        composerEl.style.right = 'auto';
        composerEl.style.bottom = 'auto';
      });
      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        if (targetEl.releasePointerCapture) { try { targetEl.releasePointerCapture(e.pointerId); } catch (_) {} }
        if (moved) {
          targetEl.dataset.justDragged = '1';
          setTimeout(() => { delete targetEl.dataset.justDragged; }, 60);
          clampComposerToViewport(composerEl);
          const rect = composerEl.getBoundingClientRect();
          try { localStorage.setItem(COMPOSER_POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) })); } catch (_) {}
        }
      };
      targetEl.addEventListener('pointerup', endDrag);
      targetEl.addEventListener('pointercancel', endDrag);
    }

    attachDragTarget(handleEl, false);
    if (toggleBtnEl) attachDragTarget(toggleBtnEl, true);
  }

  const HUB_ICON_OPENING = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M32 52V28"/><path d="M32 34c-10 0-17-7-17-17 10 0 17 7 17 17Z"/><path d="M32 28c10 0 17-7 17-17-10 0-17 7-17 17Z"/><path d="M18 52h28"/><circle cx="32" cy="14" r="2.6" fill="currentColor" stroke="none"/></svg>';
  const HUB_ICON_CHAT = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 18a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H28l-11 9v-9h-1a4 4 0 0 1-4-4V18Z"/><path d="M22 23h20"/><path d="M22 31h13"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function orient() {
    // Chat controls follow the usable viewport, independently of the home HUD layout.
    return (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  }

  function syncOrient() {
    const o = orient();
    if (portalEl) portalEl.setAttribute('data-orientation', o);
    const w = portalEl && portalEl.querySelector('.eg-shell');
    if (w) w.setAttribute('data-orientation', o);
    const win = portalEl && portalEl.querySelector('.eg-win');
    if (win) win.setAttribute('data-orientation', o);
    const layoutBtn = portalEl && portalEl.querySelector('#eg-layout-toggle');
    if (layoutBtn) layoutBtn.textContent = '旋转画面';
    const comp = portalEl && portalEl.querySelector('#eg-composer');
    if (comp) clampComposerToViewport(comp);
    const input = portalEl && portalEl.querySelector('#eg-input');
    if (input) input.placeholder = window.innerWidth <= 960 || window.innerHeight <= 540
      ? '输入对话或行动…' : input.getAttribute('aria-label');
  }

  function setFocus(on) {
    const st = typeof document !== 'undefined' && document.getElementById('ef-stage');
    if (st && st.classList) st.classList.toggle('is-app-focus', Boolean(on));
  }

  function stopWaitPoll() {
    if (waitPollTimer) { clearInterval(waitPollTimer); waitPollTimer = null; }
  }

  let streamObserver;
  function teardown() {
    streamObserver?.disconnect();
    streamObserver = null;
    theatreTurn=null;
    isOpen = false;
    state.showExpandInput = false;
    state.optimizeFloor = -1;
    stopWaitPoll();
    if (window.LPGardenChatAppDock) window.LPGardenChatAppDock.destroy();
    if (window.LPGardenCombatUI) window.LPGardenCombatUI.teardown();
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
      window.removeEventListener('garden-hud-layout-changed', syncOrient);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }

  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
        else teardown();
      }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) {
      hudCtxRef.openSection('home');
    }
  }

  function startWaitPoll() {
    stopWaitPoll();
    let ticks = 0;
    waitPollTimer = setInterval(() => {
      ticks += 1;
      if (!isOpen || !state.waitingReply) {
        stopWaitPoll();
        return;
      }
      if (ticks > 36) {
        theatreTurn=null;
        state.waitingReply = false;
        state.genError = true;
        stopWaitPoll();
        if (isOpen) paint(true);
        return;
      }
      fetchMessages(true);
    }, 1500);
  }

  async function retryLastUserMessage() {
    if (!hudCtxRef || !hudCtxRef.bridge || state.sending || state.waitingReply) return;
    const last = state.messages[state.messages.length - 1];
    if (!last || !last.isUser) return;
    state.genError = false;
    state.waitingReply = true;
    paint(true);
    try {
      await hudCtxRef.bridge.request('host:runSlash', { command: '/trigger' });
      await fetchMessages(true);
      if (state.waitingReply) startWaitPoll();
    } catch (err) {
      state.waitingReply = false;
      state.genError = true;
      if (hudCtxRef.showToast) hudCtxRef.showToast('重新发送失败：' + ((err && err.message) || '未知错误'));
      if (isOpen) paint(true);
    }
  }

  async function fetchCombatMvu() {
    if (!hudCtxRef || !hudCtxRef.bridge || !window.LPGardenCombatUI) return;
    const chatId = state.chatId;
    try {
      const mvu = await hudCtxRef.bridge.request('mvu:getStatus', {});
      if (state.chatId !== chatId) return;
      const changed = window.LPGardenCombatUI.syncFromMvu(mvu);
      if (changed && isOpen && state.view === 'chat') paint(true);
    } catch (_) {}
  }

  async function sendReportAsUser(reportText) {
    if (!hudCtxRef || !hudCtxRef.bridge || state.sending) throw new Error('当前无法发送战报，请稍后重试');
    const text = String(reportText || '').trim();
    if (!text) return;
    state.sending = true;
    state.genError = false;
    state.waitingReply = true;
    paint(true);
    try {
      await hudCtxRef.bridge.request('host:sendChatMessage', { text, trigger: true });
      await fetchMessages(true);
      if (state.waitingReply) startWaitPoll();
    } catch (err) {
      state.waitingReply = false;
      state.genError = true;
      if (hudCtxRef.showToast) hudCtxRef.showToast('发送战报失败：' + ((err && err.message) || '未知错误'));
      throw err;
    } finally {
      state.sending = false;
      if (isOpen) paint(true);
    }
  }

  async function fetchMessages(scrollToBottom) {
    if (!hudCtxRef || !hudCtxRef.bridge) return;
    try {
      const prevLen = state.messages.length;
      const prevLast = state.messages[prevLen - 1];
      const prevLastText = prevLast ? prevLast.text : '';
      const res = await hudCtxRef.bridge.request('host:getChatMessages', { limit: 60 });
      if (res && res.ok) {
        state.chatId = res.chatId || state.chatId;
        state.characterName = res.characterName || state.characterName;
        state.userName = res.userName || state.userName;
        state.total = Number(res.total) || 0;
        state.messages = Array.isArray(res.messages) ? res.messages : [];
        const last = state.messages[state.messages.length - 1];
        observeTheatreReply(res,last);
        if (state.waitingReply && last && !last.isUser && String(last.text || '').trim() && (state.messages.length > prevLen || last.text !== prevLastText)) {
          state.waitingReply = false;
          state.genError = false;
          stopWaitPoll();
        }
        if (last && !last.isUser && String(last.text || '').trim()) {
          state.genError = false;
        }
        if (isOpen) paint(scrollToBottom || state.messages.length > prevLen);
        fetchCombatMvu();
      }
    } catch (_) {}
  }

  async function sendMessage() {
    if (!hudCtxRef || !hudCtxRef.bridge || state.sending) return;
    const inp = portalEl && portalEl.querySelector('#eg-input');
    const expInp = portalEl && portalEl.querySelector('#eg-expand-textarea');
    const rawVal = (state.showExpandInput && expInp) ? expInp.value : (inp ? inp.value : state.draft);
    const text = String(rawVal || '').trim();
    if (!text) return;
    state.sending = true;
    state.genError = false;
    saveDraft('');
    state.showExpandInput = false;
    if (inp) inp.value = '';
    if (expInp) expInp.value = '';
    const turn = window.GardenTheatre?.enabled(hudCtxRef.globals) ? {g:hudCtxRef.globals,before:state.total,sent:false} : null;
    theatreTurn = turn;
    state.waitingReply = true;
    paint(true);
    try {
      await hudCtxRef.bridge.request('host:sendChatMessage', { text, trigger: true });
      if (turn) turn.sent=true;
      await fetchMessages(true);
      if (state.waitingReply) startWaitPoll();
    } catch (err) {
      if (theatreTurn===turn) theatreTurn=null;
      state.waitingReply = false;
      state.genError = true;
      saveDraft(text);
      if (inp) inp.value = text;
      if (expInp) expInp.value = text;
      if (hudCtxRef.showToast) hudCtxRef.showToast('发送失败：' + ((err && err.message) || '未知错误'));
    } finally {
      state.sending = false;
      if (isOpen) paint(true);
    }
  }

  function ensurePortal() {
    if (portalEl && portalEl.parentNode) return portalEl;
    if (typeof document === 'undefined' || !document.body) return null;
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    const old = document.getElementById('eg-app-portal');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    portalEl = document.createElement('div');
    portalEl.id = 'eg-app-portal';
    portalEl.className = 'is-entering';
    portalEl.setAttribute('data-orientation', orient());
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' +
        METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') +
      '</div>' +
      '<div class="eg-shell" data-orientation="' + orient() + '">' +
        '<div class="eg-outer-acts" id="eg-outer-acts">' +
          '<button type="button" class="eg-outer-btn eg-acts-toggle" id="eg-acts-toggle" style="display:none" aria-expanded="true" title="折叠/展开右上角按钮">☰ 菜单</button>' +
          '<div class="eg-outer-acts-list" id="eg-outer-acts-list">' +
            '<div class="eg-outer-row">' +
              '<button type="button" class="eg-outer-btn" id="eg-hub-back" style="display:none">重选开局</button>' +
              '<button type="button" class="eg-outer-btn is-primary" id="eg-back">← 返回主界面</button>' +
            '</div>' +
            '<div id="eg-theatre" hidden></div>' +
            '<button type="button" class="eg-outer-btn" id="eg-plot-btn" style="display:none">🌸 对话界面UI调整 🌸</button>' +
            '<button type="button" class="eg-outer-btn" id="eg-layout-toggle" style="display:none">' + '旋转画面' + '</button>' +
            '<div id="eg-scroll-pair" class="eg-outer-row" style="display:none">' +
              '<button type="button" class="eg-outer-btn" id="eg-scroll-top">↑ 回顶</button>' +
              '<button type="button" class="eg-outer-btn" id="eg-scroll-bot">↓ 回底</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="eg-win" data-orientation="' + orient() + '">' +
          '<section class="eg-hub" id="eg-hub"></section>' +
          '<section class="eg-opening-wrap" id="eg-opening" style="display:none"></section>' +
          '<main class="eg-stream" id="eg-stream" style="display:none"></main>' +
        '</div>' +
      '</div>' +
      '<div class="eg-plot-settings-pop" id="eg-plot-pop" style="display:none"></div>' +
      '<div class="eg-expand-modal" id="eg-expand-modal" style="display:none">' +
        '<div class="eg-expand-box" role="dialog" aria-modal="true" aria-label="全屏输入">' +
          '<div class="eg-expand-hdr">' +
            '<span class="eg-expand-title">✎ 全屏输入</span>' +
            '<div class="eg-expand-hdr-right">' +
              '<span class="eg-expand-count" id="eg-expand-count">0 字</span>' +
              '<button type="button" class="eg-expand-close" id="eg-expand-close" title="收起（Esc）">✕ 收起</button>' +
            '</div>' +
          '</div>' +
          '<textarea class="eg-expand-textarea" id="eg-expand-textarea" placeholder="在此浏览或编辑你的输入内容…（Enter 换行 / Ctrl+Enter 发送 / Esc 收起）"></textarea>' +
          '<div class="eg-expand-ftr">' +
            '<span class="eg-expand-hint">Enter 换行 · Ctrl+Enter 发送 · Esc 收起</span>' +
            '<div class="eg-expand-acts">' +
              '<button type="button" class="eg-expand-sec-btn" id="eg-expand-cancel">收起</button>' +
              '<button type="button" class="eg-send-btn eg-expand-send-btn" id="eg-expand-send">发送</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="eg-opt-modal" id="eg-opt-modal" style="display:none">' +
        '<div class="eg-opt-box" role="dialog" aria-modal="true" aria-label="优化本楼">' +
          '<div class="eg-opt-hdr">' +
            '<span class="eg-opt-title" id="eg-opt-title">↻ 优化本楼</span>' +
            '<button type="button" class="eg-expand-close" id="eg-opt-close" title="关闭（Esc）">✕</button>' +
          '</div>' +
          '<div class="eg-opt-sub">勾选常见问题（可多选），或在下方直接写一句想怎么改：</div>' +
          '<div class="eg-opt-pills" id="eg-opt-pills"></div>' +
          '<textarea class="eg-opt-note" id="eg-opt-note" rows="3" placeholder="补充本次修改要求（可选，留空将按所选项或默认润色文笔）…"></textarea>' +
          '<div class="eg-opt-ftr">' +
            '<button type="button" class="eg-expand-sec-btn" id="eg-opt-cancel">取消</button>' +
            '<button type="button" class="eg-send-btn eg-opt-submit-btn" id="eg-opt-submit">开始优化</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<footer class="eg-composer" id="eg-composer" style="display:none">' +
        '<div class="eg-composer-top">' +
          '<button type="button" class="eg-comp-toggle" id="eg-comp-toggle" title="折叠/展开输入框" aria-label="折叠/展开输入框">▾</button>' +
          '<div class="eg-drag-handle" id="eg-drag-handle" title="按住拖拽移动输入框"><span class="eg-grip-dots"><span></span><span></span><span></span><span></span><span></span><span></span></span></div>' +
          '<button type="button" class="eg-expand-btn" id="eg-expand-open" title="全屏输入" aria-label="全屏输入"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg></button>' +
        '</div>' +
        '<textarea class="eg-input" id="eg-input" rows="1" aria-label="输入对话或行动，将同步发送至酒馆，对话界面自动抓取用户输入和AI返回…（Enter 发送 / Shift+Enter 换行）"></textarea>' +
        '<button type="button" class="eg-send-btn" id="eg-send">发送</button>' +
      '</footer>';

    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });
    state.actsCollapsed = loadInitialActsCollapsed();
    portalEl.querySelector('#eg-acts-toggle').onclick = () => {
      state.actsCollapsed = !state.actsCollapsed;
      try { localStorage.setItem(ACTS_COLLAPSE_KEY, state.actsCollapsed ? '1' : '0'); } catch (_) {}
      if (state.actsCollapsed) state.showPlotSettings = false;
      paint(false);
    };
    portalEl.querySelector('#eg-layout-toggle').onclick = () => {
      if (window.LPHudLayout && typeof window.LPHudLayout.toggle === 'function') {
        window.LPHudLayout.toggle();
      } else {
        syncOrient();
      }
    };
    portalEl.querySelector('#eg-back').onclick = closeBack;
    portalEl.querySelector('#eg-hub-back').onclick = () => {
      state.view = state.view === 'chat' ? 'opening' : 'hub';
      state.showPlotSettings = false;
      state.showExpandInput = false;
      state.optimizeFloor = -1;
      paint(false);
    };
    portalEl.querySelector('#eg-plot-btn').onclick = () => {
      state.showPlotSettings = !state.showPlotSettings;
      paint(false);
    };
    portalEl.querySelector('#eg-scroll-top').onclick = () => {
      const s = portalEl && portalEl.querySelector('#eg-stream');
      if (s) s.scrollTo({ top: 0, behavior: 'smooth' });
    };
    portalEl.querySelector('#eg-scroll-bot').onclick = () => {
      const s = portalEl && portalEl.querySelector('#eg-stream');
      if (s) s.scrollTo({ top: s.scrollHeight, behavior: 'smooth' });
    };
    state.composerCollapsed = loadInitialComposerCollapsed();
    const compToggleBtn = portalEl.querySelector('#eg-comp-toggle');
    if (compToggleBtn) {
      compToggleBtn.onclick = () => {
        if (compToggleBtn.dataset.justDragged === '1') return;
        state.composerCollapsed = !state.composerCollapsed;
        try { localStorage.setItem(COMP_COLLAPSE_KEY, state.composerCollapsed ? '1' : '0'); } catch (_) {}
        paint(false);
      };
    }
    portalEl.querySelector('#eg-send').onclick = sendMessage;
    bindComposerDrag(portalEl.querySelector('#eg-composer'), portalEl.querySelector('#eg-drag-handle'), compToggleBtn);
    const inp = portalEl.querySelector('#eg-input');
    const expModal = portalEl.querySelector('#eg-expand-modal');
    const expInp = portalEl.querySelector('#eg-expand-textarea');
    const expCount = portalEl.querySelector('#eg-expand-count');
    state.draft = loadSavedDraft();
    if (inp) inp.value = state.draft;
    if (expInp) expInp.value = state.draft;
    const syncExpandCount = () => {
      if (expCount && expInp) expCount.textContent = expInp.value.length + ' 字';
    };
    syncExpandCount();
    const openExpandInput = () => {
      state.showExpandInput = true;
      if (expInp) {
        expInp.value = inp ? inp.value : (state.draft || '');
        syncExpandCount();
      }
      if (expModal) expModal.style.display = 'flex';
      if (expInp) {
        expInp.focus();
        try { expInp.setSelectionRange(expInp.value.length, expInp.value.length); } catch (_) {}
      }
    };
    const closeExpandInput = () => {
      state.showExpandInput = false;
      if (expInp) {
        saveDraft(expInp.value);
        if (inp) inp.value = expInp.value;
      }
      if (expModal) expModal.style.display = 'none';
      if (inp) inp.focus();
    };
    portalEl.querySelector('#eg-expand-open').onclick = openExpandInput;
    portalEl.querySelector('#eg-expand-close').onclick = closeExpandInput;
    portalEl.querySelector('#eg-expand-cancel').onclick = closeExpandInput;
    portalEl.querySelector('#eg-expand-send').onclick = sendMessage;
    expModal.addEventListener('click', (e) => { if (e.target === expModal) closeExpandInput(); });
    expInp.oninput = () => {
      saveDraft(expInp.value);
      if (inp) inp.value = expInp.value;
      syncExpandCount();
    };
    expInp.onkeydown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeExpandInput(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sendMessage(); }
    };
    inp.oninput = () => {
      saveDraft(inp.value);
      if (expInp) expInp.value = inp.value;
      syncExpandCount();
    };
    inp.onkeydown = (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    };

    const optModal = portalEl.querySelector('#eg-opt-modal');
    const optNote = portalEl.querySelector('#eg-opt-note');
    const closeOptModal = () => {
      state.optimizeFloor = -1;
      if (optModal) optModal.style.display = 'none';
    };
    const submitOptModal = async () => {
      const floor = state.optimizeFloor;
      if (floor < 0 || state.rewritingFloor >= 0 || !hudCtxRef || !hudCtxRef.bridge) return;
      const rwLib = window.LPGardenRewriteLib;
      const noteText = optNote ? optNote.value : state.optimizeNote;
      const feedbackText = rwLib ? rwLib.buildFeedbackText(state.optimizeSelected, noteText) : String(noteText || '').trim();
      state.optimizeFloor = -1;
      state.optimizeNote = '';
      state.optimizeSelected = [];
      if (optNote) optNote.value = '';
      if (optModal) optModal.style.display = 'none';
      state.rewritingFloor = floor;
      paint(false);
      try {
        const r = await hudCtxRef.bridge.request('host:rewriteChatFloor', { floorIndex: floor, feedbackText });
        if (r && r.ok) {
          if (hudCtxRef.showToast) hudCtxRef.showToast('优化完成（原稿已保留，可随时秒切' + (r.mvuIsolated ? ' · MVU 已隔离' : '') + '）');
          await fetchMessages(false);
        }
      } catch (err) {
        if (hudCtxRef.showToast) hudCtxRef.showToast('优化失败：' + ((err && err.message) || '未知错误'));
      } finally {
        state.rewritingFloor = -1;
        if (isOpen) paint(false);
      }
    };
    portalEl.querySelector('#eg-opt-close').onclick = closeOptModal;
    portalEl.querySelector('#eg-opt-cancel').onclick = closeOptModal;
    portalEl.querySelector('#eg-opt-submit').onclick = submitOptModal;
    optModal.addEventListener('click', (e) => { if (e.target === optModal) closeOptModal(); });
    optNote.oninput = () => { state.optimizeNote = optNote.value; };
    optNote.onkeydown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeOptModal(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submitOptModal(); }
    };

    document.body.appendChild(portalEl);
    syncOrient();
    // 软键盘、横竖屏与输入栏折叠改变可视高度。只在用户已读到底部时跟随。
    const stream = portalEl.querySelector('#eg-stream');
    if (stream && typeof ResizeObserver === 'function') {
      let atBottom = true;
      stream.addEventListener('scroll', () => {
        atBottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 12;
      }, { passive: true });
      streamObserver = new ResizeObserver(() => {
        if (atBottom && stream.clientHeight) stream.scrollTop = stream.scrollHeight;
      });
      streamObserver.observe(stream);
    }
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
      window.addEventListener('garden-hud-layout-changed', syncOrient, { passive: true });
    }
    return portalEl;
  }

  function paint(scrollToBottom) {
    const host = ensurePortal();
    if (!host) return;
    const pill = host.querySelector('#eg-status-pill');
    const isChat = state.view === 'chat';
    const isOpening = state.view === 'opening';
    const isHub = state.view === 'hub';
    const shellEl = host.querySelector('.eg-shell');
    host.classList.toggle('is-chat-mode', isChat);
    if (shellEl) shellEl.classList.toggle('is-chat-mode', isChat);
    const outerActs = host.querySelector('#eg-outer-acts');
    const actsToggle = host.querySelector('#eg-acts-toggle');
    if (actsToggle) {
      actsToggle.style.display = isChat ? '' : 'none';
      actsToggle.setAttribute('aria-expanded', String(!state.actsCollapsed));
      actsToggle.textContent = state.actsCollapsed ? '☰ 菜单' : '✕ 收起';
    }
    if (outerActs) {
      outerActs.classList.toggle('is-collapsed', isChat && state.actsCollapsed);
    }
    const hubBackBtn = host.querySelector('#eg-hub-back');
    if (hubBackBtn) {
      hubBackBtn.style.display = isHub ? 'none' : '';
      hubBackBtn.textContent = isChat ? '重选开局' : '‹ 返回入口';
    }
    window.GardenTheatre?.mountGarden(host,hudCtxRef,isChat);
    host.querySelector('#eg-plot-btn').style.display = isChat ? '' : 'none';
    const layoutToggleBtn = host.querySelector('#eg-layout-toggle');
    if (layoutToggleBtn) {
      layoutToggleBtn.style.display = isChat ? '' : 'none';
      layoutToggleBtn.textContent = '旋转画面';
    }
    host.querySelector('#eg-scroll-pair').style.display = isChat ? 'flex' : 'none';
    host.querySelector('#eg-hub').style.display = isHub ? 'grid' : 'none';
    host.querySelector('#eg-opening').style.display = isOpening ? 'flex' : 'none';
    host.querySelector('#eg-stream').style.display = isChat ? 'flex' : 'none';
    const compEl = host.querySelector('#eg-composer');
    compEl.style.display = isChat ? '' : 'none';
    compEl.classList.toggle('is-collapsed', Boolean(state.composerCollapsed));
    host.classList.toggle('is-composer-collapsed', isChat && Boolean(state.composerCollapsed));
    const compToggleBtn = host.querySelector('#eg-comp-toggle');
    if (compToggleBtn) {
      compToggleBtn.setAttribute('aria-expanded', String(!state.composerCollapsed));
      compToggleBtn.textContent = state.composerCollapsed ? '✎ 输入 ▴' : '▾';
      compToggleBtn.title = state.composerCollapsed ? '展开输入框' : '折叠输入框';
    }
    if (isChat && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => clampComposerToViewport(compEl));
    }
    const plotPop = host.querySelector('#eg-plot-pop');
    if (plotPop) plotPop.style.display = (isChat && state.showPlotSettings) ? 'flex' : 'none';
    const expModal = host.querySelector('#eg-expand-modal');
    if (expModal) expModal.style.display = (isChat && state.showExpandInput) ? 'flex' : 'none';
    const optModal = host.querySelector('#eg-opt-modal');
    if (optModal) optModal.style.display = (isChat && state.optimizeFloor >= 0) ? 'flex' : 'none';
    if (window.LPGardenChatAppDock) window.LPGardenChatAppDock.mount(host, hudCtxRef, isChat);

    if (isHub) {
      const hubEl = host.querySelector('#eg-hub');
      hubEl.innerHTML =
        '<button type="button" class="eg-hub-card" id="eg-go-opening">' +
          '<div class="eg-hub-ico">' + HUB_ICON_OPENING + '</div>' +
          '<div class="eg-hub-title">选择开局</div>' +
          '<div class="eg-hub-sub">挑选或定制你的花园巡防官开局剧本</div>' +
          '<span class="eg-hub-badge">NEW STORY</span>' +
        '</button>' +
        '<button type="button" class="eg-hub-card" id="eg-go-chat">' +
          '<div class="eg-hub-ico">' + HUB_ICON_CHAT + '</div>' +
          '<div class="eg-hub-title">继续对话</div>' +
          '<div class="eg-hub-sub">直连酒馆正文进度 · 支持同步发送与同楼重写</div>' +
          '<span class="eg-hub-badge">' + (state.total > 0 ? ('当前进度 · 共 ' + state.total + ' 层') : '进入酒馆对话') + '</span>' +
        '</button>';
      hubEl.querySelector('#eg-go-opening').onclick = () => { state.view = 'opening'; paint(false); };
      hubEl.querySelector('#eg-go-chat').onclick = () => { state.view = 'chat'; paint(true); fetchMessages(true); };
      return;
    }

    if (isOpening) {
      const opEl = host.querySelector('#eg-opening');
      if (opEl && !opEl.dataset.loaded) {
        opEl.dataset.loaded = '1';
        if (window.LPGardenOpeningLoader && typeof window.LPGardenOpeningLoader.mountOpeningFrame === 'function') {
          window.LPGardenOpeningLoader.mountOpeningFrame(opEl, hudCtxRef, () => {
            state.view = 'chat';
            if (hudCtxRef && hudCtxRef.showToast) hudCtxRef.showToast('开局已发送至酒馆，正在同步对话…');
            paint(true);
            fetchMessages(true);
            setTimeout(() => { if (isOpen && state.view === 'chat') fetchMessages(true); }, 1100);
          });
        }
      }
      return;
    }

    const sendBtn = host.querySelector('#eg-send');
    if (sendBtn) sendBtn.disabled = state.sending;
    const expSendBtn = host.querySelector('#eg-expand-send');
    if (expSendBtn) expSendBtn.disabled = state.sending;

    const stream = host.querySelector('#eg-stream');
    if (!stream) return;
    if (!state.messages.length) {
      stream.innerHTML = '<div class="eg-empty">当前酒馆暂无对话楼层，在下方输入内容即可直接同步发送至 SillyTavern。</div>';
      return;
    }

    const plotLib = window.LPGardenPlotRenderer;
    const plotCfg = plotLib ? plotLib.loadSettings() : null;
    if (plotLib && shellEl) plotLib.applySettingsToShell(shellEl, plotCfg, host);

    if (plotPop && state.showPlotSettings && plotLib && plotCfg) {
      const curTheme = (plotCfg.theme === 'scrapbook' || plotCfg.theme === 'minimal' || plotCfg.theme === 'dreamy') ? plotCfg.theme : 'sprout';
      plotPop.innerHTML =
        '<div class="eg-ps-row"><label>对话主题</label><div class="eg-theme-pills">' +
          '<button type="button" class="eg-theme-pill' + (curTheme === 'sprout' ? ' is-on' : '') + '" data-ptheme="sprout">🌿 嫩芽</button>' +
          '<button type="button" class="eg-theme-pill is-pink' + (curTheme === 'scrapbook' ? ' is-on' : '') + '" data-ptheme="scrapbook">🎀 少女手账</button>' +
          '<button type="button" class="eg-theme-pill is-minimal' + (curTheme === 'minimal' ? ' is-on' : '') + '" data-ptheme="minimal">🌙 简约</button>' +
          '<button type="button" class="eg-theme-pill is-dreamy' + (curTheme === 'dreamy' ? ' is-on' : '') + '" data-ptheme="dreamy">✨ 梦幻</button>' +
        '</div></div>' +
        '<div class="eg-ps-row"><label>文本框宽度 <span id="eg-pw-v">' + plotCfg.width + 'px</span></label><input type="range" id="eg-pw" min="300" max="1200" step="10" value="' + plotCfg.width + '"></div>' +
        '<div class="eg-ps-row"><label>字体大小 <span id="eg-pf-v">' + plotCfg.fontSize + 'px</span></label><input type="range" id="eg-pf" min="12" max="48" step="1" value="' + plotCfg.fontSize + '"></div>' +
        '<div class="eg-ps-row"><label>文本框字体</label><select id="eg-pff">' +
          '<option value="\'Noto Sans SC\', \'Microsoft YaHei\', \'PingFang SC\', sans-serif"' + (plotCfg.fontFamily.indexOf('Noto Sans') >= 0 ? ' selected' : '') + '>现代简约 (默认)</option>' +
          '<option value="\'Noto Serif SC\', \'SimSun\', \'宋体\', \'Songti SC\', serif"' + (plotCfg.fontFamily.indexOf('SimSun') >= 0 && plotCfg.fontFamily.indexOf('Press Start') < 0 ? ' selected' : '') + '>典雅宋体</option>' +
          '<option value="\'KaiTi\', \'楷体\', \'STKaiti\', \'Kaiti SC\', serif"' + (plotCfg.fontFamily.indexOf('KaiTi') >= 0 && plotCfg.fontFamily.indexOf('Dancing') < 0 && plotCfg.fontFamily.indexOf('Ma Shan') < 0 ? ' selected' : '') + '>典雅楷体</option>' +
          '<option value="\'Ma Shan Zheng\', \'KaiTi\', \'楷体\', cursive"' + (plotCfg.fontFamily.indexOf('Ma Shan') >= 0 ? ' selected' : '') + '>马善政毛笔手写</option>' +
          '<option value="\'Mochiy Pop One\', \'YouYuan\', \'幼圆\', sans-serif"' + (plotCfg.fontFamily.indexOf('Mochiy') >= 0 ? ' selected' : '') + '>泡泡魔法</option>' +
          '<option value="\'Permanent Marker\', \'YouYuan\', \'幼圆\', cursive"' + (plotCfg.fontFamily.indexOf('Permanent Marker') >= 0 ? ' selected' : '') + '>涂鸦标记</option>' +
          '<option value="\'Dancing Script\', \'STXingkai\', \'华文行楷\', \'KaiTi\', cursive"' + (plotCfg.fontFamily.indexOf('Dancing') >= 0 ? ' selected' : '') + '>灵动飘逸</option>' +
          '<option value="\'ZCOOL KuaiLe\', \'YouYuan\', \'幼圆\', cursive"' + (plotCfg.fontFamily.indexOf('ZCOOL') >= 0 ? ' selected' : '') + '>活泼可爱 / 圆体</option>' +
          '<option value="\'Press Start 2P\', \'SimSun\', \'Consolas\', monospace"' + (plotCfg.fontFamily.indexOf('Press Start') >= 0 ? ' selected' : '') + '>像素复古</option>' +
          '<option value="\'Consolas\', \'Monaco\', \'Noto Sans SC\', monospace"' + (plotCfg.fontFamily.indexOf('Monaco') >= 0 ? ' selected' : '') + '>终端等宽</option>' +
          '<option value="\'SimHei\', \'黑体\', \'Heiti SC\', \'Microsoft YaHei\', sans-serif"' + (plotCfg.fontFamily.indexOf('SimHei') >= 0 ? ' selected' : '') + '>粗犷黑体</option>' +
        '</select></div>' +
        '<div class="eg-ps-row"><label>文字特效</label><select id="eg-pefx">' +
          '<option value="none"' + ((plotCfg.textEffect || 'none') === 'none' ? ' selected' : '') + '>无 (默认)</option>' +
          '<option value="shadow"' + (plotCfg.textEffect === 'shadow' ? ' selected' : '') + '>☁️ 柔和阴影</option>' +
          '<option value="outline"' + (plotCfg.textEffect === 'outline' ? ' selected' : '') + '>✨ 奶油描边</option>' +
          '<option value="glow"' + (plotCfg.textEffect === 'glow' ? ' selected' : '') + '>💡 微光晕染</option>' +
          '<option value="letterpress"' + (plotCfg.textEffect === 'letterpress' ? ' selected' : '') + '>📜 嵌入刻印</option>' +
        '</select></div>' +
        '<div class="eg-ps-row is-inline"><label>人名高亮</label><input type="checkbox" id="eg-phn"' + (plotCfg.highlightNames ? ' checked' : '') + '></div>' +
        '<div class="eg-ps-row is-inline"><label>引号变色</label><input type="checkbox" id="eg-phq"' + (plotCfg.highlightQuotes ? ' checked' : '') + '></div>' +
        '<button type="button" class="eg-act-chip" id="eg-combat-settings">战斗界面调整</button>' +
        '<div style="display:flex;justify-content:flex-end;gap:6px"><button type="button" class="eg-act-chip" id="eg-prst">恢复默认</button><button type="button" class="eg-act-chip" id="eg-pcls">关闭</button></div>';
      const saveAndApply = (rerender, themeOverride) => {
        const next = plotLib.saveSettings({
          theme: themeOverride || plotCfg.theme || 'sprout',
          width: Number(plotPop.querySelector('#eg-pw').value),
          fontSize: Number(plotPop.querySelector('#eg-pf').value),
          fontFamily: plotPop.querySelector('#eg-pff').value,
          textEffect: plotPop.querySelector('#eg-pefx').value,
          highlightNames: plotPop.querySelector('#eg-phn').checked,
          highlightQuotes: plotPop.querySelector('#eg-phq').checked
        });
        plotPop.querySelector('#eg-pw-v').textContent = next.width + 'px';
        plotPop.querySelector('#eg-pf-v').textContent = next.fontSize + 'px';
        plotLib.applySettingsToShell(shellEl, next, host);
        if (rerender) paint(false);
      };
      plotPop.querySelectorAll('[data-ptheme]').forEach((b) => {
        b.onclick = () => saveAndApply(true, b.getAttribute('data-ptheme'));
      });
      plotPop.querySelector('#eg-pw').oninput = () => saveAndApply(false);
      plotPop.querySelector('#eg-pf').oninput = () => saveAndApply(false);
      plotPop.querySelector('#eg-pff').onchange = () => saveAndApply(false);
      plotPop.querySelector('#eg-pefx').onchange = () => saveAndApply(false);
      plotPop.querySelector('#eg-phn').onchange = () => saveAndApply(true);
      plotPop.querySelector('#eg-phq').onchange = () => saveAndApply(true);
      plotPop.querySelector('#eg-combat-settings').onclick = () => window.LPGardenCombatUI?.openSettings();
      plotPop.querySelector('#eg-prst').onclick = () => { plotLib.resetSettings(); paint(false); };
      plotPop.querySelector('#eg-pcls').onclick = () => { state.showPlotSettings = false; paint(false); };
    }

    const lastMsg = state.messages[state.messages.length - 1];
    const lastIsUnrepliedUser = Boolean(lastMsg && lastMsg.isUser);
    const isGenerating = Boolean(state.sending || state.waitingReply);
    let bottomStatusHtml = '';
    if (isGenerating) {
      bottomStatusHtml =
        '<div class="eg-gen-status is-loading">' +
          '<span class="eg-gen-dots" aria-hidden="true"><span></span><span></span><span></span></span>' +
          '<span>AI正在生成…</span>' +
        '</div>';
    } else if (lastIsUnrepliedUser) {
      if (state.genError) {
        bottomStatusHtml =
          '<div class="eg-gen-status is-error">' +
            '<span class="eg-gen-err-text">▲ 生成异常，请检查API配置或更换预设</span>' +
            '<button type="button" class="eg-act-chip eg-retry-btn" id="eg-retry-send">↻ 重新发送</button>' +
          '</div>';
      } else {
        bottomStatusHtml =
          '<div class="eg-gen-status is-unreplied">' +
            '<span class="eg-gen-hint-text">暂未收到 AI 回复</span>' +
            '<button type="button" class="eg-act-chip eg-retry-btn" id="eg-retry-send">↻ 重新发送</button>' +
          '</div>';
      }
    } else if (state.genError) {
      bottomStatusHtml =
        '<div class="eg-gen-status is-error">' +
          '<span class="eg-gen-err-text">▲ 生成异常，请检查API配置或更换预设</span>' +
        '</div>';
    }

    const combatInlineStatus = window.LPGardenCombatUI && window.LPGardenCombatUI.isInlineStatus();
    const combatPrepHtml = ((!isGenerating || combatInlineStatus) && window.LPGardenCombatUI && window.LPGardenCombatUI.isPendingCombat())
      ? window.LPGardenCombatUI.renderPreBattleCardHtml()
      : '';
    const combatStatusFloor = combatPrepHtml && combatInlineStatus
      ? state.messages.findLastIndex((message) => !message.isUser)
      : -1;

    stream.innerHTML = state.messages.map((m, messageIndex) => {
      const idx = Number(m.index);
      const swCnt = Number(m.swipeCount) || 1;
      const swId = Number(m.swipeId) || 0;
      const isRewriting = state.rewritingFloor === idx;
      const acts = !m.isUser
        ? '<div class="eg-msg-acts">' +
            (idx > 0 ? '<button type="button" class="eg-act-chip" data-rr-floor="' + idx + '"' + (state.waitingReply || state.rewritingFloor >= 0 ? ' disabled' : '') + '>⟲ 重刷本楼</button>' : '') +
            '<button type="button" class="eg-act-chip" data-rw-floor="' + idx + '"' + (state.rewritingFloor >= 0 || state.waitingReply ? ' disabled' : '') + '>' + (isRewriting ? '正在优化本楼…↻' : '不满意？让模型优化本楼↻') + '</button>' +
            (swCnt > 1 ? '<button type="button" class="eg-act-chip is-alt" data-sw-floor="' + idx + '" data-sw-next="' + ((swId + 1) % swCnt) + '">⇄ ' + (swId === 0 ? '原稿' : '重写版') + ' (' + (swId + 1) + '/' + swCnt + ')</button>' : '') +
          '</div>'
        : '';
      const bubbleHtml = (!m.isUser && plotLib)
        ? plotLib.renderAiMessageHtml(m.text, plotCfg)
        : '<div class="eg-bubble">' + esc(m.text) + '</div>';
      return '<article class="eg-msg ' + (m.isUser ? 'is-user' : 'is-char') + '">' +
        '<div class="eg-msg-meta">' +
          '<span class="eg-msg-name">' + esc(m.name) + '</span>' +
          '<span class="eg-msg-floor">#' + (idx + 1) + '</span>' +
          (m.sendDate ? '<span>' + esc(m.sendDate) + '</span>' : '') +
        '</div>' +
        bubbleHtml +
        (messageIndex === combatStatusFloor ? combatPrepHtml : '') +
        acts +
      '</article>';
    }).join('') + bottomStatusHtml + (combatStatusFloor < 0 ? combatPrepHtml : '');

    if (combatPrepHtml && window.LPGardenCombatUI) {
      window.LPGardenCombatUI.bindPreBattleEvents(stream);
    }

    const retryBtn = stream.querySelector('#eg-retry-send');
    if (retryBtn) retryBtn.onclick = retryLastUserMessage;

    stream.querySelectorAll('[data-rr-floor]').forEach((btn) => {
      btn.onclick = async () => {
        const floor = Number(btn.getAttribute('data-rr-floor'));
        if (state.waitingReply || state.rewritingFloor >= 0 || !hudCtxRef || !hudCtxRef.bridge) return;
        state.genError = false;
        state.waitingReply = true;
        paint(false);
        try {
          await hudCtxRef.bridge.request('host:rerollChatFloor', { floorIndex: floor });
          if (hudCtxRef.showToast) hudCtxRef.showToast('已舍弃旧回复，正在重新生成…');
          await fetchMessages(true);
          if (state.waitingReply) startWaitPoll();
        } catch (err) {
          state.waitingReply = false;
          state.genError = true;
          if (hudCtxRef.showToast) hudCtxRef.showToast('重刷失败：' + ((err && err.message) || '未知错误'));
          if (isOpen) paint(false);
        }
      };
    });

    stream.querySelectorAll('[data-rw-floor]').forEach((btn) => {
      btn.onclick = () => {
        const floor = Number(btn.getAttribute('data-rw-floor'));
        if (state.rewritingFloor >= 0 || state.waitingReply || !hudCtxRef || !hudCtxRef.bridge) return;
        state.optimizeFloor = floor;
        state.optimizeSelected = [];
        state.optimizeNote = '';
        const modal = host.querySelector('#eg-opt-modal');
        const titleEl = host.querySelector('#eg-opt-title');
        const pillsEl = host.querySelector('#eg-opt-pills');
        const noteEl = host.querySelector('#eg-opt-note');
        if (titleEl) titleEl.textContent = '↻ 优化 #' + (floor + 1) + ' 楼';
        if (noteEl) noteEl.value = '';
        if (pillsEl) {
          const opts = (window.LPGardenRewriteLib && window.LPGardenRewriteLib.getOptions) ? window.LPGardenRewriteLib.getOptions() : [];
          pillsEl.innerHTML = opts.map((o) =>
            '<button type="button" class="eg-opt-pill" data-opt-id="' + esc(o.id) + '" title="' + esc(o.text) + '">' + esc(o.label) + '</button>'
          ).join('');
          pillsEl.querySelectorAll('[data-opt-id]').forEach((p) => {
            p.onclick = () => {
              const id = p.getAttribute('data-opt-id');
              const idx = state.optimizeSelected.indexOf(id);
              if (idx >= 0) {
                state.optimizeSelected.splice(idx, 1);
                p.classList.remove('is-on');
              } else {
                state.optimizeSelected.push(id);
                p.classList.add('is-on');
              }
            };
          });
        }
        if (modal) modal.style.display = 'flex';
        if (noteEl) noteEl.focus();
      };
    });

    stream.querySelectorAll('[data-sw-floor]').forEach((btn) => {
      btn.onclick = async () => {
        const floor = Number(btn.getAttribute('data-sw-floor'));
        const nextIdx = Number(btn.getAttribute('data-sw-next'));
        if (!hudCtxRef || !hudCtxRef.bridge) return;
        try {
          await hudCtxRef.bridge.request('host:switchChatSwipe', { floorIndex: floor, swipeIndex: nextIdx });
          await fetchMessages(false);
        } catch (err) {
          if (hudCtxRef.showToast) hudCtxRef.showToast('切换版本失败：' + ((err && err.message) || ''));
        }
      };
    });

    if (scrollToBottom) stream.scrollTop = stream.scrollHeight;
  }

  async function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (isOpen && portalEl && portalEl.parentNode) {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
        portalEl.classList.remove('is-closing');
        setFocus(true);
      }
      syncOrient();
      paint(false);
      return;
    }
    isOpen = true;
    state.view = 'hub';
    state.optimizeFloor = -1;
    ensurePortal();
    if (window.LPGardenCombatUI) {
      window.LPGardenCombatUI.init({
        getHost: () => portalEl,
        getChatId: () => state.chatId,
        getBridge: () => hudCtxRef && hudCtxRef.bridge,
        showToast: (msg) => { if (hudCtxRef && hudCtxRef.showToast) hudCtxRef.showToast(msg); },
        getRecentPlot: () => state.messages.slice(-6).map((m) => {
          const clean = String(m.text || '')
            .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
            .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
            .trim();
          return (m.name || '') + '：' + (clean.length > 1400 ? clean.slice(-1400) : clean);
        }).filter(Boolean).join('\n\n'),
        onRefresh: () => { if (isOpen) paint(true); },
        onSendReport: sendReportAsUser
      });
    }
    paint(false);
    await fetchMessages(false);
    await fetchCombatMvu();
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'enter-garden',
      name: '进入花园',
      routePrefix: 'eg:',
      wheel: { id: 'eg:open', name: '进入花园\nGarden', icon: 'gardenGate', order: 10, highlight: true },
      getMeta() { return { kicker: 'GHUD / GARDEN', title: '进入花园', code: 'EGD-01' }; },
      render,
      onLeave: teardown,
      onEvent(ev) {
        if (!isOpen) return;
        if (ev === 'chat-context-changed') { theatreTurn=null; portalEl?.querySelector('.th-modal')?.close(); }
        if (ev === 'clock-updated' || ev === 'story-updated' || ev === 'chat-context-changed') {
          fetchMessages(true);
        }
      },
      destroy: teardown
    });
  }
})();
