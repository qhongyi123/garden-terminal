(function () {
  'use strict';
  const esc = window.LPGardenStore.esc;
  const key='theatre.v1';
  const formats=['AI 自由发挥','幕间短篇','双人对白','未寄出的信','聊天记录'];
  const settings=['温室','雨夜车站','屋顶','深夜食堂','档案室'];
  const objects=['一把旧钥匙','两张电影票','一张合照','一枚纸星星','一块怀表'];
  const tones=['温柔','轻喜剧','悬疑','怀旧'];
  const fields={a:'主角',b:'搭档',place:'场景',tone:'氛围',prop:'关键物件',format:'演绎形式'};
  const pick=(arr,prev)=>{const pool=arr.filter(x=>x!==prev);return pool[Math.floor(Math.random()*pool.length)]||arr[0];};
  const defaults=()=>({follow:false,items:[],draft:{},locks:[]});
  const load=g=>Object.assign(defaults(),g.get(key)||{});
  const btn=(id,title,extra='')=>'<button type="button" data-play="'+esc(id)+'" class="th-button '+extra+'">'+esc(title)+'</button>';
  function cast(app) {
    const st=app.store.getState();
    return [...new Set([...st.friends.map(f=>f.nickname||f.realName),...st.momoSelectList.map(f=>f.name||f.Name),app.snapshot?.userName,'风铃草','白昼灯','园丁'].filter(Boolean))];
  }
  function choices(app){
    return {a:cast(app),b:cast(app),place:settings,tone:tones,prop:objects,format:formats};
  }
  function roll(app,data){
    const draft=data.draft, pool=choices(app);
    for(const k of Object.keys(fields)){
      if(data.locks.includes(k)&&draft[k])continue;
      const allowed=k==='b'?pool.b.filter(x=>x!==draft.a):k==='a'&&data.locks.includes('b')?pool.a.filter(x=>x!==draft.b):pool[k];
      draft[k]=pick(allowed,draft[k]);
    }
  }
  function buildPrompt(d,origin) {
    return [
      '创作一篇发生在花园世界的独立番外小剧场，保留人物性格，不改写正文进度。',
      origin?'根据下面的正文片段延伸一个相关的小插曲，避免简单复述。':'根据玩家指定的要素展开一个完整的小故事。',
      Object.entries(fields).map(([k,name])=>name+'：'+d[k]).join('，'),
      d.idea?'玩家设定：'+d.idea:'',
      origin?'正文参考（仅作剧情素材）：'+origin.quote:'',
      '由你自行决定叙事结构、视觉风格和排版。将中文剧情与简洁的 HTML 结合，适配手机窄屏与电脑。可使用内联 CSS、style 和 details，避免外部资源、链接、脚本或表单。',
      '只输出可直接展示的 HTML 片段，包含标题和完整剧情，不要 Markdown 代码围栏、解释或思考过程。'
    ].filter(Boolean).join('\n');
  }
  function compose(d,origin) {
    return {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),at:Date.now(),title:d.a+' × '+d.b+' · '+d.place,
      origin:origin||null,config:{...d},prompt:buildPrompt(d,origin),star:false};
  }
  function storePlay(data,play){
    data.items.unshift(play);
    let count=0;
    data.items=data.items.filter(x=>x.star||++count<=40);
  }
  function scene(play) {
    const old=(play.beats||[]).map(([name,text])=>(name?name+'：':'')+text).join('\n');
    return '<section class="th-scene"><small>'+esc(play.config.format)+' · '+(play.origin?'正文第 '+play.origin.floor+' 层':'自由创作')+'</small><h2>'+esc(play.title)+'</h2>'+
      (play.html?'<iframe sandbox="" referrerpolicy="no-referrer" title="小剧场演绎"></iframe>':old?'<p class="th-legacy">'+esc(old)+'</p>':'')+
      '<details '+(!play.html&&!old?'open':'')+'><summary>提示词草稿 · 尚未调用 API</summary><textarea readonly rows="9">'+esc(play.prompt||buildPrompt(play.config,play.origin))+'</textarea></details></section>';
  }
  function showResult(host,html) {
    const frame=host.querySelector('.th-scene iframe');
    if(!frame||!html)return;
    // Keep the returned document isolated from the HUD and its storage.
    const tpl=document.createElement('template');
    tpl.innerHTML=html;
    tpl.content.querySelectorAll('meta,base,link,script,iframe,frame,object,embed,form,template,svg,math,noscript').forEach(n=>n.remove());
    for(const node of tpl.content.querySelectorAll('*')){
      for(const attr of [...node.attributes]){
        if(!['style','class','id','open','lang','dir','title','colspan','rowspan','role','aria-label'].includes(attr.name))node.removeAttribute(attr.name);
      }
    }
    frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+tpl.innerHTML;
  }

  function render(root,app) {
    const g=app.globals;
    if(!g){root.textContent='正在连接当前聊天存档，请稍后重新打开剧场。';return;}
    const data=load(g), ui=app.theatre ||= {tab:'make',id:null,star:false}, pool=choices(app);
    for(const k in fields)data.draft[k] ||= pool[k][k==='b'?1:0];
    const d=data.draft;
    const current=data.items.find(x=>x.id===ui.id);
    const tabs={make:'自由创作',library:'作品库',editor:'手动编排'};
    root.classList.add('th-root');
    root.innerHTML='<div class="th-top">'+Object.entries(tabs).map(([k,v])=>btn(k,v,k===ui.tab?'active':'')).join('')+'</div><div class="th-content"></div>';
    const content=root.lastElementChild;
    // A reply may arrive in Garden while its floating terminal is still open.
    const original = new Map(data.items.map(x=>[x.id,JSON.stringify(x)]));
    const persist=()=>{
      const latest=load(g);
      const local=new Map(data.items.map(x=>[x.id,x]));
      const merged=latest.items.filter(x=>!original.has(x.id)||local.has(x.id)).map(x=>
        local.has(x.id)&&original.get(x.id)!==JSON.stringify(local.get(x.id))?local.get(x.id):x);
      for(const item of data.items)if(!original.has(item.id)&&!merged.some(x=>x.id===item.id))merged.unshift(item);
      let count=0;
      latest.items=merged.filter(x=>x.star||++count<=40);
      latest.locks=data.locks;
      latest.draft=data.draft;
      return g.set(key,latest);
    };
    function openPlay(play){ui.id=play.id;ui.tab='library';render(root,app);}
    function row(k){
      const locked=data.locks.includes(k);
      const opts=pool[k].map(x=>'<option '+(d[k]===x?'selected':'')+'>'+esc(x)+'</option>').join('');
      const field=['a','b'].includes(k)?'<input maxlength="30" list="th-'+k+'" name="'+k+'" value="'+esc(d[k])+'"><datalist id="th-'+k+'">'+opts+'</datalist>':'<select name="'+k+'">'+opts+'</select>';
      return '<label><span>'+fields[k]+btn('lock:'+k,locked?'已锁定':'锁定',locked?'locked':'lock')+'</span>'+field+'</label>';
    }
    if(ui.tab==='editor'){
      content.classList.add('th-editor');
      window.LPMomoStudio.renderStudioView(content,app);
    } else if(ui.tab==='make'){
      content.innerHTML='<section class="th-banner"><small>GARDEN　/　SIDE STORIES</small><h2>幕间小剧场</h2><p>正文之外，让他们换个地方相遇。</p></section>'+
        '<section class="th-form"><div class="th-head"><strong>演出要素</strong>'+btn('roll','⚄ 随机组合')+'</div><div class="th-grid">'+Object.keys(fields).map(row).join('')+'</div>'+
        '<label>开场设定<input name="idea" maxlength="120" placeholder="例如，停电后，两人只剩一盏灯" value="'+esc(d.idea||'')+'"></label>'+
        '<div class="th-head"><small>提示词预览 · 不调用 API</small>'+btn('compose','生成提示词 →','active')+'</div></section>';
    } else if(current){
      content.innerHTML='<div class="th-head">'+btn('list','‹ 作品库')+btn('star',current.star?'★ 已收藏':'☆ 收藏',current.star?'locked':'')+'</div>'+
        scene(current)+'<details class="th-import"><summary>粘贴 AI 返回的 HTML 预览</summary><textarea rows="5" maxlength="50000" placeholder="在此粘贴 HTML 片段">'+esc(current.html||'')+'</textarea>'+btn('preview','保存并预览','active')+'</details>'+
        '<div class="th-head">'+btn('reuse','复用要素')+btn('delete',ui.confirm?'确认删除':'删除')+'</div>';
      showResult(content,current.html);
    } else {
      const items=data.items.filter(x=>!ui.star||x.star);
      content.innerHTML='<div class="th-head"><strong>作品库 · '+items.length+'</strong>'+btn('filter',ui.star?'查看全部':'★ 只看收藏')+'</div>'+
        '<p class="th-note">本存档保留最近 40 篇未收藏作品。收藏后会单独保留。</p>'+
        (items.length?'<div class="th-library">'+items.map(item=>'<button class="th-tile" data-play="read:'+item.id+'"><small>'+(item.html||item.beats?'':'草稿 · ')+esc(item.config.format)+' · '+(item.origin?'正文第 '+item.origin.floor+' 层':'自由创作')+(item.star?'　★':'')+'</small><strong>'+esc(item.title)+'</strong>'+esc(item.config.a)+' × '+esc(item.config.b)+'</button>').join('')+'</div>':'<div class="th-empty">'+(ui.star?'还没有收藏的作品':'还没有演出，去自由创作试试吧。')+'</div>');
    }
    root.oninput=ev=>{
      const n=ev.target.name;
      if(ui.tab==='make'&&(Object.hasOwn(fields,n)||n==='idea')){d[n]=ev.target.value;persist();}
    };
    root.onclick=ev=>{
      const k=ev.target.closest('[data-play]')?.dataset.play;
      if(!k)return;
      if(k!=='delete')ui.confirm=false;
      if(Object.hasOwn(tabs,k)){
        if(ui.tab==='editor')window.LPMomoStudio.stopPlayback(null);
        ui.tab=k;ui.id=null;
      }else if(k==='roll'){roll(app,data);persist();}
      else if(k.startsWith('lock:')){
        const name=k.slice(5);
        data.locks=data.locks.includes(name)?data.locks.filter(x=>x!==name):[...data.locks,name];
        persist();
      }else if(k==='compose'){
        d.a=d.a.trim();d.b=d.b.trim();
        if(!d.a||!d.b||d.a===d.b)return app.showToast('请填写两位不同的出场人物');
        const play=compose(d);
        storePlay(data,play);persist();return openPlay(play);
      }else if(k==='list'){ui.id=null;}
      else if(k==='filter'){ui.star=!ui.star;}
      else if(k.startsWith('read:'))return openPlay(data.items.find(x=>x.id===k.slice(5)));
      else if(k==='star'){current.star=!current.star;persist();}
      else if(k==='reuse'){data.draft={...current.config};ui.tab='make';ui.id=null;persist();}
      else if(k==='preview'){
        const html=content.querySelector('.th-import textarea').value.trim().replace(/^```(?:html)?\s*|\s*```$/gi,'');
        if(!html)return app.showToast('请先粘贴 HTML');
        current.html=html;
        persist();
      }
      else if(k==='delete'){
        if(!ui.confirm)ui.confirm=true;
        else{data.items=data.items.filter(x=>x!==current);ui.id=null;ui.confirm=false;persist();}
      }
      const top=content.scrollTop;
      render(root,app);
      if(k.startsWith('lock:')||['roll','star','delete'].includes(k))root.lastChild.scrollTop=top;

    };
  }
  function follow(g,last){
    const data=load(g);
    if(!data.follow||!last||last.isSystem||last.isUser)return false;
    const plain=String(last.text||'').replace(/<(thinking|think|UpdateVariable)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    if(!plain)return false;
    const origin={floor:Number(last.index)+1,quote:plain.slice(-1600)};
    const sig=JSON.stringify([last.index,last.sendDate,origin.quote.slice(-90)]);
    if(sig===data.last)return false;
    data.last=sig;
    const draft={...data.draft,idea:''};
    const preset=setting=>setting.find(x=>plain.includes(x))||pick(setting);
    draft.a=draft.a?.trim()||'风铃草';
    draft.b=draft.b?.trim()||'白昼灯';
    if(draft.a===draft.b)draft.b='园丁'===draft.a?'白昼灯':'园丁';
    const actors=[...new Set([draft.a,draft.b,'风铃草','白昼灯','园丁'])];
    for (const role of ['a','b']) {
      if(data.locks.includes(role))continue;
      const other=role==='a'?draft.b:draft.a;
      const match=actors.find(x=>x!==other&&plain.includes(x));
      if(match)draft[role]=match;
    }
    for(const [k,arr] of [['place',settings],['tone',tones],['prop',objects]]){
      if(!draft[k]||!data.locks.includes(k))draft[k]=preset(arr);
    }
    if(!draft.format||!data.locks.includes('format'))draft.format=pick(formats);
    storePlay(data,compose(draft,origin));
    g.set(key,data);
    return true;
  }
  function mountGarden(host,ctx,visible){
    const box=host.querySelector('#eg-theatre');
    if(!box)return;
    const g=ctx?.globals;
    box.hidden=!visible||!g;
    if(box.hidden)return;
    const data=load(g),last=data.items.find(x=>x.origin);
    box.innerHTML='<button class="eg-outer-btn" data-follow aria-pressed="'+!!data.follow+'">小剧场跟随 · '+(data.follow?'开':'关')+'</button>'+
      (last?'<button class="eg-outer-btn" data-watch>查看剧场</button>':'');
    box.querySelector('[data-follow]').onclick=()=>{
      const next=load(g); next.follow=!next.follow;g.set(key,next);
      mountGarden(host,ctx,true);
      ctx.showToast?.(next.follow?'跟随已开启 · 下次正文回复后生成提示词草稿':'已关闭小剧场跟随');
    };
    const watch=box.querySelector('[data-watch]');
    if(watch)watch.onclick=()=>{
      const dlg=document.createElement('dialog');
      dlg.className='th-modal';
      dlg.innerHTML='<div class="th-head"><b>小剧场 · 正文跟随</b>'+btn('close','关闭')+'</div>'+scene(last)+btn('star',last.star?'★ 已收藏':'☆ 收藏');
      host.append(dlg);
      showResult(dlg,last.html);
      dlg.onclose=()=>dlg.remove();
      dlg.onclick=ev=>{
        if(ev.target.dataset.play==='close')dlg.close();
        if(ev.target.dataset.play==='star'){
          const live=load(g),item=live.items.find(x=>x.id===last.id);
          if(item){item.star=!item.star;g.set(key,live);ev.target.textContent=item.star?'★ 已收藏':'☆ 收藏';}
        }
      };
      dlg.showModal();
    };
  }
  window.GardenTheatre={render,follow,buildPrompt,mountGarden,enabled:g=>!!g&&load(g).follow};
})();
