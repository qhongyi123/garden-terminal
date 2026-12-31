(function () {
  'use strict';

  let store = null;
  let loadedChatId = null;
  let readyStore;
  let activeSubTab = 'contacts';
  let activeSubView = null;
  let isExpanded = false;
  let isOpen = false;
  let currentBody = null;
  let currentHudCtx = null;
  let keyListenerBound = false;
  let portalEl = null;
  let shellHostEl = null;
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
    const win = shellHostEl.querySelector('.gt-momo-window');
    if (win) win.setAttribute('data-orientation', detectOrientation());
  }

  function ensurePortal() {
    if (portalEl && portalEl.parentNode && shellHostEl) return shellHostEl;
    if (typeof document === 'undefined' || !document.body) return currentBody;
    if (closeAnimTimer) { clearTimeout(closeAnimTimer); closeAnimTimer = null; }
    const existing = document.getElementById('gt-app-portal');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    portalEl = document.createElement('div');
    portalEl.id = 'gt-app-portal';
    portalEl.classList.add('is-entering');

    const bg = document.createElement('div');
    bg.className = 'gt-meteor-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = METEOR_SPECS.map((m) =>
      '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>'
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
    store: null,
    bridge: null,
    gardenCtx: null,
    busy: false,
    editMode: false,
    charGenIds: new Set(),
    isCharacterProfileLoading(tid) {
      return Boolean(tid && app.charGenIds && app.charGenIds.has(tid));
    },
    showToast(msg) {
      if (currentHudCtx && currentHudCtx.showToast) currentHudCtx.showToast(msg);
    },
    async ensureGardenContext(force, opts) {
      const customBooks = opts && Array.isArray(opts.selectedBooks) ? opts.selectedBooks : null;
      const searchQuery = opts && opts.searchQuery ? String(opts.searchQuery) : '';
      const terminalPart = opts && opts.terminalPart ? String(opts.terminalPart) : '';
      const includeCharacterCreationGuide = Boolean(opts && opts.includeCharacterCreationGuide);
      const includeRecentFloors = Boolean(opts && opts.includeRecentFloors);
      const recentFloorsCount = includeRecentFloors ? Math.max(1, Math.min(30, parseInt(opts && opts.recentFloorsCount, 10) || 5)) : 0;
      if (!customBooks && !searchQuery && !terminalPart && !includeCharacterCreationGuide && !includeRecentFloors && app.gardenCtx && !force) return app.gardenCtx;
      const sc = store ? store.getState().syncConfig : {};
      try {
        const ctxData = await app.bridge.request('host:getGardenContext', {
          worldViewBook: sc.worldViewBook,
          charBook: sc.charBook,
          selectedBooks: customBooks || undefined,
          searchQuery: searchQuery || undefined,
          terminalPart: terminalPart || undefined,
          includeCharacterCreationGuide: includeCharacterCreationGuide || undefined,
          includeRecentFloors: includeRecentFloors || undefined,
          recentFloorsCount: includeRecentFloors ? recentFloorsCount : undefined
        });
        if (includeRecentFloors && ctxData && typeof ctxData === 'object') {
          ctxData.includeRecentFloors = true;
          ctxData.recentFloorsCount = recentFloorsCount;
        }
        if (!customBooks && !searchQuery && !terminalPart && !includeCharacterCreationGuide && !includeRecentFloors) app.gardenCtx = ctxData;
        return ctxData;
      } catch (_) {
        const fallback = { chatId: 'default', userName: '玩家', persona: null, worldTime: null, recentChatText: '', worldView: '', charBook: '', combinedWorldBook: '', terminalGuide: '', characterCreationGuide: '', existingCharacters: { names: [], worldbookNames: [], variableNames: [], variableArchives: {} }, worldbookMatches: '' };
        if (!customBooks && !searchQuery && !terminalPart && !includeCharacterCreationGuide && !includeRecentFloors) app.gardenCtx = fallback;
        return fallback;
      }
    },
    isViewing(viewKey, originChatId) {
      return isOpen && activeSubView === viewKey && store && store.getChatId() === originChatId && Boolean(currentBody);
    },
    openSubView(viewKey) {
      activeSubView = viewKey;
      app.rerender();
    },
    openTab(tabId) {
      if (['contacts', 'discover', 'moments', 'me'].includes(tabId)) {
        activeSubTab = tabId;
        activeSubView = null;
        app.rerender();
      }
    },
    onUserProfileUpdated() {
      if (currentHudCtx && typeof currentHudCtx.syncHudMeta === 'function') currentHudCtx.syncHudMeta();
    },
    rerender(opts) {
      // 请求结束时刷新当前会话或联络列表，不打断其他页面的表单编辑。
      if (opts?.afterSend) {
        const isChat = /^(chat|group):/.test(activeSubView || '');
        const isList = activeSubTab === 'contacts' && !activeSubView;
        if (!isChat && !isList && !shellHostEl?.querySelector('#gpm-ref:disabled, [data-gm="refresh"]:disabled, #mt-ai-btn:disabled')) return;
      }
      if (isOpen && currentBody && currentHudCtx) paintBody();
    }
  };

  function onGlobalKeyDown(e) {
    if (!isOpen || !currentBody) return;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || (document.activeElement && document.activeElement.isContentEditable);
    if (e.key === '/' && !isTyping && activeSubTab === 'contacts' && !activeSubView) {
      const box = currentBody.querySelector('#gt-contact-search');
      if (box) { e.preventDefault(); box.focus(); }
      return;
    }
  }

  function bindKeys() {
    if (keyListenerBound || typeof window === 'undefined' || !window.addEventListener) return;
    window.addEventListener('keydown', onGlobalKeyDown);
    keyListenerBound = true;
  }

  function unbindKeys() {
    if (!keyListenerBound || typeof window === 'undefined' || !window.removeEventListener) return;
    window.removeEventListener('keydown', onGlobalKeyDown);
    keyListenerBound = false;
  }

  function setExpanded(flag) {
    isExpanded = Boolean(flag);
    const dial = document.getElementById('ef-core-dial');
    if (dial) dial.classList.toggle('is-gt-expanded', isExpanded);
  }

  function bindSpoilerDelegation(root) {
    if (!root || root._gtSpoilerBound) return;
    root._gtSpoilerBound = true;
    root.addEventListener('click', (e) => {
      const sp = e.target && e.target.closest ? e.target.closest('[data-spoiler]') : null;
      if (sp) sp.classList.toggle('is-revealed');
    });
  }

  const NAV_ICONS = {
    contacts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    discover: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>',
    moments: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 2.5 2 5.5 0 8-2-2.5-2-5.5 0-8Zm0 10c2 2.5 2 5.5 0 8-2-2.5-2-5.5 0-8ZM3 12c2.5-2 5.5-2 8 0-2.5 2-5.5 2-8 0Zm10 0c2.5-2 5.5-2 8 0-2.5 2-5.5 2-8 0Z"/><circle cx="12" cy="12" r="1.8"/></svg>',
    me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>'
  };

  function getContactsAlertCount() {
    if (!store) return 0;
    const st = store.getState();
    const desk = st && st.desk;
    if (!desk) return 0;
    let total = Array.isArray(desk.requests) ? desk.requests.length : 0;
    const prefs = desk.prefs || {};
    for (const k of Object.keys(prefs)) {
      const p = prefs[k];
      if (p && !p.muted && !p.archived && p.unread > 0) total += p.unread;
    }
    return total;
  }

  async function paintBody() {
    if (!isOpen || !store) return;
    const host = ensurePortal();
    if (!host) return;
    const orient = detectOrientation();
    const alertCount = getContactsAlertCount();
    const tabs = [
      { id: 'contacts', icon: NAV_ICONS.contacts, label: '联络', badge: alertCount },
      { id: 'discover', icon: NAV_ICONS.discover, label: '发现', badge: 0 },
      { id: 'moments', icon: NAV_ICONS.moments, label: '更多', badge: 0 },
      { id: 'me', icon: NAV_ICONS.me, label: '我的', badge: 0 }
    ];
    host.innerHTML =
      '<div class="gt-momo-window" data-orientation="' + orient + '">' +
        '<header class="gt-momo-header">' +
          '<div class="gt-momo-brand">' +
            '<span class="gt-momo-logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 4c-6 0-11 3.5-13 9a6.5 6.5 0 0 0 6 8.5c5.5-2 9-7 9-13V4h-2Z"/><path d="M6 19c2-4 5-7 9-9"/></svg></span>' +
            '<span class="gt-momo-title">花园终端</span>' +
          '</div>' +
          '<button type="button" class="gt-momo-back" id="gt-momo-back" aria-label="返回主界面">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>返回</span>' +
          '</button>' +
        '</header>' +
        '<div class="gt-momo-body">' +
          '<nav class="gt-momo-rail" aria-label="花园终端导航">' +
            tabs.map((t) => '<button type="button" class="gt-momo-rail-btn' + (activeSubTab === t.id ? ' is-active' : '') + '" data-gt-tab="' + t.id + '">' +
              '<span class="gt-momo-rail-ico">' + t.icon + (t.badge ? '<em class="gt-rail-badge">' + (t.badge > 99 ? '99+' : t.badge) + '</em>' : '') + '</span>' +
              '<span class="gt-momo-rail-lbl">' + t.label + '</span>' +
            '</button>').join('') +
          '</nav>' +
          '<main class="gt-momo-stage">' +
            '<div class="gt-body" id="gt-view-body"></div>' +
          '</main>' +
        '</div>' +
      '</div>';

    bindSpoilerDelegation(host);
    host.querySelectorAll('[data-gt-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeSubTab = btn.getAttribute('data-gt-tab');
        activeSubView = null;
        app.editMode = false;
        paintBody();
      };
    });
    const backBtn = host.querySelector('#gt-momo-back');
    if (backBtn) backBtn.onclick = () => closeWithTransition();

    const viewEl = host.querySelector('#gt-view-body');
    if (!viewEl) return;
    if (activeSubTab === 'contacts' && window.GardenContacts) {
      await window.GardenContacts.render(viewEl, app, activeSubView);
      return;
    }
    if (activeSubView === 'create-group') {
      window.LPGardenChat.renderCreateGroupView(viewEl, app);
    } else if (activeSubView && activeSubView.startsWith('chat:')) {
      await window.LPGardenChat.renderPrivateChat(viewEl, app, activeSubView.slice(5));
    } else if (activeSubView && activeSubView.startsWith('group:')) {
      await window.LPGardenChat.renderGroupChat(viewEl, app, activeSubView.slice(6));
    } else if (activeSubView && activeSubView.startsWith('group-cfg:')) {
      window.LPGardenChat.renderGroupSettings(viewEl, app, activeSubView.slice(10));
    } else if (activeSubView && activeSubView.startsWith('profile:')) {
      window.LPGardenSocial.renderProfileView(viewEl, app, activeSubView.slice(8));
    } else if (activeSubTab === 'discover') {
      window.LPGardenSocial.renderDiscoverView(viewEl, app);
    } else if (activeSubTab === 'moments') {
      window.LPGardenSocial.renderMomentsView(viewEl, app, activeSubView);
    } else if (activeSubTab === 'me') {
      window.LPGardenSocial.renderMeView(viewEl, app);
    } else {
      await window.LPGardenChat.renderContactsView(viewEl, app);
    }
  }

  async function ensureStoreLoaded(hudCtx) {
    if (hudCtx) {
      currentHudCtx = hudCtx;
      app.bridge = hudCtx.bridge;
      app.snapshot = hudCtx.snapshot;
      app.globals = hudCtx.globals;
    }
    if (!app.bridge) return false;

    const targetChatId = (hudCtx && hudCtx.snapshot && hudCtx.snapshot.chatId) || loadedChatId || 'default';
    if (loadedChatId !== targetChatId) {
      loadedChatId = targetChatId;
      app.ready = false;
      store = window.LPGardenStore.createStore(app.bridge);
      app.store = store;
      app.charGenIds = new Set();
      app.contactUI = null;
      app.gardenCtx = null;
      activeSubView = null;
      const loading = store;
      readyStore = loading.loadForChat(targetChatId);
      await readyStore;
      if (store !== loading) return false;
      app.ready = true;
      app.onUserProfileUpdated();
    } else await readyStore;
    return true;
  }

  async function render(bodyEl, hudCtx, initialSubTab) {
    isOpen = true;
    currentBody = bodyEl;
    bindKeys();
    await ensureStoreLoaded(hudCtx);
    if (initialSubTab && ['contacts', 'discover', 'moments', 'me'].includes(initialSubTab)) {
      if (initialSubTab === 'contacts') app.contactUI = null;
      activeSubTab = initialSubTab;
      activeSubView = null;
    }
    await paintBody();
  }

  function onChatChanged() {
    loadedChatId = null;
    app.ready = false;
    app.gardenCtx = null;
    activeSubView = null;
  }

  async function handleHostEvent(ev, data, ctx) {
    if (ev === 'snapshot-updated' && ctx?.snapshot) {
      app.snapshot = ctx.snapshot;
      app.globals = ctx.globals;
      if (ctx.snapshot.chatId && ctx.snapshot.chatId !== loadedChatId) {
        await ensureStoreLoaded(ctx);
        if (isOpen) paintBody();
      }
      if (app.ready && window.GardenDiscovery && typeof window.GardenDiscovery.onHostSignal === 'function') {
        window.GardenDiscovery.onHostSignal(app, ev, data);
      }
    }
    if (ev === 'mvu-updated' && app.ready && window.GardenDiscovery && typeof window.GardenDiscovery.onHostSignal === 'function') {
      window.GardenDiscovery.onHostSignal(app, ev, data);
    }
    if (ev === 'chat-context-changed') {
      onChatChanged();
      app.contactUI = null;
      if (isOpen && currentBody) shellHostEl?.replaceChildren();
      return;
    }
  }

  function getUserDisplayName() {
    if (!store) return '';
    const st = store.getState();
    return (st && st.userProfile && st.userProfile.nickname) || '';
  }

  window.LPGardenTerminal = {
    receiveMessage: (event) => window.GardenContacts.receive(app, event),
    render, onChatChanged, setExpanded, getUserDisplayName };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'garden-terminal',
      name: '花园终端',
      routePrefix: 'gt:',
      supportsExpand: true,
      wheel: { id: 'gt:open', name: '花园终端\nTerminal', icon: 'contacts', order: 40, highlight: true },
      getMeta(sub) {
        const codes = { contacts: 'GTR-01', discover: 'GTR-02', moments: 'GTR-03', me: 'GTR-04' };
        return { kicker: 'GHUD / TERMINAL', title: 'GARDEN TERMINAL', code: codes[sub] || 'GTR-01' };
      },
      async init(ctx) {
        await ensureStoreLoaded(ctx);
      },
      render(bodyEl, ctx, sub) { return render(bodyEl, ctx, sub); },
      onLeave() {
        isOpen = false;
        unbindKeys();
        setExpanded(false);
        removePortal();
      },
      onEvent(ev, data, ctx) { handleHostEvent(ev, data, ctx); },
      destroy() {
        isOpen = false;
        unbindKeys();
        setExpanded(false);
        removePortal();
      }
    });
  }
})();
