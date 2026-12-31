(function () {
  'use strict';

  const D = () => window.LPPollenDateData;
  const P = () => window.LPPollenDatePrompts;
  const V = () => window.LPPollenDateViews;
  const BUSY_CHARGEN_MSG = '已有人物正在生成中，请等待人物生成完毕后再点击按钮';

  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' }
  ];

  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null;
  let swipeTimer = null, replyTimer = null, inviteTimer = null;
  let state = null;
  let swipeDrag = null;

  const ui = {
    tab: 'pollination',
    sub: 'recommend',
    flt: 'all',
    paceFlt: 'all',
    venueFlt: 'all',
    bodyPartsFlt: null,
    filterOpen: false,
    genCfgOpen: false,
    refreshing: false,
    refreshMode: '',
    charGenId: null,
    busyModalText: '',
    deckFlipped: false,
    tickerIdx: 0,
    signalOpen: false,
    signalDraft: { intent: '', venue: '', text: '' },
    meTab: 'shortlist',
    editProfile: false,
    chatId: null,
    detailId: null,
    shortlistOpen: false,
    inviteForId: null,
    tavernPreview: '',
    invite: { level1: '', level2: '', level3: '', dateStr: '', timeStr: '', minDateStr: '', minTimeStr: '', minDisplay: '', minUtcMs: 0, note: '', timeTouched: false }
  };

  const orient = () => (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  const syncOrient = () => { const w = portalEl && portalEl.querySelector('.pd-win'); if (w) w.setAttribute('data-orientation', orient()); };
  const setFocus = (on) => { const s = typeof document !== 'undefined' && document.getElementById('ef-stage'); if (s && s.classList) s.classList.toggle('is-app-focus', Boolean(on)); };
  const toast = (msg) => { if (hudCtxRef && hudCtxRef.showToast) hudCtxRef.showToast(msg); };
  const currentRegion = () => (hudCtxRef?.globals?.get('worldRegion')?.flowerId) || (state && state.profile.region) || '雏菊区';
  const save = () => D().saveState(hudCtxRef, state);

  function resolveTavernRealName() {
    const snap = hudCtxRef && hudCtxRef.snapshot;
    const candidates = [
      snap && snap.userName,
      snap && snap.persona && snap.persona.name,
      snap && snap.mvuStatus && snap.mvuStatus.user && snap.mvuStatus.user.name,
      state && state.profile && state.profile.name
    ];
    for (const raw of candidates) {
      const s = String(raw || '').trim();
      if (s && s !== '未知') return s;
    }
    return '巡防官';
  }

  function getCurrentWorldDateInfo(overrideDateStr) {
    const raw = overrideDateStr !== undefined
      ? String(overrideDateStr || '').trim()
      : String((hudCtxRef && hudCtxRef.snapshot && hudCtxRef.snapshot.mvuStatus && hudCtxRef.snapshot.mvuStatus.world && hudCtxRef.snapshot.mvuStatus.world.date) || '').trim();
    return D().parseWorldDateTime(raw) || D().parseWorldDateTime('2115/04/12 20:00');
  }

  function createInviteDraft(overrideDateStr) {
    const now = getCurrentWorldDateInfo(overrideDateStr);
    return {
      level1: '',
      level2: '',
      level3: '',
      dateStr: now.dateStr,
      timeStr: now.timeStr,
      minDateStr: now.dateStr,
      minTimeStr: now.timeStr,
      minDisplay: now.display,
      minUtcMs: now.utcMs,
      note: '',
      timeTouched: false
    };
  }

  function clampInviteDateTime(dateStr, timeStr, notify) {
    const parsed = D().formatDateTimeParts(dateStr, timeStr);
    const minMs = Number(ui.invite.minUtcMs) || 0;
    if (!parsed || parsed.utcMs < minMs) {
      ui.invite.dateStr = ui.invite.minDateStr;
      ui.invite.timeStr = ui.invite.minTimeStr;
      if (notify) toast('约见时间不能早于当前时间（' + ui.invite.minDisplay + '）');
      return false;
    }
    ui.invite.dateStr = parsed.dateStr;
    ui.invite.timeStr = parsed.timeStr;
    ui.invite.timeTouched = true;
    return true;
  }

  async function finalizeAcceptedInvite(ch, partner, iv, dateId, venue, resolvedTime, noteText, replyText) {
    iv.status = '已确认赴约';
    state.dates.unshift({ id: dateId, personId: ch.id, venue, time: resolvedTime, note: noteText, status: '已确认赴约', eventSynced: true });
    const partnerName = D().displayName(partner, ch);
    const evRes = await hudCtxRef?.bridge?.request?.('mvu:upsertPhoneEvent', {
      id: dateId,
      类型: '花粉约见',
      来源: '花粉',
      触发时机: resolvedTime,
      地点: venue,
      对象: partnerName,
      摘要: noteText ? ('附带私信：' + noteText) : '花粉约见',
      状态: '待触发'
    }).catch(() => null);
    if (evRes && evRes.mvuStatus && hudCtxRef?.snapshot) hudCtxRef.snapshot.mvuStatus = evRes.mvuStatus;
    ch.messages.push({ id: 'mivok-' + Date.now().toString(36), from: 'them', text: replyText || ('好呀！我已确认赴约「' + venue + '」，到时候见~') });
    await save();
    toast('对方已同意约见并同步至终端变量！');
    paint();
  }

  async function sendInviteRequest(ch, partner, iv, dateId, venue, resolvedTime, noteText, historySnapshot) {
    const canApi = Boolean(
      hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function' &&
      P() && typeof P().buildInviteReplyPrompt === 'function'
    );
    if (canApi && partner) {
      try {
        const reg = currentRegion();
        const regMeta = P().resolveRegionMeta(partner.region || reg);
        let ctx = null;
        try {
          ctx = await hudCtxRef.bridge.request('host:getForumContext', { mode: 'pollen-chat', regionKey: regMeta.key });
        } catch (_) {}
        const req = P().buildInviteReplyPrompt({
          partner,
          chat: Object.assign({}, ch, { messages: historySnapshot }),
          myProfile: state.profile,
          userName: resolveTavernRealName(),
          region: reg,
          regionKey: regMeta.key,
          invite: { venue, time: resolvedTime, note: noteText },
          worldBook: (ctx && ctx.worldBook) || '',
          pollenGuide: (ctx && ctx.pollenGuide) || ''
        });
        const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const parsed = P().parseInviteReply(res && res.text);
        if (parsed && parsed.reply && state) {
          if (parsed.accepted) {
            await finalizeAcceptedInvite(ch, partner, iv, dateId, venue, resolvedTime, noteText, parsed.reply);
          } else {
            iv.status = '暂未答应';
            ch.messages.push({ id: 'mivno-' + Date.now().toString(36), from: 'them', text: parsed.reply });
            await save();
            toast('对方回复了你的约见邀请');
            paint();
          }
          return;
        }
      } catch (_) {
        // 回退到本地兜底回应
      }
    }
    if (inviteTimer) clearTimeout(inviteTimer);
    inviteTimer = setTimeout(async () => {
      inviteTimer = null;
      if (!state) return;
      await finalizeAcceptedInvite(ch, partner, iv, dateId, venue, resolvedTime, noteText, '好呀！我已确认赴约「' + venue + '」，到时候见~');
    }, 450);
  }

  function clearAsyncTimers() {
    if (swipeTimer) { clearTimeout(swipeTimer); swipeTimer = null; }
    if (replyTimer) { clearTimeout(replyTimer); replyTimer = null; }
    if (inviteTimer) { clearTimeout(inviteTimer); inviteTimer = null; }
  }

  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    clearAsyncTimers();
    swipeDrag = null;
    ui.charGenId = null;
    ui.busyModalText = '';
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
    }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }

  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering');
      portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
        else teardown();
      }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) {
      hudCtxRef.openSection('home');
    }
  }

  function paint() {
    if (!portalEl || !state) return;
    const win = portalEl.querySelector('.pd-win');
    if (!win) return;
    const stageEl = win.querySelector('.pd-stage');
    const prevScroll = stageEl ? stageEl.scrollTop : 0;
    const region = currentRegion();
    const esc = D().esc, ico = D().ico;
    const realName = resolveTavernRealName();
    if (state.profile) state.profile.name = realName;
    const unreadSum = state.chats.reduce((s, c) => s + (c.unread || 0), 0);
    const navs = [
      ['pollination', 'pollen', '传粉', 0],
      ['shortlist', 'heart', '备选栏', state.shortlistIds.length],
      ['chat', 'chat', '私聊', unreadSum],
      ['settings', 'gear', '设置', 0]
    ];
    let bodyHtml = '';
    if (ui.tab === 'pollination') bodyHtml = V().renderPollination(state, ui, region);
    else if (ui.tab === 'shortlist') bodyHtml = V().renderShortlist(state, ui);
    else if (ui.tab === 'chat') bodyHtml = V().renderChat(state, ui);
    else bodyHtml = V().renderSettings(state, ui, region, realName);

    const isDeck = ui.tab === 'pollination' && ui.sub === 'encounter';
    win.innerHTML =
      '<header class="pd-hdr">' +
        '<div class="pd-brand"><span class="pd-logo-box">' + ico('pollen') + '</span><span>花粉</span><span class="pd-region-pill">' + esc(region) + '</span></div>' +
        '<div class="pd-hdr-acts">' +
          '<button type="button" class="pd-back" id="pd-back">' + ico('back') + '<span>返回</span></button>' +
        '</div>' +
      '</header>' +
      '<div class="pd-shell-body">' +
        '<nav class="pd-rail" aria-label="花粉主导航">' +
          navs.map(([id, ic, lbl, cnt]) => '<button type="button" class="pd-rail-btn' + ((ui.tab === id || (id === 'settings' && ui.tab === 'profile')) ? ' is-on' : '') + '" data-pd="tab:' + id + '">' + ico(ic) + '<span>' + lbl + '</span>' + (cnt ? '<span class="pd-rail-badge">' + cnt + '</span>' : '') + '</button>').join('') +
        '</nav>' +
        '<main class="pd-stage' + (isDeck ? ' is-deck-stage' : '') + '">' + bodyHtml + '</main>' +
      '</div>' +
      V().renderOverlay(state, ui);

    const nextStage = win.querySelector('.pd-stage');
    if (nextStage && prevScroll && !isDeck) nextStage.scrollTop = prevScroll;
    if (ui.tab === 'chat') { const box = win.querySelector('#pd-chat-msgs'); if (box) box.scrollTop = box.scrollHeight; }
    const backBtn = win.querySelector('#pd-back');
    if (backBtn) backBtn.onclick = closeBack;
  }

  function ensureFriendChat(personId, greetingText) {
    let ch = state.chats.find((c) => c.id === personId);
    const person = state.profiles.find((p) => p.id === personId);
    if (!ch && person) {
      ch = {
        id: person.id,
        revealed: !state.settings.anonDefault || Boolean(person.revealed),
        unread: 0,
        messages: greetingText ? [{ id: 'm-' + Date.now().toString(36), from: 'them', text: greetingText }] : []
      };
      state.chats.unshift(ch);
    }
    return ch;
  }

  function commitSwipe(dir) {
    if (!state || !state.deckIds.length || swipeTimer) return;
    const topCard = portalEl && portalEl.querySelector('.pd-swipe-card.is-top');
    const apply = async () => {
      const id = state.deckIds.shift();
      if (!id) return;
      const person = state.profiles.find((p) => p.id === id);
      if (dir === 'left') {
        if (!state.shortlistIds.includes(id)) state.shortlistIds.unshift(id);
        state.passedIds = state.passedIds.filter((x) => x !== id);
        let autoFriended = false;
        let autoFriendBlocked = false;
        if (state.settings.leftSwipeAutoFriend) {
          if (ui.charGenId && ui.charGenId !== id) {
            autoFriendBlocked = true;
          } else {
            ensureFriendChat(id);
            autoFriended = true;
          }
        }
        const label = person ? (person.revealed ? person.realName : person.alias) : '对象';
        if (autoFriendBlocked) {
          toast('左滑心动！已将 ' + label + ' 放入备选栏（当前有其他人物正在生成中，暂未自动加私聊）');
        } else {
          toast('左滑心动！已将 ' + label + ' 放入备选栏' + (autoFriended ? '并加好友' : ''));
        }
      } else {
        if (!state.passedIds.includes(id)) state.passedIds.push(id);
        toast('已右滑划走');
      }
      await save();
      ui.deckFlipped = false;
      paint();
    };
    if (topCard) {
      topCard.classList.remove('is-dragging');
      topCard.classList.add(dir === 'left' ? 'is-fly-left' : 'is-fly-right');
      swipeTimer = setTimeout(() => { swipeTimer = null; apply(); }, 200);
    } else {
      apply();
    }
  }

  let refreshingProfiles = false;

  function getActiveBodyParts() {
    const avail = D().getAvailableBodyParts ? D().getAvailableBodyParts(state && state.settings) : ['小穴', '菊穴', '阴茎', '乳房'];
    if (ui.bodyPartsFlt === null) return avail.slice();
    return ui.bodyPartsFlt.filter((p) => avail.includes(p));
  }

  function resolveGenerateCount() {
    const raw = state && state.settings ? state.settings.generateCount : 'auto';
    if (raw === 'auto' || raw == null || raw === '') return Math.floor(Math.random() * 3) + 6;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.max(1, Math.min(12, Math.round(n))) : (Math.floor(Math.random() * 3) + 6);
  }

  function resolveBlindBoxCount() {
    return Math.floor(Math.random() * 5) + 6;
  }

  function ingestGeneratedProfiles(rawList, regMeta, prefix) {
    const ts = Date.now().toString(36);
    const addedIds = [];
    const tones = ['rose', 'mint', 'plum', 'gold', 'night'];
    rawList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = (prefix || 'ai') + '-' + ts + '-' + idx;
      const nick = String(item.nickname || item.alias || ('花瓣 #' + (10 + idx))).trim();
      const sexType = (item.sexType === '伊菈' || item.constitution === '伊菈') ? '伊菈' : '伊芙';
      const bodyPhotos = Array.isArray(item.bodyPhotos)
        ? item.bodyPhotos.filter((b) => b && (b.part || b.description)).map((b) => ({
            part: String(b.part || '私密部位').trim(),
            description: String(b.description || b.desc || '').trim()
          }))
        : [];
      const tags = Array.isArray(item.tags) ? item.tags.map(String).filter(Boolean).slice(0, 4) : [];
      const reqText = String(item.personalRequest || item.quote || '').trim();
      const prof = {
        id,
        alias: nick,
        nickname: nick,
        realName: String(item.realName || nick),
        constitution: sexType,
        sexType,
        region: regMeta.name,
        tone: tones[idx % tones.length],
        appearance: String(item.appearance || '').trim(),
        bodyPhotos,
        pace: tags.find((t) => (D().PACE_FILTERS || []).includes(t)) || '',
        venueKey: tags.find((t) => (D().VENUE_FILTERS || []).includes(t)) || '',
        tags,
        personalRequest: reqText,
        quote: reqText,
        revealed: false
      };
      state.profiles.unshift(prof);
      addedIds.push(id);
    });
    return addedIds;
  }

  async function refreshRecommend() {
    if (ui.refreshing || refreshingProfiles) return;
    const reg = currentRegion();
    const canApi = Boolean(hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function' && P() && typeof P().buildGenerateProfilesPrompt === 'function');
    if (canApi) {
      refreshingProfiles = true;
      ui.refreshing = true;
      ui.refreshMode = 'recommend';
      paint();
      const genCount = resolveGenerateCount();
      toast('正在为你匹配 ' + genCount + ' 位新的花园推荐...');
      try {
        const regMeta = P().resolveRegionMeta(reg);
        let ctx = null;
        try {
          ctx = await hudCtxRef.bridge.request('host:getForumContext', { mode: 'pollen-profile', regionKey: regMeta.key });
        } catch (_) {}
        const req = P().buildGenerateProfilesPrompt({
          region: reg,
          regionKey: regMeta.key,
          blindBox: false,
          count: genCount,
          sexFlt: ui.flt,
          paceFlt: ui.paceFlt,
          venueFlt: ui.venueFlt,
          customPreference: state.settings.customPreference || '',
          selectedBodyParts: getActiveBodyParts(),
          settings: state.settings,
          existingNames: state.profiles.map((x) => x.realName || x.alias),
          worldBook: (ctx && ctx.worldBook) || '',
          pollenGuide: (ctx && ctx.pollenGuide) || ''
        });
        const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const parsed = P().parseJsonSafe(res && res.text);
        const rawList = Array.isArray(parsed && parsed.profiles) ? parsed.profiles : (Array.isArray(parsed) ? parsed : []);
        if (rawList.length) {
          const addedIds = ingestGeneratedProfiles(rawList, regMeta, 'ai-rec');
          if (addedIds.length) {
            const deckSet = new Set(state.deckIds);
            state.recommendIds = addedIds.filter((x) => !deckSet.has(x));
            await save();
            toast('已为你生成 ' + state.recommendIds.length + ' 位新的传粉大厅推荐');
            paint();
            return;
          }
        }
      } catch (_) {
        // 回退到本地洗牌
      } finally {
        refreshingProfiles = false;
        ui.refreshing = false;
        ui.refreshMode = '';
        paint();
      }
    }
    const deckSet = new Set(state.deckIds);
    const list = state.profiles.filter((p) => !deckSet.has(p.id));
    list.sort((a, b) => {
      if (state.settings.sameRegionFirst) {
        const ra = a.region === reg ? 1 : 0, rb = b.region === reg ? 1 : 0;
        if (ra !== rb) return rb - ra;
      }
      return Math.random() - 0.5;
    });
    const fallbackCnt = resolveGenerateCount();
    state.recommendIds = list.slice(0, Math.min(list.length, fallbackCnt)).map((p) => p.id);
    save();
    toast('已为你换一批新的花园推荐');
    paint();
  }

  async function refreshDeck(opts) {
    const append = Boolean(opts && opts.append);
    if (ui.refreshing || refreshingProfiles) return;
    const reg = currentRegion();
    const genCount = resolveBlindBoxCount();
    const canApi = Boolean(hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function' && P() && typeof P().buildGenerateProfilesPrompt === 'function');
    if (canApi) {
      refreshingProfiles = true;
      ui.refreshing = true;
      ui.refreshMode = append ? 'deck-append' : 'deck-refresh';
      paint();
      toast(append ? ('正在为盲盒末尾追加 ' + genCount + ' 张随机卡片...') : ('正在为你随机生成 ' + genCount + ' 张盲盒卡片...'));
      try {
        const regMeta = P().resolveRegionMeta(reg);
        let ctx = null;
        try {
          ctx = await hudCtxRef.bridge.request('host:getForumContext', { mode: 'pollen-profile', regionKey: regMeta.key });
        } catch (_) {}
        const req = P().buildGenerateProfilesPrompt({
          region: reg,
          regionKey: regMeta.key,
          blindBox: true,
          count: genCount,
          settings: state.settings,
          existingNames: state.profiles.map((x) => x.realName || x.alias),
          worldBook: (ctx && ctx.worldBook) || '',
          pollenGuide: (ctx && ctx.pollenGuide) || ''
        });
        const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const parsed = P().parseJsonSafe(res && res.text);
        const rawList = Array.isArray(parsed && parsed.profiles) ? parsed.profiles : (Array.isArray(parsed) ? parsed : []);
        if (rawList.length) {
          const addedIds = ingestGeneratedProfiles(rawList, regMeta, 'ai-box');
          const recSet = new Set(state.recommendIds);
          const cleanAdded = addedIds.filter((x) => !recSet.has(x));
          if (cleanAdded.length) {
            if (append) {
              const existSet = new Set(state.deckIds);
              state.deckIds = state.deckIds.concat(cleanAdded.filter((x) => !existSet.has(x)));
              toast('已在盲盒末尾追加 ' + cleanAdded.length + ' 张新卡片');
            } else {
              state.deckIds = cleanAdded;
              ui.deckFlipped = false;
              toast('已为你生成 ' + cleanAdded.length + ' 张全新盲盒卡片');
            }
            await save();
            paint();
            return;
          }
        }
      } catch (_) {
        // 回退到本地洗牌
      } finally {
        refreshingProfiles = false;
        ui.refreshing = false;
        ui.refreshMode = '';
        paint();
      }
    }
    const recSet = new Set(state.recommendIds);
    const existSet = new Set(append ? state.deckIds : []);
    const pool = state.profiles.filter((p) => !recSet.has(p.id) && !existSet.has(p.id)).sort(() => Math.random() - 0.5);
    const picked = pool.slice(0, Math.min(pool.length, genCount)).map((p) => p.id);
    if (append) {
      state.deckIds = state.deckIds.concat(picked);
      toast(picked.length ? ('已在盲盒末尾追加 ' + picked.length + ' 张卡片') : '当前没有更多不与大厅重复的本地卡片，请接入 API 生成');
    } else {
      state.deckIds = picked;
      ui.deckFlipped = false;
      toast(picked.length ? ('已为你换一批 ' + picked.length + ' 张盲盒卡片') : '当前没有不与大厅重复的本地卡片，请接入 API 生成');
    }
    save();
    paint();
  }

  async function sendChatText(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const ch = state.chats.find((c) => c.id === ui.chatId) || state.chats[0];
    if (!ch) return;
    ch.messages.push({ id: 'm-' + Date.now().toString(36), from: 'me', text: clean });
    await save();
    paint();
    const partner = state.profiles.find((p) => p.id === ch.id);
    const canApi = Boolean(hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function' && P() && typeof P().buildChatReplyPrompt === 'function');
    if (canApi && partner) {
      try {
        const reg = currentRegion();
        const regMeta = P().resolveRegionMeta(partner.region || reg);
        let ctx = null;
        try {
          ctx = await hudCtxRef.bridge.request('host:getForumContext', { mode: 'pollen-chat', regionKey: regMeta.key });
        } catch (_) {}
        const req = P().buildChatReplyPrompt({
          partner,
          chat: ch,
          myProfile: state.profile,
          userName: resolveTavernRealName(),
          region: reg,
          regionKey: regMeta.key,
          userText: clean,
          worldBook: (ctx && ctx.worldBook) || '',
          pollenGuide: (ctx && ctx.pollenGuide) || ''
        });
        const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
        const replyText = P().parseChatReply(res && res.text);
        if (replyText && state) {
          ch.messages.push({ id: 'mr-' + Date.now().toString(36), from: 'them', text: replyText });
          await save();
          ui.deckFlipped = false;
          paint();
          return;
        }
      } catch (_) {
        // 回退到本地模拟回复
      }
    }
    if (replyTimer) clearTimeout(replyTimer);
    replyTimer = setTimeout(async () => {
      replyTimer = null;
      if (!state) return;
      ch.messages.push({ id: 'mr-' + Date.now().toString(36), from: 'them', text: D().generateReply(partner, clean, ch) });
      await save();
      ui.deckFlipped = false;
      paint();
    }, 450);
  }

  async function requestCharacterCreation(personId, opts) {
    const force = Boolean(opts && opts.force);
    if (!state || !personId || ui.charGenId) return;
    const person = state.profiles.find((p) => p.id === personId);
    if (!person || (person.characterProfile && !force)) return;
    const canApi = Boolean(
      hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function' &&
      P() && typeof P().buildCharacterCreationPrompt === 'function'
    );
    if (!canApi) {
      person.charGenStatus = 'error';
      await save();
      toast('当前无法连接 API，暂未生成独立人物档案');
      paint();
      return;
    }
    ui.charGenId = personId;
    person.charGenStatus = 'loading';
    paint();
    try {
      const reg = currentRegion();
      const regMeta = P().resolveRegionMeta(person.region || reg);
      let ctx = null;
      try {
        ctx = await hudCtxRef.bridge.request('host:getForumContext', {
          mode: 'pollen-character-create',
          regionKey: regMeta.key
        });
      } catch (_) {}
      const req = P().buildCharacterCreationPrompt({
        partner: person,
        region: reg,
        regionKey: regMeta.key,
        sourceApp: 'pollen',
        worldBook: (ctx && ctx.worldBook) || '',
        characterCreationGuide: (ctx && ctx.characterCreationGuide) || ''
      });
      const res = await hudCtxRef.bridge.request('api:call', { messages: req.messages, options: req.apiOptions });
      const parsed = P().parseCharacterCreationResult(res && res.text, person);
      if (parsed && parsed.archiveText && state) {
        person.characterProfile = parsed.archiveText;
        person.characterMeta = parsed.summary || {};
        person.charGenStatus = 'ready';
        person.charGenUpdatedAt = Date.now();
        if (parsed.summary && parsed.summary.identity && !person.role) {
          person.role = String(parsed.summary.identity).trim();
        }
        await save();
        const archiveKey = String(
          (parsed.summary && parsed.summary.realName) || person.realName || person.nickname || person.alias || person.id
        ).trim();
        const mvuRes = await hudCtxRef.bridge.request('mvu:upsertCharacterArchive', {
          key: archiveKey,
          archiveText: parsed.archiveText
        }).catch(() => null);
        if (mvuRes && mvuRes.mvuStatus && hudCtxRef?.snapshot) {
          hudCtxRef.snapshot.mvuStatus = mvuRes.mvuStatus;
        }
        const ch = state.chats.find((c) => c.id === personId);
        toast('已生成 ' + D().displayName(person, ch) + (mvuRes && mvuRes.ok ? ' 的独立人物档案并写入变量' : ' 的独立人物档案'));
      } else if (state) {
        person.charGenStatus = 'error';
        await save();
        toast('人物档案生成失败，可在私聊页点击重试');
      }
    } catch (_) {
      if (state) {
        person.charGenStatus = 'error';
        await save();
        toast('人物档案生成失败，可在私聊页点击重试');
      }
    } finally {
      ui.charGenId = null;
      paint();
    }
  }

  function maybeTriggerActiveChatCharGen(targetId) {
    if (!state || ui.charGenId) return;
    const id = targetId || ui.chatId || (state.chats[0] && state.chats[0].id);
    if (!id) return;
    const person = state.profiles.find((p) => p.id === id);
    if (person && !person.characterProfile && person.charGenStatus !== 'error') {
      requestCharacterCreation(id);
    }
  }

  async function onWinClick(ev) {
    const node = ev.target.closest('[data-pd]');
    if (!node || !state) return;
    const act = node.getAttribute('data-pd');
    if (act === 'noop') return;
    const [cmd, a, b] = act.split(':');

    if (cmd === 'tab') {
      ui.tab = a; ui.detailId = null; ui.shortlistOpen = false; ui.inviteForId = null; ui.signalOpen = false; ui.tavernPreview = '';
      paint();
      if (a === 'chat') maybeTriggerActiveChatCharGen();
      return;
    }
    if (cmd === 'sub') { ui.sub = a; ui.deckFlipped = false; paint(); return; }
    if (cmd === 'filter' && a === 'toggle') { ui.filterOpen = !ui.filterOpen; if (ui.filterOpen) ui.genCfgOpen = false; paint(); return; }
    if (cmd === 'gencfg') {
      if (a === 'toggle') { ui.genCfgOpen = !ui.genCfgOpen; if (ui.genCfgOpen) ui.filterOpen = false; paint(); return; }
      if (a === 'auto') { state.settings.generateCount = 'auto'; await save(); toast('已设为默认随机生成 6~8 个档案'); paint(); return; }
      if (a === 'set') {
        const n = Math.max(1, Math.min(12, Number(b) || 6));
        state.settings.generateCount = n;
        await save(); toast('已设为每次生成 ' + n + ' 个档案'); paint(); return;
      }
      if (a === 'step') {
        const cur = (state.settings.generateCount === 'auto' || !Number.isFinite(Number(state.settings.generateCount))) ? 6 : Number(state.settings.generateCount);
        const next = Math.max(1, Math.min(12, cur + (b === 'inc' ? 1 : -1)));
        state.settings.generateCount = next;
        await save(); paint(); return;
      }
    }
    if (cmd === 'bpart') {
      const avail = D().getAvailableBodyParts ? D().getAvailableBodyParts(state.settings) : ['小穴', '菊穴', '阴茎', '乳房'];
      if (a === 'all') { ui.bodyPartsFlt = null; paint(); return; }
      if (a === 'tog' && b) {
        const cur = ui.bodyPartsFlt === null ? avail.slice() : ui.bodyPartsFlt.filter((p) => avail.includes(p));
        const idx = cur.indexOf(b);
        if (idx >= 0) cur.splice(idx, 1);
        else if (avail.includes(b)) cur.push(b);
        ui.bodyPartsFlt = (cur.length === avail.length && avail.every((p) => cur.includes(p))) ? null : cur;
        paint(); return;
      }
    }
    if (cmd === 'flt') { ui.flt = a; paint(); return; }
    if (cmd === 'pace') { ui.paceFlt = (ui.paceFlt === a) ? 'all' : a; paint(); return; }
    if (cmd === 'venue') { ui.venueFlt = (ui.venueFlt === a) ? 'all' : a; paint(); return; }
    if (cmd === 'deck') {
      if (a === 'flip') { ui.deckFlipped = !ui.deckFlipped; paint(); return; }
      if (a === 'refresh') { refreshDeck({ append: false }); return; }
      if (a === 'append') { refreshDeck({ append: true }); return; }
    }
    if (cmd === 'ticker' && a === 'next') {
      const len = (D().LIVE_SIGNALS || []).length || 1;
      ui.tickerIdx = ((ui.tickerIdx || 0) + 1) % len;
      paint(); return;
    }
    if (cmd === 'signal') {
      if (a === 'open') {
        ui.signalOpen = true;
        ui.signalDraft = {
          intent: state.mySignal?.intent || D().INTENT_PRESETS[0],
          venue: state.mySignal?.venue || D().VENUE_FILTERS[0],
          text: state.mySignal?.text || ''
        };
        paint(); return;
      }
      if (a === 'intent') { ui.signalDraft.intent = D().INTENT_PRESETS[Number(b)] || D().INTENT_PRESETS[0]; paint(); return; }
      if (a === 'venue') { ui.signalDraft.venue = D().VENUE_FILTERS[Number(b)] || D().VENUE_FILTERS[0]; paint(); return; }
      if (a === 'clear') {
        state.mySignal = null;
        hudCtxRef?.bridge?.request?.('mvu:updatePhoneState', { 花粉邀约信号: '无' }).catch(() => {});
        await save(); toast('已撤回你的今晚邀约信号'); paint(); return;
      }
      if (a === 'send') {
        const txt = String(ui.signalDraft.text || '').trim() || '今晚有空，欢迎同频姐妹直接私聊暗号~';
        state.mySignal = { intent: ui.signalDraft.intent || D().INTENT_PRESETS[0], venue: ui.signalDraft.venue || D().VENUE_FILTERS[0], text: txt };
        hudCtxRef?.bridge?.request?.('mvu:updatePhoneState', {
          花粉邀约信号: state.mySignal.intent + ' · ' + state.mySignal.venue + '（' + txt.slice(0, 60) + '）'
        }).catch(() => {});
        ui.signalOpen = false;
        const matcher = state.profiles.find((p) => p.venueKey === state.mySignal.venue) || state.profiles.find((p) => p.freeTonight) || state.profiles[0];
        if (matcher) {
          const ch = ensureFriendChat(matcher.id, '刚在「此刻大厅」刷到你的匿名信号啦！我也正好想去「' + state.mySignal.venue + '」，要不要现在定个房？');
          ch.unread = (ch.unread || 0) + 1;
        }
        await save();
        toast('今晚邀约信号已置顶！收到 1 位同频巡防官主动打招呼');
        paint(); return;
      }
    }
    if (cmd === 'refresh') { refreshRecommend(); return; }
    if (cmd === 'modal' && a === 'close') {
      if (ui.busyModalText) { ui.busyModalText = ''; paint(); return; }
      ui.detailId = null; ui.shortlistOpen = false; ui.inviteForId = null; ui.signalOpen = false; ui.tavernPreview = ''; paint(); return;
    }
    if (cmd === 'detail' && a === 'open') { ui.detailId = b; ui.shortlistOpen = false; paint(); return; }
    if (cmd === 'swipe') {
      if (a === 'left') return commitSwipe('left');
      if (a === 'right') return commitSwipe('right');
      if (a === 'undo') {
        const last = state.passedIds.pop() || state.shortlistIds.shift();
        if (!last) return toast('没有可撤回的上一张卡片');
        state.deckIds.unshift(last); await save(); toast('已撤回上一张卡片'); paint(); return;
      }
      if (a === 'reset') {
        const recSet = new Set(state.recommendIds);
        state.deckIds = state.profiles.filter((p) => !recSet.has(p.id)).map((p) => p.id).sort(() => Math.random() - 0.5);
        await save(); toast('偶遇卡片堆已重新洗牌'); paint(); return;
      }
    }
    if (cmd === 'shortlist') {
      if (a === 'open') { ui.tab = 'shortlist'; ui.shortlistOpen = false; ui.detailId = null; paint(); return; }
      if (a === 'add' && b) { if (!state.shortlistIds.includes(b)) state.shortlistIds.unshift(b); await save(); toast('已收入备选栏'); paint(); return; }
      if (a === 'rm' && b) { state.shortlistIds = state.shortlistIds.filter((x) => x !== b); await save(); toast('已从备选栏移出'); paint(); return; }
    }
    if (cmd === 'friend' && a === 'add' && b) {
      const alreadyInChat = state.chats.some((c) => c.id === b);
      if (ui.charGenId && ui.charGenId !== b && !alreadyInChat) {
        ui.busyModalText = BUSY_CHARGEN_MSG;
        paint();
        return;
      }
      ensureFriendChat(b);
      ui.chatId = b; ui.tab = 'chat'; ui.detailId = null; ui.shortlistOpen = false;
      await save();
      toast(alreadyInChat ? '已进入私聊' : '已加为好友并开启私聊');
      paint();
      const targetPerson = state.profiles.find((p) => p.id === b);
      if (targetPerson && !targetPerson.characterProfile && !ui.charGenId) {
        requestCharacterCreation(b);
      }
      return;
    }
    if (cmd === 'chargen' && a === 'retry' && b) {
      if (ui.charGenId && ui.charGenId !== b) {
        ui.busyModalText = BUSY_CHARGEN_MSG;
        paint();
        return;
      }
      requestCharacterCreation(b, { force: true });
      return;
    }
    if (cmd === 'chat') {
      if (a === 'open') {
        ui.chatId = b;
        const c = state.chats.find((x) => x.id === b);
        if (c) c.unread = 0;
        await save();
        paint();
        maybeTriggerActiveChatCharGen(b);
        return;
      }
      if (a === 'reveal') {
        const c = state.chats.find((x) => x.id === b);
        const p = state.profiles.find((x) => x.id === b);
        if (c && p && !c.revealed) {
          c.revealed = true; p.revealed = true;
          await save(); toast('已互透真名：' + p.realName); paint();
        }
        return;
      }
      if (a === 'send') { const inp = portalEl.querySelector('#pd-chat-input'); return sendChatText(inp ? inp.value : ''); }
    }
    if (cmd === 'invite') {
      if (a === 'open') {
        const targetId = b || ui.chatId;
        ui.inviteForId = targetId;
        ui.invite = createInviteDraft();
        paint();
        if (hudCtxRef && hudCtxRef.bridge && typeof hudCtxRef.bridge.request === 'function') {
          hudCtxRef.bridge.request('mvu:getStatus', {}).then((stRes) => {
            if (!stRes) return;
            if (hudCtxRef.snapshot) hudCtxRef.snapshot.mvuStatus = stRes;
            const freshDate = stRes && stRes.world && stRes.world.date;
            if (freshDate && ui.inviteForId === targetId && !ui.invite.timeTouched) {
              const fresh = getCurrentWorldDateInfo(freshDate);
              ui.invite.dateStr = fresh.dateStr;
              ui.invite.timeStr = fresh.timeStr;
              ui.invite.minDateStr = fresh.dateStr;
              ui.invite.minTimeStr = fresh.timeStr;
              ui.invite.minDisplay = fresh.display;
              ui.invite.minUtcMs = fresh.utcMs;
              paint();
            }
          }).catch(() => {});
        }
        return;
      }
      if (a === 'addr1') {
        ui.invite.level1 = b;
        ui.invite.level2 = b === '地表' ? '地表接待处' : '';
        ui.invite.level3 = '';
        paint(); return;
      }
      if (a === 'addr2') {
        ui.invite.level2 = b;
        ui.invite.level3 = '';
        paint(); return;
      }
      if (a === 'addr3') {
        ui.invite.level3 = b;
        paint(); return;
      }
      if (a === 'shift') {
        const addMin = Number(b) || 0;
        const cur = D().formatDateTimeParts(ui.invite.dateStr, ui.invite.timeStr);
        const baseMs = Math.max(Number(ui.invite.minUtcMs) || 0, cur ? cur.utcMs : 0);
        const nextDate = new Date(baseMs + addMin * 60000);
        const p2 = (n) => String(n).padStart(2, '0');
        const nextD = String(nextDate.getUTCFullYear()).padStart(4, '0') + '-' + p2(nextDate.getUTCMonth() + 1) + '-' + p2(nextDate.getUTCDate());
        const nextT = p2(nextDate.getUTCHours()) + ':' + p2(nextDate.getUTCMinutes());
        clampInviteDateTime(nextD, nextT, false);
        paint(); return;
      }
      if (a === 'send' && ui.inviteForId) {
        const venue = D().buildInviteAddrText(ui.invite);
        if (!venue) {
          toast('请先选择约见地点（先点击地表或地下）');
          return;
        }
        const dt = D().formatDateTimeParts(ui.invite.dateStr, ui.invite.timeStr);
        if (!dt || dt.utcMs < (Number(ui.invite.minUtcMs) || 0)) {
          clampInviteDateTime(ui.invite.dateStr, ui.invite.timeStr, true);
          paint();
          return;
        }
        const resolvedTime = dt.display;
        const noteText = String(ui.invite.note || '').trim();
        const ch = ensureFriendChat(ui.inviteForId);
        const partner = state.profiles.find((p) => p.id === ch.id);
        const historySnapshot = ch.messages.slice(-14);
        const dateId = '花粉约见·' + String(venue).slice(0, 12) + '-' + String(Date.now()).slice(-4);
        const iv = { venue, time: resolvedTime, note: noteText, status: '等待对方回应', dateId };
        const msg = { id: 'miv-' + Date.now().toString(36), from: 'me', invite: iv };
        ch.messages.push(msg);
        ui.chatId = ch.id; ui.tab = 'chat'; ui.inviteForId = null;
        await save();
        toast('约见邀请已发出，等待对方回应…');
        paint();
        sendInviteRequest(ch, partner, iv, dateId, venue, resolvedTime, noteText, historySnapshot);
        return;
      }
    }
    if (cmd === 'date') {
      if (a === 'cancel') {
        state.dates = state.dates.filter((d) => d.id !== b);
        hudCtxRef?.bridge?.request?.('mvu:upsertPhoneEvent', { id: b, 状态: '已取消' }).catch(() => {});
        await save(); toast('已取消该次乐园约见'); paint(); return;
      }
      if (a === 'push') {
        const d = state.dates.find((x) => x.id === b);
        const person = d ? state.profiles.find((p) => p.id === d.personId) : null;
        if (d) { ui.tavernPreview = D().buildTavernPrompt(d, person, state); paint(); }
        return;
      }
    }
    if (cmd === 'tavern') {
      if (a === 'copy') {
        try { await navigator.clipboard.writeText(ui.tavernPreview); toast('已复制约见剧情指令'); }
        catch (_) { toast('指令已展示在弹窗中，可手动全选复制'); }
        return;
      }
      if (a === 'exec') {
        const fn = hudCtxRef?.sendSlash || hudCtxRef?.host?.runSlashCommand;
        if (typeof fn === 'function') {
          try { await fn(ui.tavernPreview); ui.tavernPreview = ''; toast('已推送约见剧情到酒馆！'); paint(); }
          catch (err) { toast('酒馆推送失败：' + (err?.message || '未知错误')); }
        } else {
          toast('当前为前端沙盒模式，已就绪酒馆斜杠指令接口（可点复制或接入宿主实发）');
        }
        return;
      }
    }
    if (cmd === 'prof') {
      if (a === 'tab') { ui.meTab = b; paint(); return; }
      if (a === 'edit') { ui.editProfile = !ui.editProfile; paint(); return; }
      if (a === 'free') { state.profile.freeTonight = !state.profile.freeTonight; await save(); toast(state.profile.freeTonight ? '已开启今晚有空状态' : '已切换为仅线下留号'); paint(); return; }
      if (a === 'tog' && b) {
        state.settings[b] = !state.settings[b];
        const extraMap = { bodyPartFoot: '脚', bodyPartArmpit: '腋下', bodyPartMouth: '嘴巴' };
        if (extraMap[b] && Array.isArray(ui.bodyPartsFlt)) {
          const lbl = extraMap[b];
          if (state.settings[b]) {
            if (!ui.bodyPartsFlt.includes(lbl)) ui.bodyPartsFlt.push(lbl);
          } else {
            ui.bodyPartsFlt = ui.bodyPartsFlt.filter((p) => p !== lbl);
          }
        }
        await save(); toast('已更新匹配偏好'); paint(); return;
      }
      if (a === 'av') { try { const img = await D().pickImage(); if (img) { state.profile.avatar = img; await save(); paint(); } } catch (err) { toast(err.message); } return; }
      if (a === 'save') {
        const al = (portalEl.querySelector('#pd-set-alias')?.value || portalEl.querySelector('#pd-me-alias')?.value || '').trim();
        if (!al) { toast('请输入有效的个人昵称'); return; }
        state.profile.alias = al;
        state.profile.name = resolveTavernRealName();
        await save(); toast('花粉个人昵称已保存'); paint(); return;
      }
    }
  }

  function syncInviteDateTimeFromInputs(notify) {
    if (!portalEl || !ui.inviteForId) return;
    const dEl = portalEl.querySelector('#pd-iv-date');
    const tEl = portalEl.querySelector('#pd-iv-time');
    const dVal = dEl ? dEl.value : ui.invite.dateStr;
    const tVal = tEl ? tEl.value : ui.invite.timeStr;
    const ok = clampInviteDateTime(dVal, tVal, notify);
    if (!ok) {
      if (dEl) dEl.value = ui.invite.dateStr;
      if (tEl) tEl.value = ui.invite.timeStr;
    }
    if (tEl) {
      if (ui.invite.dateStr === ui.invite.minDateStr && ui.invite.minTimeStr) {
        tEl.setAttribute('min', ui.invite.minTimeStr);
      } else {
        tEl.removeAttribute('min');
      }
    }
  }

  function onWinInput(ev) {
    const t = ev.target;
    if (t && t.id === 'pd-iv-note') ui.invite.note = t.value;
    if (t && t.id === 'pd-iv-detail') {
      ui.invite.level3 = t.value;
      const pv = portalEl && portalEl.querySelector('.pd-iv-preview strong');
      if (pv) pv.textContent = D().buildInviteAddrText(ui.invite) || '请先点击地表或地下选择约见地点';
    }
    if (t && (t.id === 'pd-iv-date' || t.id === 'pd-iv-time')) {
      syncInviteDateTimeFromInputs(false);
    }
    if (t && t.id === 'pd-sig-text') ui.signalDraft.text = t.value;
    if (t && t.id === 'pd-custom-pref' && state) {
      if (!state.settings) state.settings = {};
      state.settings.customPreference = t.value;
      save();
    }
  }

  function onWinChange(ev) {
    const t = ev.target;
    if (t && (t.id === 'pd-iv-date' || t.id === 'pd-iv-time')) {
      syncInviteDateTimeFromInputs(true);
    }
  }

  function bindWinEvents(win) {
    win.addEventListener('click', onWinClick);
    win.addEventListener('input', onWinInput);
    win.addEventListener('change', onWinChange);
    win.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && ev.target?.id === 'pd-chat-input') { ev.preventDefault(); sendChatText(ev.target.value); }
      if (ev.key === 'Enter' && ev.target?.id === 'pd-set-alias') {
        ev.preventDefault();
        const btn = win.querySelector('[data-pd="prof:save"]');
        if (btn) btn.click();
      }
    });
    win.addEventListener('pointerdown', (ev) => {
      const card = ev.target.closest('.pd-swipe-card.is-top');
      if (!card || swipeTimer) return;
      swipeDrag = { card, startX: ev.clientX, startY: ev.clientY, dx: 0 };
      card.classList.add('is-dragging');
      if (card.setPointerCapture) { try { card.setPointerCapture(ev.pointerId); } catch (_) {} }
    });
    win.addEventListener('pointermove', (ev) => {
      if (!swipeDrag) return;
      const dx = ev.clientX - swipeDrag.startX;
      const dy = (ev.clientY - swipeDrag.startY) * 0.28;
      swipeDrag.dx = dx;
      swipeDrag.card.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) rotate(' + (dx * 0.045) + 'deg)';
      const likeSt = swipeDrag.card.querySelector('.pd-stamp-like');
      const passSt = swipeDrag.card.querySelector('.pd-stamp-pass');
      if (likeSt) likeSt.style.opacity = String(Math.max(0, Math.min(1, -dx / 85)));
      if (passSt) passSt.style.opacity = String(Math.max(0, Math.min(1, dx / 85)));
    });
    const endDrag = (ev) => {
      if (!swipeDrag) return;
      const { card, dx, startY } = swipeDrag;
      const dy = ev && typeof ev.clientY === 'number' ? Math.abs(ev.clientY - startY) : 0;
      swipeDrag = null;
      card.classList.remove('is-dragging');
      if (dx < -65) return commitSwipe('left');
      if (dx > 65) return commitSwipe('right');
      card.style.transform = '';
      const likeSt = card.querySelector('.pd-stamp-like');
      const passSt = card.querySelector('.pd-stamp-pass');
      if (likeSt) likeSt.style.opacity = '0';
      if (passSt) passSt.style.opacity = '0';
      if (ev && ev.type === 'pointerup' && Math.abs(dx) < 8 && dy < 8) {
        ui.deckFlipped = !ui.deckFlipped;
        paint();
      }
    };
    win.addEventListener('pointerup', endDrag);
    win.addEventListener('pointercancel', endDrag);
  }

  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    state = D().loadState(ctx);
    portalEl = document.createElement('div');
    portalEl.id = 'pd-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' + METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') + '</div>' +
      '<div class="ef-stub-win pd-win" data-orientation="' + orient() + '"></div>';
    portalEl.addEventListener('click', (e) => {
      if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack();
    });
    bindWinEvents(portalEl.querySelector('.pd-win'));
    paint();
    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', syncOrient, { passive: true });
      window.addEventListener('orientationchange', syncOrient, { passive: true });
    }
  }

  function jumpTo(target) {
    if (!state) return;
    ui.detailId = null; ui.shortlistOpen = false; ui.inviteForId = null; ui.tavernPreview = '';
    if (target === 'recommend') { ui.tab = 'pollination'; ui.sub = 'recommend'; }
    else if (target === 'encounter') { ui.tab = 'pollination'; ui.sub = 'encounter'; }
    else if (target === 'shortlist') { ui.tab = 'shortlist'; }
    else if (target === 'chat') { ui.tab = 'chat'; }
    else if (target === 'invite') { ui.tab = 'chat'; ui.inviteForId = state.chats[0]?.id || 'u2'; ui.invite = createInviteDraft(); }
    else if (target === 'dates' || target === 'profile' || target === 'settings') { ui.tab = 'settings'; }
    else { ui.tab = 'pollination'; ui.sub = 'recommend'; }
    paint();
  }

  window.LPPollenDate = { render, teardown, jumpTo, rerender: () => paint() };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'pollen-date', name: '花粉', routePrefix: 'pd:',
      wheel: { id: 'pd:open', name: '花粉\nPollen', icon: 'pollenHeart', order: 60 },
      getMeta() { return { kicker: 'GHUD / POLLEN', title: '花粉', code: 'PLN-01' }; },
      render,
      onEvent(ev, data, ctx) {
        if (ev === 'shared-state:worldRegion' && portalEl) paint();
        if (ev === 'mvu-updated' && data && ctx?.globals) {
          if (ctx.snapshot) ctx.snapshot.mvuStatus = data;
          const saved = D().loadState(ctx);
          const pendingMap = (data.phone && data.phone.待触发事件) || {};
          const recentList = (data.phone && Array.isArray(data.phone.近期动态)) ? data.phone.近期动态 : [];
          if (saved && Array.isArray(saved.dates)) {
            let dirty = false;
            saved.dates.forEach((d) => {
              if (!d || !d.id || !d.eventSynced) return;
              if (d.status === '已完成' || d.status === '已取消' || d.status === '已失效') return;
              const entry = pendingMap[d.id];
              if (!entry) {
                const snippet = String(d.venue || '').slice(0, 8);
                const isCancel = recentList.some((ln) => ln.includes('[已取消]') && (!snippet || ln.includes(snippet)));
                const isExp = recentList.some((ln) => ln.includes('[已过期]') && (!snippet || ln.includes(snippet)));
                d.status = isCancel ? '已取消' : (isExp ? '已失效' : '已完成');
                dirty = true;
              } else if (entry.状态 === '已完结') {
                d.status = '已完成';
                dirty = true;
              } else if (entry.状态 === '已取消') {
                d.status = '已取消';
                dirty = true;
              }
            });
            if (dirty) {
              D().saveState(ctx, saved);
              if (state) state = saved;
              if (portalEl) paint();
            }
          }
        }
      },
      onLeave: teardown,
      destroy: teardown
    });
  }
})();
