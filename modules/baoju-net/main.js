(function () {
  'use strict';

  const key = 'baojuNet.v1';
  const sections = {home:'爆菊网',hall:'会员制影厅',forum:'爆菊论坛',me:'个人主页'};
  const categories = ['纪实','生活','音乐','短剧','科技','旅行'];
  const library = {posts:'我的发布',drafts:'草稿箱',stars:'收藏'};
  const art = {
    home:'M4 5h16v14H4z M10 9l5 3-5 3z',
    hall:'M3 7l5 4 4-7 4 7 5-4-2 11H5z M6 21h12',
    forum:'M3 4h18v13H9l-5 4v-4H3z M7 9h10M7 13h6',
    me:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    back:'M10 5l-7 7 7 7M4 12h17',plus:'M4 12h16M12 4v16',
    star:'M6 3h12v18l-6-4-6 4z', edit:'M4 16L16 4l4 4L8 20H4zM14 6l4 4',
    next:'M9 5l7 7-7 7', hot:'M3 17l6-6 4 4 8-9M14 6h7v7',
    eye:'M2 12Q12-2 22 12 12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    film:'M3 4h18v16H3z M8 4v16m8-16v16M3 9h5m8 0h5M3 15h5m8 0h5',
    camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    sound:'M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4',
    drama:'M3 7l17-4 1 5-17 4zM4 12v9h17v-9zM8 6l3 4m3-5 3 4',
    chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    map:'M3 19l5-10 4 7 4-12 6 15zM4 5h3',
    shine:'M11 2q1 9 9 10-8 1-9 10Q10 13 2 12q8-1 9-10M20 2v5m-2.5-2.5h5'
  };
  const catIcons=['film','camera','sound','drama','chip','map'];
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[k]+'"/></svg>';
  const logo='<svg class="bj-logo" viewBox="-20 -20 40 40" aria-hidden="true">'+
    Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" d="M-1-8Q-5-16 2-19L3-10Z" fill="hsl('+(264+i*5)+' 100% 73%)"/>').join('')+
    '<path fill="white" d="M-4-6 6 0-4 6Z"/></svg>';
  const btn=(action,text,cls='',label='')=>'<button type="button" data-bj="'+esc(action)+'" class="'+cls+'"'+(label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':'')+'>'+text+'</button>';
  const count=n=>n>=10000?(n/10000).toFixed(1)+'万':String(n);
  const date=t=>new Date(t).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
  const options=(items,sel)=>Object.entries(items).map(([v,label])=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(label)+'</option>').join('');
  const opts=items=>Object.fromEntries(items.map(x=>[x,x]));
  // The two channels share a text catalogue. Forum data is deliberately separate.
  const examples=[
    ['home',0,'天幕下的末班车','环线放映室',128400,'23 点 47 分，末班列车驶离雏菊站。我们把镜头留在最后一节车厢，跟着夜班乘客穿过花园。'],
    ['home',1,'在蜜露之馆打工的第一天，学会了颠锅','橙子同学',32800,'从清晨备菜到午间出餐，一层食堂的第一份工作记录。'],
    ['home',2,'雨落在玻璃穹顶上，刚好是四四拍','白噪花园',91200,'一段用雨声、站台提示音和自动门采样拼成的现场演奏。'],
    ['home',4,'拆开一台退役的花园终端，里面有什么？','零号频段',48100,'打开旧终端，看看早期的屏幕、外壳和存储模块。'],
    ['home',3,'如果明天没有铃声｜花园短剧 · 第 01 话','薄荷剧社',76500,'所有闹钟都在同一天停了下来。唯一准时到校的人却说，今天是星期天。'],
    ['home',5,'沿着花冠层步道走，能看到几个花区？','北纬七度',18600,'从东侧电梯出发，沿着最外圈的空中步道走到日落。'],
    ['home',0,'凌晨四点，谁在为整座花园开灯','夜行日志',59300,'跟随照明维护员走过一次完整的交班。'],
    ['home',1,'把阳台收拾成一座小温室','乔禾的叶片',5820,'三只旧木盒、几颗种子，还有一个阳光充足的下午。'],
    ['home',2,'路过中央广场时，听见了这段钢琴','晚风电台',24160,'收录一首在广场偶然听到的无名曲。'],
    ['hall',0,'云上温室的第七夜','穹顶影社',85200,'第七晚，温室里等候一年的花终于开了。镜头从月升一直留到晨雾漫过玻璃。'],
    ['hall',3,'遗失在月台的信｜导演剪辑版','薄荷剧社',34800,'三封寄给同一个人的信，分别抵达了三座不同的车站。'],
    ['hall',2,'在花开之前 · 空中花园不插电现场','晚风电台',67700,'没有扩音器的一晚，弦乐四重奏和风穿过长廊。'],
    ['hall',5,'穿过五座花区的空中回廊','环线放映室',41300,'一次从第一缕晨光到傍晚的长途散步。'],
    ['hall',4,'天幕如何点亮星空｜制作特辑','零号频段',22800,'走进光影展的幕后，看看一场人造流星雨如何排练。'],
    ['hall',1,'一间深夜食堂的春夏秋冬','拾光手记',71600,'四个季节，同一张靠窗的小桌。'],
    ['hall',0,'最后一座手动钟楼','北纬七度',8900,'老钟表师带我们爬上环线尽头的钟楼。'],
    ['hall',3,'开往昨天的电梯｜特别篇','第三站台',52600,'按下从未亮起的楼层按钮，电梯门在昨天下午打开。']
  ].map(([channel,cat,title,author,views,summary],i)=>({id:'sample'+i,channel,category:categories[cat],title,author,views,summary}));
  const boards=['全部版块','版块 A','版块 B','版块 C'];
  const topics=Array.from({length:9},(_,i)=>({id:i+1,board:boards[1+i%3],title:'主题标题占位 '+String(i+1).padStart(2,'0')}));

  function mount(root,ctx){
    const vars=ctx.globals;
    const data=vars?.get(key)||{profile:{name:'',bio:'',fans:0},posts:[],stars:[]};
    const nickname=()=>data.profile.name||ctx.snapshot?.userName||'花园用户';
    const author=v=>v.author||nickname();
    const find=id=>data.posts.find(v=>v.id===id)||examples.find(v=>v.id===id);
    const owned=v=>data.posts.includes(v);
    const feed=channel=>data.posts.filter(v=>!v.draft&&v.channel===channel).concat(examples.filter(v=>v.channel===channel));
    let tab='home',sub='posts',view=null,query='',category='全部',board=boards[0],sort='latest',scroll=0;
    let buffer=null,noticeTimer;
    const bar=()=>'<header class="bj-top"><div class="bj-brand">'+logo+'<b>BAOJU<span>.NET</span></b></div>'+
      (view?.page==='editor'?'':btn('new',icon('plus')+'<span>发布视频</span>','bj-primary bj-new','发布视频'))+
      btn('exit',icon('back')+'<span>返回主界面</span>','bj-exit','返回主界面')+'</header>';
    const nav=()=>'<nav class="bj-nav" aria-label="爆菊网导航">'+Object.entries(sections).map(([id,label])=>
      btn('tab:'+id,icon(id)+'<span>'+label+'</span>',tab===id?'is-on':'')).join('')+'</nav>';
    const back=()=>btn('back',icon('back')+'返回','bj-back');
    function notify(message){
      const box=root.querySelector('.bj-notice');
      if(!box||!root.isConnected)return;
      box.textContent=message;
      clearTimeout(noticeTimer);
      noticeTimer=setTimeout(()=>{box.textContent='';},2800);
    }
    async function persist(message){
      const saved=await vars?.set(key,data).catch(()=>false);
      if(root.isConnected&&root.isSameNode(portalEl?.querySelector('.bj-win'))&&ctx.globals===vars&&vars===hudCtxRef?.globals){
        notify(saved?message:'当前更改未写入存档');
      }
    }
    function star(v){
      const marked=data.stars.includes(v.id);
      return btn('star:'+v.id,icon('star'),'bj-icon'+(marked?' bj-marked':''),marked?'取消收藏':'收藏');
    }
    function videoRow(v){
      const i=categories.indexOf(v.category);
      const primary=v.draft?'edit:':'read:';
      const byline=[author(v),owned(v)?date(v.updated):'',tab==='me'?sections[v.channel]:''].filter(Boolean).map(esc).join(' · ');
      return '<article class="bj-row">'+btn(primary+v.id,
        '<span class="bj-cat bj-c'+i+'">'+icon(catIcons[i])+esc(v.category)+'</span>'+
        '<span class="bj-copy"><strong>'+esc(v.title)+'</strong><small>'+byline+'</small></span>'+
        (v.draft?'':'<small class="bj-views">'+icon('eye')+count(v.views)+'</small>'),'bj-open')+
        (owned(v)?btn('edit:'+v.id,icon('edit'),'bj-icon','编辑视频'):star(v))+'</article>';
    }
    function titleRows(){
      const q=query.toLowerCase().trim();
      const all=feed(tab).filter(v=>(category==='全部'||v.category===category)&&[v.title,author(v),v.category].join(' ').toLowerCase().includes(q));
      if(sort==='hot')all.sort((a,b)=>b.views-a.views);
      return all.map(videoRow).join('')||'<div class="bj-empty">没有匹配的标题'+btn('reset','清除筛选','bj-soft')+'</div>';
    }
    function channel(){
      const featured=examples.find(v=>v.channel===tab);
      const hot=feed(tab).filter(v=>v.id!==featured.id).sort((a,b)=>b.views-a.views).slice(0,5);
      return btn('read:'+featured.id,
        '<span class="bj-kicker">'+icon(tab==='hall'?'hall':'shine')+(tab==='hall'?'会员精选':'今日精选')+'</span>'+
        '<strong>'+featured.title+'</strong><span class="bj-sub">'+esc(featured.author)+'　·　'+count(featured.views)+' 次浏览</span>'+
        '<span class="bj-link">查看详情 '+icon('next')+'</span>','bj-hero')+
        '<div class="bj-columns"><section><div class="bj-tools">'+
        btn('sort:latest','最新',sort==='latest'?'is-on':'')+btn('sort:hot','热门',sort==='hot'?'is-on':'')+
        '<label class="bj-search">'+icon('search')+'<input type="search" autocomplete="off" aria-label="搜索标题或作者" placeholder="搜索标题或作者" value="'+esc(query)+'"></label>'+
        '<select class="bj-select" aria-label="按分类筛选" data-select="category">'+options(opts(['全部',...categories]),category)+'</select></div>'+
        '<div class="bj-list">'+titleRows()+'</div></section>'+
        '<aside class="bj-rank"><h3>'+icon('hot')+(tab==='hall'?'影厅热榜':'站内热榜')+'</h3>'+
        hot.map((v,i)=>btn('read:'+v.id,'<b>0'+(i+1)+'</b><span>'+esc(v.title)+'</span>','bj-hit')).join('')+'</aside></div>';
    }
    function video(v){
      const mine=owned(v);
      return back()+'<article class="bj-detail"><div class="bj-eyebrow">'+icon(v.channel)+' '+sections[v.channel]+'　/　'+esc(v.category)+'</div>'+
        '<h1>'+esc(v.title)+'</h1><div class="bj-info"><span>'+esc(author(v))+'</span><small>'+count(v.views)+' 次浏览</small>'+star(v)+'</div>'+
        '<h3>视频简介</h3><p>'+esc(v.summary||'暂未填写简介')+'</p>'+
        (mine?btn('edit:'+v.id,icon('edit')+'编辑视频','bj-primary'):'')+'</article>';
    }
    function forum(){
      return '<div class="bj-forum"><h2>'+icon('forum')+'爆菊论坛</h2><div class="bj-boards">'+boards.map((b,i)=>btn('board:'+i,b,board===b?'is-on':'')).join('')+'</div>'+
        '<div class="bj-table"><div class="bj-topic bj-head"><span>主题</span><span>作者</span><span>回复 / 浏览</span><span>最后回复</span></div>'+
        topics.filter(t=>board===boards[0]||t.board===board).map(t=>btn('topic:'+t.id,
          '<span><b>'+ (t.id===1?'置顶':t.id===2?'精华':t.board)+'</b>'+t.title+'<small>'+t.board+' · 作者占位</small></span><span>作者占位</span><span>— / —</span><span>时间占位</span>','bj-topic')).join('')+'</div></div>';
    }
    function thread(t){
      return back()+'<section class="bj-detail"><div class="bj-eyebrow">爆菊论坛 / '+t.board+'</div><h2>'+t.title+'</h2>'+
        ['主帖正文占位','回复内容占位','回复内容占位'].map((text,i)=>'<article class="bj-reply"><small>'+(i?'回复者占位':'作者占位')+' · 时间占位　#'+(i+1)+'</small><p>'+text+'</p></article>').join('')+'</section>';
    }
    function profile(){
      const lists={posts:data.posts.filter(v=>!v.draft),drafts:data.posts.filter(v=>v.draft),stars:data.stars.map(find).filter(v=>v&&!v.draft)};
      const empty={posts:'还没有发布作品',drafts:'还没有保存草稿',stars:'还没有收藏视频'};
      return '<div class="bj-profile"><div class="bj-identity"><div class="bj-avatar">'+esc(Array.from(nickname())[0])+'</div>'+
        '<div><h2>'+esc(nickname())+'</h2><p>'+esc(data.profile.bio||'还没有填写个人简介')+'</p></div></div>'+
        '<div class="bj-stats"><b>'+count(data.profile.fans)+'</b> 粉丝 <b>'+lists.posts.length+'</b> 作品</div>'+
        '<div class="bj-actions">'+btn('profile',icon('edit')+'编辑资料','bj-soft')+btn('new',icon('plus')+'发布视频','bj-primary')+'</div></div>'+
        '<div class="bj-tabs">'+Object.entries(library).map(([id,name])=>btn('shelf:'+id,name+' '+lists[id].length,id===sub?'is-on':'')).join('')+'</div>'+
        (lists[sub].map(videoRow).join('')||'<div class="bj-empty">'+empty[sub]+(sub==='stars'?btn('tab:home','浏览视频','bj-soft'):'')+'</div>');
    }
    function editor(){
      const isProfile=view.page==='profile';
      const published=buffer.id&&!buffer.draft;
      const action=isProfile?'编辑资料':published?'编辑视频':buffer.id?'继续编辑草稿':'发布视频';
      const fields=isProfile?
        '<label>昵称<input name="name" maxlength="20" placeholder="'+esc(ctx.snapshot?.userName||'花园用户')+'" value="'+esc(buffer.name)+'"></label>'+
        '<label>个人简介<textarea name="bio" rows="4" maxlength="160" placeholder="介绍一下自己">'+esc(buffer.bio)+'</textarea></label>':
        '<label>视频标题<input name="title" required maxlength="80" placeholder="给视频起个标题" value="'+esc(buffer.title)+'"></label>'+
        '<div class="bj-pair"><label>发布到<select name="channel">'+options({home:sections.home,hall:sections.hall},buffer.channel)+'</select></label>'+
        '<label>分类<select name="category">'+options(opts(categories),buffer.category)+'</select></label></div>'+
        '<label>视频简介<textarea name="summary" maxlength="1200" rows="5" placeholder="写下这部作品的故事…">'+esc(buffer.summary)+'</textarea></label>';
      return back()+'<form class="bj-form"><h2>'+action+'</h2>'+fields+
        (isProfile?'':'<small>标题和简介仅发布在当前聊天存档中，无需上传视频。</small>')+
        '<div class="bj-actions">'+(isProfile||published?'':'<button class="bj-soft" type="submit" value="draft">存为草稿</button>')+
        '<button class="bj-primary" type="submit" value="save">'+(isProfile||published?'保存修改':'确认发布')+'</button></div></form>';
    }
    function draw(y=0){
      let content;
      if(view?.page==='read')content=video(find(view.id));
      else if(view?.page==='topic')content=thread(topics[Number(view.id)-1]);
      else if(view)content=editor();
      else if(tab==='forum')content=forum();
      else if(tab==='me')content=profile();
      else content=channel();
      root.dataset.tab=tab;
      root.innerHTML=bar()+nav()+'<main class="bj-main">'+content+'</main><div class="bj-notice" role="status"></div>';
      root.querySelector('.bj-main').scrollTop=y;
    }
    function resetFilters(){query='';category='全部';sort='latest';}
    function show(page,id){
      if(!view)scroll=root.querySelector('.bj-main').scrollTop;
      view={page,id};
      draw();
    }
    root.oninput=e=>{
      if(!e.target.matches('.bj-search input'))return;
      query=e.target.value;
      root.querySelector('.bj-list').innerHTML=titleRows();
    };
    root.onchange=e=>{
      if(e.target.dataset.select!=='category')return;
      category=e.target.value;
      root.querySelector('.bj-list').innerHTML=titleRows();
    };
    root.onsubmit=e=>{
      e.preventDefault();
      if(!buffer)return;
      const fields=Object.fromEntries(new FormData(e.target));
      let message;
      if(view.page==='profile'){
        Object.assign(data.profile,{name:fields.name.trim(),bio:fields.bio.trim()});
        message='个人资料已保存';
      }else{
        const title=fields.title.trim();
        if(!title){notify('请填写视频标题');e.target.elements.title.focus();return;}
        const draft=e.submitter?.value==='draft'&&(!buffer.id||buffer.draft);
        const item={
          id:buffer.id||'post-'+Date.now(),views:buffer.views||0,updated:Date.now(),
          title,summary:fields.summary.trim(),category:fields.category,channel:fields.channel,draft
        };
        data.posts=[item,...data.posts.filter(v=>v.id!==item.id)];
        message=draft?'草稿已保存':buffer.id&&!buffer.draft?'视频已更新':'已发布到'+sections[item.channel];
        sub=draft?'drafts':'posts';
      }
      buffer=null;view=null;tab='me';draw();persist(message);
    };
    root.onclick=e=>{
      const button=e.target.closest('button[data-bj]');
      if(!button)return;
      const [action,id]=button.dataset.bj.split(':');
      const y=root.querySelector('.bj-main').scrollTop;
      switch(action){
        case 'exit':closeBack();return;
        case 'tab':
          tab=id;sub='posts';view=null;buffer=null;resetFilters();break;
        case 'back':view=null;buffer=null;draw(scroll);return;
        case 'sort':sort=id;draw(y);return;
        case 'reset':resetFilters();break;
        case 'read':case 'topic':show(action,id);return;
        case 'star':{
          const remove=data.stars.includes(id);
          if(remove)data.stars=data.stars.filter(s=>s!==id);
          else data.stars.unshift(id);
          draw(y);persist(remove?'已取消收藏':'已添加到个人主页的收藏');return;
        }
        case 'board':board=boards[Number(id)];break;
        case 'shelf':sub=id;break;
        case 'profile':buffer={...data.profile};show('profile');return;
        case 'new':
          buffer={channel:tab==='hall'?'hall':'home',category:categories[0]};
          show('editor');return;
        case 'edit':{
          const post=find(id);
          if(!owned(post))return;
          buffer={...post};show('editor',id);return;
        }
        default:return;
      }
      draw();
    };
    draw();
  }

  let portalEl=null,hudCtxRef=null,enterTimer=null,closeTimer=null;
  const syncOrient=()=>{
    const root=portalEl?.querySelector('.bj-win');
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
    portalEl.id='bj-app-portal';
    portalEl.className='ef-stub-portal is-entering';
    portalEl.innerHTML='<div class="ef-stub-bg" aria-hidden="true"></div><div class="ef-stub-win bj-win"></div>';
    syncOrient();
    mount(portalEl.querySelector('.bj-win'),ctx);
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
    id:'baoju-net',name:'爆菊网',routePrefix:'bj:',
    wheel:{id:'bj:open',name:'爆菊网\nBaojuNet',icon:'forum',order:55},
    getMeta(){return {kicker:'GHUD / BAOJU',title:'爆菊网',code:'BJN-01'};},
    onEvent(event,_payload,ctx){
      if(!portalEl)return;
      const root=portalEl.querySelector('.bj-win');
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
