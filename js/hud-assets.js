(function () {
  'use strict';

  const EF = {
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

  const ICONS = {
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

  function imgTag(src, cls) {
    if (!src) return '';
    return '<img src="' + src + '"' + (cls ? (' class="' + cls + '"') : '') + ' alt="" draggable="false" aria-hidden="true">';
  }

  window.LPHudAssets = { EF, ICONS, imgTag };
})();
