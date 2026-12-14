(function(){
  'use strict';
  const S=window.LPGardenStore, e=S.esc, drafts=new WeakMap();
  const paths={
    back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    camera:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    image:'M3 4h18v16H3z M3 17l5-5 4 4 4-6 5 6 M9 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    refresh:'M20 10a8 8 0 1 0-1 7 M20 4v6h-6',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    film:'M3 3h18v18H3z M7 3v18m10-18v18M3 8h4m10 0h4M3 16h4m10 0h4M10 9l4 3-4 3z'
  };
  function icon(key){
    const petals=['#ef7066','#eea137','#d5ba30','#71b952','#33b495','#4d98df','#8e74cc','#db74ab'];
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+
      (key==='circle'?petals.map((c,i)=>'<path transform="rotate('+i*45+' 12 12)" stroke="'+c+'" d="M5 5Q8 1 12 2L17 13"/>').join(''):'<path d="'+paths[key]+'"/>')+'</svg>';
  }
  // Layered hills and a wildflower meadow, scaled with the cover.
  function meadow(){
    const flowers=Array.from({length:55},(_,i)=>{
      const x=(i*173)%820,y=212+(i*71)%74,r=0.45+(i%5)*0.22;
      return '<g transform="translate('+x+' '+y+') scale('+r+')"><path d="M0 0q6 19 3 58" fill="none" stroke="#558764" stroke-width="2"/><path d="M3 23Q-12 20-12 10Q0 12 3 23" fill="#91b865"/><path d="M0-3C-10-18-16-1-4 0C-18 9-1 17 0 4C6 18 18 4 4 0C17-6 4-17 0-3" fill="'+(i%4?'#fffce4':'#ffae85')+'"/><circle r="3" fill="#eeb74e"/></g>';
    }).join('');
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 300"><defs><linearGradient id="air" x2="0" y2="1"><stop stop-color="#74bbc3"/><stop offset=".62" stop-color="#ffe6b6"/></linearGradient></defs><path fill="url(#air)" d="M0 0h800v300H0z"/><circle cx="300" cy="119" r="49" fill="#fff4cb"/><path fill="#fffbe2" opacity=".75" d="M28 80q65-9 84-22q43-12 68 9l83 13zM488 95q45 0 82-24q78-20 107 7l106 17z"/><path fill="#86b9aa" d="M0 143Q120 92 230 158T505 139T800 125V300H0"/><path fill="#539990" d="M0 186Q100 130 290 183T610 155T800 145V300H0"/><path fill="#c1cf79" d="M0 167Q150 170 380 208T800 168V300H0"/><path fill="#76aa6b" d="M0 252Q240 184 420 213T800 195V300H0"/><path stroke="#416863" stroke-width="2" fill="none" d="M372 83q6-2 10 4q4-7 10-6m12-15q5-1 8 4q4-6 9-5m-6 24q5-1 7 3q2-4 7-4"/>'+flowers+'</svg>';
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  const defaultCover=meadow();
  const button=(id,content,label='')=>'<button type="button" data-gm="'+id+'"'+(label?' aria-label="'+label+'" title="'+label+'"':'')+'>'+content+'</button>';
  function timeline(st){
    const feed=st.userMoments.map(m=>({...m,mine:true}));
    const seen=new Set();
    function append(m,id){
      if(!m?.content)return;
      const key=JSON.stringify([id,m.time,m.content]);
      if(seen.has(key))return;
      seen.add(key);
      const p=st.profiles[id]||st.friends.find(f=>f.terminalId===id)||m;
      const name=st.desk.prefs['chat:'+id]?.note||p.nickname||p.realName||m.nickname||'好友';
      feed.push({name,avatar:p.avatar||p.avatars?.length?S.getActiveAvatar(p):m.avatar||S.generateAvatar(name),
        content:m.content,time:m.time,createdAt:m.createdAt});
    }
    for(const m of st.friendsMomentsCache)append(m,m.terminalId);
    for(const f of st.friends){
      const posts=st.profiles[f.terminalId]?.moments;
      if(Array.isArray(posts))posts.forEach(m=>append(m,f.terminalId));
    }
    return feed.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  }
  function render(el,app,view,refresh){
    const store=app.store,st=store.getState(),profile=st.userProfile;
    const name=profile.nickname||app.snapshot?.userName||app.gardenCtx?.userName||'我';
    const avatar=profile.avatarUrl||app.snapshot?.userAvatarUrl||app.gardenCtx?.userAvatarUrl||S.generateAvatar(name);
    const feed=timeline(st);
    const current=()=>app.ready&&app.store===store&&store.getState()===st;
    if(!drafts.has(st))drafts.set(st,{text:'',image:'',limit:30});
    const draft=drafts.get(st);
    const nav=to=>app.openSubView(to);
    if(view!=='circle'&&view!=='compose'&&view!=='cover'){
      const latest=feed[0];
      const row=(key,art,label,tail)=>button(key,icon(art)+'<strong>'+label+'</strong><span>'+tail+'</span>'+icon('next'));
      const stars=app.globals?.get('theatre.v1',{})?.items?.filter(x=>x.star).length||0;
      el.innerHTML='<section class="gm-menu"><h2>更多</h2><div>'+row('circle','circle','朋友圈',latest?'<img alt="" src="'+e(latest.mine?avatar:latest.avatar)+'">':'')+'</div><div>'+
        row('saved','star','消息收藏',st.desk.collections.length||'')+row('plays','film','剧场收藏',stars||'')+'</div></section>';
      el.querySelector('[data-gm=circle]').onclick=()=>nav('circle');
      el.querySelector('[data-gm=saved]').onclick=()=>{
        app.contactUI={tab:'saved',q:'',filter:'',last:null};
        app.openTab('contacts');
      };
      el.querySelector('[data-gm=plays]').onclick=()=>app.openTab('studio',{favorites:true});
      return;
    }
    const card=m=>'<article><img class="gm-avatar" src="'+e(m.mine?avatar:m.avatar)+'" alt=""><div><b>'+e(m.mine?name:m.name)+'</b>'+
      (m.content?'<p>'+S.formatRichText(m.content)+'</p>':'')+(m.mine&&m.image?'<img class="gm-photo" src="'+e(m.image)+'" alt="动态配图">':'')+
      '<small>'+e(m.time||'刚刚')+'</small></div></article>';
    const cover='<img class="gm-bg" src="'+e(profile.momentsCover||defaultCover)+'" alt="朋友圈封面">';
    const back=button('back',icon('back'),'返回');
    if(view==='compose'){
      el.innerHTML='<section class="gm-page gm-edit"><header>'+button('back','取消')+'<strong>发表动态</strong>'+button('post','发表')+'</header>'+
        '<textarea aria-label="动态正文" maxlength="3000" placeholder="这一刻的想法…">'+e(draft.text)+'</textarea>'+
        '<div class="gm-media">'+(draft.image?'<img alt="待发布配图" src="'+e(draft.image)+'">'+button('remove','移除图片'):button('photo',icon('image')+'添加图片'))+'</div></section>';
      el.querySelector('textarea').oninput=ev=>{draft.text=ev.target.value;};
    }else if(view==='cover'){
      el.innerHTML='<section class="gm-page gm-edit"><header>'+back+'<strong>朋友圈封面</strong><span></span></header>'+cover+
        '<div class="gm-options">'+button('upload','从相册选择')+button('restore','恢复默认封面')+'</div></section>';
    }else{
      el.innerHTML='<section class="gm-page gm-stream"><header>'+back+'<strong>朋友圈</strong><div>'+button('refresh',icon('refresh'),'刷新好友动态')+button('compose',icon('camera'),'发表动态')+'</div></header><div class="gm-hero">'+button('cover',cover,'更换封面')+
        '<div class="gm-owner"><strong>'+e(name)+'</strong><img class="gm-avatar" alt="" src="'+e(avatar)+'"></div></div>'+
        '<div class="gm-bio">'+e(profile.bio||'')+'</div>'+
        (feed.length?feed.slice(0,draft.limit).map(card).join(''):'<div class="gm-empty">还没有动态<br>'+button('compose','发表第一条动态')+'</div>')+
        (feed.length>draft.limit?button('older','查看更多'):'')+'</section>';
      el.querySelector('[data-gm=refresh]').disabled=app.busy;
    }
    const page=el.firstChild;
    if(view==='circle')page.onscroll=()=>page.classList.toggle('gm-scrolled',page.scrollTop>35);
    page.onclick=async ev=>{
      const b=ev.target.closest('[data-gm]');
      if(!b||draft.saving)return;
      const k=b.dataset.gm;
      if(k==='back')return nav(view==='circle'?null:'circle');
      if(k==='compose'||k==='cover')return nav(k);
      if(k==='refresh')return refresh();
      if(k==='older'){const top=page.scrollTop;draft.limit+=30;render(el,app,view,refresh);el.firstChild.scrollTop=top;return;}
      if(k==='remove'){draft.image='';return app.rerender();}
      try{
        let image='';
        if(k==='upload'||k==='photo'){
          image=await window.LPMomoUtils.pickLocalImage({maxSize:k==='upload'?1100:720,quality:0.78});
          if(!image||!current()||!page.isConnected)return;
          if(k==='photo'){draft.image=image;return app.rerender();}
        }
        if(k==='post'&&!draft.text.trim()&&!draft.image)return app.showToast('写点文字或添加一张图片');
        draft.saving=true;
        const old=profile.momentsCover;
        if(k==='post')st.userMoments.unshift({content:draft.text.trim(),image:draft.image,createdAt:Date.now(),time:new Date().toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})});
        else profile.momentsCover=image;
        try{await store.saveUser();}
        catch(err){if(k==='post')st.userMoments.shift();else profile.momentsCover=old;throw err;}
        if(k==='post'){draft.text='';draft.image='';}
        if(current()&&page.isConnected)nav('circle');
      }catch(err){if(current())app.showToast(err.message);}
      finally{draft.saving=false;}
    };
  }
  window.GardenMoments={render,timeline};
})();
