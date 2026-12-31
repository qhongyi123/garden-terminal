(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 960;
  const PROJ = {"lonMin": -74.82, "lonMax": -73.32, "latMin": 40.86, "latMax": 42.54, "myMin": 44.84132598619011, "myMax": 47.09162043760679, "scale": 391.05993415483516, "offX": 218.70504938387364, "offY": 40.0, "mapW": 1024, "mapH": 960};
  const META = [["HV-CB", "哥伦比亚北谷农区", "agri", "北端高产自动化农田与散落复古庄园聚落，河谷田园风光开阔。"], ["HV-DC", "达奇斯·学区镇带", "township", "河谷核心文教与医疗中心，完整涵盖基础教育至高等教育院校，颠覆一般乡镇无校无医格局。"], ["HV-GR", "格林卡茨基尔遗留区", "legacy", "西北端山地林区与废弃采石/工业旧址，未开发自然区域广袤、暗藏异常线索。"], ["HV-OR", "奥兰治农工河谷区", "agri", "自动化果园农场与本地轻工加工产业并存的分散聚落区，河岸保留旧工业码头。"], ["HV-RK", "罗克兰西岸镇区", "industry", "哈德逊河西岸精密制造与生物农科产业带，配套完善社区医疗与学校。"], ["HV-PT", "普特南·冷泉镇区", "township", "沿哈德逊河岸分布的复古小镇聚落（冷泉镇核心），轨交直达纽约，餐饮商街与旅游发达。"], ["HV-UL", "阿尔斯特生态农庄带", "agri", "圣女政务部与私营庄园并存的广袤自动化果园、葡萄园与山地疗养带。"], ["HV-WC", "威斯特彻斯特南谷镇区", "residential", "紧邻纽约北缘，拥有完善的本土中学/大学学区与高新办公园区，轨交通勤极便。"]];
  const POLYS_B64 = "CAEK3I0B/EZmjQSIAaMC7AvDEkj/GZQqhwaZD4A4jAHqBPkCtgn7Ec0DARG0iwGOhwFKkQo+lQIz/wFG5QSJAtEVmAOxF7IV1An8Ec4D+gK1CXgAqwPsOGvUC7snigXTBLoG6QGnAiD/AwEL2FqGO68InwSWCaMUuBP3AneNBIAutQdHgBrrC8QS7wzVBZUD3AnfFqsCARK0iwGOhwGpBLYNH4AE6gGoAgDwDt0Y0hezD7kJswadBJkXmw5AQw9fgQbbBykDLN0IiBuxAc4KpwuKCrsFug3IBgEO+IsB+LYBzgGsApYCpAWuAawBZtwCX8oGAs4BQpoEOZ4FawH9EpsLuQ3TB94Y0RcNMgEHxogBjqoBDjEA7w7UBLkGvCeJBVWeC1/gCQEUvIwB5no9lgJJkgr1EHy5DccGiQq8Bd0ChQfLEZEN7guNEfsfvxKWIJEUjA6eB+AWrAKWA9sJ8AzWBYcBpAJljgSXA7IXigLSFUXmBAIJzp0BzOIBClYHEi8MNy8CHx4HBi8UDSGmtgGSugHrFNgMlAfGCyG2AxJeMbgBGyYdEakBSj/kASdAjwFcqQJ+fXS3As4BswLAAxtK7wOnAQkWlQnLA6oCpQo6nQVBmQQBzQFgyQZl2wKtAasBlQKjBc0BqwKxA+kM6CrnBU2eCdYG4Ao=";
  const SURFACE_PINS = [{"id": "hv-coldspring", "label": "冷泉河畔主街", "shortLabel": "冷泉镇", "kind": "township", "lon": -73.955, "lat": 41.42, "labelOffset": "tr", "locationPath": "美国-哈德逊河谷镇区-冷泉镇", "summary": "哈德逊河东岸标志性复古小镇聚落，河岸高速轨交 1 小时直达纽约，兼具旅游商街与安静宜居环境。"}, {"id": "hv-campus", "label": "哈德逊河谷综合学区", "shortLabel": "河谷完整学区", "kind": "school", "lon": -73.9, "lat": 41.695, "labelOffset": "tr", "locationPath": "美国-哈德逊河谷镇区-综合学区", "summary": "美国乡镇差异化典范：配备从基础学校、职业技术学院到地方大学的完整本土教育体系，当地学生无需通勤纽约即可完成全阶段学业。"}, {"id": "hv-industry", "label": "河谷农科与精密产业园", "shortLabel": "本土产业园", "kind": "industry", "lon": -74.02, "lat": 41.125, "labelOffset": "bl", "locationPath": "美国-哈德逊河谷镇区-精密产业园", "summary": "美国乡镇特有的完整本地产业节点，集自动化农机研发、食品深加工与洁净轻工制造于一体，支撑乡镇高水平就业。"}, {"id": "hv-gov", "label": "圣女河谷综合医院与政务站", "shortLabel": "圣女河谷医院", "kind": "gov", "lon": -73.81, "lat": 41.055, "labelOffset": "br", "locationPath": "美国-哈德逊河谷镇区-圣女综合医院", "summary": "圣女政务部驻河谷医疗与公共服务中心，提供齐备的本地常规医疗、应急消防与社区政务。"}, {"id": "hv-farms", "label": "河谷自动化果园与庄园带", "shortLabel": "自动化果园", "kind": "agri", "lon": -74.16, "lat": 41.86, "labelOffset": "tl", "locationPath": "美国-哈德逊河谷镇区-自动化农庄", "summary": "分散聚落型坡地果园、葡萄园与自动化生态农庄，由圣女政务部农垦系统与私人庄园主共同经营。"}, {"id": "hv-legacy", "label": "格林旧矿区与废弃河岸码头", "shortLabel": "旧码头遗留区", "kind": "legacy", "lon": -74.28, "lat": 42.26, "labelOffset": "tl", "locationPath": "美国-哈德逊河谷镇区-格林遗留区域", "summary": "西北山谷未开发林地与战前废弃冶炼码头带，设施损毁且监控盲区广，偶有走私与欲魔异动。"}];
  const UNDERGROUND_PINS = [{"id": "hv-tunnel", "label": "冷泉北麓废弃穿山隧道", "shortLabel": "废弃旧隧道", "kind": "tunnel", "lon": -73.968, "lat": 41.462, "labelOffset": "tl", "locationPath": "美国-哈德逊河谷镇区-废弃铁路隧道", "summary": "战前重型货运穿山旧隧道，入口隐蔽于河岸荒坡草木间，常作为隐秘接头与潜行通道。"}, {"id": "hv-depot", "label": "西岸废弃码头地下暗仓", "shortLabel": "河岸走私暗仓", "kind": "shadow", "lon": -74.012, "lat": 41.505, "labelOffset": "bl", "locationPath": "美国-哈德逊河谷镇区-旧码头地下暗仓", "summary": "隐藏于老旧河运栈桥废墟下的秘密地下仓库，经哈德逊水道与纽约影都保持灰色物资往来。"}];
  const UNDERGROUND_ZONES = [{"id": "uz-hv-tunnel", "kind": "tunnel", "label": "穿山废弃隧道群", "lon": -73.968, "lat": 41.462, "radiusPx": 20}, {"id": "uz-hv-depot", "kind": "shadow", "label": "河岸地下暗仓", "lon": -74.012, "lat": 41.505, "radiusPx": 22}];
  const ROUTES = [{"id": "hv-east-rail", "label": "哈德逊东岸高速轨交（直达纽约）", "layer": "surface", "kind": "rail", "pts": [[-73.9, 40.91], [-73.86, 41.09], [-73.92, 41.28], [-73.955, 41.42], [-73.93, 41.51], [-73.93, 41.7], [-73.88, 42.02], [-73.79, 42.25]]}, {"id": "hv-west-rail", "label": "西岸农产产业支线", "layer": "surface", "kind": "rail", "pts": [[-74.02, 41.125], [-74.16, 41.36], [-74.01, 41.505], [-74.0, 41.92]]}, {"id": "hv-ug-route", "label": "废弃隧道—河岸暗仓水陆暗线", "layer": "underground", "kind": "tunnel", "pts": [[-73.968, 41.462], [-74.012, 41.505], [-74.01, 41.28]]}];
  // Use the shared district edges in map pixels, including the southern outlet.
  const WATERWAYS = [{
    id: 'hudson-river', label: '哈德逊河', layer: 'surface', kind: 'river',
    pts: [
      [623.9375, 80.1875], [621.6875, 184.1875], [574.3125, 258.3125], [570.0625, 267.4375],
      [566.875, 283.875], [554.125, 377.4375], [562.4375, 464.0], [560.25, 483.1875],
      [561.875, 491.1875], [559.9375, 499.875], [557.625, 540.4375], [540.3125, 594.125],
      [539.3125, 610.125], [546.625, 619.375], [546.625, 678.875], [546.1875, 680.4375],
      [559.75, 731.75], [566.1875, 741.125], [574.875, 762.25], [580.3125, 767.625],
      [583.5, 778.5], [580.5, 804.8125], [580.5625, 811.25], [582.625, 828.0625],
      [580.8125, 849.0], [571.5, 890.1875]
    ]
  }];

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
    const dc = lonLatToLocal(-73.98, 41.64);
    cached = {
      id: "us-hudson-valley",
      parentIso: "USA",
      parentUnitId: "US-HV",
      countryCn: "美国",
      name: "哈德逊河谷镇区",
      kind: "township",
      kindLabel: "乡镇地区",
      undergroundLabel: "旧隧道 · 河岸暗仓",
      mapW: MAP_W,
      mapH: MAP_H,
      defaultViewport: { centerX: dc.x, centerY: dc.y, zoom: 1.15 },
      minZoom: 0.9,
      maxZoom: 8.0,
      units: dec.units,
      byId: dec.byId,
      surfacePins,
      undergroundPins,
      undergroundZones,
      routes,
      waterways: WATERWAYS,
      lonLatToLocal
    };
    return cached;
  }

  window.LPWorldMapDetails = window.LPWorldMapDetails || Object.create(null);
  window.LPWorldMapDetails["us-hudson-valley"] = {
    id: "us-hudson-valley",
    parentIso: "USA",
    parentUnitId: "US-HV",
    name: "哈德逊河谷镇区",
    kind: "township",
    load
  };
})();
