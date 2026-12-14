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
  const fields = {organization:'所属组织',location:'当前地点',personality:'性格',interests:'兴趣',deed:'个人事迹',reason:'相遇线索'};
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
  function prompt(st,ctx,mode,q) {
    const P=window.LPGardenPrompts;
    if(mode==='search')return P.buildSearchPrompt(ctx,q);
    if(mode==='mayknow')return P.buildMayKnowPrompt(ctx,network(st));
    if(mode==='encounter')return P.buildEncounterPrompt(ctx);
    return P.buildNearbyPrompt(ctx);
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
  function fromResponse(st,mode,parsed){
    const rows=mode==='search'?parsed?.results:parsed?.people;
    if(!Array.isArray(rows))throw Error('没有收到可读取的人物档案');
    const hits=[], known=[...Object.values(st.profiles),...st.friends].filter(Boolean);
    const used=[...Object.keys(st.profiles),...st.friends.map(f=>f.terminalId),...samples.map(p=>p.terminalId)];
    for(const row of rows.slice(0,6)){
      const p={source:modes[mode][0]};
      for(const k of ['realName','nickname','identity','region','bio','description',...Object.keys(fields)]){
        p[k]=typeof row?.[k]==='string'?row[k].trim().slice(0,500):'';
      }
      if(!p.realName||!p.identity||!p.description||!p.deed||!p.reason)continue;
      if(mode==='search' && p.realName==='未公开' && !p.nickname)continue;
      p.nickname ||= p.realName;
      p.moments=Array.isArray(row.moments)?row.moments.slice(0,1).filter(m=>typeof m?.content==='string').map(m=>({content:m.content.slice(0,500),time:String(m.time||'').slice(0,40)})):[];
      const same=known.find(a=>a.realName===p.realName && (a.terminalId===row.terminalId || (a.identity===p.identity&&a.organization===p.organization)));
      p.terminalId=same?.terminalId||S.generateUniqueTerminalId({...p,terminalId:row.terminalId},used);
      if(hits.some(h=>h.p.terminalId===p.terminalId))continue;
      used.push(p.terminalId);
      known.push(p);
      if(mode!=='search' && st.friends.some(f=>f.terminalId===p.terminalId))continue;
      const merged={...p,...same,reason:p.reason};
      hits.push({p:merged,why:p.reason});
    }
    if(rows.length&&!hits.length)throw Error('本次没有完整的新档案，请重新查找');
    return hits;
  }

  function render(el,app,addFriend){
    const store=app.store,st=store.getState();
    if(!sessions.has(st))sessions.set(st,{mode:'nearby',q:'',results:{}});
    const ui=sessions.get(st),mode=ui.mode,searching=mode==='search';
    const host=app.bridge.isHostMode?.() && mode!=='encounter';
    const rows=ui.results[mode] || [];
    const disabled=ui.busy?' disabled':'';
    const buttons=Object.entries(modes).map(([key,[name,path]])=>
      '<button data-find="'+key+'" aria-pressed="'+(key===mode)+'"'+disabled+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+name+'</button>').join('');
    const cards=rows.map(({p:raw,why},i)=>{
      const p=st.profiles[raw.terminalId]||raw,added=st.friends.some(f=>f.terminalId===p.terminalId);
      return '<article><button class="gd-open" data-person="'+i+'"><img alt="" src="'+esc(S.getActiveAvatar(p))+'"><span><strong>'+esc(p.realName||p.nickname)+'</strong> '+esc(p.nickname!==p.realName?p.nickname:'')+
        '<small>'+esc([p.identity,p.organization].filter(Boolean).join(' · ')||p.terminalId)+'</small></span></button>'+
        '<p>'+esc(why)+'</p><footer><button class="gc-btn" data-person="'+i+'">人物档案</button><button class="gc-btn primary" data-'+(added?'chat':'add')+'="'+i+'"'+disabled+'>'+(added?'发消息':'＋ 加好友')+'</button></footer></article>';
    }).join('');
    const empty=ui.busy?'查找中…':'无可添加角色，请点击「刷新/搜索」按钮查找。';
    el.innerHTML='<section class="gd-page"><nav aria-label="找人方式">'+buttons+'</nav>'+
      '<div class="gd-results" aria-live="polite">'+
      (ui.error?'<p role="alert">'+esc(ui.error)+'</p>':'')+
      (cards?'<div class="gd-grid">'+cards+'</div>':'<div class="gd-empty">'+empty+'</div>')+'</div>'+
      '<div class="gd-actions">'+
      (searching?'<input id="gd-q" maxlength="100" aria-label="姓名或事迹" placeholder="输入姓名或事迹" value="'+esc(ui.q)+'"'+disabled+'>':'')+
      '<button type="button" class="gc-btn primary" id="gd-ref"'+disabled+'>'+(ui.busy?'查找中…':searching?'搜索':'刷新')+'</button></div></section>';
    el.querySelectorAll('[data-find]').forEach(b=>b.onclick=()=>{
      ui.mode=b.dataset.find;ui.error='';app.rerender();
    });
    const input=el.querySelector('#gd-q');
    if(input){
      input.oninput=()=>{ui.q=input.value;};
      input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)run();};
    }
    async function run(){
      if(ui.busy)return;
      const q=ui.q.trim();
      if(searching&&!norm(q)){input.focus();return;}
      ui.error='';ui.busy=true;
      const current=()=>app.ready&&app.store===store&&store.getState()===st;
      try{
        let hits=searching?search(st,q,!host):[];
        if(host&&!hits.length){
          delete ui.results[mode];
          app.rerender();
          const ctx=await app.ensureGardenContext(true);
          if(!current())return;
          if(!ctx || (app.snapshot?.chatId && ctx.chatId!==app.snapshot.chatId))throw Error('当前存档上下文不可用');
          const messages=prompt(st,ctx,mode,q);
          const res=await app.bridge.request('api:call',{messages,options:{maxTokens:3000}});
          if(!current())return;
          hits=fromResponse(st,mode,window.LPGardenPrompts.parseAIResponse(res?.text));
          for(const {p} of hits)st.profiles[p.terminalId]=p;
          await store.saveAll();
        }else if(!searching)hits=local(st,mode,rows);
        ui.results[mode]=hits;
      }catch(err){ui.error=err.message||'查找失败';}
      finally{ui.busy=false;if(current())app.rerender();}
    }
    el.querySelector('#gd-ref').onclick=run;
    const grid=el.querySelector('.gd-grid');
    if(grid)grid.onclick=async ev=>{
      const b=ev.target.closest('button');
      if(!b||ui.busy)return;
      const d=b.dataset, raw=rows[d.person??d.add??d.chat].p, id=raw.terminalId;
      const p=st.profiles[id] ||= {...raw};
      if(d.person!=null)return app.openSubView('profile:'+id);
      if(d.chat!=null)return app.openSubView('chat:'+id);
      addFriend(st,p);
      try{await store.saveAll();if(store===app.store)app.showToast('已添加好友 · '+(p.realName||p.nickname));}
      catch(err){app.showToast(err.message);}
      if(store===app.store)app.rerender();
    };
  }
  window.GardenDiscovery={render,details,search,prompt,fromResponse};
})();
