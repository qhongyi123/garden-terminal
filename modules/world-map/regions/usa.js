(function () {
  'use strict';

  const MAP_W = 1024;
  const MAP_H = 680;
  const PROJ_CONUS = {"lonMin": -125.4, "lonMax": -66.5, "latMin": 24.3, "latMax": 49.7, "myMin": 25.063061639364474, "myMax": 57.44261200202095, "scale": 16.23089983022071, "offX": 44.0, "offY": 57.55776653064765};
  const PROJ_AK = {"lonMin": -170.5, "lonMax": -129.5, "latMin": 51.0, "latMax": 71.6, "myMin": 59.48009351782139, "myMax": 104.29992651610473, "scale": 3.1682402744659663, "offX": 58.05107437344769, "offY": 503.0};
  const PROJ_HI = {"lonMin": -160.8, "lonMax": -154.5, "latMin": 18.7, "latMax": 22.6, "myMin": 19.04111671090271, "myMax": 23.20992062789251, "scale": 15.555555555555527, "offX": 234.0, "offY": 577.5759695345238};
  const INSETS = [
    { id: 'AK', label: '阿拉斯加州', box: [30, 488, 216, 654] },
    { id: 'HI', label: '夏威夷州', box: [226, 560, 340, 654] }
  ];

  const META = ["US-AL|亚拉巴马州|0", "US-AK|阿拉斯加州|0", "US-AZ|亚利桑那州|0", "US-AR|阿肯色州|0", "US-CA|加利福尼亚州|0", "US-CO|科罗拉多州|0", "US-CT|康涅狄格州|0", "US-DE|特拉华州|0", "US-DC|华盛顿特区|0", "US-FL|佛罗里达州|0", "US-GA|佐治亚州|0", "US-HI|夏威夷州|0", "US-ID|爱达荷州|0", "US-IL|伊利诺伊州|0", "US-IN|印第安纳州|0", "US-IA|艾奥瓦州|0", "US-KS|堪萨斯州|0", "US-KY|肯塔基州|0", "US-LA|路易斯安那州|0", "US-ME|缅因州|0", "US-MD|马里兰州|0", "US-MA|马萨诸塞州|0", "US-MI|密歇根州|0", "US-MN|明尼苏达州|0", "US-MS|密西西比州|0", "US-MO|密苏里州|0", "US-MT|蒙大拿州|0", "US-NE|内布拉斯加州|0", "US-NV|内华达州|0", "US-NH|新罕布什尔州|0", "US-NJ|新泽西州|0", "US-NM|新墨西哥州|0", "US-NY|纽约州|0", "US-NC|北卡罗来纳州|0", "US-ND|北达科他州|0", "US-OH|俄亥俄州|0", "US-OK|俄克拉荷马州|0", "US-OR|俄勒冈州|0", "US-PA|宾夕法尼亚州|0", "US-RI|罗得岛州|0", "US-SC|南卡罗来纳州|0", "US-SD|南达科他州|0", "US-TN|田纳西州|0", "US-TX|得克萨斯州|0", "US-UT|犹他州|0", "US-VT|佛蒙特州|0", "US-VA|弗吉尼亚州|0", "US-WA|华盛顿州|0", "US-WV|西弗吉尼亚州|0", "US-WI|威斯康星州|0", "US-WY|怀俄明州|0", "US-NYC|纽约|1", "US-HV|哈德逊河谷镇区|1"];
  const POLYS_B64 = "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";

  const OPEN_REGIONS = {
    'US-NYC': {
      id: 'US-NYC',
      name: '纽约',
      kind: 'city',
      kindLabel: '大型城市',
      badge: '玫瑰分部所在 · 已开放',
      summary: '北美东岸核心大型城市，地表设有花园接待处与联合学校，地下为玫瑰分部基地与影都暗线，经哈德逊沿岸高速轨交直连北郊镇区。',
      detailMapId: 'us-nyc',
      focus: { lon: -74.01, lat: 40.71, zoom: 7.2 }
    },
    'US-HV': {
      id: 'US-HV',
      name: '哈德逊河谷镇区',
      kind: 'township',
      kindLabel: '乡镇地区',
      badge: '完整学区与本土产业 · 已开放',
      summary: '纽约州北郊分散聚落型河谷乡镇。与一般乡镇设定不同，美国乡镇拥有完整的本土教育体系与相关产业，河谷沿岸分布自动化农庄、高速轨交站与废弃工业码头遗留区域。',
      detailMapId: 'us-hudson-valley',
      focus: { lon: -73.92, lat: 41.58, zoom: 6.4 }
    }
  };

  const PINS = [
    { id: 'nyc-branch', regionId: 'US-NYC', label: '纽约 · 玫瑰分部', shortLabel: '纽约', labelTag: '纽约 · 玫瑰分部', labelOffset: 'br', kind: 'city', lon: -74.01, lat: 40.71, primary: true, open: true },
    { id: 'hv-township', regionId: 'US-HV', label: '哈德逊河谷镇区', shortLabel: '哈德逊河谷', labelTag: '哈德逊河谷 · 乡镇', labelOffset: 'tl', kind: 'township', lon: -73.95, lat: 41.52, primary: true, open: true },
    { id: 'dc-hq', regionId: 'US-DC', label: '华盛顿 · 玫瑰总部（待开放）', shortLabel: '华盛顿', labelTag: '华盛顿 · 总部（待开放）', labelOffset: 'bl', kind: 'branch', lon: -77.04, lat: 38.90, primary: false, open: false },
    { id: 'chi-city', regionId: 'US-IL', label: '芝加哥（待开放）', shortLabel: '芝加哥', labelOffset: 't', kind: 'city', lon: -87.63, lat: 41.88, primary: false, open: false },
    { id: 'la-city', regionId: 'US-CA', label: '洛杉矶（待开放）', shortLabel: '洛杉矶', labelOffset: 'b', kind: 'city', lon: -118.24, lat: 34.05, primary: false, open: false }
  ];

  const ROUTES = [
    {
      id: 'nec-rail',
      label: '东北走廊高速轨交',
      pts: [[-77.04, 38.90], [-75.16, 39.95], [-74.01, 40.71], [-73.95, 41.52], [-73.76, 42.65], [-71.06, 42.36]]
    },
    {
      id: 'transcon-rail',
      label: '东西横贯高速轨交',
      pts: [[-74.01, 40.71], [-79.99, 40.44], [-87.63, 41.88], [-95.93, 41.25], [-104.99, 39.74], [-111.89, 40.76], [-122.42, 37.77], [-118.24, 34.05]]
    },
    {
      id: 'south-rail',
      label: '大西洋沿岸干线',
      pts: [[-77.04, 38.90], [-80.84, 35.23], [-84.39, 33.75], [-81.38, 28.54], [-80.19, 25.76]]
    }
  ];

  function mercY(lat) {
    const rad = Math.max(-85, Math.min(85, Number(lat) || 0)) * Math.PI / 180;
    return Math.log(Math.tan(Math.PI * 0.25 + rad * 0.5)) * 180 / Math.PI;
  }

  function pickProj(lon, lat) {
    if (lat > 50.5 && lon < -128) return PROJ_AK;
    if (lat < 23.5 && lon < -150) return PROJ_HI;
    return PROJ_CONUS;
  }

  function lonLatToLocal(lon, lat) {
    const ln = Number(lon), lt = Number(lat);
    const p = pickProj(ln, lt);
    const x = p.offX + (ln - p.lonMin) * p.scale;
    const y = p.offY + (p.myMax - mercY(lt)) * p.scale;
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
      const parts = (META[i] || '').split('|');
      const id = parts[0] || '';
      const name = parts[1] || id;
      const overlay = parts[2] === '1';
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
      const openMeta = OPEN_REGIONS[id] || null;
      const entry = {
        id,
        name,
        overlay,
        rings,
        bounds: [minX, minY, maxX, maxY],
        center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5],
        open: Boolean(openMeta),
        meta: openMeta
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
    const pins = PINS.map((p) => Object.assign({}, p, lonLatToLocal(p.lon, p.lat)));
    const routes = ROUTES.map((r) => ({
      id: r.id,
      label: r.label,
      pts: r.pts.map((ll) => {
        const pt = lonLatToLocal(ll[0], ll[1]);
        return [pt.px, pt.py];
      })
    }));
    const defaultCenter = lonLatToLocal(-95.8, 38.4);
    cached = {
      isoCode: 'USA',
      flowerId: 'rose',
      countryCn: '美国',
      title: '美国 · 玫瑰区',
      subtitle: '50 州与特区 · 开放：纽约 / 哈德逊河谷镇区',
      mapW: MAP_W,
      mapH: MAP_H,
      insets: INSETS,
      defaultViewport: { centerX: defaultCenter.x, centerY: defaultCenter.y, zoom: 1.04 },
      minZoom: 0.85,
      maxZoom: 16.0,
      units: dec.units,
      byId: dec.byId,
      openRegions: OPEN_REGIONS,
      pins,
      routes,
      lonLatToLocal,
      detectUnitFromLocation(locText) {
        const raw = String(locText || '');
        if (!raw) return null;
        if (/哈德逊河谷|冷泉镇|比肯|波基普西|威斯特彻斯特|Hudson|Cold Spring|Beacon|Poughkeepsie/i.test(raw)) return 'US-HV';
        if (/纽约|曼哈顿|布鲁克林|皇后区|布朗克斯|史泰登岛|玫瑰分部|New York|Manhattan|Brooklyn|NYC/i.test(raw)) return 'US-NYC';
        if (/华盛顿|玫瑰总部|Washington|D\.?C\.?/i.test(raw)) return 'US-DC';
        if (/芝加哥|Chicago/i.test(raw)) return 'US-IL';
        if (/洛杉矶|旧金山|加州|California|Los Angeles|San Francisco/i.test(raw)) return 'US-CA';
        if (/阿拉斯加|Alaska/i.test(raw)) return 'US-AK';
        if (/夏威夷|Hawaii/i.test(raw)) return 'US-HI';
        return null;
      }
    };
    return cached;
  }

  window.LPWorldMapRegions = window.LPWorldMapRegions || Object.create(null);
  window.LPWorldMapRegions.USA = {
    isoCode: 'USA',
    countryCn: '美国',
    title: '美国 · 玫瑰区',
    openList: ['纽约', '哈德逊河谷镇区'],
    load
  };
})();
