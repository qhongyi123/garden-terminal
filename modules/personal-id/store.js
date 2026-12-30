(function () {
  'use strict';

  const STORAGE_KEY = 'garden_terminal_global_profile_card';
  const ORG_AUTHORITY_SYSTEMS = {
    garden: {
      id: 'garden',
      name: '花园',
      tiers: [
        { lv: 0, title: '预备生', badge: '预备学院·未授衔' },
        { lv: 1, title: '新人巡防官', badge: '花之证·种子态' },
        { lv: 2, title: '普通巡防官', badge: '花之证·含苞态' },
        { lv: 3, title: '资深巡防官 / 小队长', badge: '花之证·初绽态' },
        { lv: 4, title: '巡防长官', badge: '花之证·盛放态' },
        { lv: 5, title: '巡防员', badge: '最高指挥序列' },
        { lv: 6, title: '圣母直辖', badge: '跨总部最高权限' }
      ]
    },
    withered: {
      id: 'withered',
      name: '枯萎教会',
      tiers: [
        { lv: 1, title: '外围灰产线人', badge: '灰产外围' },
        { lv: 2, title: '普通信徒', badge: '运作层基底' },
        { lv: 3, title: '渗透骨干', badge: '核心任务层' },
        { lv: 4, title: '执行官', badge: '主教代理人' },
        { lv: 5, title: '教区主教', badge: '辖区全权指挥' },
        { lv: 6, title: '教主', badge: '最高领袖·绝密' }
      ]
    },
    shadow: {
      id: 'shadow',
      name: '影子市场',
      tiers: [
        { lv: 1, title: '底层散客', badge: '黑市散户' },
        { lv: 2, title: '商户 / 影卫 / 维生者', badge: '市场成员' },
        { lv: 3, title: 'VIP / 影卫高层', badge: '核心势力' },
        { lv: 4, title: '元老会成员', badge: '国家级自治' },
        { lv: 5, title: '首席元老 / 十二首席', badge: '全球决策团' },
        { lv: 6, title: '影王 / 第十三人', badge: '至高裁决' }
      ]
    },
    gov: {
      id: 'gov',
      name: '圣女政务部',
      tiers: [
        { lv: 1, title: '基层警员 / 职员', badge: '世俗一线' },
        { lv: 2, title: '政务专员', badge: '行政执行' },
        { lv: 3, title: '科长 / 地区督导', badge: '中层政务' },
        { lv: 4, title: '局级主管 / 财政', badge: '高层枢纽' },
        { lv: 5, title: '政务部长', badge: '世俗最高行政' },
        { lv: 6, title: '圣母特使', badge: '直属圣母系统' }
      ]
    },
    civilian: {
      id: 'civilian',
      name: '民间 / 独立',
      tiers: [
        { lv: 1, title: '普通民众 / 学生', badge: '普通市民' },
        { lv: 2, title: '未备案引欲人 / 独行者', badge: '灰色地带' },
        { lv: 3, title: '合作引欲人', badge: '持有合作令' },
        { lv: 4, title: '特殊合作 / 姐妹会骨干', badge: '特殊备案' },
        { lv: 5, title: '高危通缉 / 独立强者', badge: '重点监控' },
        { lv: 6, title: '传奇特例', badge: '不可控级' }
      ]
    }
  };

  const DESIRE_GRADE_META = {
    C: { epithet: '天使', cap: 128, wings: '二翼' },
    B: { epithet: '权天使', cap: 1024, wings: '四翼' },
    A: { epithet: '座天使', cap: 4096, wings: '六翼' },
    'A+': { epithet: '座天使·巅峰', cap: 4096, wings: '八翼' },
    S: { epithet: '炽天使', cap: 51200, wings: '十翼' }
  };

  let bridgeRef = null;
  let profile = createDefaultProfile();
  let workTimer = null;

  function getDesireGradeMeta(grade, docType, identityStr) {
    const raw = String(grade || '').trim().toUpperCase();
    const isPeakA = /A.*(巅峰|\+)/i.test(raw);
    const key = isPeakA ? 'A+' : ((raw.match(/[SBAC]/) || [])[0] || '');
    const meta = DESIRE_GRADE_META[key] || { epithet: '引欲人', cap: 0, wings: '' };
    const isFallen = /邪恶以太|堕天使/.test(String(docType || '') + ' ' + String(identityStr || ''));
    return { grade: key || raw || '?', epithet: meta.epithet, cap: meta.cap, wings: meta.wings, isFallen };
  }

  function inferOrgAndAuthority(identityStr) {
    const s = String(identityStr || '').trim();
    if (!s) return { orgId: 'garden', lv: 2 };
    if (/枯萎|教主|主教|执行官|信徒/.test(s)) {
      if (/教主/.test(s)) return { orgId: 'withered', lv: 6 };
      if (/主教/.test(s)) return { orgId: 'withered', lv: 5 };
      if (/执行官/.test(s)) return { orgId: 'withered', lv: 4 };
      if (/渗透|骨干|潜伏/.test(s)) return { orgId: 'withered', lv: 3 };
      if (/信徒/.test(s)) return { orgId: 'withered', lv: 2 };
      return { orgId: 'withered', lv: 1 };
    }
    if (/影子市场|影王|十二首席|第十三人|元老|影卫|维生者/.test(s)) {
      if (/影王|第十三人/.test(s)) return { orgId: 'shadow', lv: 6 };
      if (/十二首席|首席元老/.test(s)) return { orgId: 'shadow', lv: 5 };
      if (/元老/.test(s)) return { orgId: 'shadow', lv: 4 };
      if (/VIP|影卫高层/i.test(s)) return { orgId: 'shadow', lv: 3 };
      if (/影卫|商户|维生者/.test(s)) return { orgId: 'shadow', lv: 2 };
      return { orgId: 'shadow', lv: 1 };
    }
    if (/圣女政务部|政务部|政务部长|政务专员|警察|警员/.test(s)) {
      if (/圣母特使|直属特使/.test(s)) return { orgId: 'gov', lv: 6 };
      if (/政务部长/.test(s)) return { orgId: 'gov', lv: 5 };
      if (/局长|主管|财政/.test(s)) return { orgId: 'gov', lv: 4 };
      if (/科长|督导/.test(s)) return { orgId: 'gov', lv: 3 };
      if (/专员|科员/.test(s)) return { orgId: 'gov', lv: 2 };
      return { orgId: 'gov', lv: 1 };
    }
    if (/民间|合作令|堕天使|自由|民众|京都学院|星宫/.test(s) && !/巡防|花园预备/.test(s)) {
      if (/传奇|不可控/.test(s)) return { orgId: 'civilian', lv: 6 };
      if (/通缉|高危/.test(s)) return { orgId: 'civilian', lv: 5 };
      if (/特殊合作令|姐妹会/.test(s)) return { orgId: 'civilian', lv: 4 };
      if (/合作令|合作引欲人/.test(s)) return { orgId: 'civilian', lv: 3 };
      if (/堕天使|民间引欲人|未备案|独行/.test(s)) return { orgId: 'civilian', lv: 2 };
      return { orgId: 'civilian', lv: 1 };
    }
    if (/圣母|最高权限|直辖/.test(s)) return { orgId: 'garden', lv: 6 };
    if (/预备生|预备学院/.test(s)) return { orgId: 'garden', lv: 0 };
    if (/新人|见习|实习|种子态/.test(s)) return { orgId: 'garden', lv: 1 };
    if (/巡防员/.test(s)) return { orgId: 'garden', lv: 5 };
    if (/巡防长官|科长|部长|部门长官|副官|盛放态/.test(s)) return { orgId: 'garden', lv: 4 };
    if (/资深|小队长|队长|初绽态/.test(s)) return { orgId: 'garden', lv: 3 };
    return { orgId: 'garden', lv: 2 };
  }

  function inferAuthorityLevel(identityStr) {
    return inferOrgAndAuthority(identityStr).lv;
  }

  function todayIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function createDefaultProfile() {
    return {
      name: '',
      tag: '0000',
      uid: '1008600001',
      redactedUid: false,
      introduction: '',
      showsBirthday: false,
      awakeningDate: todayIso(),
      birthdayMonth: 1,
      birthdayDay: 1,
      orgId: 'garden',
      permissionLevel: 2,
      authorityOverride: false,
      desireGrade: 'C',
      desirePercent: 40,
      avatarData: '',
      avatarZoom: 1,
      avatarOffsetX: 0,
      avatarOffsetY: 0,
      themeColorHex: '',
      bgData: '',
      bgZoom: 1,
      bgOffsetX: 0,
      bgOffsetY: 0,
      thumbZoom: 1,
      thumbOffsetX: 0,
      thumbOffsetY: 0,
      accumulatedWorkSeconds: 0
    };
  }

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeProfile(raw) {
    const d = createDefaultProfile();
    const p = Object.assign(d, raw && typeof raw === 'object' ? raw : {});
    p.name = String(p.name || '').replace(/[\r\n]/g, '').trim().slice(0, 20);
    p.tag = String(p.tag || '0000').replace(/[#\s\r\n]/g, '').slice(0, 10) || '0000';
    p.uid = String(p.uid || '1008600001').replace(/[\r\n]/g, '').trim().slice(0, 32) || '1008600001';
    p.redactedUid = Boolean(p.redactedUid);
    p.introduction = String(p.introduction || '').slice(0, 150);
    p.showsBirthday = Boolean(p.showsBirthday);
    p.awakeningDate = /^\d{4}-\d{2}-\d{2}$/.test(String(p.awakeningDate || '')) ? String(p.awakeningDate) : todayIso();
    p.birthdayMonth = Math.round(clamp(p.birthdayMonth, 1, 12, 1));
    p.birthdayDay = Math.round(clamp(p.birthdayDay, 1, 31, 1));
    p.orgId = ORG_AUTHORITY_SYSTEMS[p.orgId] ? p.orgId : 'garden';
    const minLv = p.orgId === 'garden' ? 0 : 1;
    const rawLv = Number(p.permissionLevel);
    if (Number.isFinite(rawLv) && rawLv > 6) {
      p.permissionLevel = Math.max(minLv, Math.min(6, Math.ceil(rawLv / 10)));
    } else {
      p.permissionLevel = Math.round(clamp(p.permissionLevel, minLv, 6, 2));
    }
    p.authorityOverride = Boolean(p.authorityOverride);
    p.desireGrade = String(p.desireGrade || 'C').trim().slice(0, 6) || 'C';
    p.desirePercent = Math.round(clamp(p.desirePercent, 0, 100, 40));
    p.avatarZoom = clamp(p.avatarZoom, 1, 20, 1);
    p.avatarOffsetX = clamp(p.avatarOffsetX, -1, 1, 0);
    p.avatarOffsetY = clamp(p.avatarOffsetY, -1, 1, 0);
    p.bgZoom = clamp(p.bgZoom, 1, 20, 1);
    p.bgOffsetX = clamp(p.bgOffsetX, -1, 1, 0);
    p.bgOffsetY = clamp(p.bgOffsetY, -1, 1, 0);
    p.thumbZoom = clamp(p.thumbZoom, 1, 20, 1);
    p.thumbOffsetX = clamp(p.thumbOffsetX, -1, 1, 0);
    p.thumbOffsetY = clamp(p.thumbOffsetY, -1, 1, 0);
    p.themeColorHex = /^#[0-9a-fA-F]{6}$/.test(String(p.themeColorHex || '')) ? String(p.themeColorHex) : '';
    p.accumulatedWorkSeconds = Math.max(0, clamp(p.accumulatedWorkSeconds, 0, 1e9, 0));
    return p;
  }

  function imgTransform(zoom, ox, oy) {
    return 'translate(' + (ox * 45).toFixed(1) + '%,' + (oy * 45).toFixed(1) + '%) scale(' + Number(zoom).toFixed(2) + ')';
  }

  function compressImageFile(file, maxDim) {
    return new Promise((resolve, reject) => {
      if (!file) { reject(new Error('未选择图片')); return; }
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('读取图片失败'));
      fr.onload = () => {
        const src = String(fr.result || '');
        const img = new Image();
        img.onerror = () => resolve(src);
        img.onload = () => {
          const limit = maxDim || 960;
          const scale = Math.min(1, limit / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.84));
          } catch (_) {
            resolve(src);
          }
        };
        img.src = src;
      };
      fr.readAsDataURL(file);
    });
  }

  async function save(patch) {
    profile = normalizeProfile(Object.assign({}, profile, patch || {}));
    if (bridgeRef) {
      try { await bridgeRef.request('storage:set', { key: STORAGE_KEY, value: JSON.stringify(profile) }); } catch (_) {}
    }
    return profile;
  }

  async function init(bridge, snapshot) {
    bridgeRef = bridge;
    try {
      const res = await bridge.request('storage:get', { key: STORAGE_KEY });
      if (res && res.value) profile = normalizeProfile(JSON.parse(res.value));
    } catch (_) {}
    if (!workTimer) {
      workTimer = setInterval(() => {
        if (!document.body.classList.contains('is-closed-preview')) {
          profile.accumulatedWorkSeconds += 30;
          save({});
        }
      }, 30000);
    }
    syncLowerLeftCard(snapshot);
    return profile;
  }

  function syncLowerLeftCard(snapshot) {
    const p = profile;
    const card = document.querySelector('.ef-id-card');
    if (card) {
      if (p.themeColorHex) card.style.setProperty('--id-accent', p.themeColorHex);
      else card.style.removeProperty('--id-accent');
    }
    const bgEl = document.getElementById('ef-id-bg');
    if (bgEl) {
      if (p.bgData) {
        bgEl.innerHTML = '<img alt="">';
        const img = bgEl.firstChild;
        img.src = p.bgData;
        img.style.transform = imgTransform(p.thumbZoom, p.thumbOffsetX, p.thumbOffsetY);
      } else {
        bgEl.innerHTML = '';
      }
    }
    const avEl = document.getElementById('ef-id-avatar');
    if (avEl) {
      const syncedAvatar = (snapshot && snapshot.userAvatarUrl)
        || (window.LPHudAssets && window.LPHudAssets.getSyncedUserAvatarUrl && window.LPHudAssets.getSyncedUserAvatarUrl())
        || '';
      if (p.avatarData) {
        avEl.innerHTML = '<img alt="">';
        const img = avEl.firstChild;
        img.src = p.avatarData;
        img.style.transform = imgTransform(p.avatarZoom, p.avatarOffsetX, p.avatarOffsetY);
      } else if (syncedAvatar) {
        avEl.innerHTML = '<img alt="" style="width:100%;height:100%;object-fit:cover;">';
        avEl.firstChild.src = syncedAvatar;
      } else if (window.LPHudSvg && window.LPHudSvg.ICONS) {
        avEl.innerHTML = window.LPHudSvg.ICONS.emblem;
      }
    }
    const nameEl = document.getElementById('ef-id-name');
    const tagEl = document.getElementById('ef-id-tag');
    const lvEl = document.getElementById('ef-id-lv');
    const authStrong = document.querySelector('.ef-id-auth strong');
    const uidEl = document.getElementById('ef-bridge-lbl');
    const mvu = snapshot && snapshot.mvuStatus && snapshot.mvuStatus.linked ? snapshot.mvuStatus : null;
    const mvuUser = mvu && mvu.user ? mvu.user : null;
    const auto = (!p.authorityOverride && mvuUser && mvuUser.identity)
      ? inferOrgAndAuthority(mvuUser.identity)
      : { orgId: p.orgId, lv: p.permissionLevel };
    const org = ORG_AUTHORITY_SYSTEMS[auto.orgId] || ORG_AUTHORITY_SYSTEMS.garden;
    const tier = org.tiers.find((t) => t.lv === auto.lv) || org.tiers[0];
    const fallbackName = (mvuUser && mvuUser.name) || (snapshot && (snapshot.userName || snapshot.characterName)) || 'Garden Operator';
    if (nameEl) nameEl.textContent = (mvuUser && mvuUser.name) ? mvuUser.name : (p.name || fallbackName);
    if (tagEl) tagEl.textContent = '#' + p.tag;
    if (lvEl) lvEl.textContent = auto.lv === 0 ? '预备' : ('Lv.' + auto.lv);
    if (authStrong) {
      if (mvuUser && mvuUser.doc && mvuUser.doc.status && mvuUser.doc.level) {
        const gm = getDesireGradeMeta(mvuUser.doc.level, mvuUser.doc.type, mvuUser.identity);
        authStrong.textContent = gm.grade + '·' + gm.epithet;
      } else {
        authStrong.textContent = tier.title.slice(0, 5);
      }
    }
    if (uidEl) uidEl.textContent = p.redactedUid ? '[ REDACTED ]' : p.uid;
  }

  window.LPProfileStore = {
    ORG_AUTHORITY_SYSTEMS,
    DESIRE_GRADE_META,
    getDesireGradeMeta,
    inferOrgAndAuthority,
    inferAuthorityLevel,
    getProfile: () => profile,
    init,
    save,
    compressImageFile,
    imgTransform,
    syncLowerLeftCard
  };
})();
