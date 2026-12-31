(function () {
  'use strict';

  function lonLatToWorld(lon, lat) {
    let x = (Number(lon) + 180) / 360;
    x = ((x % 1) + 1) % 1;
    const y = Math.max(0, Math.min(1, (90 - Number(lat)) / 180));
    return { x, y };
  }

  // Canonical 5 Garden HQ countries queried directly from 花园1.json (wb[14], wb[15], wb[783], wb[893])
  const GARDEN_DISTRICTS = [
    {
      flowerId: 'daisy',
      isoCode: 'JPN',
      open: true,
      name: '雏菊',
      countryCn: '日本',
      hqName: '雏菊总部',
      hqCity: '东京',
      home: '雏菊总部(日本)',
      emoji: '🌼',
      ipRegion: '日本·雏菊区',
      ipCities: ['东京', '神奈川', '大阪', '京都', '熊本'],
      camera: { lon: 138.2, lat: 36.2, zoom: 5.2 },
      pins: [
        { label: '雏菊总部 · 东京', lon: 139.69, lat: 35.69, primary: true },
        { label: '乡镇地区 · 神奈川', lon: 139.15, lat: 35.28, primary: false },
        { label: '雏菊分部 · 大阪', lon: 135.50, lat: 34.69, primary: false },
        { label: '雏菊分部 · 熊本', lon: 130.71, lat: 32.80, primary: false }
      ],
      matchRe: /日本|东京|神奈川|箱根|横滨|镰仓|相模|大阪|京都|熊本|雏菊|Japan|Tokyo|Kanagawa|Hakone|Osaka|Kyoto|JPN/i
    },
    {
      flowerId: 'rose',
      isoCode: 'USA',
      open: true,
      name: '玫瑰',
      countryCn: '美国',
      hqName: '玫瑰总部',
      hqCity: '华盛顿',
      home: '玫瑰总部(美国)',
      emoji: '🌹',
      ipRegion: '美国·玫瑰区',
      ipCities: ['纽约', '哈德逊河谷镇区', '华盛顿'],
      camera: { lon: -97.5, lat: 38.8, zoom: 2.9 },
      pins: [
        { label: '玫瑰总部 · 华盛顿', lon: -77.04, lat: 38.90, primary: true },
        { label: '玫瑰分部 · 纽约', lon: -74.01, lat: 40.71, primary: false }
      ],
      matchRe: /美国|华盛顿|纽约|哈德逊河谷|冷泉镇|玫瑰|USA|United States|America|Washington|New York|Hudson/i
    },
    {
      flowerId: 'sunflower',
      isoCode: 'RUS',
      open: false,
      name: '洋甘菊',
      countryCn: '俄罗斯',
      hqName: '洋甘菊总部',
      hqCity: '莫斯科',
      home: '洋甘菊总部(俄罗斯)',
      emoji: '🌻',
      ipRegion: '俄罗斯·洋甘菊区',
      ipCities: ['莫斯科', '圣彼得堡'],
      camera: { lon: 68.0, lat: 60.5, zoom: 2.1 },
      pins: [
        { label: '洋甘菊总部 · 莫斯科', lon: 37.62, lat: 55.76, primary: true },
        { label: '洋甘菊分部 · 圣彼得堡', lon: 30.34, lat: 59.93, primary: false }
      ],
      matchRe: /俄国|俄罗斯|莫斯科|圣彼得堡|洋甘菊|Russia|Moscow|RUS/i
    },
    {
      flowerId: 'iris',
      isoCode: 'FRA',
      open: false,
      name: '鸢尾花',
      countryCn: '法国',
      hqName: '鸢尾花总部',
      hqCity: '巴黎',
      home: '鸢尾花总部(法国)',
      emoji: '⚜️',
      ipRegion: '法国·鸢尾花区',
      ipCities: ['巴黎', '里昂'],
      camera: { lon: 2.4, lat: 46.8, zoom: 5.4 },
      pins: [
        { label: '鸢尾花总部 · 巴黎', lon: 2.35, lat: 48.86, primary: true },
        { label: '鸢尾花分部 · 里昂', lon: 4.83, lat: 45.76, primary: false }
      ],
      matchRe: /法国|巴黎|里昂|鸢尾花|鸢尾|France|Paris|Lyon|FRA/i
    },
    {
      flowerId: 'maple',
      isoCode: 'CAN',
      open: false,
      name: '枫叶',
      countryCn: '加拿大',
      hqName: '枫叶总部',
      hqCity: '渥太华',
      home: '枫叶总部(加拿大)',
      emoji: '🍁',
      ipRegion: '加拿大·枫叶区',
      ipCities: ['渥太华', '多伦多'],
      camera: { lon: -96.0, lat: 56.5, zoom: 2.4 },
      pins: [
        { label: '枫叶总部 · 渥太华', lon: -75.70, lat: 45.42, primary: true },
        { label: '枫叶分部 · 多伦多', lon: -79.38, lat: 43.65, primary: false }
      ],
      matchRe: /加拿大|渥太华|多伦多|温哥华|枫叶|Canada|Ottawa|Toronto|CAN/i
    }
  ];

  const byIso = Object.create(null);
  const byFlower = Object.create(null);
  for (let i = 0; i < GARDEN_DISTRICTS.length; i++) {
    const d = GARDEN_DISTRICTS[i];
    d.worldCenter = lonLatToWorld(d.camera.lon, d.camera.lat);
    d.worldPins = d.pins.map((p) => Object.assign({}, p, lonLatToWorld(p.lon, p.lat)));
    byIso[d.isoCode] = d;
    byFlower[d.flowerId] = d;
  }

  function getByIso(iso) {
    return byIso[String(iso || '').toUpperCase()] || null;
  }

  function getByFlower(flowerId) {
    return byFlower[String(flowerId || '')] || null;
  }

  function isSelectableIso(iso) {
    return Boolean(getByIso(iso));
  }

  function isOpenDistrict(d) {
    if (typeof d === 'string') {
      const resolved = getByFlower(d) || getByIso(d);
      return Boolean(resolved && resolved.open !== false);
    }
    return Boolean(d && d.open !== false);
  }

  function isOpenFlower(flowerId) {
    return isOpenDistrict(getByFlower(flowerId));
  }

  function isOpenIso(iso) {
    return isOpenDistrict(getByIso(iso));
  }

  function detectFromLocation(locText) {
    const raw = String(locText || '').trim();
    if (!raw || raw === '未知') return null;
    for (let i = 0; i < GARDEN_DISTRICTS.length; i++) {
      const d = GARDEN_DISTRICTS[i];
      if (!d.matchRe.test(raw)) continue;
      let city = '';
      for (let c = 0; c < d.ipCities.length; c++) {
        if (raw.indexOf(d.ipCities[c]) >= 0) {
          city = d.ipCities[c];
          break;
        }
      }
      if (!city) city = d.hqCity;
      return {
        district: d,
        city,
        ipLabel: d.ipRegion + '(' + city + ')',
        raw
      };
    }
    return null;
  }

  function buildRegionPayload(district, opts) {
    const d = district || GARDEN_DISTRICTS[0];
    const o = opts || {};
    const city = o.city || d.hqCity;
    return {
      flowerId: d.flowerId,
      isoCode: d.isoCode,
      name: d.name,
      countryCn: d.countryCn,
      hqName: d.hqName,
      home: d.home,
      emoji: d.emoji,
      city,
      ipRegion: d.ipRegion,
      ipCities: d.ipCities.slice(),
      ipLabel: d.ipRegion + '(' + city + ')',
      source: o.source || 'map',
      mvuLocation: o.mvuLocation || ''
    };
  }

  // Known Garden HQ/branch cities + major world cities for exact blue-arrow placement
  const CITY_COORDS = [
    ['东京', 139.69, 35.69, 'JPN'], ['神奈川', 139.15, 35.28, 'JPN'], ['箱根', 139.06, 35.23, 'JPN'],
    ['镰仓', 139.55, 35.32, 'JPN'], ['小田原', 139.15, 35.26, 'JPN'], ['相模', 139.37, 35.57, 'JPN'],
    ['大阪', 135.50, 34.69, 'JPN'], ['京都', 135.77, 35.01, 'JPN'],
    ['熊本', 130.71, 32.80, 'JPN'], ['横滨', 139.64, 35.44, 'JPN'], ['名古屋', 136.91, 35.18, 'JPN'],
    ['札幌', 141.35, 43.06, 'JPN'], ['福冈', 130.40, 33.59, 'JPN'], ['冲绳', 127.68, 26.21, 'JPN'],
    ['仙台', 140.87, 38.27, 'JPN'], ['Tokyo', 139.69, 35.69, 'JPN'], ['Kanagawa', 139.15, 35.28, 'JPN'],
    ['Hakone', 139.06, 35.23, 'JPN'], ['Osaka', 135.50, 34.69, 'JPN'],
    ['Kyoto', 135.77, 35.01, 'JPN'],
    ['华盛顿', -77.04, 38.90, 'USA'], ['纽约', -74.01, 40.71, 'USA'], ['哈德逊河谷', -73.95, 41.42, 'USA'],
    ['冷泉镇', -73.95, 41.42, 'USA'], ['洛杉矶', -118.24, 34.05, 'USA'],
    ['旧金山', -122.42, 37.77, 'USA'], ['芝加哥', -87.63, 41.88, 'USA'], ['西雅图', -122.33, 47.61, 'USA'],
    ['波士顿', -71.06, 42.36, 'USA'], ['迈阿密', -80.19, 25.76, 'USA'], ['Washington', -77.04, 38.90, 'USA'],
    ['New York', -74.01, 40.71, 'USA'],
    ['莫斯科', 37.62, 55.76, 'RUS'], ['圣彼得堡', 30.34, 59.93, 'RUS'], ['海参崴', 131.89, 43.12, 'RUS'],
    ['新西伯利亚', 82.93, 55.01, 'RUS'], ['Moscow', 37.62, 55.76, 'RUS'],
    ['巴黎', 2.35, 48.86, 'FRA'], ['里昂', 4.83, 45.76, 'FRA'], ['马赛', 5.37, 43.30, 'FRA'],
    ['尼斯', 7.26, 43.71, 'FRA'], ['波尔多', -0.58, 44.84, 'FRA'], ['Paris', 2.35, 48.86, 'FRA'],
    ['渥太华', -75.70, 45.42, 'CAN'], ['多伦多', -79.38, 43.65, 'CAN'], ['温哥华', -123.12, 49.28, 'CAN'],
    ['蒙特利尔', -73.57, 45.50, 'CAN'], ['卡尔加里', -114.07, 51.05, 'CAN'], ['Ottawa', -75.70, 45.42, 'CAN'],
    ['北京', 116.40, 39.90, 'CHN'], ['上海', 121.47, 31.23, 'CHN'], ['广州', 113.26, 23.13, 'CHN'],
    ['深圳', 114.06, 22.54, 'CHN'], ['香港', 114.17, 22.32, 'CHN'], ['台北', 121.56, 25.03, 'CHN'],
    ['成都', 104.07, 30.67, 'CHN'], ['伦敦', -0.13, 51.51, 'GBR'], ['柏林', 13.40, 52.52, 'DEU'],
    ['慕尼黑', 11.58, 48.14, 'DEU'], ['罗马', 12.50, 41.90, 'ITA'], ['米兰', 9.19, 45.46, 'ITA'],
    ['马德里', -3.70, 40.42, 'ESP'], ['巴塞罗那', 2.17, 41.39, 'ESP'], ['首尔', 126.98, 37.57, 'KOR'],
    ['釜山', 129.08, 35.18, 'KOR'], ['新加坡', 103.82, 1.35, 'SGP'], ['悉尼', 151.21, -33.87, 'AUS'],
    ['墨尔本', 144.96, -37.81, 'AUS'], ['曼谷', 100.50, 13.76, 'THA'], ['迪拜', 55.27, 25.20, 'ARE'],
    ['开罗', 31.24, 30.04, 'EGY'], ['里约热内卢', -43.17, -22.91, 'BRA'], ['墨西哥城', -99.13, 19.43, 'MEX'],
    ['苏黎世', 8.54, 47.37, 'CHE'], ['阿姆斯特丹', 4.90, 52.37, 'NLD']
  ].sort((a, b) => b[0].length - a[0].length);

  const COUNTRY_FALLBACK = [
    [/中国|华夏|China/i, '中国', 'CHN', 116.40, 39.90],
    [/英国|英格兰|United Kingdom|Britain/i, '英国', 'GBR', -0.13, 51.51],
    [/德国|Germany/i, '德国', 'DEU', 13.40, 52.52],
    [/韩国|南韩|South Korea|Korea/i, '韩国', 'KOR', 126.98, 37.57],
    [/意大利|Italy/i, '意大利', 'ITA', 12.50, 41.90],
    [/西班牙|Spain/i, '西班牙', 'ESP', -3.70, 40.42],
    [/澳大利亚|澳洲|Australia/i, '澳大利亚', 'AUS', 151.21, -33.87],
    [/泰国|Thailand/i, '泰国', 'THA', 100.50, 13.76],
    [/巴西|Brazil/i, '巴西', 'BRA', -47.93, -15.79],
    [/印度|India/i, '印度', 'IND', 77.21, 28.61],
    [/墨西哥|Mexico/i, '墨西哥', 'MEX', -99.13, 19.43],
    [/瑞士|Switzerland/i, '瑞士', 'CHE', 7.45, 46.95],
    [/瑞典|Sweden/i, '瑞典', 'SWE', 18.07, 59.33],
    [/荷兰|Netherlands/i, '荷兰', 'NLD', 4.90, 52.37],
    [/埃及|Egypt/i, '埃及', 'EGY', 31.24, 30.04]
  ];

  function buildShortLocationLabel(raw, city) {
    const parts = String(raw || '').split(/[-·—\/\\]+/).map((x) => x.trim()).filter(Boolean);
    let label = '';
    if (parts.length >= 2) {
      const tail = parts.slice(1, 3).join('·');
      label = tail || parts.slice(-2).join('·');
    } else if (parts.length === 1) {
      label = parts[0];
    } else {
      label = city || '当前位置';
    }
    return label.length > 18 ? (label.slice(0, 17) + '…') : label;
  }

  function resolvePlayerPosition(locText, geo) {
    const raw = String(locText || '').trim();
    if (!raw || raw === '未知') return null;

    // 1. Exact city match
    for (let i = 0; i < CITY_COORDS.length; i++) {
      const entry = CITY_COORDS[i];
      if (raw.toLowerCase().indexOf(entry[0].toLowerCase()) >= 0) {
        const w = lonLatToWorld(entry[1], entry[2]);
        return {
          raw,
          shortLabel: buildShortLocationLabel(raw, entry[0]),
          city: entry[0],
          lon: entry[1],
          lat: entry[2],
          x: w.x,
          y: w.y,
          isoCode: entry[3],
          district: getByIso(entry[3])
        };
      }
    }

    // 2. Canonical Garden district fallback (e.g. 雏菊总部 / 玫瑰分部 / 日本)
    const det = detectFromLocation(raw);
    if (det && det.district) {
      const d = det.district;
      const pin = d.pins[0];
      const w = lonLatToWorld(pin.lon, pin.lat);
      return {
        raw,
        shortLabel: buildShortLocationLabel(raw, d.hqCity),
        city: det.city || d.hqCity,
        lon: pin.lon,
        lat: pin.lat,
        x: w.x,
        y: w.y,
        isoCode: d.isoCode,
        district: d
      };
    }

    // 3. Major non-Garden country fallback
    for (let i = 0; i < COUNTRY_FALLBACK.length; i++) {
      const cf = COUNTRY_FALLBACK[i];
      if (cf[0].test(raw)) {
        const w = lonLatToWorld(cf[3], cf[4]);
        return {
          raw,
          shortLabel: buildShortLocationLabel(raw, cf[1]),
          city: cf[1],
          lon: cf[3],
          lat: cf[4],
          x: w.x,
          y: w.y,
          isoCode: cf[2],
          district: null
        };
      }
    }

    // 4. English country name match against full 253-country dataset
    if (geo && Array.isArray(geo.countries)) {
      const low = raw.toLowerCase();
      for (let i = 0; i < geo.countries.length; i++) {
        const c = geo.countries[i];
        if (c.name && c.name.length >= 4 && low.indexOf(c.name.toLowerCase()) >= 0) {
          const cx = ((c.bounds[0] + c.bounds[2]) * 0.5) / 1024;
          const cy = ((c.bounds[1] + c.bounds[3]) * 0.5) / 512;
          return {
            raw,
            shortLabel: buildShortLocationLabel(raw, c.name),
            city: c.name,
            lon: cx * 360 - 180,
            lat: 90 - cy * 180,
            x: cx,
            y: cy,
            isoCode: c.id,
            district: getByIso(c.id)
          };
        }
      }
    }
    return null;
  }

  window.LPWorldMapDistricts = {
    GARDEN_DISTRICTS,
    lonLatToWorld,
    getByIso,
    getByFlower,
    isSelectableIso,
    isOpenDistrict,
    isOpenFlower,
    isOpenIso,
    detectFromLocation,
    resolvePlayerPosition,
    buildRegionPayload
  };
})();
