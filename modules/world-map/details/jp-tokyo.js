(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 680;
  const PROJ = {"lonMin": 138.92, "lonMax": 139.94, "latMin": 35.48, "latMax": 35.92, "myMin": 37.99248485668122, "myMax": 38.534303749905924, "scale": 933.3333333333239, "offX": 36.0, "offY": 87.15118316180894, "mapW": 1024, "mapH": 680};
  const META = [["TK-13101", "千代田区", "core", "圣女政务中枢与雏菊地表接待处核心地段。"], ["TK-13102", "中央区", "core", "传统商业与金融轴带，连接东京湾岸。"], ["TK-13103", "港区", "core", "外交、高层商务与湾岸地标集聚城区。"], ["TK-13104", "新宿区", "core", "高密度商业与夜生活核心城区，巡防勤务高频区域。"], ["TK-13105", "文京区", "residential", "文教与学术氛围浓厚，邻近东京花园联合学校。"], ["TK-13106", "台东区", "residential", "下町老街区，传统商铺密集，外围留有旧地下入口。"], ["TK-13107", "墨田区", "residential", "隅田川东岸老城区，地下藏有通往影都的隐蔽通道。"], ["TK-13108", "江东区", "industry", "东京湾临海货运、能源与自动化物流城区。"], ["TK-13109", "品川区", "industry", "轨道枢纽与滨海商务工业混合区。"], ["TK-13110", "目黑区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13111", "大田区", "industry", "临海工业带与空港物流区，旧厂区后巷隐蔽。"], ["TK-13112", "世田谷区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13113", "涩谷区", "core", "潮流商区与年轻人群聚带，地下商业街纵横。"], ["TK-13114", "中野区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13115", "杉并区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13116", "丰岛区", "core", "北部副都心商业与交通换乘城区。"], ["TK-13117", "北区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13118", "荒川区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13119", "板桥区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13120", "练马区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13121", "足立区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13122", "葛饰区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13123", "江户川区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13201", "八王子地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13202", "立川地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13203", "武藏野地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13204", "三鹰地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13205", "青梅山林区", "legacy", "山地过渡带，夹杂废弃工业设施与未开发林区。"], ["TK-13206", "府中地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13207", "昭岛地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13208", "调布地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13209", "町田地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13210", "小金井地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13211", "小平地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13212", "日野地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13213", "东村山地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13214", "国分寺地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13215", "国立地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13218", "福生地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13219", "狛江地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13220", "东大和地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13221", "清濑地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13222", "东久留米地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13223", "武藏村山地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13224", "多摩地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13225", "稻城地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13227", "羽村地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13228", "秋留野山林区", "legacy", "西部丘陵边缘，部分旧设施处于限制开发状态。"], ["TK-13229", "西东京地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13303", "瑞穗镇", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13305", "日之出镇", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13307", "桧原遗留山林", "legacy", "西南部深山未开发遗留区域，交通稀少。"], ["TK-13308", "奥多摩遗留山林", "legacy", "西缘未开发山地遗留区域，环境偏僻、偶见欲魔出没。"], ["TK-所属未定地", "所属未定地", "residential", "东京地表常住城区与配套公共服务带。"]];
  // Planar subdivision on a 1/16 px grid. Adjacent units share identical border vertices.
  const POLYS_B64 = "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";
  const SURFACE_PINS = [
    {"id": "tk-reception", "label": "雏菊地表接待处", "shortLabel": "雏菊接待处", "kind": "garden", "lon": 139.745, "lat": 35.685, "labelOffset": "tr", "locationPath": "日本-东京-雏菊地表接待处", "summary": "位于千代田都心核心的花园对外门户，设迎宾大厅、原液自愿捐赠区与男性家属探访区；经核验后可乘「世界树」主升降梯垂直下达地下雏菊总部。"},
    {"id": "tk-school", "label": "东京花园联合学校", "shortLabel": "联合学校", "kind": "school", "lon": 139.752, "lat": 35.718, "labelOffset": "tl", "locationPath": "日本-东京-花园联合学校", "summary": "位于文京文教带的花朵式大型教育园区，中央「花蕊广场」为三院共享活动区，向外辐射「东京学院」「花园预备学院」「星宫贵族学院」三大学院。"},
    {"id": "tk-shinjuku", "label": "新宿巡防片区 · 繁华商区", "shortLabel": "新宿商区", "kind": "city", "lon": 139.698, "lat": 35.691, "labelOffset": "tl", "locationPath": "日本-东京-新宿区", "summary": "东京人口与夜生活最密集的核心商圈，亦是外勤巡防科日常执勤、原液采集与突发超凡事件的高频片区。"},
    {"id": "tk-gov", "label": "圣女东京市政厅与警察局", "shortLabel": "圣女市政厅", "kind": "gov", "lon": 139.766, "lat": 35.678, "labelOffset": "tr", "locationPath": "日本-东京-圣女市政厅", "summary": "圣女政务部驻东京世俗治理中枢，统筹圣女警察局、市民户籍变更、街面常规监控与常规市政；凡涉超凡事件按规移交花园接管。"},
    {"id": "tk-hospital", "label": "圣女东京综合医院", "shortLabel": "圣女医院", "kind": "gov", "lon": 139.755, "lat": 35.656, "labelOffset": "bl", "locationPath": "日本-东京-圣女综合医院", "summary": "面向普通市民的现代世俗综合医疗机构，负责日常诊疗与外伤急救；遇欲宫受损或超凡伤患须按规转运至地下雏菊总部滋养院。"},
    {"id": "tk-port", "label": "东京湾自动化港区 · 能源中转站", "shortLabel": "东京湾港区", "kind": "industry", "lon": 139.802, "lat": 35.636, "labelOffset": "br", "locationPath": "日本-东京-江东临海港区", "summary": "高度自动化的海陆物流港与 LSP 原油民用交接节点，外围老码头与堆栈密集，常暗藏灰产走私线索。"},
    {"id": "tk-legacy", "label": "奥多摩西缘遗留区", "shortLabel": "奥多摩遗留区", "kind": "legacy", "lon": 139.11, "lat": 35.81, "labelOffset": "br", "locationPath": "日本-东京-奥多摩遗留区域", "summary": "未开发深山与战前荒废设施交界区域，环境偏僻、监控稀疏，偶有游荡欲魔与未备案超凡人员藏匿。"}
  ];
  const UNDERGROUND_PINS = [
    {"id": "tk-hq-base", "label": "雏菊总部（地下基地）", "shortLabel": "雏菊总部", "kind": "base", "lon": 139.745, "lat": 35.685, "labelOffset": "tl", "locationPath": "日本-东京-雏菊总部", "summary": "位于千代田正下方的封闭式三层花朵结构基地，由「世界树」主升降梯贯穿（仅限花园成员与受邀女性家属进入）：\n· 花冠层：花苞之巢、园丁之家、知海之庭、滋养院、蜜露之馆、割麦小屋、丰收之厅、永不凋谢的乐园、静默病房\n· 花萼层：中央大厅、高层办公室、花棘武装部、花蜜后勤部、中央情报分析所、指挥调度部等内务部门\n· 根茎层：花园实验室、花园法庭（纪律审议所/异罪审判庭）、数据核心、电力核心区、收容所"},
    {"id": "tk-shadow-city", "label": "东京影都（地下城）", "shortLabel": "东京影都", "kind": "shadow", "lon": 139.822, "lat": 35.702, "labelOffset": "br", "locationPath": "日本-东京-影都", "summary": "远离雏菊总部、建于隅田川东岸废弃地下城的影子市场据点，呈同心三环格局：\n· 中心区：高楼繁华，部署空间排斥装置严禁动武\n· 中环区：商铺与民居密集，受市场秩序覆盖\n· 外围区：集装箱与废墟帐篷，月亮众聚居、弱肉强食"},
    {"id": "tk-secret-entry", "label": "临海旧厂地下暗口", "shortLabel": "临海暗口", "kind": "tunnel", "lon": 139.738, "lat": 35.588, "labelOffset": "bl", "locationPath": "日本-东京-大田旧工业暗口", "summary": "隐藏于临海废弃工厂后巷与高架桥涵洞下的无标识出入口，可秘密通往东京影都外围区。"},
    {"id": "tk-sumida-entry", "label": "隅田川旧涵洞暗口", "shortLabel": "隅田暗口", "kind": "tunnel", "lon": 139.804, "lat": 35.736, "labelOffset": "tr", "locationPath": "日本-东京-隅田旧涵洞暗口", "summary": "藏匿于下町老城区拆迁废墟地下室的隐蔽通道，仅容单人出入，直连东京影都北缘。"}
  ];
  const UNDERGROUND_ZONES = [{"id": "uz-daisy-hq", "kind": "base", "label": "雏菊总部 · 三层花朵核", "lon": 139.745, "lat": 35.685, "radiusPx": 34}, {"id": "uz-tokyo-shadow", "kind": "shadow", "label": "东京影都 · 同心三环", "lon": 139.822, "lat": 35.702, "radiusPx": 30}];
  const ROUTES = [{"id": "tk-yamanote", "label": "都心高速轨道环线", "layer": "surface", "kind": "rail", "pts": [[139.7, 35.691], [139.71, 35.729], [139.774, 35.714], [139.767, 35.681], [139.739, 35.628], [139.701, 35.658], [139.7, 35.691]]}, {"id": "tk-chuo", "label": "多摩东西轨交干线", "layer": "surface", "kind": "rail", "pts": [[139.767, 35.681], [139.7, 35.691], [139.56, 35.703], [139.414, 35.698], [139.338, 35.656]]}, {"id": "tk-south-link", "label": "连神奈川高速轨交", "layer": "surface", "kind": "rail", "pts": [[139.767, 35.681], [139.739, 35.628], [139.705, 35.552]]}, {"id": "tk-ug-link", "label": "影都外围隐蔽通道", "layer": "underground", "kind": "tunnel", "pts": [[139.738, 35.588], [139.782, 35.645], [139.812, 35.708]]}];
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
    const dc = lonLatToLocal(139.63, 35.69);
    cached = {
      id: "jp-tokyo",
      parentIso: "JPN",
      parentUnitId: "JP-13",
      countryCn: "日本",
      name: "东京都",
      kind: "city",
      kindLabel: "大型城市",
      undergroundLabel: "雏菊总部 · 影都",
      mapW: MAP_W,
      mapH: MAP_H,
      defaultViewport: { centerX: dc.x, centerY: dc.y, zoom: 1.65 },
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
  window.LPWorldMapDetails["jp-tokyo"] = {
    id: "jp-tokyo",
    parentIso: "JPN",
    parentUnitId: "JP-13",
    name: "东京都",
    kind: "city",
    load
  };
})();
