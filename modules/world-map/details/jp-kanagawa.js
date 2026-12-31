(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 700;
  const PROJ = {"lonMin": 138.9, "lonMax": 139.82, "latMin": 35.12, "latMax": 35.68, "myMin": 37.55138130956032, "myMax": 38.23839564455526, "scale": 914.1002858471999, "offX": 91.51386851029378, "offY": 36.0, "mapW": 1024, "mapH": 700};
  const META = [["KG-01", "三浦渔农半岛", "township", "半岛尽头的自动化海洋渔业与生态蔬菜基地。"], ["KG-02", "中井农镇", "agri", "分散聚落型丘陵生态农业区。"], ["KG-03", "二宫农镇", "agri", "丘陵温室果园与自动化农业带。"], ["KG-04", "伊势原农区", "agri", "自动化设施农业与大山观光旅游带。"], ["KG-05", "南足柄山林区", "legacy", "靠近箱根北麓的山地边缘，部分战前旧设施处于废弃或限开发状态。"], ["KG-06", "厚木农业物流带", "agri", "连接山麓农产区与东京高速轨交的冷链集散节点。"], ["KG-07", "大井农镇", "agri", "丘陵自动化农田与观光果园。"], ["KG-08", "大和轨交带", "residential", "神奈川中部轨交走廊与分散居住聚落。"], ["KG-09", "大矶镇", "township", "相模湾沿岸传统度假与农业乡镇。"], ["KG-10", "寒川农镇", "agri", "相模川畔高度自动化农业区。"], ["KG-11", "小田原轨交枢纽", "township", "西湘地区高速轨交换乘节点与乡镇商业补给带。"], ["KG-12", "山北遗留山地", "legacy", "大片未开发丹泽山林与废弃隧道分布带，人迹罕至。"], ["KG-13", "川崎多摩岸带", "industry", "多摩川南岸与东京相连的自动化能源及轨交走廊。"], ["KG-14", "平冢相模农带", "agri", "相模川下游广袤的自动化农田与滨海镇区。"], ["KG-15", "座间聚落带", "residential", "相模台地居住与自动化农科配套区。"], ["KG-16", "爱川旧工业边缘", "legacy", "山麓旧工业遗留带与未开发林区交界。"], ["KG-17", "松田谷地农区", "agri", "河谷自动化温室与山地通道节点。"], ["KG-18", "横滨湾岸带", "residential", "紧邻东京南缘的临海居住与轨交通勤走廊。"], ["KG-19", "横须贺旧港区", "industry", "东京湾口旧军港与海运设施带，外围废弃船坞藏有暗线。"], ["KG-20", "海老名轨交节点", "residential", "相模平原高速轨交交汇点与乡镇配套商业带。"], ["KG-21", "清川未开发林区", "legacy", "丹泽东麓深山自然遗留区域。"], ["KG-22", "汤河原镇", "township", "临海温泉与柑橘自动化农庄交错的静谧乡镇。"], ["KG-23", "相模原北麓区", "agri", "西接丹泽山林遗留区、东连自动化农产与轨交干线。"], ["KG-24", "真鹤岬镇", "township", "伸入相模湾的渔港与观光小半岛聚落。"], ["KG-25", "秦野盆地农区", "agri", "丹泽山麓大型自动化农业盆地与优质水源地。"], ["KG-26", "箱根町", "township", "街道集中型温泉度假乡镇，依托高速轨交直连东京，商业旅馆配套完善，环境宜人。"], ["KG-27", "绫濑农工带", "agri", "自动化农机维护与台地农田。"], ["KG-28", "茅崎滨海镇", "township", "沿海分散聚落与海滨休闲带。"], ["KG-29", "叶山镇", "township", "海景疗养与私营庄园零星分布的临海乡镇。"], ["KG-30", "藤泽湘南带", "township", "湘南海岸旅游区与连东京轨道干线站点。"], ["KG-31", "逗子海岸镇", "township", "相模湾东岸休闲度假与住宅聚落。"], ["KG-32", "镰仓海滨镇", "township", "古都风貌与海滨度假相结合的安静乡镇聚落。"], ["KG-33", "开成农镇", "agri", "酒匂川冲积平原的圣女政务部自动化水田带。"]];
  // Planar subdivision on a 1/16 px grid. Adjacent units share identical border vertices.
  const POLYS_B64 = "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";
  const SURFACE_PINS = [{"id": "kg-hakone", "label": "箱根汤本主街", "shortLabel": "箱根主街", "kind": "township", "lon": 139.104, "lat": 35.233, "labelOffset": "br", "locationPath": "日本-神奈川县-箱根町-温泉主街", "summary": "典型街道集中型温泉乡镇，配有商业餐饮、温泉旅馆与高速轨交直通东京，欲望废气浓度极低，是巡防官公休疗养胜地。"}, {"id": "kg-ashinoko", "label": "芦之湖自然观光区", "shortLabel": "芦之湖", "kind": "township", "lon": 139.026, "lat": 35.204, "labelOffset": "bl", "locationPath": "日本-神奈川县-箱根町-芦之湖", "summary": "火山口湖泊与山地旅游配套带，水雾清冽，周边分布私营度假木屋与观景步道。"}, {"id": "kg-agri", "label": "相模自动化农业基地", "shortLabel": "相模农产带", "kind": "agri", "lon": 139.34, "lat": 35.41, "labelOffset": "tl", "locationPath": "日本-神奈川县-相模自动化农业区", "summary": "圣女政务部统一自动化管理的大片温室与高产农田，通过高速冷链轨交向东京稳定供给生鲜农产品。"}, {"id": "kg-kamakura", "label": "镰仓海滨古镇", "shortLabel": "镰仓镇", "kind": "township", "lon": 139.55, "lat": 35.319, "labelOffset": "br", "locationPath": "日本-神奈川县-镰仓镇", "summary": "面朝相模湾的静谧海滨乡镇，融合传统街道与现代化自动居住设施。"}, {"id": "kg-hub", "label": "小田原高速轨交枢纽", "shortLabel": "小田原枢纽", "kind": "transit", "lon": 139.155, "lat": 35.256, "labelOffset": "tr", "locationPath": "日本-神奈川县-小田原轨交站", "summary": "神奈川乡镇居民日常往返东京获取联合学校教育与专门医疗服务的核心轨道枢纽。"}, {"id": "kg-legacy", "label": "丹泽-足柄山林遗留区", "shortLabel": "足柄遗留区", "kind": "legacy", "lon": 139.06, "lat": 35.42, "labelOffset": "tl", "locationPath": "日本-神奈川县-足柄山林遗留区域", "summary": "战前废弃隧道与未开发深山林区交织，人烟稀少且缺乏常规监控，常作为外部势力潜伏地。"}];
  const UNDERGROUND_PINS = [{"id": "kg-bunker", "label": "箱根旧战时防空洞群", "shortLabel": "旧防空洞", "kind": "tunnel", "lon": 139.045, "lat": 35.295, "labelOffset": "tl", "locationPath": "日本-神奈川县-箱根废弃防空洞", "summary": "战时修建的山地地下避难坑道，战后长期废弃无标识，偶尔被探险者、通缉犯或民间引欲人零星占据。"}, {"id": "kg-smuggle", "label": "横须贺废弃船坞暗口", "shortLabel": "海湾走私暗口", "kind": "shadow", "lon": 139.668, "lat": 35.285, "labelOffset": "br", "locationPath": "日本-神奈川县-横须贺地下暗口", "summary": "隐藏于老旧临海船坞废墟下的地下涵洞，与东京影都及海上灰色航线存在隐秘往来。"}];
  const UNDERGROUND_ZONES = [{"id": "uz-kg-bunker", "kind": "tunnel", "label": "箱根废弃坑道群", "lon": 139.045, "lat": 35.295, "radiusPx": 22}, {"id": "uz-kg-port", "kind": "shadow", "label": "临海走私中转暗仓", "lon": 139.668, "lat": 35.285, "radiusPx": 20}];
  const ROUTES = [{"id": "kg-tokyo-line", "label": "东京—箱根高速轨交", "layer": "surface", "kind": "rail", "pts": [[139.7, 35.56], [139.62, 35.46], [139.48, 35.34], [139.35, 35.33], [139.155, 35.256], [139.104, 35.233]]}, {"id": "kg-agri-line", "label": "相模平原农运支线", "layer": "surface", "kind": "rail", "pts": [[139.62, 35.46], [139.36, 35.44], [139.22, 35.37], [139.155, 35.256]]}, {"id": "kg-coast-line", "label": "相模湾观光轨交", "layer": "surface", "kind": "rail", "pts": [[139.48, 35.34], [139.55, 35.319], [139.668, 35.285]]}, {"id": "kg-ug-line", "label": "山林废弃旧铁路暗道", "layer": "underground", "kind": "tunnel", "pts": [[139.045, 35.295], [139.06, 35.37], [139.11, 35.41]]}];
  const WATERWAYS = [];

  function mercY(lat) {
    const rad = Math.max(-85, Math.min(85, Number(lat) || 0)) * Math.PI / 180;
    return Math.log(Math.tan(Math.PI * 0.25 + rad * 0.5)) * 180 / Math.PI;
  }

  function lonLatToLocal(lon, lat) {
    const x = PROJ.offX + (Number(lon) - PROJ.lonMin) * PROJ.scale;
    const y = PROJ.offY + (PROJ.myMax - mercY(lat)) * PROJ.scale;
    return { x: x / MAP_W, y: y / MAP_H, px: x, py: y };
  }

  function decodeUnits() {
    const raw = atob(POLYS_B64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    let pos = 0;
    function uvar() {
      let v = 0, s = 0;
      while (true) {
        const b = bytes[pos++];
        v |= (b & 127) << s;
        if ((b & 128) === 0) return v;
        s += 7;
      }
    }
    function svar() {
      const u = uvar();
      return (u & 1) ? -(u >>> 1) - 1 : (u >>> 1);
    }
    const count = uvar();
    const units = [];
    const byId = Object.create(null);
    for (let i = 0; i < count; i++) {
      const m = META[i] || [];
      const id = m[0] || '';
      const name = m[1] || id;
      const zoneType = m[2] || 'residential';
      const brief = m[3] || '';
      const rc = uvar();
      const rings = [];
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      for (let r = 0; r < rc; r++) {
        const pc = uvar();
        const arr = new Float32Array(pc * 2);
        let qx = 0, qy = 0;
        for (let p = 0; p < pc; p++) {
          qx += svar();
          qy += svar();
          const x = qx * 0.0625;
          const y = qy * 0.0625;
          arr[p * 2] = x;
          arr[p * 2 + 1] = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        rings.push(arr);
      }
      const entry = {
        id,
        name,
        zoneType,
        brief,
        rings,
        bounds: [minX, minY, maxX, maxY],
        center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5]
      };
      units.push(entry);
      byId[id] = entry;
    }
    return { units, byId };
  }

  let cached = null;
  function load() {
    if (cached) return cached;
    const dec = decodeUnits();
    const mapPin = (p) => Object.assign({}, p, lonLatToLocal(p.lon, p.lat));
    const surfacePins = SURFACE_PINS.map(mapPin);
    const undergroundPins = UNDERGROUND_PINS.map(mapPin);
    const undergroundZones = UNDERGROUND_ZONES.map((z) => Object.assign({}, z, lonLatToLocal(z.lon, z.lat)));
    const mapLine = (r) => ({
      id: r.id,
      label: r.label,
      layer: r.layer || 'surface',
      kind: r.kind || 'rail',
      pts: r.pts.map((ll) => { const pt = lonLatToLocal(ll[0], ll[1]); return [pt.px, pt.py]; })
    });
    const routes = ROUTES.map(mapLine);
    const waterways = WATERWAYS.map(mapLine);
    const dc = lonLatToLocal(139.32, 35.38);
    cached = {
      id: "jp-kanagawa",
      parentIso: "JPN",
      parentUnitId: "JP-14",
      countryCn: "日本",
      name: "神奈川县",
      kind: "township",
      kindLabel: "乡镇地区",
      undergroundLabel: "旧防空洞 · 地下暗口",
      mapW: MAP_W,
      mapH: MAP_H,
      defaultViewport: { centerX: dc.x, centerY: dc.y, zoom: 1.18 },
      minZoom: 0.9,
      maxZoom: 8.0,
      units: dec.units,
      byId: dec.byId,
      surfacePins,
      undergroundPins,
      undergroundZones,
      routes,
      waterways,
      lonLatToLocal
    };
    return cached;
  }

  window.LPWorldMapDetails = window.LPWorldMapDetails || Object.create(null);
  window.LPWorldMapDetails["jp-kanagawa"] = {
    id: "jp-kanagawa",
    parentIso: "JPN",
    parentUnitId: "JP-14",
    name: "神奈川县",
    kind: "township",
    load
  };
})();
