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
  // Planar subdivision on a 1/16 px grid. Adjacent units share identical border vertices.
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
  // 地点图专用的简化陆地轮廓（经纬度对），合并国家与地点海岸，保留哈德逊河口与长岛海峡。
  const DETAIL_LAND = [
    [
      -75.5337,39.4605,-75.5606,39.6297,-75.4143,39.8045,-75.6107,39.6179,-75.5876,39.4605,-75.4413,39.3117,-75.4028,39.064,-75.191,38.8064,
      -75.0909,38.7974,-75.0485,38.4514,-75.2449,38.031,-75.9727,37.1216,-75.6723,37.9491,-75.8841,37.9096,-75.9996,38.376,-76.2576,38.3216,
      -76.1922,38.8304,-76.2807,39.1476,-76.1691,39.3325,-75.9996,39.3653,-75.9727,39.5585,-76.0997,39.5348,-76.1036,39.4367,-76.3654,39.3117,
      -76.4425,39.1954,-76.4617,38.9053,-76.3616,38.0583,-77.0201,38.4454,-77.2049,38.3579,-77.1279,38.6321,-77.3243,38.4454,-77.2819,38.3428,
      -77.0124,38.376,-76.2345,37.8883,-76.273,37.0817,-76.6696,37.0663,-75.9958,36.9248,-75.7532,36.1514,-76.685,36.0082,-75.7147,35.6961,
      -76.4925,34.6606,-78.7182,33.8011,-81.4021,31.1342,-80.0313,26.7966,-80.4972,25.1977,-81.6794,25.844,-83.6394,29.8869,-85.3106,29.6998,
      -88.0099,30.6849,-89.8197,30.0437,-89.1613,29.0084,-91.8875,29.8368,-94.9681,29.6998,-97.5134,27.3623,-97.2169,25.993,-98.1988,26.0587,
      -101.4141,29.7533,-102.3383,29.8702,-103.2817,28.9814,-106.3815,31.7322,-111.0755,31.3318,-114.5257,32.7548,-117.1249,32.5376,-118.565,34.0439,
      -120.6483,34.5783,-124.3603,40.2585,-124.5529,42.8401,-123.544,46.2605,-124.7069,48.185,-122.8008,48.0848,-122.4234,47.3177,-122.7584,49.0,
      -95.1529,49.0,-94.9565,49.3724,-94.5907,48.7162,-89.6156,48.0101,-92.0146,46.7059,-90.8363,46.9562,-90.4166,46.5685,-88.1793,47.4559,
      -88.4373,46.7877,-85.0641,46.7614,-83.4776,45.9883,-87.1743,45.6582,-88.0446,44.5631,-87.0318,45.2205,-87.9136,43.2481,-87.4246,41.6457,
      -86.358,42.2528,-86.254,44.6892,-84.9371,45.7577,-83.3159,45.1445,-83.9089,43.6702,-82.6421,43.851,-82.5188,42.6138,-83.4545,41.732,
      -81.741,41.4872,-79.1495,42.5542,-78.853,42.7836,-79.0725,43.2593,-78.4872,43.3742,-76.9584,43.2706,-76.2345,43.528,-76.3115,44.1971,
      -74.829,45.0195,-71.502,45.014,-69.2263,47.4611,-68.2328,47.3568,-66.9813,44.804,-69.7076,43.8232,-70.2544,43.6758,-70.9822,42.4236,
      -70.5394,41.8152,-69.9387,41.8095,-70.008,41.6716,-70.9283,41.6112,-70.9321,41.542,-71.3172,41.4757,-71.1978,41.6773,-71.3442,41.7262,
      -71.4481,41.5795,-71.4828,41.3718,-72.3838,41.2619,-72.9075,41.2821,-73.132,41.145,-73.3,41.122,-73.508,41.024,-73.545,41.037,
      -73.581,41.002,-73.645,40.985,-73.679,40.939,-73.6907,40.9431,-73.7089,40.9361,-73.723,40.922,-73.7836,40.881,-73.8116,40.8692,
      -73.8069,40.8644,-73.8185,40.8644,-73.8216,40.843,-73.8175,40.8232,-73.8098,40.822,-73.8106,40.8158,-73.8353,40.8102,-73.8354,40.8389,
      -73.8406,40.8424,-73.8476,40.8159,-73.8567,40.817,-73.8611,40.8126,-73.8784,40.8186,-73.8743,40.8041,-73.895,40.8097,-73.9129,40.7997,
      -73.9287,40.8095,-73.9298,40.8327,-73.905,40.8706,-73.9196,40.8806,-73.9068,40.9144,-73.9178,40.9176,-73.894,40.9972,-73.9035,40.9976,
      -73.953,40.86,-74.025,40.751,-74.033,40.711,-74.052,40.7,-74.103,40.653,-74.123,40.65,-74.104,40.698,-74.119,40.711,
      -74.134,40.687,-74.14,40.665,-74.169,40.658,-74.206,40.633,-74.216,40.587,-74.256,40.559,-74.26,40.507,-74.277,40.5,
      -74.27,40.464,-74.199,40.433,-74.13,40.449,-74.055,40.439,-74.005,40.473,-74.021,40.431,-74.001,40.411,-74.0002,40.35,
      -73.9888,40.35,-73.978,40.2967,-74.1012,39.7601,-74.4131,39.3623,-74.6134,39.2461,-74.7944,38.9952,-74.8868,39.1596,-75.1794,39.2401
    ],
    [
      -74.2431,40.5439,-74.2283,40.553,-74.2176,40.5519,-74.2087,40.5569,-74.1935,40.5977,-74.199,40.6085,-74.1973,40.6284,-74.1856,40.6399,
      -74.1534,40.6343,-74.079,40.6448,-74.0756,40.6232,-74.057,40.6009,-74.1048,40.5585,-74.1257,40.5463,-74.1409,40.5478,-74.1459,40.5391,
      -74.1864,40.522,-74.1957,40.5139,-74.2083,40.5147,-74.2199,40.5059,-74.2474,40.4994,-74.2505,40.5079,-74.2361,40.5205
    ],
    [
      -73.948,40.8311,-73.943,40.849,-73.9261,40.8738,-73.9144,40.8712,-73.9387,40.8354,-73.933,40.7966,-73.9751,40.7444,-73.9799,40.7133,
      -73.9989,40.7113,-74.0131,40.7037,-74.0146,40.7097,-74.0042,40.7532
    ],
    [
      -73.9957,40.6733,-74.0087,40.6722,-74.0147,40.6777,-73.9974,40.6892,-73.992,40.7012,-73.981,40.7026,-73.9749,40.6968,-73.9666,40.6986,
      -73.9638,40.7157,-73.9542,40.7241,-73.9559,40.7359,-73.9313,40.7246,-73.937,40.7104,-73.9319,40.7061,-73.9269,40.7123,-73.9182,40.7138,
      -73.9174,40.7255,-73.9357,40.7329,-73.9351,40.744,-73.9562,40.7425,-73.9321,40.7681,-73.9335,40.7749,-73.926,40.7745,-73.9087,40.7877,
      -73.9012,40.7856,-73.9059,40.7789,-73.8963,40.779,-73.8909,40.7708,-73.8812,40.7722,-73.8811,40.7777,-73.8759,40.7789,-73.8612,40.7718,
      -73.866,40.7653,-73.8515,40.7567,-73.8354,40.7665,-73.8448,40.7688,-73.8455,40.7828,-73.8527,40.7851,-73.849,40.7908,-73.8407,40.7928,
      -73.8398,40.7869,-73.831,40.786,-73.8198,40.7971,-73.7986,40.7927,-73.7941,40.7861,-73.78,40.789,-73.7526,40.7591,-73.749,40.804,
      -73.728,40.81,-73.715,40.786,-73.693,40.8,-73.716,40.85,-73.67,40.866,-73.645,40.844,-73.639,40.88,-73.59,40.912,
      -73.566,40.901,-73.549,40.874,-73.505,40.912,-73.488,40.94,-73.46,40.92,-73.405,40.936,-73.365,40.897,-73.257,40.906,
      -73.142,40.966,-72.7728,40.9659,-72.5879,40.9979,-72.2799,41.1576,-72.2606,41.0415,-72.0989,40.9921,-72.4686,40.8437,-73.08,40.67,
      -73.08,40.6827,-73.2387,40.625,-73.558,40.588,-73.69,40.587,-73.7491,40.5966,-73.8172,40.5855,-73.8027,40.5887,-73.7998,40.5965,
      -73.7908,40.5919,-73.785,40.597,-73.7668,40.5951,-73.7656,40.6091,-73.716,40.603,-73.688,40.61,-73.607,40.61,-73.648,40.627,
      -73.733,40.625,-73.745,40.645,-73.7556,40.6506,-73.7584,40.6467,-73.752,40.6373,-73.7711,40.6276,-73.8159,40.6487,-73.8189,40.6579,
      -73.8079,40.6593,-73.8103,40.6634,-73.8205,40.6646,-73.8277,40.6593,-73.8384,40.6653,-73.8438,40.6616,-73.8404,40.648,-73.8482,40.6472,
      -73.8457,40.6522,-73.8605,40.6622,-73.8665,40.6585,-73.8611,40.6502,-73.8662,40.6442,-73.8787,40.6575,-73.8835,40.6549,-73.8769,40.6434,
      -73.8937,40.6514,-73.8818,40.636,-73.8947,40.6261,-73.9196,40.6338,-73.92,40.6293,-73.9,40.6188,-73.8996,40.6141,-73.911,40.6198,
      -73.9199,40.6149,-73.9208,40.6043,-73.9342,40.6055,-73.9287,40.5969,-73.936,40.5962,-73.9346,40.5859,-73.9565,40.5848,-73.9556,40.5797,
      -73.9449,40.5784,-73.9995,40.5733,-74.0086,40.578,-73.9873,40.5761,-73.9824,40.5824,-74.0085,40.6029,-74.0327,40.6108,-74.0381,40.6242,
      -74.0326,40.641,-74.0284,40.6413,-73.9966,40.6625
    ],
  ];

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
      detailLand: DETAIL_LAND,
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
