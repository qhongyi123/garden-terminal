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
    rewritingFloor: -1,
    showRewriteDrawer: false,
    showPlotSettings: false,
    rewriteNote: '',
    draft: ''
  };

  const COMPOSER_POS_KEY = 'garden_eg_composer_pos_v1';

  function clampComposerToViewport(composerEl) {
    if (!composerEl || composerEl.style.display === 'none') return;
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

  function bindComposerDrag(composerEl, handleEl) {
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

    let dragging = false;
    let startX = 0, startY = 0, origVpL = 0, origVpT = 0;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      dragging = true;
      const rect = composerEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origVpL = rect.left;
      origVpT = rect.top;
      if (handleEl.setPointerCapture) handleEl.setPointerCapture(e.pointerId);
    });
    handleEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const pad = 12;
      const rect = composerEl.getBoundingClientRect();
      const w = rect.width || composerEl.offsetWidth || 310;
      const h = rect.height || composerEl.offsetHeight || 140;
      const parentRect = (composerEl.offsetParent && composerEl.offsetParent !== document.body && composerEl.offsetParent !== document.documentElement)
        ? composerEl.offsetParent.getBoundingClientRect()
        : { left: 0, top: 0 };
      const targetVpL = Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), origVpL + (e.clientX - startX)));
      const targetVpT = Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), origVpT + (e.clientY - startY)));
      composerEl.style.left = Math.round(targetVpL - parentRect.left) + 'px';
      composerEl.style.top = Math.round(targetVpT - parentRect.top) + 'px';
      composerEl.style.right = 'auto';
      composerEl.style.bottom = 'auto';
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (handleEl.releasePointerCapture) { try { handleEl.releasePointerCapture(e.pointerId); } catch (_) {} }
      clampComposerToViewport(composerEl);
      const rect = composerEl.getBoundingClientRect();
      try { localStorage.setItem(COMPOSER_POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) })); } catch (_) {}
    };
    handleEl.addEventListener('pointerup', endDrag);
    handleEl.addEventListener('pointercancel', endDrag);
  }

  const HUB_ICON_OPENING = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M32 52V28"/><path d="M32 34c-10 0-17-7-17-17 10 0 17 7 17 17Z"/><path d="M32 28c10 0 17-7 17-17-10 0-17 7-17 17Z"/><path d="M18 52h28"/><circle cx="32" cy="14" r="2.6" fill="currentColor" stroke="none"/></svg>';
  const HUB_ICON_CHAT = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 18a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H28l-11 9v-9h-1a4 4 0 0 1-4-4V18Z"/><path d="M22 23h20"/><path d="M22 31h13"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function orient() {
    return (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  }

  function syncOrient() {
    const o = orient();
    if (portalEl) portalEl.setAttribute('data-orientation', o);
    const w = portalEl && portalEl.querySelector('.eg-shell');
    if (w) w.setAttribute('data-orientation', o);
    const win = portalEl && portalEl.querySelector('.eg-win');
    if (win) win.setAttribute('data-orientation', o);
    const comp = portalEl && portalEl.querySelector('#eg-composer');
    if (comp) clampComposerToViewport(comp);
  }

  function setFocus(on) {
    const st = typeof document !== 'undefined' && document.getElementById('ef-stage');
    if (st && st.classList) st.classList.toggle('is-app-focus', Boolean(on));
  }

  function stopWaitPoll() {
    if (waitPollTimer) { clearInterval(waitPollTimer); waitPollTimer = null; }
  }

  function teardown() {
    isOpen = false;
    stopWaitPoll();
    if (window.LPGardenChatAppDock) window.LPGardenChatAppDock.destroy();
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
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

  async function fetchMessages(scrollToBottom) {
    if (!hudCtxRef || !hudCtxRef.bridge) return;
    try {
      const prevLen = state.messages.length;
      const res = await hudCtxRef.bridge.request('host:getChatMessages', { limit: 60 });
      if (res && res.ok) {
        state.chatId = res.chatId || state.chatId;
        state.characterName = res.characterName || state.characterName;
        state.userName = res.userName || state.userName;
        state.total = Number(res.total) || 0;
        state.messages = Array.isArray(res.messages) ? res.messages : [];
        const last = state.messages[state.messages.length - 1];
        if (state.waitingReply && last && !last.isUser && state.messages.length > prevLen) {
          state.waitingReply = false;
          stopWaitPoll();
        }
        if (isOpen) paint(scrollToBottom || state.messages.length > prevLen);
      }
    } catch (_) {}
  }

  async function sendMessage() {
    if (!hudCtxRef || !hudCtxRef.bridge || state.sending) return;
    const inp = portalEl && portalEl.querySelector('#eg-input');
    const text = String((inp ? inp.value : state.draft) || '').trim();
    if (!text) return;
    state.sending = true;
    state.draft = '';
    if (inp) inp.value = '';
    state.waitingReply = true;
    paint(true);
    try {
      await hudCtxRef.bridge.request('host:sendChatMessage', { text, trigger: true });
      await fetchMessages(true);
      stopWaitPoll();
      let ticks = 0;
      waitPollTimer = setInterval(() => {
        ticks += 1;
        if (!isOpen || !state.waitingReply || ticks > 25) {
          state.waitingReply = false;
          stopWaitPoll();
          if (isOpen) paint(false);
          return;
        }
        fetchMessages(true);
      }, 1500);
    } catch (err) {
      state.waitingReply = false;
      state.draft = text;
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
          '<div style="display:flex;gap:6px;align-items:center">' +
            '<button type="button" class="eg-outer-btn" id="eg-hub-back" style="display:none">重选开局</button>' +
            '<button type="button" class="eg-outer-btn is-primary" id="eg-back">← 返回主界面</button>' +
          '</div>' +
          '<button type="button" class="eg-outer-btn" id="eg-plot-btn" style="display:none">🌸 对话界面UI调整 🌸</button>' +
          '<div id="eg-scroll-pair" style="display:none;gap:6px">' +
            '<button type="button" class="eg-outer-btn" id="eg-scroll-top">↑ 回顶</button>' +
            '<button type="button" class="eg-outer-btn" id="eg-scroll-bot">↓ 回底</button>' +
          '</div>' +
        '</div>' +
        '<div class="eg-win" data-orientation="' + orient() + '">' +
          '<section class="eg-hub" id="eg-hub"></section>' +
          '<section class="eg-opening-wrap" id="eg-opening" style="display:none"></section>' +
          '<main class="eg-stream" id="eg-stream" style="display:none"></main>' +
        '</div>' +
      '</div>' +
      '<div class="eg-plot-settings-pop" id="eg-plot-pop" style="display:none"></div>' +
      '<footer class="eg-composer" id="eg-composer" style="display:none">' +
        '<div class="eg-drag-handle" id="eg-drag-handle" title="按住拖拽移动输入框"><span class="eg-grip-dots"><span></span><span></span><span></span><span></span><span></span><span></span></span></div>' +
        '<textarea class="eg-input" id="eg-input" rows="1" placeholder="输入对话或行动，将同步发送至酒馆，对话界面自动抓取用户输入和AI返回…（Enter 发送 / Shift+Enter 换行）"></textarea>' +
        '<button type="button" class="eg-send-btn" id="eg-send">发送</button>' +
      '</footer>';

    portalEl.addEventListener('click', (e) => { if (e.target === portalEl) closeBack(); });
    portalEl.querySelector('#eg-back').onclick = closeBack;
    portalEl.querySelector('#eg-hub-back').onclick = () => {
      state.view = state.view === 'chat' ? 'opening' : 'hub';
      state.showPlotSettings = false;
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
    portalEl.querySelector('#eg-send').onclick = sendMessage;
    bindComposerDrag(portalEl.querySelector('#eg-composer'), portalEl.querySelector('#eg-drag-handle'));
    const inp = portalEl.querySelector('#eg-input');
    inp.oninput = () => { state.draft = inp.value; };
    inp.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    };

    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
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
    const hubBackBtn = host.querySelector('#eg-hub-back');
    if (hubBackBtn) {
      hubBackBtn.style.display = isHub ? 'none' : '';
      hubBackBtn.textContent = isChat ? '重选开局' : '‹ 返回入口';
    }
    host.querySelector('#eg-plot-btn').style.display = isChat ? '' : 'none';
    host.querySelector('#eg-scroll-pair').style.display = isChat ? 'flex' : 'none';
    host.querySelector('#eg-hub').style.display = isHub ? 'grid' : 'none';
    host.querySelector('#eg-opening').style.display = isOpening ? 'flex' : 'none';
    host.querySelector('#eg-stream').style.display = isChat ? 'flex' : 'none';
    const compEl = host.querySelector('#eg-composer');
    compEl.style.display = isChat ? 'flex' : 'none';
    if (isChat && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => clampComposerToViewport(compEl));
    }
    const plotPop = host.querySelector('#eg-plot-pop');
    if (plotPop) plotPop.style.display = (isChat && state.showPlotSettings) ? 'flex' : 'none';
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
      plotPop.querySelector('#eg-prst').onclick = () => { plotLib.resetSettings(); paint(false); };
      plotPop.querySelector('#eg-pcls').onclick = () => { state.showPlotSettings = false; paint(false); };
    }

    stream.innerHTML = state.messages.map((m) => {
      const idx = Number(m.index);
      const swCnt = Number(m.swipeCount) || 1;
      const swId = Number(m.swipeId) || 0;
      const isRewriting = state.rewritingFloor === idx;
      const acts = !m.isUser
        ? '<div class="eg-msg-acts">' +
            (idx > 0 ? '<button type="button" class="eg-act-chip" data-rr-floor="' + idx + '"' + (state.waitingReply || state.rewritingFloor >= 0 ? ' disabled' : '') + '>⟲ 重刷本楼</button>' : '') +
            '<button type="button" class="eg-act-chip" data-rw-floor="' + idx + '"' + (state.rewritingFloor >= 0 || state.waitingReply ? ' disabled' : '') + '>' + (isRewriting ? '↻ 重写中…' : '↻ 重写本楼') + '</button>' +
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
        acts +
      '</article>';
    }).join('') + (state.waitingReply ? '<div class="eg-waiting-row">● 正在等待酒馆回复并自动同步…</div>' : '');

    stream.querySelectorAll('[data-rr-floor]').forEach((btn) => {
      btn.onclick = async () => {
        const floor = Number(btn.getAttribute('data-rr-floor'));
        if (state.waitingReply || state.rewritingFloor >= 0 || !hudCtxRef || !hudCtxRef.bridge) return;
        state.waitingReply = true;
        paint(false);
        try {
          await hudCtxRef.bridge.request('host:rerollChatFloor', { floorIndex: floor });
          if (hudCtxRef.showToast) hudCtxRef.showToast('已舍弃旧回复，正在重新生成…');
          await fetchMessages(true);
          stopWaitPoll();
          let ticks = 0;
          waitPollTimer = setInterval(() => {
            ticks += 1;
            if (!isOpen || !state.waitingReply || ticks > 25) {
              state.waitingReply = false;
              stopWaitPoll();
              if (isOpen) paint(false);
              return;
            }
            fetchMessages(true);
          }, 1500);
        } catch (err) {
          state.waitingReply = false;
          if (hudCtxRef.showToast) hudCtxRef.showToast('重刷失败：' + ((err && err.message) || '未知错误'));
          if (isOpen) paint(false);
        }
      };
    });

    stream.querySelectorAll('[data-rw-floor]').forEach((btn) => {
      btn.onclick = async () => {
        const floor = Number(btn.getAttribute('data-rw-floor'));
        if (state.rewritingFloor >= 0 || !hudCtxRef || !hudCtxRef.bridge) return;
        const rwLib = window.LPGardenRewriteLib;
        const feedbackText = rwLib ? rwLib.buildFeedbackText(state.rewriteNote) : state.rewriteNote;
        state.rewritingFloor = floor;
        paint(false);
        try {
          const r = await hudCtxRef.bridge.request('host:rewriteChatFloor', { floorIndex: floor, feedbackText });
          if (r && r.ok) {
            if (hudCtxRef.showToast) hudCtxRef.showToast('重写完成（原稿已保留，可随时秒切' + (r.mvuIsolated ? ' · MVU 已隔离' : '') + '）');
            await fetchMessages(false);
          }
        } catch (err) {
          if (hudCtxRef.showToast) hudCtxRef.showToast('重写失败：' + ((err && err.message) || '未知错误'));
        } finally {
          state.rewritingFloor = -1;
          if (isOpen) paint(false);
        }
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

    const drawer = host.querySelector('#eg-rw-drawer');
    if (drawer) {
      drawer.style.display = state.showRewriteDrawer ? 'flex' : 'none';
      if (state.showRewriteDrawer && window.LPGardenRewriteLib) {
        const tags = window.LPGardenRewriteLib.loadTags();
        drawer.innerHTML =
          '<div class="eg-rw-chips">' +
            '<span style="font-size:11.5px;font-weight:800;color:#2e7d4f">重写纠偏：</span>' +
            tags.map((t) => '<button type="button" class="eg-rw-tag' + (t.enabled ? ' is-on' : '') + '" data-rw-tag="' + esc(t.id) + '">' + esc(t.label) + '</button>').join('') +
          '</div>' +
          '<div class="eg-rw-note-row">' +
            '<input class="eg-rw-note" id="eg-rw-note-in" placeholder="补充本次重写要求（可选），点击任意 AI 楼层「↻ 重写本楼」生效" value="' + esc(state.rewriteNote) + '">' +
            '<button type="button" class="eg-act-chip" id="eg-rw-add-tag">＋ 存为标签</button>' +
          '</div>';
        drawer.querySelectorAll('[data-rw-tag]').forEach((b) => {
          b.onclick = () => { window.LPGardenRewriteLib.toggleTag(b.getAttribute('data-rw-tag')); paint(false); };
        });
        const noteIn = drawer.querySelector('#eg-rw-note-in');
        if (noteIn) noteIn.oninput = () => { state.rewriteNote = noteIn.value; };
        const addBtn = drawer.querySelector('#eg-rw-add-tag');
        if (addBtn) {
          addBtn.onclick = () => {
            const txt = String(state.rewriteNote || '').trim();
            if (!txt) return;
            window.LPGardenRewriteLib.addCustomTag(txt.slice(0, 8), txt);
            state.rewriteNote = '';
            paint(false);
          };
        }
      }
    }

    if (scrollToBottom) stream.scrollTop = stream.scrollHeight;
  }

  async function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    isOpen = true;
    state.view = 'hub';
    state.showRewriteDrawer = false;
    ensurePortal();
    paint(false);
    await fetchMessages(false);
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'enter-garden',
      name: '进入花园',
      routePrefix: 'eg:',
      wheel: { id: 'eg:open', name: '进入花园\nGarden', icon: 'worldMap', order: 5, highlight: true },
      getMeta() { return { kicker: 'GHUD / GARDEN', title: '进入花园', code: 'EGD-01' }; },
      render,
      onLeave: teardown,
      onEvent(ev) {
        if (!isOpen) return;
        if (ev === 'clock-updated' || ev === 'story-updated' || ev === 'chat-context-changed') {
          fetchMessages(true);
        }
      },
      destroy: teardown
    });
  }
})();
