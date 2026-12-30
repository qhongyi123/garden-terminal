(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 680;
  const PROJ = {"lonMin": 138.92, "lonMax": 139.94, "latMin": 35.48, "latMax": 35.92, "myMin": 37.99248485668122, "myMax": 38.534303749905924, "scale": 933.3333333333239, "offX": 36.0, "offY": 87.15118316180894, "mapW": 1024, "mapH": 680};
  const META = [["TK-13101", "千代田区", "core", "圣女政务中枢与雏菊地表接待处核心地段。"], ["TK-13102", "中央区", "core", "传统商业与金融轴带，连接东京湾岸。"], ["TK-13103", "港区", "core", "外交、高层商务与湾岸地标集聚城区。"], ["TK-13104", "新宿区", "core", "高密度商业与夜生活核心城区，巡防勤务高频区域。"], ["TK-13105", "文京区", "residential", "文教与学术氛围浓厚，邻近东京花园联合学校。"], ["TK-13106", "台东区", "residential", "下町老街区，传统商铺密集，外围留有旧地下入口。"], ["TK-13107", "墨田区", "residential", "隅田川东岸老城区，地下藏有通往影都的隐蔽通道。"], ["TK-13108", "江东区", "industry", "东京湾临海货运、能源与自动化物流城区。"], ["TK-13109", "品川区", "industry", "轨道枢纽与滨海商务工业混合区。"], ["TK-13110", "目黑区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13111", "大田区", "industry", "临海工业带与空港物流区，旧厂区后巷隐蔽。"], ["TK-13112", "世田谷区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13113", "涩谷区", "core", "潮流商区与年轻人群聚带，地下商业街纵横。"], ["TK-13114", "中野区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13115", "杉并区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13116", "丰岛区", "core", "北部副都心商业与交通换乘城区。"], ["TK-13117", "北区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13118", "荒川区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13119", "板桥区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13120", "练马区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13121", "足立区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13122", "葛饰区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13123", "江户川区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13201", "八王子地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13202", "立川地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13203", "武藏野地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13204", "三鹰地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13205", "青梅山林区", "legacy", "山地过渡带，夹杂废弃工业设施与未开发林区。"], ["TK-13206", "府中地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13207", "昭岛地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13208", "调布地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13209", "町田地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13210", "小金井地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13211", "小平地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13212", "日野地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13213", "东村山地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13214", "国分寺地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13215", "国立地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13218", "福生地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13219", "狛江地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13220", "东大和地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13221", "清濑地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13222", "东久留米地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13223", "武藏村山地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13224", "多摩地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13225", "稻城地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13227", "羽村地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13228", "秋留野山林区", "legacy", "西部丘陵边缘，部分旧设施处于限制开发状态。"], ["TK-13229", "西东京地区", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13303", "瑞穗镇", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13305", "日之出镇", "residential", "东京地表常住城区与配套公共服务带。"], ["TK-13307", "桧原遗留山林", "legacy", "西南部深山未开发遗留区域，交通稀少。"], ["TK-13308", "奥多摩遗留山林", "legacy", "西缘未开发山地遗留区域，环境偏僻、偶见欲魔出没。"], ["TK-所属未定地", "所属未定地", "residential", "东京地表常住城区与配套公共服务带。"]];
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
