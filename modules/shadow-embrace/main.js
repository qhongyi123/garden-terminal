(function(){
  'use strict';
  const jobs=[
    [407,'采集','收集天幕下的雨声','白塔声像馆','花冠层 · 北侧回廊',480,'请在第一场夜雨里，记录雨滴落在玻璃穹顶、金属长椅和石阶上的声音。交付三段录音，标注采集地点。','回廊夜里很安静，录音里保留远处的钟声就好。'],
    [406,'寻物','找回遗落的银叶书签','林间客','环线 · 雏菊站',260,'一本借来的诗集中夹着祖母的银叶书签。请向车站失物处询问，找到后交给值班员代为保管。','书签背面刻有一轮小小的月亮。'],
    [405,'修复','修复第七温室的旧照片','穹顶影社','云上温室',720,'为温室周年展修复一组褪色的黑白照片。保留原本的颗粒和边缘日期，交付修复副本。','原片已经扫描好了，我希望它们保留旧时的质感。'],
    [404,'递送','把迟到的信送往钟楼','拾光邮局','花萼层 · 旧钟楼',350,'把一封迟到了十年的回信交给钟楼管理员，带回一张盖有钟楼纪念章的回执。','管理员每天傍晚都会在大厅整理明信片。'],
    [403,'采集','绘制月光花的花期图谱','露庭','东区植物园',540,'观察园中三处月光花，记录花瓣在月升前后的变化，绘成一页图谱。','请在步道上观察，不需要采摘。'],
    [402,'寻物','寻找剧场散失的尾页','薄荷剧社','旧剧场 · 排练室',300,'排练结束后手写剧本少了尾页。请在排练室和道具室寻找，并将它交回前台。','纸页是淡蓝色的，右上角有一朵花。'],
    [401,'修复','让八音盒重新歌唱','十一月','中央广场',650,'修复纪念展上的木制八音盒，保留盒盖内的手绘星图。','能听完整一曲就好，不必重新上漆。']
  ].map(([id,kind,title,client,place,pay,desc,hello])=>({id,kind,title,client,place,pay,desc,hello}));
  const icons={
    hall:'M4 6h16v15H4zM9 6V3h6v3M8 11h8M8 16h5',
    chat:'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6',
    orders:'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h5',
    me:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
    next:'M9 5l7 7-7 7',back:'M11 5l-7 7 7 7M4 12h16',
    close:'M5 5l14 14M19 5L5 19',send:'M3 4l18 8-18 8 3-8zM6 12h14',
    采集:'M2 10v4M6 7v10M10 3v18M14 8v8M18 5v14M22 10v4',
    寻物:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20zM17 7l-3 7-7 3 3-7z',
    修复:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M15 8h2M11 4l1 3-2 2',
    递送:'M2 5h20v14H2zM2 5l10 9L22 5M2 19l7-8M22 19l-7-8',
    mark:'M12 1L2 15l10 8 10-8zM12 1v22M2 15l10-5 10 5M6 9l6 8 6-8'
  };
  const icon=k=>'<svg class="se-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
  const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn=(k,s,cls='',label='')=>'<button type="button" class="'+cls+'" data-se="'+k+'"'+(label?' aria-label="'+label+'" title="'+label+'"':'')+'>'+s+'</button>';
  const tabs={hall:'委托大厅',chat:'私聊',orders:'订单',me:'个人主页'};
  const key='shadowEmbrace.v1';
  function mount(root,ctx){
    const vars=ctx.globals;
    const state=vars?.get(key)||{name:'',bio:'',orders:{},threads:{}};
    const name=()=>state.name||ctx.snapshot?.userName||'匿名行者';
    let tab='hall',filter='全部',page='',job,scroll=0;
    const stage=j=>state.orders[j.id]||'可接取';
    const completed=()=>jobs.filter(j=>stage(j)==='已完成');
    const active=()=>jobs.filter(j=>stage(j)==='进行中');
    function save(){
      Promise.resolve(vars?.set(key,state)).catch(()=>false).then(ok=>{
        if(!ok&&root.isConnected&&vars===hudCtxRef?.globals)ctx.showToast?.('当前更改未能写入存档');
      });
    }
    const meta=j=>'SE / '+j.id+'　 ·　'+j.kind;
    const reward=j=>'<span class="se-pay"><b>'+j.pay+'</b> 花园币</span>';
    const row=j=>btn('job:'+j.id,'<span class="se-tile">'+icon(j.kind)+'</span><span class="se-copy"><small>'+meta(j)+'</small><strong>'+j.title+'</strong><small>'+j.client+'　·　'+j.place+'</small></span><span class="se-end">'+reward(j)+'<small>'+stage(j)+'</small></span>'+icon('next'),'se-row');
    const filters=items=>'<div class="se-filters">'+items.map(x=>btn('filter:'+x,x,filter===x?'on':'')).join('')+'</div>';
    const empty=s=>'<div class="se-empty">'+icon('mark')+s+btn('tab:hall','浏览委托','se-soft')+'</div>';
    function hall(){
      const list=jobs.filter(j=>!state.orders[j.id]&&(filter==='全部'||j.kind===filter));
      return '<div class="se-scenery"><small>COMMISSION　 /　 01</small><h1>委托大厅</h1><span>开放委托　'+String(jobs.length-Object.keys(state.orders).length).padStart(2,'0')+'　 ·　 进行中　'+active().length+'</span></div>'+
        filters(['全部','采集','寻物','修复','递送'])+(list.map(row).join('')||empty('暂无可接取的委托'));
    }
    function orders(){
      const list=jobs.filter(j=>state.orders[j.id]&&(filter==='全部'||stage(j)===filter));
      return '<small>ORDERS　 /　 03</small><h1>我的订单</h1>'+filters(['全部','进行中','已完成'])+(list.map(row).join('')||empty('这里还没有订单'));
    }
    function inbox(){
      const list=jobs.filter(j=>state.threads[j.id]).sort((a,b)=>state.threads[b.id].time-state.threads[a.id].time);
      return '<small>MESSAGES　 /　 02</small><h1>私聊</h1>'+ (list.map(j=>btn('talk:'+j.id,'<span class="se-avatar">'+j.client[0]+'</span><span class="se-copy"><strong>'+j.client+'</strong><small>'+j.title+'</small><span>'+escape(state.threads[j.id].lines.at(-1)||j.hello)+'</span></span>'+icon('next'),'se-row')).join('')||empty('打开委托详情，即可联系委托人'));
    }
    function profile(){
      return '<div class="se-scenery"><small>PROFILE　 /　 04</small><h1>'+escape(name())+'</h1>'+btn('edit','编辑资料','se-soft')+'</div><p>'+escape(state.bio||'尚未填写个人简介')+'</p><div class="se-stats">'+[['进行中',active().length],['已完成',completed().length],['累计报酬',completed().reduce((n,j)=>n+j.pay,0)]].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join('')+'</div><h2>履约记录</h2>'+(completed().map(row).join('')||empty('暂无已完成的委托'));
    }
    function detail(){
      return '<div class="se-scenery"><small>'+meta(job)+'　 ·　'+stage(job)+'</small><h1>'+job.title+'</h1>'+reward(job)+'</div><h2>委托说明</h2><p>'+job.desc+'</p><p>委托人　'+job.client+'<br>地点　　 '+job.place+'</p><div class="se-actions">'+btn('talk:'+job.id,'联系委托人','se-soft')+
        (stage(job)==='已完成'?'':btn('action',state.orders[job.id]?'确认完成':'接取委托','se-mainbtn'))+'</div><small>本地模拟，仅记录订单报酬。</small>';
    }
    function talk(){
      return '<h2>'+job.client+'</h2>'+btn('job:'+job.id,'SE / '+job.id+'　'+job.title+icon('next'),'se-context')+'<div class="se-log"><p>'+job.hello+'</p>'+state.threads[job.id].lines.map(s=>'<p class="mine">'+escape(s)+'</p>').join('')+'</div><form class="se-send"><input name="text" maxlength="600" required autocomplete="off" placeholder="输入消息（仅本地记录）" aria-label="消息"><button class="se-mainbtn" aria-label="发送">'+icon('send')+'</button></form>';
    }
    function edit(){
      return '<form class="se-edit"><h2>编辑资料</h2><label>代号<input name="alias" maxlength="20" value="'+escape(state.name)+'" placeholder="'+escape(name())+'"></label><label>个人简介<textarea name="bio" maxlength="150" rows="4">'+escape(state.bio)+'</textarea></label><button class="se-mainbtn">保存资料</button></form>';
    }
    const views={hall,orders,chat:inbox,me:profile,job:detail,talk,edit};
    function draw(y=0){
      root.innerHTML='<header><div>'+icon('mark')+'暗影之拥</div><small>SHADOW EMBRACE</small>'+btn('exit',icon('close'),'','关闭应用')+'</header><div class="se-body"><nav>'+Object.entries(tabs).map(([k,v])=>btn('tab:'+k,icon(k)+v,tab===k?'on':'')).join('')+'</nav><main class="'+(page==='talk'?'se-conversation':'')+'">'+(page?btn('back',icon('back')+tabs[tab],'se-back'):'')+views[page||tab]()+'</main></div>';
      root.querySelector('main').scrollTop=y;
      const log=root.querySelector('.se-log');
      if(log)log.scrollTop=log.scrollHeight;
    }
    root.onclick=e=>{
      const b=e.target.closest('[data-se]');
      if(!b)return;
      const [k,id]=b.dataset.se.split(':');
      if(k==='exit')return closeBack();
      if(k==='tab'){tab=id;filter='全部';page='';}
      if(k==='filter')filter=id;
      if(k==='back'){page='';return draw(scroll);}
      if(['job','talk','edit'].includes(k)){
        if(!page)scroll=root.querySelector('main').scrollTop;
        page=k;
        job=jobs.find(j=>j.id===Number(id));
        if(k==='talk'&&!state.threads[id]){state.threads[id]={lines:[],time:Date.now()};save();}
      }
      if(k==='action'){
        const status=state.orders[job.id]?'已完成':'进行中';
        state.orders[job.id]=status;
        state.threads[job.id]??={lines:[],time:Date.now()};
        save();page='';tab='orders';filter=status;
      }
      draw();
    };
    root.onsubmit=e=>{
      e.preventDefault();
      const f=e.target.elements;
      if(page==='edit'){state.name=f.alias.value.trim();state.bio=f.bio.value.trim();page='';}
      else if(page==='talk'){
        if(!f.text.value.trim())return;
        state.threads[job.id].lines.push(f.text.value.trim());
        state.threads[job.id].time=Date.now();
      }else return;
      save();draw();root.querySelector('.se-send input')?.focus();
    };
    draw();
  }
  let portalEl=null,hudCtxRef=null,enterTimer=null,closeTimer=null;
  const syncOrient=()=>{
    const root=portalEl?.querySelector('.se-win');
    if(root)root.dataset.orientation=window.innerWidth>window.innerHeight?'landscape':'portrait';
  };
  const setFocus=on=>document.getElementById('ef-stage')?.classList.toggle('is-app-focus',on);
  function teardown(){
    if(!portalEl)return;
    clearTimeout(enterTimer);clearTimeout(closeTimer);
    enterTimer=closeTimer=null;
    setFocus(false);
    window.removeEventListener('resize',syncOrient);
    window.removeEventListener('orientationchange',syncOrient);
    portalEl.remove();portalEl=hudCtxRef=null;
  }
  function closeBack(){
    if(closeTimer||!portalEl)return;
    portalEl.classList.remove('is-entering');
    portalEl.classList.add('is-closing');
    closeTimer=setTimeout(()=>{
      if(hudCtxRef?.openSection)hudCtxRef.openSection('home');else teardown();
    },280);
  }
  function render(_body,ctx){
    if(typeof document==='undefined'||!document.body)return;
    teardown();hudCtxRef=ctx;
    portalEl=document.createElement('div');
    portalEl.id='se-app-portal';
    portalEl.className='ef-stub-portal is-entering';
    portalEl.innerHTML='<div class="ef-stub-bg" aria-hidden="true"></div><div class="ef-stub-win se-win"></div>';
    syncOrient();
    mount(portalEl.querySelector('.se-win'),ctx);
    portalEl.addEventListener('click',e=>{
      if(e.target===portalEl&&(!window.LPHudBehavior||window.LPHudBehavior.isBackdropExitEnabled()))closeBack();
    });
    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer=setTimeout(()=>portalEl?.classList.remove('is-entering'),460);
    window.addEventListener('resize',syncOrient,{passive:true});
    window.addEventListener('orientationchange',syncOrient,{passive:true});
  }
  window.LPHudModules?.register({
    id:'shadow-embrace',name:'暗影之拥',routePrefix:'se:',hideFromHome:true,
    wheel:{id:'se:open',name:'暗影之拥\nShadow',icon:'region',order:80,glitchFlip:true},
    getMeta(){return {kicker:'GHUD / SHADOW',title:'暗影之拥',code:'SHD-01'};},
    onEvent(event,_payload,ctx){
      if(!portalEl)return;
      const root=portalEl.querySelector('.se-win');
      if(event==='chat-context-changed'){
        root.replaceChildren();
        root.onclick=root.onsubmit=root.oninput=root.onchange=null;
        hudCtxRef={...hudCtxRef,globals:null};
      }else if(event==='snapshot-updated'&&ctx.globals&&ctx.globals!==hudCtxRef.globals){
        hudCtxRef={...ctx,openSection:hudCtxRef.openSection};
        mount(root,hudCtxRef);
      }
    },
    render,onLeave:teardown,destroy:teardown
  });
})();
