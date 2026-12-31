(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 900;
  const PROJ = {"lonMin": -74.28, "lonMax": -73.68, "latMin": 40.48, "latMax": 40.94, "myMin": 44.34031884811946, "myMax": 44.9471666279469, "scale": 1351.2449534431364, "offX": 106.62651396706292, "offY": 40.0, "mapW": 1024, "mapH": 900};
  const META = [["NYC-SI", "史泰登岛", "legacy", "纽约湾西侧临海岛屿，外港分布战前废弃船坞与限制开发工业遗留区域。"], ["NYC-QN", "皇后区", "residential", "多元居住社区、空港枢纽与东部轨交门户。"], ["NYC-BK", "布鲁克林区", "residential", "人口密集的大型居住与文化生活城区，地下衔接纽约影都。"], ["NYC-MN", "曼哈顿区", "core", "北美金融、商业与玫瑰地表接待处所在核心城区，摩天楼群林立。"], ["NYC-BX", "布朗克斯区", "industry", "北接哈德逊河谷轨交走廊，分布物流园区与部分老旧工业遗留带。"]];
  // Planar subdivision on a 1/16 px grid. Adjacent units share identical border vertices.
  const POLYS_B64 = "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";
  const SURFACE_PINS = [{"id": "nyc-reception", "label": "玫瑰纽约地表接待处", "shortLabel": "玫瑰接待处", "kind": "garden", "lon": -73.982, "lat": 40.755, "labelOffset": "tl", "locationPath": "美国-纽约-玫瑰地表接待处", "summary": "位于曼哈顿中城摩天塔内的花园对外接待大厅，通过「世界树」高速升降梯垂直连接地下玫瑰分部基地。"}, {"id": "nyc-school", "label": "纽约花园联合学校", "shortLabel": "联合学校", "kind": "school", "lon": -73.952, "lat": 40.778, "labelOffset": "tr", "locationPath": "美国-纽约-花园联合学校", "summary": "花朵式布局大型教育园区，中央「花蕊」共享活动区环绕「纽约学院」「花园预备学院」「星宫贵族学院」三大学院。"}, {"id": "nyc-gov", "label": "圣女纽约市政厅与警察局", "shortLabel": "圣女市政厅", "kind": "gov", "lon": -74.006, "lat": 40.713, "labelOffset": "bl", "locationPath": "美国-纽约-圣女市政厅", "summary": "圣女政务部驻纽约世俗行政与常规治安中枢，管理圣女警察局、圣女医院与常规公共服务，超凡事件移交玫瑰分部处置。"}, {"id": "nyc-bk", "label": "布鲁克林河滨社区", "shortLabel": "布鲁克林", "kind": "city", "lon": -73.955, "lat": 40.665, "labelOffset": "br", "locationPath": "美国-纽约-布鲁克林区", "summary": "人口稠密、生活气息浓厚的大型居住与商业城区，跨河轨道密集。"}, {"id": "nyc-rail-hub", "label": "大中央高速轨交枢纽", "shortLabel": "北向轨交站", "kind": "transit", "lon": -73.93, "lat": 40.825, "labelOffset": "tr", "locationPath": "美国-纽约-哈德逊线轨交站", "summary": "沿哈德逊河岸直通北郊哈德逊河谷镇区的高速轨道枢纽。"}, {"id": "nyc-legacy", "label": "史泰登旧港遗留区", "shortLabel": "旧港遗留区", "kind": "legacy", "lon": -74.165, "lat": 40.625, "labelOffset": "bl", "locationPath": "美国-纽约-史泰登岛旧港遗留区", "summary": "战前废弃船坞与受污染工业岸线，部分区域封闭限制开发，偶有异常波动报告。"}];
  const UNDERGROUND_PINS = [{"id": "nyc-rose-base", "label": "玫瑰分部（地下基地）", "shortLabel": "玫瑰分部", "kind": "base", "lon": -73.982, "lat": 40.755, "labelOffset": "tl", "locationPath": "美国-纽约-玫瑰分部", "summary": "北美东岸规模最大的花园分部基地，采用标准三层花朵结构：\n· 花冠层：花苞之巢、园丁之家、知海之庭、滋养院、蜜露之馆、割麦小屋、丰收之厅、永不凋谢的乐园、静默病房\n· 花萼层：中央大厅、花棘武装部、花蜜后勤部、情报分析所\n· 根茎层：花园实验室、分部纪律审议与收容设施、动力核心"}, {"id": "nyc-shadow", "label": "纽约影都（地下城）", "shortLabel": "纽约影都", "kind": "shadow", "lon": -73.915, "lat": 40.695, "labelOffset": "br", "locationPath": "美国-纽约-影都", "summary": "布鲁克林与皇后区深层废弃地下城改建而成的北美地下贸易重镇，中心区部署空间排斥禁武，外围区鱼龙混杂。"}, {"id": "nyc-tunnel", "label": "哈德逊旧货运涵洞", "shortLabel": "西岸暗口", "kind": "tunnel", "lon": -74.01, "lat": 40.742, "labelOffset": "bl", "locationPath": "美国-纽约-哈德逊西岸暗口", "summary": "隐蔽于废弃河岸仓库下的旧地下货道，连接纽约影都与上游河谷走私线。"}];
  const UNDERGROUND_ZONES = [{"id": "uz-rose-nyc", "kind": "base", "label": "玫瑰分部 · 三层花朵核", "lon": -73.982, "lat": 40.755, "radiusPx": 32}, {"id": "uz-nyc-shadow", "kind": "shadow", "label": "纽约影都 · 同心三环", "lon": -73.915, "lat": 40.695, "radiusPx": 30}];
  const ROUTES = [{"id": "nyc-hudson-rail", "label": "哈德逊高速轨交（往河谷镇区）", "layer": "surface", "kind": "rail", "pts": [[-74.006, 40.713], [-73.982, 40.755], [-73.93, 40.825], [-73.905, 40.915]]}, {"id": "nyc-nec", "label": "东北走廊高速轨交", "layer": "surface", "kind": "rail", "pts": [[-74.16, 40.69], [-73.982, 40.755], [-73.84, 40.76], [-73.72, 40.79]]}, {"id": "nyc-bk-line", "label": "跨河都会快线", "layer": "surface", "kind": "rail", "pts": [[-74.006, 40.713], [-73.955, 40.665], [-73.83, 40.71]]}, {"id": "nyc-ug-link", "label": "跨河地下隐蔽联络道", "layer": "underground", "kind": "tunnel", "pts": [[-74.01, 40.742], [-73.965, 40.715], [-73.915, 40.695]]}];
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
    const dc = lonLatToLocal(-73.96, 40.715);
    cached = {
      id: "us-nyc",
      parentIso: "USA",
      parentUnitId: "US-NYC",
      countryCn: "美国",
      name: "纽约",
      kind: "city",
      kindLabel: "大型城市",
      undergroundLabel: "玫瑰分部 · 影都",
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
  window.LPWorldMapDetails["us-nyc"] = {
    id: "us-nyc",
    parentIso: "USA",
    parentUnitId: "US-NYC",
    name: "纽约",
    kind: "city",
    load
  };
})();
