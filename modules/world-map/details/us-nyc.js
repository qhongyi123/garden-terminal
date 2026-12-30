(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 900;
  const PROJ = {"lonMin": -74.28, "lonMax": -73.68, "latMin": 40.48, "latMax": 40.94, "myMin": 44.34031884811946, "myMax": 44.9471666279469, "scale": 1351.2449534431364, "offX": 106.62651396706292, "offY": 40.0, "mapW": 1024, "mapH": 900};
  const META = [["NYC-SI", "史泰登岛", "legacy", "纽约湾西侧临海岛屿，外港分布战前废弃船坞与限制开发工业遗留区域。"], ["NYC-QN", "皇后区", "residential", "多元居住社区、空港枢纽与东部轨交门户。"], ["NYC-BK", "布鲁克林区", "residential", "人口密集的大型居住与文化生活城区，地下衔接纽约影都。"], ["NYC-MN", "曼哈顿区", "core", "北美金融、商业与玫瑰地表接待处所在核心城区，摩天楼群林立。"], ["NYC-BX", "布朗克斯区", "industry", "北接哈德逊河谷轨交走廊，分布物流园区与部分老旧工业遗留带。"]];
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
