(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 700;
  const PROJ = {"lonMin": 138.9, "lonMax": 139.82, "latMin": 35.12, "latMax": 35.68, "myMin": 37.55138130956032, "myMax": 38.23839564455526, "scale": 914.1002858471999, "offX": 91.51386851029378, "offY": 36.0, "mapW": 1024, "mapH": 700};
  const META = [["KG-01", "三浦渔农半岛", "township", "半岛尽头的自动化海洋渔业与生态蔬菜基地。"], ["KG-02", "中井农镇", "agri", "分散聚落型丘陵生态农业区。"], ["KG-03", "二宫农镇", "agri", "丘陵温室果园与自动化农业带。"], ["KG-04", "伊势原农区", "agri", "自动化设施农业与大山观光旅游带。"], ["KG-05", "南足柄山林区", "legacy", "靠近箱根北麓的山地边缘，部分战前旧设施处于废弃或限开发状态。"], ["KG-06", "厚木农业物流带", "agri", "连接山麓农产区与东京高速轨交的冷链集散节点。"], ["KG-07", "大井农镇", "agri", "丘陵自动化农田与观光果园。"], ["KG-08", "大和轨交带", "residential", "神奈川中部轨交走廊与分散居住聚落。"], ["KG-09", "大矶镇", "township", "相模湾沿岸传统度假与农业乡镇。"], ["KG-10", "寒川农镇", "agri", "相模川畔高度自动化农业区。"], ["KG-11", "小田原轨交枢纽", "township", "西湘地区高速轨交换乘节点与乡镇商业补给带。"], ["KG-12", "山北遗留山地", "legacy", "大片未开发丹泽山林与废弃隧道分布带，人迹罕至。"], ["KG-13", "川崎多摩岸带", "industry", "多摩川南岸与东京相连的自动化能源及轨交走廊。"], ["KG-14", "平冢相模农带", "agri", "相模川下游广袤的自动化农田与滨海镇区。"], ["KG-15", "座间聚落带", "residential", "相模台地居住与自动化农科配套区。"], ["KG-16", "爱川旧工业边缘", "legacy", "山麓旧工业遗留带与未开发林区交界。"], ["KG-17", "松田谷地农区", "agri", "河谷自动化温室与山地通道节点。"], ["KG-18", "横滨湾岸带", "residential", "紧邻东京南缘的临海居住与轨交通勤走廊。"], ["KG-19", "横须贺旧港区", "industry", "东京湾口旧军港与海运设施带，外围废弃船坞藏有暗线。"], ["KG-20", "海老名轨交节点", "residential", "相模平原高速轨交交汇点与乡镇配套商业带。"], ["KG-21", "清川未开发林区", "legacy", "丹泽东麓深山自然遗留区域。"], ["KG-22", "汤河原镇", "township", "临海温泉与柑橘自动化农庄交错的静谧乡镇。"], ["KG-23", "相模原北麓区", "agri", "西接丹泽山林遗留区、东连自动化农产与轨交干线。"], ["KG-24", "真鹤岬镇", "township", "伸入相模湾的渔港与观光小半岛聚落。"], ["KG-25", "秦野盆地农区", "agri", "丹泽山麓大型自动化农业盆地与优质水源地。"], ["KG-26", "箱根町", "township", "街道集中型温泉度假乡镇，依托高速轨交直连东京，商业旅馆配套完善，环境宜人。"], ["KG-27", "绫濑农工带", "agri", "自动化农机维护与台地农田。"], ["KG-28", "茅崎滨海镇", "township", "沿海分散聚落与海滨休闲带。"], ["KG-29", "叶山镇", "township", "海景疗养与私营庄园零星分布的临海乡镇。"], ["KG-30", "藤泽湘南带", "township", "湘南海岸旅游区与连东京轨道干线站点。"], ["KG-31", "逗子海岸镇", "township", "相模湾东岸休闲度假与住宅聚落。"], ["KG-32", "镰仓海滨镇", "township", "古都风貌与海滨度假相结合的安静乡镇聚落。"], ["KG-33", "开成农镇", "agri", "酒匂川冲积平原的圣女政务部自动化水田带。"]];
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
