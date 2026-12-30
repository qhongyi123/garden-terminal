(function () {
  'use strict';

  const BUNDLE = (typeof window !== 'undefined' && window.LPHudAssetData && typeof window.LPHudAssetData === 'object')
    ? window.LPHudAssetData
    : null;

  function resolveAsset(relPath) {
    if (!relPath) return '';
    return (BUNDLE && BUNDLE[relPath]) ? BUNDLE[relPath] : relPath;
  }

  const EF_RAW = {
    rightBtn1: 'assets/ef/rightbutton_bg01.png',
    rightBtn2: 'assets/ef/rightbutton_bg02.png',
    rightBtn3: 'assets/ef/rightbutton_bg03.png',
    rightBtn4: 'assets/ef/rightbutton_bg04.png',
    aimRightBtn1: 'assets/ef/aim_rightbutton_bg01.png',
    aimRightBtn2: 'assets/ef/aim_rightbutton_bg02.png',
    aimRightBtn3: 'assets/ef/aim_rightbutton_bg03.png',
    aimRightBtn4: 'assets/ef/aim_rightbutton_bg04.png',
    decoBtn1: 'assets/ef/deco_btn01.png',
    decoBtn2: 'assets/ef/deco_btn02.png',
    tileBg: 'assets/ef/button_bg01.png',
    aimTile: 'assets/ef/aim_button_bg01.png',
    arrowLine: 'assets/ef/deco_arrowline.png',
    wedgeLeft: 'assets/ef/watchfactory_bg.png',
    wedgeRight: 'assets/ef/watchfactory_r_bg.png',
    aimWedge: 'assets/ef/aim_button_bg05.png',
    watchCircle: 'assets/ef/watch_circle.png',
    mainLoopBg: 'assets/ef/ui_main_loop_bg.png',
    midRing: 'assets/ef/ui_mid_ring.png',
    outRing: 'assets/ef/ui_out_ring.png',
    out1Ring: 'assets/ef/ui_out1_ring.png',
    out2Ring: 'assets/ef/ui_out2_ring.png',
    sideWing: 'assets/ef/ui_main_menu_bg.png',
    triangleFx: 'assets/ef/ui_triangle_fx.png',
    plusFx: 'assets/ef/ui_plus_fx.png',
    inRingArc: 'assets/ef/deco_inring01_1.png',
    quitIcon: 'assets/ef/quit_icon.png',
    quitBg: 'assets/ef/quit_icon_bg.png',
    bannerBg: 'assets/ef/ui_main_menu_banner_bg_1.png',
    headBorder: 'assets/ef/common_head_left_border.png',
    playHead: 'assets/ef/deco_play_head.png',
    playRight: 'assets/ef/deco_play_right.png'
  };

  const ICONS_RAW = {
    mode: 'assets/ef/Region_icon.png',
    system: 'assets/ef/Gear_icon.png',
    display: 'assets/ef/Projection_Icon.png',
    prompts: 'assets/ef/Database_Icon.png',
    contacts: 'assets/ef/Friends_Icon.png',
    forum: 'assets/ef/Questionnaire_Icon.png',
    notes: 'assets/ef/Operational_Manual_icon.png',
    monitor: 'assets/ef/Environment_Monitoring.png',
    wallpaper: 'assets/ef/MediaAssembly_Icon.png',
    profile: 'assets/ef/Operator_icon.png',
    ext: 'assets/ef/Archive_Icon.png',
    storage: 'assets/ef/Depot_icon.png',
    worldMap: 'assets/ef/World_Map_Icon.png',
    region: 'assets/ef/Region_icon.png',
    activity: 'assets/ef/Environment_Monitoring.png',
    power: 'assets/ef/quit_icon.png',
    stat: 'assets/ef/Power_icon.png'
  };

  const EF = {};
  Object.keys(EF_RAW).forEach((k) => { EF[k] = resolveAsset(EF_RAW[k]); });
  const ICONS = {};
  Object.keys(ICONS_RAW).forEach((k) => { ICONS[k] = resolveAsset(ICONS_RAW[k]); });

  function imgTag(src, cls) {
    if (!src) return '';
    return '<img src="' + resolveAsset(src) + '"' + (cls ? (' class="' + cls + '"') : '') + ' alt="" decoding="async" draggable="false" aria-hidden="true">';
  }

  // Upgrade static HTML <img> and CSS url("../assets/ef/...") rules to instant inlined Data URIs
  function hydrateInlineAssets() {
    if (!BUNDLE || typeof document === 'undefined') return;
    document.querySelectorAll('img[src^="assets/ef/"]').forEach((img) => {
      const raw = img.getAttribute('src');
      if (raw && BUNDLE[raw]) img.src = BUNDLE[raw];
    });
    if (!document.getElementById('ef-inline-asset-css') && document.head) {
      const st = document.createElement('style');
      st.id = 'ef-inline-asset-css';
      const u = (k) => 'url("' + resolveAsset(k) + '")';
      st.textContent = [
        '.ef-power-bg{-webkit-mask-image:' + u('assets/ef/quit_icon_bg.png') + ';mask-image:' + u('assets/ef/quit_icon_bg.png') + ';}',
        '.ef-id-card::before{background:' + u('assets/ef/common_head_left_border.png') + ' center/contain no-repeat;}',
        '.ef-id-card::after{background:' + u('assets/ef/deco_play_right.png') + ' right bottom/contain no-repeat;}',
        '.ef-app-sq-shadow{background:' + u('assets/ef/button_bg01.png') + ' center/100% 100% no-repeat;}',
        '.ef-app-sq-inner::before{background:' + u('assets/ef/button_bg01.png') + ' center/100% 100% no-repeat;}',
        '.ef-wedge-plate.is-left .ef-wedge-back,.ef-wedge-plate.is-left .ef-wedge-fill{-webkit-mask-image:' + u('assets/ef/watchfactory_bg.png') + ';mask-image:' + u('assets/ef/watchfactory_bg.png') + ';}',
        '.ef-wedge-plate.is-right .ef-wedge-back,.ef-wedge-plate.is-right .ef-wedge-fill{-webkit-mask-image:' + u('assets/ef/watchfactory_r_bg.png') + ';mask-image:' + u('assets/ef/watchfactory_r_bg.png') + ';}'
      ].join('');
      document.head.appendChild(st);
    }
  }
  hydrateInlineAssets();

  // Remote asset auto-retry & broken-placeholder suppression for any non-bundled external images
  if (typeof document !== 'undefined' && document.addEventListener) {
    const MAX_RETRY = 3;
    const DELAYS = [550, 1500, 3200];
    document.addEventListener('error', (ev) => {
      const img = ev && ev.target;
      if (!img || img.tagName !== 'IMG') return;
      const rawSrc = img.getAttribute('data-orig-src') || img.getAttribute('src') || '';
      if (!rawSrc || rawSrc.indexOf('data:') === 0) return;
      if (BUNDLE && BUNDLE[rawSrc]) { img.src = BUNDLE[rawSrc]; return; }
      if (!img.getAttribute('data-orig-src')) img.setAttribute('data-orig-src', rawSrc);
      const count = Number(img.getAttribute('data-retry-count') || 0);
      img.style.visibility = 'hidden';
      if (count >= MAX_RETRY) return;
      const nextCount = count + 1;
      img.setAttribute('data-retry-count', String(nextCount));
      const sep = rawSrc.indexOf('?') >= 0 ? '&' : '?';
      setTimeout(() => {
        if (!img.isConnected) return;
        img.src = rawSrc + sep + '_r=' + nextCount;
      }, DELAYS[count] || 2000);
    }, true);

    document.addEventListener('load', (ev) => {
      const img = ev && ev.target;
      if (!img || img.tagName !== 'IMG') return;
      if (img.style.visibility === 'hidden') img.style.visibility = '';
    }, true);
  }

  // ---------------------------------------------------------------------------
  // 玩家同步头像（宿主状态栏 > 酒馆头像，由 hud-app.js 接收远端快照与实时事件写入）
  // ---------------------------------------------------------------------------
  const SYNCED_USER_AVATAR = { url: '', source: '' };

  function setSyncedUserAvatar(url, source) {
    SYNCED_USER_AVATAR.url = typeof url === 'string' ? url.trim() : '';
    SYNCED_USER_AVATAR.source = typeof source === 'string' ? source.trim() : '';
    return { url: SYNCED_USER_AVATAR.url, source: SYNCED_USER_AVATAR.source };
  }

  function getSyncedUserAvatar() {
    return { url: SYNCED_USER_AVATAR.url, source: SYNCED_USER_AVATAR.source };
  }

  function getSyncedUserAvatarUrl() {
    return SYNCED_USER_AVATAR.url;
  }

  // ---------------------------------------------------------------------------
  // 人物头像预留接口（后续放入 assets/avatars/*.png 或外部 URL / dataURL 即可全局生效）
  // 用法示例：
  //   LPHudAssets.registerCharacterAvatar('风铃草', 'assets/avatars/bellflower.png');
  //   LPHudAssets.registerCharacterAvatar({ '风铃草': '...', '赤芍': '...' });
  // ---------------------------------------------------------------------------
  const CHARACTER_AVATARS = Object.create(null);

  function registerCharacterAvatar(nameOrMap, url) {
    if (!nameOrMap) return CHARACTER_AVATARS;
    if (typeof nameOrMap === 'object') {
      Object.keys(nameOrMap).forEach((k) => {
        const key = String(k || '').trim();
        const val = String(nameOrMap[k] || '').trim();
        if (key && val) CHARACTER_AVATARS[key] = resolveAsset(val);
      });
      return CHARACTER_AVATARS;
    }
    const key = String(nameOrMap).trim();
    const val = String(url || '').trim();
    if (key) {
      if (val) CHARACTER_AVATARS[key] = resolveAsset(val);
      else delete CHARACTER_AVATARS[key];
    }
    return CHARACTER_AVATARS;
  }

  function getCharacterAvatar(name, fallback) {
    const key = String(name || '').trim();
    if (key && CHARACTER_AVATARS[key]) return CHARACTER_AVATARS[key];
    if (key) {
      const stripped = key.replace(/\s*#\d+$/, '').trim();
      if (stripped && CHARACTER_AVATARS[stripped]) return CHARACTER_AVATARS[stripped];
    }
    return fallback || '';
  }

  // ---------------------------------------------------------------------------
  // 预设壁纸预留接口（后续放入 assets/wallpapers/*.jpg 或 URL 即可在花园主题中一键选用）
  // 用法示例：
  //   LPHudAssets.registerWallpaper({ id: 'wp-rose', name: '玫瑰花房夜景', url: 'assets/wallpapers/rose-night.jpg' });
  //   LPHudAssets.registerWallpaper([ { id: '...', name: '...', url: '...' } ]);
  // ---------------------------------------------------------------------------
  const CUSTOM_WALLPAPERS = [];

  function registerWallpaper(itemOrList) {
    const list = Array.isArray(itemOrList) ? itemOrList : (itemOrList ? [itemOrList] : []);
    list.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const url = String(raw.url || raw.value || '').trim();
      if (!url) return;
      const resolved = resolveAsset(url);
      const id = String(raw.id || ('custom-wp-' + (CUSTOM_WALLPAPERS.length + idx + 1))).trim();
      const entry = {
        id,
        name: String(raw.name || id).trim(),
        url: resolved,
        tag: String(raw.tag || '自定义壁纸').trim()
      };
      const existIdx = CUSTOM_WALLPAPERS.findIndex((w) => w.id === id);
      if (existIdx >= 0) CUSTOM_WALLPAPERS[existIdx] = entry;
      else CUSTOM_WALLPAPERS.push(entry);
    });
    return CUSTOM_WALLPAPERS.slice();
  }

  function getCustomWallpapers() {
    return CUSTOM_WALLPAPERS.slice();
  }

  window.LPHudAssets = {
    EF,
    ICONS,
    imgTag,
    resolveAsset,
    setSyncedUserAvatar,
    getSyncedUserAvatar,
    getSyncedUserAvatarUrl,
    CHARACTER_AVATARS,
    registerCharacterAvatar,
    getCharacterAvatar,
    CUSTOM_WALLPAPERS,
    registerWallpaper,
    getCustomWallpapers
  };
})();
