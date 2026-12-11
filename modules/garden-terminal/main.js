(function () {
  'use strict';

  let store = null;
  let loadedChatId = null;
  let activeSubTab = 'contacts';
  let activeSubView = null;
  let isExpanded = false;
  let isOpen = false;
  let currentBody = null;
  let currentHudCtx = null;
  let mvuScanTimer = null;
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
    discoverMode: 'story',
    showToast(msg) {
      if (currentHudCtx && currentHudCtx.showToast) currentHudCtx.showToast(msg);
    },
    async ensureGardenContext(force) {
      if (app.gardenCtx && !force) return app.gardenCtx;
      const sc = store ? store.getState().syncConfig : {};
      try {
        app.gardenCtx = await app.bridge.request('host:getGardenContext', {
          worldViewBook: sc.worldViewBook,
          charBook: sc.charBook
        });
      } catch (_) {
        app.gardenCtx = { chatId: 'default', userName: '玩家', persona: null, worldTime: null, recentChatText: '', worldView: '', charBook: '', combinedWorldBook: '' };
      }
      return app.gardenCtx;
    },
    isViewing(viewKey, originChatId) {
      return isOpen && activeSubView === viewKey && store && store.getChatId() === originChatId && Boolean(currentBody);
    },
    openSubView(viewKey) {
      activeSubView = viewKey;
      app.rerender();
    },
    openTab(tabId) {
      if (['contacts', 'studio', 'discover', 'moments', 'me'].includes(tabId)) {
        activeSubTab = tabId;
        activeSubView = null;
        app.rerender();
      }
    },
    onUserProfileUpdated() {
      if (currentHudCtx && typeof currentHudCtx.syncHudMeta === 'function') currentHudCtx.syncHudMeta();
    },
    rerender() {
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
    if (activeSubTab === 'studio' && !activeSubView && !isTyping && (e.ctrlKey || e.metaKey)) {
      if (e.key === 'z' && !e.shiftKey) {
        if (window.LPMomoStudio && window.LPMomoStudio.undo(app)) e.preventDefault();
      } else if ((e.key === 'Z' && e.shiftKey) || (e.key === 'z' && e.shiftKey) || e.key === 'y') {
        if (window.LPMomoStudio && window.LPMomoStudio.redo(app)) e.preventDefault();
      }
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

  async function paintBody() {
    if (!isOpen || !store) return;
    const host = ensurePortal();
    if (!host) return;
    const orient = detectOrientation();
    const tabs = [
      { id: 'contacts', icon: '👤', label: '联络' },
      { id: 'studio', icon: '🎬', label: '剧场' },
      { id: 'discover', icon: '🔍', label: '发现' },
      { id: 'moments', icon: '✨', label: '动态' },
      { id: 'me', icon: '⚙️', label: '我的' }
    ];
    host.innerHTML =
      '<div class="gt-momo-window" data-orientation="' + orient + '">' +
        '<header class="gt-momo-header">' +
          '<div class="gt-momo-brand">' +
            '<span class="gt-momo-logo">💬</span>' +
            '<span>GardenTalk</span>' +
            '<span class="gt-momo-sub">MomoTalk</span>' +
          '</div>' +
          '<button type="button" class="gt-momo-back" id="gt-momo-back">← 返回主界面</button>' +
        '</header>' +
        '<div class="gt-momo-body">' +
          '<nav class="gt-momo-rail" aria-label="花园终端导航">' +
            tabs.map((t) => '<button type="button" class="gt-momo-rail-btn' + (activeSubTab === t.id ? ' is-active' : '') + '" data-gt-tab="' + t.id + '">' +
              '<span class="gt-momo-rail-ico">' + t.icon + '</span>' +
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
    } else if (activeSubTab === 'studio') {
      window.LPMomoStudio.renderStudioView(viewEl, app);
    } else if (activeSubTab === 'discover') {
      window.LPGardenSocial.renderDiscoverView(viewEl, app);
    } else if (activeSubTab === 'moments') {
      window.LPGardenSocial.renderMomentsView(viewEl, app);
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
    }
    if (!app.bridge) return false;
    if (!store) {
      store = window.LPGardenStore.createStore(app.bridge);
      app.store = store;
    }
    const targetChatId = (hudCtx && hudCtx.snapshot && hudCtx.snapshot.chatId) || loadedChatId || 'default';
    if (loadedChatId !== targetChatId) {
      loadedChatId = targetChatId;
      app.gardenCtx = null;
      activeSubView = null;
      await store.loadForChat(targetChatId);
      app.onUserProfileUpdated();
      if (window.LPGardenStoryListener) {
        await window.LPGardenStoryListener.scanNow(app, { silent: true });
      }
    }
    return true;
  }

  async function render(bodyEl, hudCtx, initialSubTab) {
    isOpen = true;
    currentBody = bodyEl;
    bindKeys();
    await ensureStoreLoaded(hudCtx);
    if (initialSubTab && ['contacts', 'studio', 'discover', 'moments', 'me'].includes(initialSubTab)) {
      activeSubTab = initialSubTab;
      activeSubView = null;
    }
    await paintBody();
  }

  function onChatChanged() {
    loadedChatId = null;
    app.gardenCtx = null;
    activeSubView = null;
  }

  function canAutoRepaint() {
    if (!isOpen || !currentBody || activeSubView) return false;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || (document.activeElement && document.activeElement.isContentEditable)) return false;
    return activeSubTab === 'contacts' || activeSubTab === 'discover' || activeSubTab === 'studio';
  }

  async function handleHostEvent(ev, data, ctx) {
    if (ev === 'chat-context-changed') {
      onChatChanged();
      if (isOpen && ctx) await ensureStoreLoaded(ctx);
      if (canAutoRepaint()) paintBody();
      return;
    }
    if (ev === 'story-updated' && data && window.LPGardenStoryListener) {
      if (!(await ensureStoreLoaded(ctx))) return;
      if (data.chatId && store.getChatId() !== data.chatId && data.chatId !== 'default') return;
      const out = window.LPGardenStoryListener.applyDetectedCharacters(store, data);
      if (out && out.changed) {
        await store.saveAll();
        if (isOpen) {
          if (out.newlyDeceased && out.newlyDeceased.length) {
            app.showToast('LISTENER // 联系人已标为失联/已故：' + out.newlyDeceased.slice(0, 2).join('、'));
          } else if (out.addedPending && out.addedPending.length) {
            app.showToast('LISTENER // 发现 ' + out.addedPending.length + ' 位新人物待确认');
          } else if (out.addedFriends && out.addedFriends.length) {
            app.showToast('LISTENER // 自动收录：' + out.addedFriends.slice(0, 3).join('、'));
          }
        }
        if (canAutoRepaint()) paintBody();
      }
      return;
    }
    if (ev === 'mvu-updated' && window.LPGardenStoryListener) {
      clearTimeout(mvuScanTimer);
      mvuScanTimer = setTimeout(async () => {
        if (!(await ensureStoreLoaded(ctx))) return;
        const out = await window.LPGardenStoryListener.scanNow(app, { silent: true });
        if (out && out.changed && canAutoRepaint()) paintBody();
      }, 350);
    }
  }

  function getUserDisplayName() {
    if (!store) return '';
    const st = store.getState();
    return (st && st.userProfile && st.userProfile.nickname) || '';
  }

  window.LPGardenTerminal = { render, onChatChanged, setExpanded, getUserDisplayName };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'garden-terminal',
      name: '花园终端',
      routePrefix: 'gt:',
      supportsExpand: true,
      wheel: { id: 'gt:open', name: '花园终端\nTerminal', icon: 'contacts', order: 10, highlight: true },
      getMeta(sub) {
        const codes = { contacts: 'GTR-01', discover: 'GTR-02', moments: 'GTR-03', me: 'GTR-04', studio: 'GTR-05' };
        return { kicker: 'GHUD / TERMINAL', title: 'GARDEN TERMINAL', code: codes[sub] || 'GTR-01' };
      },
      async init(ctx) {
        await ensureStoreLoaded(ctx);
      },
      render(bodyEl, ctx, sub) { return render(bodyEl, ctx, sub); },
      onLeave() {
        isOpen = false;
        unbindKeys();
        if (window.LPMomoStudio) window.LPMomoStudio.stopPlayback(null);
        setExpanded(false);
        removePortal();
      },
      onEvent(ev, data, ctx) { handleHostEvent(ev, data, ctx); },
      destroy() {
        isOpen = false;
        clearTimeout(mvuScanTimer);
        unbindKeys();
        if (window.LPMomoStudio) window.LPMomoStudio.stopPlayback(null);
        setExpanded(false);
        removePortal();
      }
    });
  }
})();
