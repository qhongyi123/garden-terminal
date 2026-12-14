(function () {
  'use strict';
  const METEORS = [
    { cls: 'is-emerald', mx: '88%', my: '10%', len: '170px', dur: '3.9s', del: '0s' },
    { cls: 'is-white', mx: '64%', my: '18%', len: '140px', dur: '4.6s', del: '0.9s' },
    { cls: 'is-emerald', mx: '94%', my: '36%', len: '195px', dur: '4.2s', del: '1.6s' },
    { cls: 'is-white', mx: '48%', my: '12%', len: '135px', dur: '5.0s', del: '2.2s' },
    { cls: 'is-emerald', mx: '76%', my: '62%', len: '175px', dur: '4.1s', del: '0.6s' }
  ];
  let portalEl = null, hudCtxRef = null, enterTimer = null, closeTimer = null;
  const orient = () => (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) ? 'landscape' : 'portrait';
  const syncOrient = () => { const w = portalEl && portalEl.querySelector('.ef-stub-win'); if (w) w.setAttribute('data-orientation', orient()); };
  const setFocus = (on) => { const s = typeof document !== 'undefined' && document.getElementById('ef-stage'); if (s && s.classList) s.classList.toggle('is-app-focus', Boolean(on)); };
  function teardown() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    setFocus(false);
    if (typeof window !== 'undefined' && window.removeEventListener) { window.removeEventListener('resize', syncOrient); window.removeEventListener('orientationchange', syncOrient); }
    if (portalEl && portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
    portalEl = null;
  }
  function closeBack() {
    if (closeTimer) return;
    setFocus(false);
    if (portalEl) {
      portalEl.classList.remove('is-entering'); portalEl.classList.add('is-closing');
      closeTimer = setTimeout(() => { closeTimer = null; if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home'); else teardown(); }, 280);
    } else if (hudCtxRef && hudCtxRef.openSection) hudCtxRef.openSection('home');
  }
  function render(_bodyEl, ctx) {
    hudCtxRef = ctx;
    if (typeof document === 'undefined' || !document.body) return;
    teardown();
    portalEl = document.createElement('div');
    portalEl.id = 'mg-app-portal';
    portalEl.className = 'ef-stub-portal is-entering';
    portalEl.innerHTML =
      '<div class="ef-stub-bg" aria-hidden="true">' + METEORS.map((m) => '<span class="gt-meteor ' + m.cls + '" style="--mx:' + m.mx + ';--my:' + m.my + ';--mlen:' + m.len + ';--mdur:' + m.dur + ';--mdel:' + m.del + '"></span>').join('') + '</div>' +
      '<div class="ef-stub-win mg-win" data-orientation="' + orient() + '"></div>';
    mount(portalEl.querySelector('.mg-win'),ctx);
    portalEl.addEventListener('click', (e) => { if (e.target === portalEl && (!window.LPHudBehavior || window.LPHudBehavior.isBackdropExitEnabled())) closeBack(); });

    document.body.appendChild(portalEl);
    setFocus(true);
    enterTimer = setTimeout(() => { enterTimer = null; if (portalEl) portalEl.classList.remove('is-entering'); }, 460);
    if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('resize', syncOrient, { passive: true }); window.addEventListener('orientationchange', syncOrient, { passive: true }); }
  }
  const foods=[
    ['红烧肉温泉蛋饭','一层食堂','主食',18,'酱香五花肉、温泉蛋和时蔬，配一碗热米饭。','#aa4322','#ffdb92'],
    ['香草烤鸡饭','三层餐厅','主食',26,'迷迭香烤鸡配玉米粒和西兰花。','#d57b24','#ffe9b2'],
    ['蜜桃乌龙','花冠茶铺','饮品',9,'清香乌龙，搭配白桃果肉与一片柠檬。','#f68b66','#ffded3'],
    ['蜂蜜松饼','花冠茶铺','甜点',14,'两层现烤松饼，淋上金黄蜂蜜。','#ea8c22','#ffe8ad'],
    ['番茄炖牛腩','一层食堂','主食',22,'番茄慢炖牛腩配香米饭。','#b73521','#ffd5b6'],
    ['抹茶鲜奶','花冠茶铺','饮品',12,'抹茶与鲜奶分层，微甜。','#89b768','#e1efbd'],
    ['南瓜浓汤','三层餐厅','轻食',16,'烤南瓜打成细蓉，点缀淡奶油。','#f59824','#ffdda5'],
    ['莓果松饼','三层餐厅','甜点',19,'酸甜莓果酱配黄油松饼。','#d14d57','#ffd6db']
  ].map(([name,shop,cat,price,desc,color,bg],id)=>({name,shop,cat,price,desc,color,bg,id}));
  const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const svg=(body,box='0 0 100 100')=>'<svg aria-hidden="true" viewBox="'+box+'">'+body+'</svg>';
  const icons={
    home:'M3 11L12 3l9 8v10h-6v-7H9v7H3Z',cart:'M2 4h3l3 12h11l3-9H6M10 20h.1m7 0h.1',
    orders:'M5 3h14v19l-4-2-3 2-3-2-4 2ZM9 9h6m-6 5h5',me:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
    pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',back:'M15 4l-8 8 8 8'
  };
  const icon=k=>svg('<path d="'+icons[k]+'" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>','0 0 24 24');
  const bee=svg('<g stroke="#562b14" stroke-width="3" stroke-linecap="round"><path fill="#fffcee" d="M63 39C48-7 97 4 71 39C109 10 103 60 69 53"/><path d="M25 37Q12 18 9 29M41 32Q37 12 31 18" fill="none"/><ellipse cx="50" cy="55" rx="37" ry="27" fill="#ffcb29"/><path fill="#562b14" d="M56 29Q72 52 58 81L66 79Q80 55 65 30M78 39Q84 56 76 74Q96 55 78 39"/><path d="M25 47v4m18-4v4m-14 7q5 6 10 0" fill="none"/><path d="M17 71Q37 79 56 69L61 76Q37 90 17 77Z" fill="#ff681a"/></g><circle cx="21" cy="56" r="3" fill="#fa8552"/>');
  function art(f){
    const c=f.color;
    let body='';
    if(f.id===1){
      body='<ellipse cx="50" cy="60" rx="47" ry="26" fill="#fff"/><ellipse cx="45" cy="56" rx="34" ry="20" fill="#fff0be"/><path d="M52 42L76 18Q76 9 83 13Q93 18 84 24Q88 36 77 32L59 51" fill="#fff" stroke="#d99755" stroke-width="2"/><path d="M20 39Q37 23 57 30Q74 38 56 61Q30 81 16 59Q10 48 20 39" fill="#af4920"/><ellipse cx="38" cy="44" rx="24" ry="16" fill="#ee8726" transform="rotate(-23 38 44)"/><path d="M23 41l10 13m1-20 10 14m0-17 9 12" stroke="#a84a1f" stroke-width="4" stroke-linecap="round"/><g fill="#479844"><circle cx="71" cy="57" r="9"/><circle cx="80" cy="53" r="8"/><circle cx="76" cy="63" r="7"/></g><circle cx="55" cy="69" r="6" fill="#ec4027"/>';
    }else if(f.id===4){
      body='<rect x="2" y="44" width="96" height="13" rx="6" fill="#613a36"/><path d="M12 39H88V65Q87 86 50 86T12 65" fill="#97362a"/><ellipse cx="50" cy="41" rx="39" ry="22" fill="#552e32"/><ellipse cx="50" cy="41" rx="35" ry="18" fill="#e34a24"/>'+
        [[29,37],[53,34],[43,49],[68,43]].map(([x,y])=>'<rect x="'+(x-8)+'" y="'+(y-7)+'" width="16" height="13" rx="4" fill="#872f1b"/><path d="M'+(x-5)+' '+(y-4)+'h9" stroke="#d17d44" stroke-width="3"/>').join('')+'<path d="M50 34Q28 31 39 19Q48 19 50 34Q55 14 69 20Q68 31 50 34" fill="#75ac35"/><path d="M21 65q23 14 57 0" stroke="#d76237" fill="none" stroke-width="5"/>';
    }else if(f.id===5){
      body='<path d="M68 39Q98 32 92 55Q88 69 67 67" stroke="white" fill="none" stroke-width="9"/><path d="M9 30H76V60Q75 84 43 84T9 60Z" fill="white"/><path d="M14 34H71V62Q44 54 14 66Z" fill="#82b757"/><ellipse cx="42" cy="31" rx="34" ry="14" fill="#fff"/><ellipse cx="42" cy="31" rx="29" ry="10" fill="#67983b"/><path d="M42 37Q12 24 38 26L42 30Q47 19 57 28Q57 32 42 37" fill="#fffde9"/><path d="M43 79Q41 60 25 65Q26 78 43 79Q63 79 61 63Q45 64 43 79" fill="#42793a"/>';
    }else if(f.cat==='饮品'){
      body='<path d="M53 42L63 5" stroke="#865431" stroke-width="5"/><path fill="white" d="M23 22H77L70 87H30Z"/><path fill="'+c+'" d="M28 33Q48 41 72 32L67 77Q45 68 33 79Z"/><rect x="19" y="20" width="62" height="8" rx="4" fill="#fff9ed"/><circle cx="50" cy="54" r="14" fill="#fff5cb"/><path d="M50 45Q34 63 50 63Q66 63 50 45" fill="#ffac19"/>';
    }else if(f.cat==='甜点'){
      body='<ellipse cx="50" cy="65" rx="47" ry="23" fill="white"/>'+[57,44,31].map(y=>'<rect x="13" y="'+y+'" width="74" height="22" rx="11" fill="#bd6322"/><ellipse cx="50" cy="'+y+'" rx="37" ry="13" fill="#ffc358"/>').join('')+'<path fill="'+c+'" d="M21 30Q48 12 78 30Q80 37 68 38V59Q62 69 59 59V40Q45 36 40 42V50Q35 55 32 48V38Z"/><rect x="39" y="23" width="21" height="11" rx="3" fill="#fff2a1"/>';
    }else{
      body='<path fill="#f5e4cb" d="M5 43Q12 88 50 88Q88 88 95 43"/><path fill="#fff" d="M5 43Q9 75 51 78Q90 76 95 43"/><ellipse cx="50" cy="43" rx="46" ry="25" fill="white"/><ellipse cx="50" cy="43" rx="41" ry="21" fill="'+(f.cat==='轻食'?c:'#ffebbf')+'"/>';
      if(f.cat==='主食')body+=[[26,34],[46,27],[24,49],[42,47],[55,56]].map(([x,y])=>'<g transform="translate('+x+' '+y+') rotate(-15)"><rect x="-10" y="-9" width="22" height="17" rx="5" fill="'+c+'"/><path d="M-7-4h12" stroke="#ffb16a" stroke-width="3"/></g>').join('')+'<path fill="#fffdf6" d="M49 29Q48 11 64 16Q81 14 84 32Q79 44 63 43Q43 41 49 29"/><circle cx="66" cy="29" r="10" fill="#ffae0a"/><circle cx="64" cy="26" r="3" fill="#ffe177"/>';
      else body+='<path d="M50 43q14 0 5 5t-18-3q-8-12 18-13t18 17" fill="none" stroke="white" stroke-width="3"/>';
      body+='<path d="M72 56Q53 42 71 43Q75 31 80 45Q96 45 72 56" fill="#619e37"/><path d="M19 68q29 20 62 0" fill="none" stroke="#ff8e29" stroke-width="3"/>';
    }
    if(f.id===7)body+='<ellipse cx="48" cy="26" rx="20" ry="9" fill="#fff9ef"/><circle cx="34" cy="24" r="7" fill="#433d79"/><circle cx="58" cy="25" r="7" fill="#60498e"/><path d="M38 20Q48 4 60 18L49 32Z" fill="#ee374f"/><path d="M49 17Q28 6 43 6L49 12Q65 0 61 10Z" fill="#58922d"/>';
    if(f.id===2)body+='<circle cx="69" cy="23" r="14" fill="#ffae2d"/><circle cx="69" cy="23" r="11" fill="#fff8ad"/><path d="M69 12v22M58 23h22M61 15l16 16M61 31l16-16" stroke="#ffba32" stroke-width="2"/>';
    return svg('<ellipse cx="50" cy="84" rx="36" ry="6" fill="#883d101e"/>'+body);
  }
  function mount(root,ctx){
    const vars=ctx.globals,key='mielGo.preview.v1';
    const data=vars?.get(key)||{cart:{},orders:[],address:'',note:'',favorites:[]};
    let tab='home',cat='全部',q='',detail=null,score=5,review='';
    const btn=(k,label,cls='')=>'<button type="button" class="'+cls+'" data-mg="'+k+'">'+label+'</button>';
    const pic=f=>'<span class="mg-pic" style="background:'+f.bg+'">'+art(f)+'</span>';
    const money=n=>'<b class="mg-price">'+n+' <small>花园币</small></b>';
    const qty=f=>'<div class="mg-step">'+(data.cart[f.id]?btn('minus:'+f.id,'−')+'<strong>'+data.cart[f.id]+'</strong>':'')+btn('plus:'+f.id,'＋')+'</div>';
    const selected=()=>foods.filter(f=>data.cart[f.id]);
    const address=()=>btn('address',icon('pin')+'<span>'+esc(data.address||'设置送餐地址')+'</span> ›','mg-place');
    const save=async()=>{
      try{if(await vars?.set(key,data))return;}catch(_){}
      if(root.isConnected)ctx.showToast?.('本次修改未能持久保存');
    };
    const tabs={home:'点餐',cart:'购物车',orders:'订单',me:'我的'};
    function list(){
      const matches=foods.filter(f=>(cat==='全部'||cat===f.cat||(cat==='收藏'&&data.favorites.includes(f.id)))&&(f.name+f.shop+f.desc).includes(q.trim()));
      return matches.map(f=>'<article>'+btn('dish:'+f.id,pic(f)+'<span><strong>'+f.name+'</strong><small>'+f.shop+'</small></span>','mg-food')+'<footer>'+money(f.price)+qty(f)+'</footer></article>').join('')||'<p class="mg-empty">没找到符合条件的餐品</p>';
    }
    let current=0;
    // Delivery state is independent of receipt/review. Set delivery to exception with exceptionMessage to suspend normal actions.
    const states={cooking:'制作中',riding:'配送中',delivered:'已送达',exception:'配送出现特殊状况'};
    const status=o=>Object.hasOwn(states,o.delivery)?o.delivery:o.stage?'delivered':'riding';
    function orderView(o){
      const state=status(o),special=state==='exception';
      const scene=special?'<p role="status">'+esc(o.exceptionMessage||'等待配送信息更新')+'</p>':
        '<canvas width="192" height="80" role="img" aria-label="'+states[state]+'"></canvas>';
      const switcher=data.orders.length>1?'<select aria-label="切换订单" id="mg-switch">'+data.orders.map((item,i)=>
        '<option value="'+i+'" '+(i===current?'selected':'')+'>#'+(data.orders.length-i)+' · '+esc(item.items.slice(0,18))+' · '+(item.stage===2?'已评价':states[status(item)])+'</option>').join('')+'</select>':'';
      const action=special?'':state==='cooking'?btn('dispatch','模拟出发','mg-go'):state==='riding'?btn('deliver','模拟送达','mg-go'):
        !o.stage?btn('receive:'+current,'确认收货','mg-go'):o.stage===1?btn('rate:'+current,'评价餐品','mg-go'):'<b>已评价　'+'★'.repeat(o.score)+'</b>';
      return '<div class="mg-track"><div class="mg-switcher"><strong>我的订单</strong>'+switcher+'</div><div class="mg-pixels">'+scene+'</div>'+
        '<div class="mg-progress">'+(special?states.exception:['cooking','riding','delivered'].map((id,i)=>'<span class="'+(id===state?'current':'')+'">'+(i+1)+' '+states[id]+'</span>').join(''))+'</div>'+
        '<article class="mg-order"><footer><b>'+states[state]+'</b><small>模拟订单 #'+(data.orders.length-current)+' · '+esc(o.time)+'</small></footer>'+
        '<h3>'+esc(o.items)+'</h3><p>送至　'+esc(o.address)+'</p><p>备注　'+esc(o.note||'无')+'</p><footer>'+money(o.total)+action+'</footer>'+
        (o.review?'<p>评价　'+esc(o.review)+'</p>':'')+'</article></div>';
    }
    function draw(keep=false){
      const top=keep?root.querySelector('main')?.scrollTop:0;
      const count=selected().reduce((n,f)=>n+data.cart[f.id],0);
      const total=selected().reduce((n,f)=>n+data.cart[f.id]*f.price,0);
      const bar='<header><strong>'+bee+'蜜露速递 <small>MIEL GO</small></strong>'+btn('exit','返回主界面')+'</header>';
      const nav='<nav>'+Object.entries(tabs).map(([k,v])=>btn(k,icon(k)+v+(k==='cart'&&count?'<i>'+count+'</i>':''),k===tab?'active':'')).join('')+'</nav>';
      let body='',foot='';
      if(detail==='address'){
        body='<h2>送餐地址</h2><label>花园内的配送地点<input maxlength="60" id="mg-location" placeholder="例如 花冠层第三宿舍" value="'+esc(data.address)+'"></label><div class="mg-chips">'+['花冠层第三宿舍','巡防署大厅','温室东门'].map((v,i)=>btn('loc:'+i,v)).join('')+'</div>'+btn('saveAddress','保存地址','mg-go');
      }else if(detail?.startsWith('dish:')){
        const f=foods[+detail.split(':')[1]];
        body='<div class="mg-detail">'+pic(f)+'<h2>'+f.name+'</h2><small>'+f.shop+'</small><p>'+f.desc+'</p>'+btn('favorite:'+f.id,data.favorites.includes(f.id)?'★ 已收藏':'☆ 收藏餐品','mg-outline')+'<footer>'+money(f.price)+qty(f)+'</footer></div>';
        if(count)foot=btn('cart','查看购物车 · '+count+' 份','mg-go');
      }else if(detail?.startsWith('rate:')){
        const order=data.orders[+detail.split(':')[1]];
        body='<h2>评价餐品</h2><p>'+esc(order.items)+'</p><div class="mg-stars">'+[1,2,3,4,5].map(i=>btn('score:'+i,i<=score?'★':'☆')).join('')+'</div><textarea id="mg-review" maxlength="240" placeholder="这餐吃得怎么样？">'+esc(review)+'</textarea>'+btn('submit','提交评价','mg-go');
      }else if(tab==='home'){
        body='<div class="mg-tools">'+address()+'<label>'+icon('search')+'<input id="mg-search" type="search" placeholder="搜索餐品、店铺" value="'+esc(q)+'"></label></div>'+
          btn('dish:0','<span><small>蜜露之馆　/　一层食堂</small><strong>红烧肉温泉蛋饭</strong><em>今日推荐　18 花园币 ›</em></span>'+art(foods[0]),'mg-hero')+
          '<div class="mg-chips">'+['全部','主食','轻食','甜点','饮品','收藏'].map(c=>btn('cat:'+c,c,c===cat?'on':'')).join('')+'</div><div class="mg-grid">'+list()+'</div>';
      }else if(tab==='cart'){
        body='<h2>购物车</h2>'+(!count?'<div class="mg-empty">'+bee+'还没有选好餐品'+btn('home','去点餐','mg-outline')+'</div>':
          address()+selected().map(f=>'<div class="mg-line">'+pic(f)+'<span>'+f.name+money(f.price*data.cart[f.id])+'</span>'+qty(f)+'</div>').join('')+
          '<label>订单备注<input id="mg-note" maxlength="100" value="'+esc(data.note)+'" placeholder="口味偏好、配送说明"></label><p>界面体验 · 不扣花园币，不影响正文</p>');
        if(count)foot='<strong>共 '+count+' 份<br>'+money(total)+'</strong>'+btn('checkout',data.address?'模拟下单':'填写地址','mg-go');
      }else if(tab==='orders'){
        body=data.orders.length?orderView(data.orders[current]):'<h2>我的订单</h2><div class="mg-empty">'+bee+'暂无订单'+btn('home','去点餐','mg-outline')+'</div>';
      }else{
        body='<h2>我的</h2><div class="mg-user">'+bee+esc(ctx.snapshot?.userName||'巡防官')+'</div>'+address()+btn('saved','收藏餐品　'+data.favorites.length+' ›','mg-row')+btn('orders','历史订单　'+data.orders.length+' ›','mg-row');
      }
      root.innerHTML=bar+'<div class="mg-wrap">'+nav+'<div class="mg-area"><main>'+(detail?btn('return',icon('back')+'返回','mg-return'):'')+body+'</main>'+(foot?'<aside>'+foot+'</aside>':'')+'</div></div>';
      root.classList.toggle('mg-filtered',!!q.trim()||cat!=='全部');
      const canvas=root.querySelector('.mg-pixels canvas');
      if(canvas)window.MielPixel.play(canvas,status(data.orders[current]));
      const picker=root.querySelector('#mg-switch');
      if(picker)picker.onchange=()=>{current=Number(picker.value);draw();};
      if(top)root.querySelector('main').scrollTop=top;
    }
    root.oninput=ev=>{
      const {id,value}=ev.target;
      if(id==='mg-search'){q=value;root.classList.toggle('mg-filtered',!!q.trim()||cat!=='全部');root.querySelector('.mg-grid').innerHTML=list();}
      if(id==='mg-note'){data.note=value;save();}
      if(id==='mg-review')review=value;
    };
    root.onclick=ev=>{
      const b=ev.target.closest('[data-mg]');
      if(!b)return;
      const action=b.dataset.mg,[k,v]=action.split(':'),i=Number(v);
      let keep=false,changed=false;
      if(k==='exit')return closeBack();
      if(Object.hasOwn(tabs,k)){tab=k;detail=null;}
      else if(k==='return')detail=null;
      else if(k==='cat'){cat=v;}
      else if(k==='saved'){cat='收藏';q='';tab='home';}
      else if(k==='dish'||k==='address'||k==='rate'){detail=action;score=5;review='';}
      else if(k==='loc'){root.querySelector('#mg-location').value=b.textContent;return;}
      else if(k==='saveAddress'){
        const input=root.querySelector('#mg-location');
        if(!input.value.trim()){input.focus();return;}
        data.address=input.value.trim();detail=null;changed=true;
      }else if(k==='favorite'){
        data.favorites=data.favorites.includes(i)?data.favorites.filter(id=>id!==i):[i,...data.favorites];changed=keep=true;
      }else if(k==='plus'||k==='minus'){
        const n=Math.min(99,(data.cart[i]||0)+(k==='plus'?1:-1));
        if(n>0)data.cart[i]=n;else delete data.cart[i];
        changed=keep=true;
      }else if(k==='checkout'){
        if(!data.address)detail='address';
        else if(selected().length){
          const items=selected().map(f=>f.name+' × '+data.cart[f.id]).join('、');
          const total=selected().reduce((n,f)=>n+f.price*data.cart[f.id],0);
          current=0;data.orders.unshift({delivery:'cooking',items,total,address:data.address,note:data.note,time:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),stage:0});
          data.cart={};data.note='';tab='orders';changed=true;
        }
      }else if(k==='dispatch'||k==='deliver'){
        data.orders[current].delivery=k==='dispatch'?'riding':'delivered';changed=keep=true;
      }else if(k==='receive'){data.orders[i].stage=1;changed=keep=true;}
      else if(k==='score'){score=i;keep=true;}
      else if(k==='submit'){
        Object.assign(data.orders[Number(detail.split(':')[1])],{stage:2,score,review});
        detail=null;changed=true;
      }
      draw(keep);
      if(changed)save();
    };
    draw();
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'miel-go', name: '蜜露速递', routePrefix: 'mg:',
      wheel: { id: 'mg:open', name: '蜜露速递\nMielGo', icon: 'storage', order: 65 },
      getMeta() { return { kicker: 'GHUD / MIELGO', title: '蜜露速递', code: 'MGO-01' }; },
      onEvent(event,data,ctx) {
        if(event==='chat-context-changed' && portalEl)portalEl.querySelector('.mg-win').replaceChildren();
        if(event==='snapshot-updated' && portalEl && ctx.globals && hudCtxRef?.globals!==ctx.globals){
          hudCtxRef=ctx;
          mount(portalEl.querySelector('.mg-win'),ctx);
        }
      },
      render, onLeave: teardown, destroy: teardown
    });
  }
})();
