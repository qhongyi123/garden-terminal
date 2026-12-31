(function () {
  'use strict';
  const S = window.LPGardenStore, esc = S.esc;
  const sessions = new WeakMap();
  const modes = {
    nearby:['附近的人','M12 21S5 14 5 9a7 7 0 1 1 14 0c0 5-7 12-7 12ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
    mayknow:['可能认识','M10 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M2 20v-2a5 5 0 0 1 10 0v2M15 5a3 3 0 1 1 0 6m1 3q6 0 6 6'],
    search:['精确搜索','M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6'],
    encounter:['随机邂逅','M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-8-1-9-10ZM19 2v6m-3-3h6']
  };
  const fields = {organization:'所属组织',location:'IP',activeHours:'活跃时间',personality:'性格',interests:'兴趣',deed:'个人事迹',reason:'相遇线索'};
  function details(p) {
    const rows = Object.entries(fields).filter(([key])=>p[key]).map(([key,label])=>'<dt>'+label+'</dt><dd>'+esc(p[key])+'</dd>').join('');
    return rows ? '<dl class="gd-facts">'+rows+'</dl>' : '';
  }

  // Local fixtures remain separate from the address book until opened or added.
  const samples = [
    ['林澄','灯芯','照明维护员','设施科','温室东门','仔细、怕生','收集旧灯泡','停电时修复了温室照明，让夜开的花按时绽放。','光要留一盏。','我习惯把修好的灯逐个编号。东门第七盏总在雨天闪，你路过时能替我看看吗？','蹲在东门的灯箱旁，手边摆着一排螺丝。','七号灯，今晚拜托你了。'],
    ['沈遥','拾音','声音档案员','档案室','玻璃长廊','健谈、好奇','录制雨声','整理了暴雨夜的广播，找回遗失的疏散录音。','声音也有年轮。','我给花园做声音地图。脚步、风铃、窗沿的雨滴，每种声音都有自己的坐标。','在长廊录雨声，正向你示意放轻脚步。','今天收到了两种不同的回声。'],
    ['乔禾','三叶','育苗师','育种站','温室南台','耐心、爽快','植物拓印','将霜冻后仅存的三株雏菊培育成了一整片花圃。','春天可以扦插。','小时候总把种子放进口袋，后来就成了育苗师。最近在给南台的幼苗做名牌。','抱着一摞花盆经过，最上面一只快滑下来了。','第一株雏菊发芽了！'],
    ['顾时雨','慢半拍','列车调度员','交通处','环线站台','沉稳、守时','手绘路线图','在环线停运那晚协调了最后一班接驳车。','总会有下一班。','我可以背出所有站名，却总记错自己的休息日。要不要换一张我画的地图？','一张折好的路线图被风吹到你脚下。','把末班车的时间写大了一点。'],
    ['许砚','纸舟','修复师','档案室','旧书库','慢热、执着','折纸','从泡水的巡防日志里复原了旧花园的地形图。','给旧纸一点时间。','我的工作是让褪色的字重新出现。纸张干透前，最适合坐下来聊聊它的来历。','一只写着地名的纸船顺着水渠漂来。','那张地图上竟然还有一座桥。'],
    ['白荻','风向标','气象观测员','观测站','穹顶平台','直率、乐观','做风筝','提前发现逆风带，帮助巡防队找回了失联的观测气球。','风会指路。','我每天放两次气球。要是看到一只白色风筝，那是我下班了。','一卷风筝线滚到了你的鞋边。','明天是个放风筝的好日子。']
  ].map(([realName,nickname,identity,organization,location,personality,interests,deed,bio,description,reason,content],i)=>({
    terminalId:'G-91000'+i+'-D',realName,nickname,identity,organization,region:'雏菊区',location,personality,interests,deed,bio,description,reason,
    source:'本地示例', moments:[{content,time:'刚刚'}]
  }));

  function network(st) {
    return st.friends.map(f=>{
      const id=f.terminalId, p=st.profiles[id] || f, r=st.desk.prefs['chat:'+id] || {};
      return {id,name:p.realName||p.nickname,organization:r.org||p.organization,relation:r.relation||p.relationship,
        past:r.past,groups:st.groups.filter(g=>g.members?.includes(id)).map(g=>g.groupName)};
    });
  }
  const AUTO_MODES = [
    ['nearby', '附近的人'],
    ['mayknow', '可能认识'],
    ['encounter', '随机邂逅']
  ];
  const TRIGGER_TIMINGS = [
    { id: 'open_discover', label: '进入发现页时' },
    { id: 'after_ai_reply', label: '主线 AI 回复后' },
    { id: 'every_3_floors', label: '每推进 3 层剧情' },
    { id: 'location_change', label: '剧情地点变化时' },
    { id: 'new_day', label: '游戏日期推进时' }
  ];
  const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';

  function ensureConfig(st) {
    const def = {
      searchScope: { story: true, chats: true, worldbook: true },
      selectedWorldbooks: [],
      autoTriggers: {
        nearby: { enabled: false, timings: ['location_change'] },
        mayknow: { enabled: false, timings: ['every_3_floors'] },
        encounter: { enabled: false, timings: ['new_day'] }
      }
    };
    const cur = (st.discoveryConfig && typeof st.discoveryConfig === 'object') ? st.discoveryConfig : (st.discoveryConfig = def);
    cur.searchScope = Object.assign({}, def.searchScope, cur.searchScope || {});
    if (!Array.isArray(cur.selectedWorldbooks)) cur.selectedWorldbooks = [];
    cur.autoTriggers = cur.autoTriggers && typeof cur.autoTriggers === 'object' ? cur.autoTriggers : {};
    for (const [m] of AUTO_MODES) {
      const src = cur.autoTriggers[m] && typeof cur.autoTriggers[m] === 'object' ? cur.autoTriggers[m] : {};
      const timings = Array.isArray(src.timings)
        ? src.timings.map(String).filter(Boolean)
        : (src.timing ? [String(src.timing)] : def.autoTriggers[m].timings.slice());
      cur.autoTriggers[m] = { enabled: Boolean(src.enabled), timings };
    }
    return cur;
  }

  function existingFriendsList(st) {
    return (st.friends || []).map(f => {
      const id = f.terminalId, p = st.profiles[id] || f;
      return {
        terminalId: id,
        realName: p.realName || f.realName || '',
        nickname: p.nickname || f.nickname || '',
        identity: p.identity || ''
      };
    });
  }

  function prompt(st,ctx,mode,q,opts) {
    const P=window.LPGardenPrompts;
    const withFriends = Object.assign({}, opts || {}, { existingFriends: existingFriendsList(st) });
    if(mode==='search')return P.buildSearchPrompt(ctx,q,opts);
    if(mode==='mayknow')return P.buildMayKnowPrompt(ctx,network(st),withFriends);
    if(mode==='encounter')return P.buildEncounterPrompt(ctx,withFriends);
    return P.buildNearbyPrompt(ctx,withFriends);
  }
  const norm = s=>String(s||'').toLowerCase().replace(/[\s，。！？、,.!?]/g,'');
  function search(st,q,includeSamples) {
    const all = new Map();
    for(const p of [...(includeSamples?samples:[]),...st.friends,...Object.values(st.profiles)]) {
      if(p?.terminalId)all.set(p.terminalId,p);
    }
    const hits=[], terms=q.split(/\s+/).map(norm).filter(Boolean);
    if(!terms.length)return hits;
    for(const p of all.values()){
      const pref=st.desk.prefs['chat:'+p.terminalId]||{};
      const names=[p.realName,p.nickname,p.terminalId,pref.note,...(Array.isArray(p.aliases)?p.aliases:[])];
      const name=names.find(n=>norm(n)===norm(q));
      const clue=[p.deed,p.excerpt,p.description,pref.past,...(Array.isArray(p.moments)?p.moments.map(m=>m?.content):[])].find(s=>terms.every(k=>norm(s).includes(k)));
      if(name||clue)hits.push({p,why:name?'姓名或标识匹配 · '+name:'事迹匹配 · '+clue,exact:!!name});
    }
    return hits.sort((a,b)=>Number(b.exact)-Number(a.exact));
  }
  function local(st,mode,previous){

    const available=samples.filter(p=>!st.friends.some(f=>f.terminalId===p.terminalId)&&(!st.profiles[p.terminalId]||st.profiles[p.terminalId].source==='本地示例'));
    if(mode==='nearby')return available.filter(p=>samples.indexOf(p)<3).map(p=>({p,why:p.location+' · '+p.reason}));
    if(mode==='mayknow'){
      const friends=network(st);
      return available.map(p=>{
        const link=friends.find(f=>f.organization===p.organization||f.past?.includes(p.realName));
        return {p,link,why:link?'与好友 '+link.name+' 有交集 · '+(link.organization===p.organization?p.organization:'共同经历提到了此人'):'示例线索 · '+p.deed};
      }).sort((a,b)=>Number(!!b.link)-Number(!!a.link)).slice(0,3);
    }
    const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
    const base=pick(samples.filter(p=>p.identity!==previous?.[0]?.p.identity));
    const [interests,bio,detail]=pick([
      ['看星图','今晚会放晴吗？','我把见过的星星画在一张旧车票背面，还差最后一颗。'],
      ['收集邮戳','抵达也是一种运气。','我在收集各地的邮戳。能不能推荐一个值得寄明信片的地方？'],
      ['街头速写','一支铅笔就够了。','我喜欢画下班路上遇到的风景。要看看我随身带的速写本吗？'],
      ['拼图','少一片也有趣。','家里的拼图少了一片，我打算自己画一片补上。']
    ]);
    const realName=pick('陆夏秦温苏叶程姜许沈黎罗')+pick('朝知星云青亦书秋清南')+pick('羽言禾岚川灯遥晴宁月');
    const nickname=pick(['等风','窗边','路过','半糖','晴空','小满'])+'·'+realName.slice(-1);
    const terminalId=S.generateUniqueTerminalId({nickname},[...Object.keys(st.profiles),...samples.map(p=>p.terminalId),...st.friends.map(f=>f.terminalId)]);
    const p={...base,terminalId,realName,nickname,interests,bio,description:'我是'+realName+'，在'+base.organization+'工作。'+detail,source:'随机邂逅 · 本地'};
    return [{p,why:p.location+' · '+p.reason}];
  }

  // Preserve the three existing host searches. Encounter stays local in this UI pass.
  function fromResponse(st,mode,parsed,query){
    const rows=mode==='search'?parsed?.results:parsed?.people;
    if(!Array.isArray(rows))throw Error('没有收到可读取的人物档案');
    const hits=[], known=[...Object.values(st.profiles),...st.friends].filter(Boolean);
    const used=[...Object.keys(st.profiles),...st.friends.map(f=>f.terminalId),...samples.map(p=>p.terminalId)];
    const qRaw = mode === 'search' ? String(query || '').trim().toLowerCase() : '';
    const friendNameSet = new Set();
    if (mode !== 'search') {
      for (const f of st.friends || []) {
        const fp = st.profiles[f.terminalId] || f;
        for (const v of [f.realName, f.nickname, fp.realName, fp.nickname]) {
          const k = norm(v);
          if (k) friendNameSet.add(k);
        }
      }
    }
    for(const row of rows.slice(0,6)){
      const p={source:modes[mode][0]};
      for(const k of ['realName','nickname','sexType','identity','region','bio','description',...Object.keys(fields)]){
        p[k]=typeof row?.[k]==='string'?row[k].trim().slice(0,500):'';
      }
      if (p.sexType && p.sexType !== '伊芙' && p.sexType !== '伊菈') p.sexType = '';
      if (mode === 'search') {
        if (!p.realName && !p.nickname) continue;
        if (p.realName === '未公开' && !p.nickname) continue;
        p.realName ||= p.nickname;
        p.nickname ||= p.realName;
        p.identity ||= '未公开';
        p.description ||= p.bio || p.deed || '来自世界书或剧情记录';
        p.deed ||= p.reason || '见角色档案记录';
        p.reason ||= '匹配搜索关键词';
      } else {
        if (!p.realName || !p.identity || !p.description || !p.deed || !p.reason) continue;
        p.nickname ||= p.realName;
      }
      p.moments=Array.isArray(row.moments)?row.moments.slice(0,1).filter(m=>typeof m?.content==='string').map(m=>({content:m.content.slice(0,500),time:String(m.time||'').slice(0,40)})):[];
      const same=known.find(a=>a.realName===p.realName && (a.terminalId===row.terminalId || (a.identity===p.identity&&a.organization===p.organization)));
      p.terminalId=same?.terminalId||S.generateUniqueTerminalId({...p,terminalId:row.terminalId},used);
      if(hits.some(h=>h.p.terminalId===p.terminalId))continue;
      used.push(p.terminalId);
      known.push(p);
      if(mode!=='search' && (st.friends.some(f=>f.terminalId===p.terminalId) || (norm(p.realName) && friendNameSet.has(norm(p.realName))) || (norm(p.nickname) && friendNameSet.has(norm(p.nickname))))) continue;
      const merged={...p,...same,reason:p.reason};
      hits.push({p:merged,why:p.reason});
    }
    if (mode === 'search' && qRaw && hits.length) {
      const exactNameHits = hits.filter(({ p }) => [p.realName, p.nickname, p.terminalId].some((v) => String(v || '').trim().toLowerCase() === qRaw));
      if (exactNameHits.length) return exactNameHits;
      const strictContentHits = hits.filter(({ p, why }) => [p.realName, p.nickname, p.terminalId, p.deed, why].some((v) => String(v || '').toLowerCase().includes(qRaw)));
      return strictContentHits;
    }
    if(rows.length&&!hits.length)throw Error('本次没有完整的新档案，请重新查找');
    return hits;
  }

  async function collectChatSnippets(store, st, query) {
    const terms = query ? query.split(/\s+/).map(norm).filter(Boolean) : [];
    const lines = [];
    for (const f of st.friends.slice(0, 12)) {
      const list = await store.loadChat(f.terminalId);
      const cname = f.nickname || f.realName || f.terminalId;
      for (const m of list.slice(-20)) {
        const txt = S.formatMediaText ? S.formatMediaText(m) : String(m.content || '');
        if (!terms.length || terms.some((t) => norm(txt).includes(t) || norm(cname).includes(t))) {
          lines.push('[私聊·' + cname + '] ' + (m.sender === 'user' ? '我' : cname) + '：' + txt.slice(0, 120));
        }
      }
    }
    for (const g of st.groups.slice(0, 8)) {
      const list = await store.loadGroupChat(g.groupId);
      for (const m of list.slice(-20)) {
        const txt = S.formatMediaText ? S.formatMediaText(m) : String(m.content || '');
        if (!terms.length || terms.some((t) => norm(txt).includes(t) || norm(g.groupName).includes(t))) {
          lines.push('[群聊·' + g.groupName + '] ' + (m.sender === 'user' ? '我' : (m.senderLabel || m.sender)) + '：' + txt.slice(0, 120));
        }
      }
    }
    return lines.slice(-24).join('\n');
  }

  function getSession(st) {
    if (!sessions.has(st)) {
      sessions.set(st, {
        mode: 'nearby', q: '', results: {}, settingsOpen: false,
        lorebooks: null, loadingBooks: false,
        signalState: { lastLocation: '', lastDate: '', floorCount: 0, autoRan: {} }
      });
    }
    return sessions.get(st);
  }

  async function executeDiscovery(app, store, st, ui, targetMode, isAuto) {
    if (ui.busy) return;
    const cfg = ensureConfig(st);
    const searching = targetMode === 'search';
    const q = ui.q.trim();
    if (searching && !norm(q)) return;
    if (searching && !cfg.searchScope.story && !cfg.searchScope.chats && !cfg.searchScope.worldbook) {
      ui.error = '请先在「设置」中至少开启一项搜索范围（正文 / 聊天记录 / 世界书）';
      app.rerender();
      return;
    }
    const host = Boolean(app.bridge && app.bridge.isHostMode && app.bridge.isHostMode());
    ui.error = '';
    ui.busy = true;
    const current = () => app.ready && app.store === store && store.getState() === st;
    try {
      let hits = (searching && cfg.searchScope.chats) ? search(st, q, !host) : [];
      if (host && (!searching || !hits.length)) {
        if (!isAuto) { delete ui.results[targetMode]; app.rerender(); }
        const ctxOpts = searching
          ? {
              selectedBooks: cfg.searchScope.worldbook
                ? (cfg.selectedWorldbooks.length ? cfg.selectedWorldbooks : undefined)
                : [],
              searchQuery: cfg.searchScope.worldbook ? q : '',
              terminalPart: 'discovery'
            }
          : { terminalPart: 'discovery' };
        const ctx = await app.ensureGardenContext(true, ctxOpts);
        if (!current()) return;
        if (!ctx || (app.snapshot?.chatId && ctx.chatId !== app.snapshot.chatId)) throw Error('当前存档上下文不可用');
        const terminalChats = (searching && cfg.searchScope.chats) ? await collectChatSnippets(store, st, q) : '';
        const messages = prompt(st, ctx, targetMode, q, searching ? { scope: cfg.searchScope, terminalChats } : undefined);
        const skipBooks = Boolean(searching && (cfg.searchScope.worldbook === false || (cfg.searchScope.worldbook !== false && ctx.worldbookMatches)));
        const apiOpts = window.LPGardenPrompts.buildApiOptions
          ? window.LPGardenPrompts.buildApiOptions(ctx, { maxTokens: 3000, tier: 'light' }, { skipBooks })
          : { maxTokens: 3000, tier: 'light' };
        const res = await app.bridge.request('api:call', { messages, options: apiOpts });
        if (!current()) return;
        hits = fromResponse(st, targetMode, window.LPGardenPrompts.parseAIResponse(res?.text), q);
        for (const { p } of hits) st.profiles[p.terminalId] = p;
        await store.saveAll();
      } else if (!searching) {
        hits = local(st, targetMode, ui.results[targetMode] || []);
      }
      ui.results[targetMode] = hits;
      if (isAuto && hits.length && app.showToast) {
        app.showToast('发现 // 已自动刷新「' + modes[targetMode][0] + '」');
      }
    } catch (err) {
      if (!isAuto) ui.error = err.message || '查找失败';
    } finally {
      ui.busy = false;
      if (current()) app.rerender();
    }
  }

  async function loadLorebooksList(app, st, ui) {
    if (ui.loadingBooks) return;
    ui.loadingBooks = true;
    app.rerender();
    try {
      const res = await app.bridge.request('worldbook:getLorebooks', {});
      const books = Array.isArray(res && res.books) ? res.books.map(String).filter(Boolean) : [];
      ui.lorebooks = books;
      const cfg = ensureConfig(st);
      if (!cfg.selectedWorldbooks.length && books.length) {
        const defaults = [st.syncConfig?.worldViewBook, st.syncConfig?.charBook].filter((b) => b && books.includes(b));
        cfg.selectedWorldbooks = defaults.length ? defaults : books.slice();
        app.store.saveAll().catch(() => {});
      }
    } catch (_) {
      ui.lorebooks = [];
    } finally {
      ui.loadingBooks = false;
      app.rerender();
    }
  }

  function renderSettingsPanel(st, ui) {
    if (!ui.settingsOpen) return '';
    const cfg = ensureConfig(st);
    const sc = cfg.searchScope;
    const books = Array.isArray(ui.lorebooks) ? ui.lorebooks : null;
    const wbHtml = sc.worldbook
      ? ('<div class="gd-wb-box"><div class="gd-cfg-head"><small>勾选参与搜索的酒馆世界书（已选 ' + cfg.selectedWorldbooks.length + ' 本）</small>' +
          '<div style="display:flex;gap:6px"><button type="button" class="gc-btn" id="gd-wb-all">全选</button>' +
          '<button type="button" class="gc-btn" id="gd-wb-none">清空</button>' +
          '<button type="button" class="gc-btn" id="gd-wb-reload">' + (ui.loadingBooks ? '拉取中…' : '↻ 拉取') + '</button></div></div>' +
          '<div class="gd-wb-list">' +
          (books === null
            ? '<small>正在拉取酒馆世界书列表…</small>'
            : (books.length
              ? books.map((b) => '<label class="gd-wb-chip"><input type="checkbox" data-wb-book="' + esc(b) + '" ' + (cfg.selectedWorldbooks.includes(b) ? 'checked' : '') + '><span>' + esc(b) + '</span></label>').join('')
              : '<small>未读取到酒馆世界书（请确认已在酒馆中运行或点「↻ 拉取」）</small>')) +
          '</div></div>')
      : '';
    const autoHtml = AUTO_MODES.map(([mKey, mLabel]) => {
      const a = cfg.autoTriggers[mKey];
      const chips = TRIGGER_TIMINGS.map((t) => {
        const active = a.timings.includes(t.id);
        return '<button type="button" class="gd-timing-chip ' + (active ? 'is-on' : '') + '" data-auto-timing-chip="' + mKey + ':' + t.id + '"' + (a.enabled ? '' : ' disabled') + '>' + (active ? '✓ ' : '') + esc(t.label) + '</button>';
      }).join('');
      return '<div class="gd-auto-row"><div class="gd-auto-top"><b>' + esc(mLabel) + '</b>' +
        '<button type="button" class="gd-scope-btn ' + (a.enabled ? 'is-on' : '') + '" data-auto-toggle="' + mKey + '">' + (a.enabled ? '自动触发：开' : '自动触发：关') + '</button></div>' +
        '<div class="gd-timing-grid">' + chips + '</div></div>';
    }).join('');
    return '<section class="gd-settings" aria-label="发现设置">' +
      '<div class="gd-cfg-sec"><div class="gd-cfg-head"><strong>1. 搜索范围</strong><small>可多选组合</small></div>' +
      '<div class="gd-scope-row">' +
      '<button type="button" class="gd-scope-btn ' + (sc.story ? 'is-on' : '') + '" data-scope="story">正文</button>' +
      '<button type="button" class="gd-scope-btn ' + (sc.chats ? 'is-on' : '') + '" data-scope="chats">聊天记录</button>' +
      '<button type="button" class="gd-scope-btn ' + (sc.worldbook ? 'is-on' : '') + '" data-scope="worldbook">世界书</button>' +
      '</div>' + wbHtml + '</div>' +
      '<div class="gd-cfg-sec"><div class="gd-cfg-head"><strong>2. 自动触发设置</strong><small>每个栏目均可多选触发时机</small></div>' +
      '<div class="gd-auto-list">' + autoHtml + '</div></div></section>';
  }

  function onHostSignal(app, ev) {
    if (!app || !app.store || !app.ready) return;
    const st = app.store.getState();
    const cfg = ensureConfig(st);
    const ui = getSession(st);
    const sig = ui.signalState;
    const snap = app.snapshot || {};
    const curLoc = String(snap.gardenClock?.location || snap.mvuStatus?.world?.location || '').trim();
    const curDate = String(snap.gardenClock?.date || snap.worldTime?.date || snap.mvuStatus?.world?.date || '').trim();
    const locChanged = Boolean(curLoc && sig.lastLocation && curLoc !== sig.lastLocation);
    const dayChanged = Boolean(curDate && sig.lastDate && curDate !== sig.lastDate);
    if (curLoc) sig.lastLocation = curLoc;
    if (curDate) sig.lastDate = curDate;
    if (ev === 'mvu-updated') sig.floorCount += 1;

    for (const [mKey] of AUTO_MODES) {
      const a = cfg.autoTriggers[mKey];
      if (!a || !a.enabled || !Array.isArray(a.timings) || !a.timings.length) continue;
      let shouldFire = false;
      if (a.timings.includes('location_change') && locChanged) shouldFire = true;
      else if (a.timings.includes('new_day') && dayChanged) shouldFire = true;
      else if (a.timings.includes('after_ai_reply') && ev === 'mvu-updated') shouldFire = true;
      else if (a.timings.includes('every_3_floors') && ev === 'mvu-updated' && sig.floorCount > 0 && sig.floorCount % 3 === 0) shouldFire = true;
      if (shouldFire && !ui.busy) {
        executeDiscovery(app, app.store, st, ui, mKey, true);
        break;
      }
    }
  }

  function render(el,app,addFriend){
    const store=app.store,st=store.getState();
    const cfg=ensureConfig(st);
    const ui=getSession(st),mode=ui.mode,searching=mode==='search';
    const rows=ui.results[mode] || [];
    const disabled=ui.busy?' disabled':'';
    const buttons=Object.entries(modes).map(([key,[name,path]])=>
      '<button data-find="'+key+'" aria-pressed="'+(key===mode)+'"'+disabled+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+name+'</button>').join('');
    const cards=rows.map(({p:raw,why},i)=>{
      const p=st.profiles[raw.terminalId]||raw,added=st.friends.some(f=>f.terminalId===p.terminalId);
      const displayName = p.nickname || p.realName || '未知用户';
      const pubIntro = p.bio ? ('“' + p.bio + '”') : (p.description || '该用户暂未填写自我介绍');
      const metaTags = [p.sexType, p.identity, S.formatIpAndFlower(p)].filter(Boolean).join(' · ');
      const clueLine = why ? ('<small class="gd-clue">' + esc(why) + '</small>') : '';
      const isGen = p.charGenStatus === 'loading';
      const actLabel = isGen ? '档案生成中…' : (added ? '发消息' : '＋ 加好友');
      return '<article><button class="gd-open" data-person="'+i+'"><img alt="" src="'+esc(S.getActiveAvatar(p))+'"><span><strong>'+esc(displayName)+'</strong>'+
        '<small>'+esc(metaTags)+'</small></span></button>'+
        '<p>'+esc(pubIntro)+'</p>'+clueLine+'<footer><button class="gc-btn" data-person="'+i+'">初版档案</button><button class="gc-btn primary" data-'+(added?'chat':'add')+'="'+i+'"'+disabled+'>'+actLabel+'</button></footer></article>';
    }).join('');
    const empty=ui.busy?'查找中…':'无可添加角色，请点击「刷新/搜索」按钮查找。';
    el.innerHTML='<section class="gd-page"><nav aria-label="找人方式">'+buttons+'</nav>'+
      '<div class="gd-results" aria-live="polite">'+
      renderSettingsPanel(st, ui)+
      (ui.error?'<p role="alert">'+esc(ui.error)+'</p>':'')+
      (cards?'<div class="gd-grid">'+cards+'</div>':'<div class="gd-empty">'+empty+'</div>')+'</div>'+
      '<div class="gd-actions">'+
      (searching?'<input id="gd-q" maxlength="100" aria-label="姓名或事迹" placeholder="输入姓名或事迹" value="'+esc(ui.q)+'"'+disabled+'>':'')+
      '<button type="button" class="gc-btn primary" id="gd-ref"'+disabled+'>'+(ui.busy?'查找中…':searching?'搜索':'刷新')+'</button>'+
      '<button type="button" class="gc-btn gd-cfg-btn" id="gd-cfg" aria-expanded="'+ui.settingsOpen+'" title="搜索范围与自动触发设置">'+GEAR_SVG+'设置</button></div></section>';
    el.querySelectorAll('[data-find]').forEach(b=>b.onclick=()=>{
      ui.mode=b.dataset.find;ui.error='';app.rerender();
    });
    const cfgBtn = el.querySelector('#gd-cfg');
    if (cfgBtn) {
      cfgBtn.onclick = () => {
        ui.settingsOpen = !ui.settingsOpen;
        app.rerender();
        if (ui.settingsOpen && ui.lorebooks === null) loadLorebooksList(app, st, ui);
      };
    }
    el.querySelectorAll('[data-scope]').forEach((b) => {
      b.onclick = async () => {
        const k = b.dataset.scope;
        cfg.searchScope[k] = !cfg.searchScope[k];
        await store.saveAll();
        app.rerender();
        if (k === 'worldbook' && cfg.searchScope.worldbook && ui.lorebooks === null) loadLorebooksList(app, st, ui);
      };
    });
    el.querySelectorAll('[data-wb-book]').forEach((cb) => {
      cb.onchange = async () => {
        const name = cb.dataset.wbBook;
        if (cb.checked) {
          if (!cfg.selectedWorldbooks.includes(name)) cfg.selectedWorldbooks.push(name);
        } else {
          cfg.selectedWorldbooks = cfg.selectedWorldbooks.filter((x) => x !== name);
        }
        await store.saveAll();
        app.rerender();
      };
    });
    const wbAll = el.querySelector('#gd-wb-all');
    if (wbAll) wbAll.onclick = async () => { cfg.selectedWorldbooks = (ui.lorebooks || []).slice(); await store.saveAll(); app.rerender(); };
    const wbNone = el.querySelector('#gd-wb-none');
    if (wbNone) wbNone.onclick = async () => { cfg.selectedWorldbooks = []; await store.saveAll(); app.rerender(); };
    const wbRel = el.querySelector('#gd-wb-reload');
    if (wbRel) wbRel.onclick = () => loadLorebooksList(app, st, ui);

    el.querySelectorAll('[data-auto-toggle]').forEach((b) => {
      b.onclick = async () => {
        const mKey = b.dataset.autoToggle;
        cfg.autoTriggers[mKey].enabled = !cfg.autoTriggers[mKey].enabled;
        await store.saveAll();
        app.rerender();
      };
    });
    el.querySelectorAll('[data-auto-timing-chip]').forEach((b) => {
      b.onclick = async () => {
        const [mKey, tId] = b.dataset.autoTimingChip.split(':');
        const list = cfg.autoTriggers[mKey].timings;
        const idx = list.indexOf(tId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(tId);
        await store.saveAll();
        app.rerender();
      };
    });

    const input=el.querySelector('#gd-q');
    if(input){
      input.oninput=()=>{ui.q=input.value;};
      input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)run();};
    }
    async function run(){
      if (searching && !norm(ui.q.trim())) { if (input) input.focus(); return; }
      await executeDiscovery(app, store, st, ui, mode, false);
    }
    el.querySelector('#gd-ref').onclick=run;
    const grid=el.querySelector('.gd-grid');
    if(grid)grid.onclick=async ev=>{
      const b=ev.target.closest('button');
      if(!b||ui.busy)return;
      const d=b.dataset, raw=rows[d.person??d.add??d.chat].p, id=raw.terminalId;
      const p=st.profiles[id] ||= {...raw};
      if(d.person!=null)return app.openSubView('profile:'+id);
      if(d.chat!=null){
        app.openTab('contacts');
        return app.openSubView('chat:'+id);
      }
      const ok = await addFriend(st, p, app);
      if (ok === false) return;
      try{await store.saveAll();if(store===app.store)app.showToast('已添加好友 · '+(p.realName||p.nickname));}
      catch(err){app.showToast(err.message);}
      if(store===app.store)app.rerender();
    };

    if (!searching && cfg.autoTriggers[mode]?.enabled && Array.isArray(cfg.autoTriggers[mode]?.timings) && cfg.autoTriggers[mode].timings.includes('open_discover') && !ui.busy && !ui.signalState.autoRan[mode]) {
      ui.signalState.autoRan[mode] = true;
      executeDiscovery(app, store, st, ui, mode, true);
    }
  }
  window.GardenDiscovery={render,details,search,prompt,fromResponse,onHostSignal,TRIGGER_TIMINGS};
})();
