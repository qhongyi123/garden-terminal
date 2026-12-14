(function () {
  'use strict';

  const INLINE_MODS = new Set(['notes', 'lust-monitor', 'personal-id']);
  const DOCK_COLLAPSE_KEY = 'garden_eg_dock_collapsed_v1';

  let dockEl = null;
  let currentCtx = null;
  let quickMenu = null;
  function dismissMenu() {
    if (!quickMenu) return;
    quickMenu.trigger.setAttribute('aria-expanded','false');
    quickMenu.el.remove();
    quickMenu=null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', escapeMenu, true);
    window.removeEventListener('resize',dismissMenu);
  }
  function outside(ev) {
    if (!quickMenu.el.contains(ev.target) && !quickMenu.trigger.contains(ev.target)) dismissMenu();
  }
  function escapeMenu(ev) {
    if(ev.key!=='Escape')return;
    ev.preventDefault();ev.stopPropagation();
    quickMenu.trigger.focus({preventScroll:true});
    dismissMenu();
  }
  function showMenu(trigger,app,host) {
    const same=quickMenu?.trigger===trigger;
    dismissMenu();
    if(same)return;
    const el=document.createElement('section');
    el.className='eg-quick-menu';
    const items=app.id==='garden-terminal'
      ? [['open','打开 APP'],['contacts','联络'],['studio','剧场']]
      : [['open','打开 APP'],['pin','置顶打开'],['fold','折叠打开']];
    el.innerHTML='<strong>'+esc(app.fullName)+'</strong>'+items.map(([id,text],i)=>
      '<button type="button" data-quick="'+id+'"><span>'+text+'</span><small>'+(i?'0'+i:'↗')+'</small></button>').join('');
    host.append(el);
    quickMenu={el,trigger};
    trigger.setAttribute('aria-expanded','true');
    const r=trigger.getBoundingClientRect();
    el.style.left=Math.max(6,Math.min(r.right+12,window.innerWidth-el.offsetWidth-8))+'px';
    el.style.top=Math.max(8,Math.min(r.top+(r.height-el.offsetHeight)/2,window.innerHeight-el.offsetHeight-8))+'px';
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escapeMenu,true);
    window.addEventListener('resize',dismissMenu);
    el.querySelector('button').focus({preventScroll:true});
    el.onclick=ev=>{
      const action=ev.target.closest('[data-quick]')?.dataset.quick;
      if(!action)return;
      dismissMenu();
      const sub=action==='contacts'||action==='studio'?action:null;
      const previous=openWindows.get(app.id);
      if(!previous)toggleFloatApp(sub?{...app,route:'gt:'+sub}:app,host,currentCtx);
      const rec=openWindows.get(app.id);
      if(!rec)return;
      rec.el.classList.toggle('is-minimized',action==='fold');
      if(action==='pin'&&!rec.pinned)rec.el.querySelector('[data-fw-pin]').click();
      if(previous&&sub&&rec.mod)rec.mod.render(rec.el.querySelector('.eg-fw-body'),rec.subCtx,sub);
      focusWindow(rec);clampWindow(rec.el);
    };
  }
  let dockCollapsed = false;
  let normalZ = 40;
  let pinnedZ = 800;
  const openWindows = new Map();

  function loadInitialDockCollapsed() {
    try {
      const saved = localStorage.getItem(DOCK_COLLAPSE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch (_) {}
    return (typeof window !== 'undefined') && (window.innerWidth <= 960 || window.innerHeight <= 540);
  }

  function applyDockCollapsedState() {
    if (!dockEl) return;
    dockEl.classList.toggle('is-collapsed', dockCollapsed);
    const toggleBtn = dockEl.querySelector('#eg-dock-toggle');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!dockCollapsed));
      toggleBtn.title = dockCollapsed ? '展开 APPS 栏' : '折叠 APPS 栏';
      toggleBtn.innerHTML = dockCollapsed
        ? '<span class="eg-dock-toggle-lbl">APPS</span><span class="eg-dock-toggle-arr">▸</span>'
        : '<span class="eg-dock-toggle-lbl">APPS</span><span class="eg-dock-toggle-arr">◂</span>';
    }
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getIconSvg(iconKey) {
    const icons = window.LPHudSvg && window.LPHudSvg.ICONS;
    if (icons && icons[iconKey]) return icons[iconKey];
    return (icons && icons.ext) || '◆';
  }

  function collectDockApps() {
    const list = (window.LPHudModules && typeof window.LPHudModules.getWheelItems === 'function')
      ? window.LPHudModules.getWheelItems()
      : [];
    return list
      .filter((item) => item && item.moduleId !== 'enter-garden' && item.id !== 'eg:open')
      .map((item) => {
        const modId = item.moduleId || item.id;
        const lines = String(item.name || modId).split('\n');
        const cnName = (lines[0] || modId).trim();
        return {
          id: modId,
          route: item.id,
          name: cnName.length > 4 ? cnName.slice(0, 4) : cnName,
          fullName: cnName,
          iconKey: item.icon || 'ext',
          mode: modId === 'garden-theme' ? 'display' : (INLINE_MODS.has(modId) ? 'inline' : 'portal-hint')
        };
      });
  }

  function syncDockState() {
    if (!dockEl) return;
    dockEl.querySelectorAll('[data-dock-app]').forEach((b) => {
      b.classList.toggle('is-open', openWindows.has(b.getAttribute('data-dock-app')));
    });
  }

  function focusWindow(winRec) {
    if (!winRec || !winRec.el) return;
    if (winRec.pinned) {
      pinnedZ += 1;
      winRec.el.style.zIndex = String(pinnedZ);
    } else {
      normalZ += 1;
      winRec.el.style.zIndex = String(normalZ);
    }
  }

  function clampWindow(el) {
    if (!el) return;
    const pad = 10;
    const w = el.offsetWidth || 380;
    const h = el.offsetHeight || 220;
    const curL = parseFloat(el.style.left) || 96;
    const curT = parseFloat(el.style.top) || 64;
    el.style.left = Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), curL)) + 'px';
    el.style.top = Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), curT)) + 'px';
  }

  function bindWindowDrag(winRec, hdrEl) {
    let dragging = false;
    let sx = 0, sy = 0, ol = 0, ot = 0;
    hdrEl.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest('button')) return;
      focusWindow(winRec);
      dragging = true;
      const r = winRec.el.getBoundingClientRect();
      sx = e.clientX;
      sy = e.clientY;
      ol = r.left;
      ot = r.top;
      if (hdrEl.setPointerCapture) hdrEl.setPointerCapture(e.pointerId);
    });
    hdrEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const pad = 10;
      const w = winRec.el.offsetWidth || 380;
      const h = winRec.el.offsetHeight || 220;
      const nl = Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), ol + (e.clientX - sx)));
      const nt = Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), ot + (e.clientY - sy)));
      winRec.el.style.left = Math.round(nl) + 'px';
      winRec.el.style.top = Math.round(nt) + 'px';
    });
    const stop = (e) => {
      if (!dragging) return;
      dragging = false;
      if (hdrEl.releasePointerCapture) { try { hdrEl.releasePointerCapture(e.pointerId); } catch (_) {} }
      clampWindow(winRec.el);
    };
    hdrEl.addEventListener('pointerup', stop);
    hdrEl.addEventListener('pointercancel', stop);
  }

  function ensureChatStageFocus() {
    const st = typeof document !== 'undefined' && document.getElementById('ef-stage');
    if (st && st.classList) st.classList.add('is-app-focus');
  }

  function renderWindowBody(bodyEl, app, ctx, winRec) {
    if (app.mode === 'display' && window.LPHudViews && typeof window.LPHudViews.renderDisplay === 'function') {
      bodyEl.classList.add('is-padded');
      bodyEl.innerHTML = '<div class="gth-card" style="padding:10px"></div>';
      window.LPHudViews.renderDisplay(bodyEl.firstChild, ctx);
      return;
    }

    const mod = window.LPHudModules && typeof window.LPHudModules.get === 'function' ? window.LPHudModules.get(app.id) : null;
    if (!mod || typeof mod.render !== 'function') {
      bodyEl.classList.add('is-padded');
      bodyEl.innerHTML = '<div class="eg-fw-stub"><div style="font-size:14px;font-weight:700;color:#2e7d4f">' + esc(app.fullName) + ' 模块未就绪</div></div>';
      return;
    }

    const subRoute = (mod.routePrefix && app.route && app.route.indexOf(mod.routePrefix) === 0)
      ? app.route.slice(mod.routePrefix.length)
      : '';

    const subCtx = Object.assign({}, ctx, {
      bodyEl,
      openSection(sec) {
        if (!sec || sec === 'home') {
          closeFloatApp(app.id);
          return;
        }
        if (mod.routePrefix && String(sec).indexOf(mod.routePrefix) === 0) {
          const nextSub = String(sec).slice(mod.routePrefix.length);
          mountModIntoWindow(bodyEl, mod, subCtx, nextSub, winRec);
          return;
        }
        if (ctx && typeof ctx.openSection === 'function') ctx.openSection(sec);
      }
    });
    winRec.mod = mod;
    winRec.subCtx = subCtx;
    mountModIntoWindow(bodyEl, mod, subCtx, subRoute, winRec);
  }

  const PORTAL_ID_BY_MOD = {
    'garden-forum': 'gf-app-portal',
    'garden-terminal': 'gt-app-portal',
    'garden-theme': 'gtheme-app-portal',
    'baoju-net': 'bj-app-portal',
    'shadow-embrace': 'se-app-portal',
    'miel-go': 'mg-app-portal',
    'pollen-date': 'pd-app-portal',
    'flower-net': 'fn-app-portal',
    'reap-guild': 'rg-app-portal'
  };

  async function mountModIntoWindow(bodyEl, mod, subCtx, subRoute, winRec) {
    const beforeChildren = new Set(Array.from(document.body.children));
    const expectedPortalId = PORTAL_ID_BY_MOD[mod.id] || '';
    bodyEl.innerHTML = '';
    bodyEl.classList.remove('is-padded');

    const captureNode = (node) => {
      if (!node || node === bodyEl || node.id === 'eg-app-portal' || node.classList.contains('eg-float-win')) return false;
      node.classList.remove('is-entering', 'is-closing');
      node.classList.add('is-eg-embedded');
      bodyEl.innerHTML = '';
      bodyEl.classList.remove('is-padded');
      bodyEl.appendChild(node);
      winRec.portalNode = node;
      if (winRec.bodyObs) {
        try { winRec.bodyObs.disconnect(); } catch (_) {}
        winRec.bodyObs = null;
      }
      ensureChatStageFocus();
      return true;
    };

    if (winRec.bodyObs) { try { winRec.bodyObs.disconnect(); } catch (_) {} winRec.bodyObs = null; }
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver((muts) => {
        if (winRec.portalNode) return;
        for (let i = 0; i < muts.length; i++) {
          const added = muts[i].addedNodes;
          for (let j = 0; j < added.length; j++) {
            const n = added[j];
            if (!n || n.nodeType !== 1 || n.id === 'eg-app-portal') continue;
            const isMatch = expectedPortalId
              ? (n.id === expectedPortalId)
              : (n.classList.contains('ef-stub-portal') || /-(?:app-)?portal$/.test(n.id || ''));
            if (isMatch) {
              captureNode(n);
              return;
            }
          }
        }
      });
      obs.observe(document.body, { childList: true });
      winRec.bodyObs = obs;
    }

    try {
      await Promise.resolve(mod.render(bodyEl, subCtx, subRoute));
    } catch (err) {
      if (winRec.bodyObs) { try { winRec.bodyObs.disconnect(); } catch (_) {} winRec.bodyObs = null; }
      bodyEl.classList.add('is-padded');
      bodyEl.innerHTML = '<div class="eg-fw-stub"><div style="color:#c95238;font-weight:700">加载失败：' + esc((err && err.message) || err) + '</div></div>';
      return;
    }

    if (!winRec.portalNode) {
      const byExpected = expectedPortalId ? document.getElementById(expectedPortalId) : null;
      if (byExpected && byExpected.parentNode === document.body) {
        captureNode(byExpected);
      } else if (!expectedPortalId) {
        const afterChildren = Array.from(document.body.children);
        for (let i = afterChildren.length - 1; i >= 0; i--) {
          const node = afterChildren[i];
          if (!beforeChildren.has(node) && node !== bodyEl && node.id !== 'eg-app-portal') {
            if (captureNode(node)) break;
          }
        }
      }
    }
    if (winRec.bodyObs) { try { winRec.bodyObs.disconnect(); } catch (_) {} winRec.bodyObs = null; }
    if (!winRec.portalNode) bodyEl.classList.add('is-padded');
    ensureChatStageFocus();
  }

  function closeFloatApp(appId) {
    const rec = openWindows.get(appId);
    if (!rec) return;
    if (rec.bodyObs) { try { rec.bodyObs.disconnect(); } catch (_) {} rec.bodyObs = null; }
    if (rec.mod && typeof rec.mod.onLeave === 'function') {
      try { rec.mod.onLeave(rec.subCtx); } catch (_) {}
    }
    if (rec.el && rec.el.parentNode) rec.el.parentNode.removeChild(rec.el);
    openWindows.delete(appId);
    ensureChatStageFocus();
    syncDockState();
  }

  function toggleFloatApp(app, portalEl, ctx) {
    if (window.LPHudBehavior && typeof window.LPHudBehavior.isAppAllowedInCurrentMode === 'function') {
      if (!window.LPHudBehavior.isAppAllowedInCurrentMode(app && app.id, app && app.route)) {
        if (typeof window.LPHudBehavior.showWipModal === 'function') {
          window.LPHudBehavior.showWipModal((app && (app.fullName || app.name)) || '该应用');
        }
        return;
      }
    }
    if (openWindows.has(app.id)) {
      closeFloatApp(app.id);
      return;
    }
    const isCompact = window.innerWidth <= 960 || window.innerHeight <= 540;
    const winW = isCompact ? Math.max(280, window.innerWidth - 24) : Math.min(900, Math.max(320, window.innerWidth - 120));
    const winH = isCompact ? Math.min(Math.round(window.innerHeight * 0.84), 600) : Math.min(Math.round(window.innerHeight * 0.74), 640);
    const cascade = (openWindows.size % 5) * (isCompact ? 12 : 24);
    const initL = Math.max(isCompact ? 12 : 92, Math.round((window.innerWidth - winW) / 2) + cascade);
    const initT = Math.max(12, Math.round((window.innerHeight - winH) / 2) + cascade);

    const el = document.createElement('section');
    el.className = 'eg-float-win';
    el.style.left = initL + 'px';
    el.style.top = initT + 'px';
    el.innerHTML =
      '<header class="eg-fw-hdr">' +
        '<div class="eg-fw-title"><span class="eg-dock-ico" style="width:18px;height:18px">' + getIconSvg(app.iconKey) + '</span><span>' + esc(app.fullName) + '</span><span class="eg-fw-pin-badge" style="display:none">已置顶</span></div>' +
        '<div class="eg-fw-acts">' +
          '<button type="button" class="eg-fw-btn" data-fw-pin title="置顶窗口，不被其他 APP 覆盖">📌 置顶</button>' +
          '<button type="button" class="eg-fw-btn" data-fw-min title="折叠/展开">—</button>' +
          '<button type="button" class="eg-fw-btn" data-fw-close title="关闭">×</button>' +
        '</div>' +
      '</header>' +
      '<div class="eg-fw-body"></div>';

    const winRec = { id: app.id, el, pinned: false };
    openWindows.set(app.id, winRec);
    focusWindow(winRec);
    el.addEventListener('pointerdown', () => focusWindow(winRec));
    bindWindowDrag(winRec, el.querySelector('.eg-fw-hdr'));

    const pinBtn = el.querySelector('[data-fw-pin]');
    const pinBadge = el.querySelector('.eg-fw-pin-badge');
    pinBtn.onclick = () => {
      winRec.pinned = !winRec.pinned;
      el.classList.toggle('is-pinned', winRec.pinned);
      pinBtn.classList.toggle('is-pin-on', winRec.pinned);
      pinBtn.textContent = winRec.pinned ? '📌 已置顶' : '📌 置顶';
      if (pinBadge) pinBadge.style.display = winRec.pinned ? '' : 'none';
      focusWindow(winRec);
    };
    el.querySelector('[data-fw-min]').onclick = () => el.classList.toggle('is-minimized');
    el.querySelector('[data-fw-close]').onclick = () => closeFloatApp(app.id);

    portalEl.appendChild(el);
    clampWindow(el);
    renderWindowBody(el.querySelector('.eg-fw-body'), app, ctx, winRec);
    syncDockState();
  }

  function mount(portalEl, ctx, visible) {
    if (!portalEl) return;
    currentCtx=ctx;
    if(!visible)dismissMenu();
    if (!dockEl || !dockEl.parentNode) {
      const apps = collectDockApps();
      dockCollapsed = loadInitialDockCollapsed();
      dockEl = document.createElement('aside');
      dockEl.className = 'eg-app-dock';
      dockEl.setAttribute('aria-label', '对话内浮动 APP 栏');
      dockEl.innerHTML =
        '<button type="button" class="eg-dock-toggle" id="eg-dock-toggle" aria-expanded="true"></button>' +
        '<div class="eg-dock-list" id="eg-dock-list">' +
          apps.map((a) =>
            '<button type="button" class="eg-dock-btn" data-dock-app="' + esc(a.id) + '" aria-expanded="false" title="快捷菜单 · ' + esc(a.fullName) + '">' +
              '<span class="eg-dock-ico">' + getIconSvg(a.iconKey) + '</span><span>' + esc(a.name) + '</span>' +
            '</button>'
          ).join('') +
        '</div>';
      const toggleBtn = dockEl.querySelector('#eg-dock-toggle');
      if (toggleBtn) {
        toggleBtn.onclick = () => {
          dockCollapsed = !dockCollapsed;
          try { localStorage.setItem(DOCK_COLLAPSE_KEY, dockCollapsed ? '1' : '0'); } catch (_) {}
          applyDockCollapsedState();
        };
      }
      dockEl.querySelectorAll('[data-dock-app]').forEach((b) => {
        const app = apps.find((x) => x.id === b.getAttribute('data-dock-app'));
        if (app) b.onclick = () => showMenu(b, app, portalEl);
      });
      portalEl.appendChild(dockEl);
      applyDockCollapsedState();
    }
    dockEl.style.display = visible ? 'flex' : 'none';
    openWindows.forEach((rec) => {
      if (rec.el) rec.el.style.display = visible ? 'flex' : 'none';
    });
    syncDockState();
  }

  function destroy() {
    dismissMenu();
    currentCtx=null;
    Array.from(openWindows.keys()).forEach((id) => closeFloatApp(id));
    if (dockEl && dockEl.parentNode) dockEl.parentNode.removeChild(dockEl);
    dockEl = null;
  }

  window.LPGardenChatAppDock = { mount, destroy };
})();
