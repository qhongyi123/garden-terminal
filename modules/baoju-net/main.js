(function () {
  'use strict';

  const key = 'baojuNet.v1';
  const sections = {home:'爆菊网',hall:'会员制影厅',forum:'爆菊论坛',me:'个人主页'};
  const channelCategories = {
    home: ['自拍','制服','同僚','执勤','剧情','偷拍'],
    hall: ['无码原档','伊菈特辑','次领域','欲魔实录','调教','多人','定制委托','4K蓝光']
  };
  const allCategories = [...channelCategories.home, ...channelCategories.hall];
  const VIP_PRICE = 1000;
  const library = {posts:'我的发布',downloads:'已下载',drafts:'草稿箱',stars:'收藏'};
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
  const catIcons=['camera','film','drama','map','sound','eye','shine','hot'];
  const catStyleIdx=cat=>{const i=allCategories.indexOf(cat);return i>=0?i%8:0;};
  const catsFor=ch=>channelCategories[ch==='hall'?'hall':'home'];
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
  // The two channels share a catalogue with distinct category sets. Forum data is separate.
  const examples=[
    ['home','自拍','BJ-1042','26:18','1.42 GB','1080P','夜班回宿舍忘拉窗帘？雏菊外勤前辈洗完澡后的自慰实录','樱花味抑制剂',168400,'刚交完本周原液指标回到宿舍，全身还带着微热没退下去。对着穿衣镜慢慢解开巡防官制服领扣，连抑制剂都没来得及打就开始揉弄敏感点，全程第一视角近景收音。'],
    ['home','制服','BJ-1089','34:05','1.95 GB','1080P','【全套制服不脱】新配发的白色紧身执勤服太显身材了，在更衣室试穿到失禁','三号穹顶摸鱼王',129600,'内务局刚发的新款弹力巡防服拉链卡在胸口，对着更衣室镜子掰开大腿检查透气网眼，越摸越湿，最后直接隔着高开叉布料蹭到腿软。'],
    ['home','同僚','BJ-1104','41:22','2.38 GB','1080P','和同队伊菈搭档值夜班：帮她疏导过载原液结果被按在控制台上反推','夜班咖啡续命',194200,'凌晨两点执勤室只剩我们俩，搭档的渴求值突然飙红，本来只想用手帮她缓解一下，结果被她滚烫的手掌反扣住腰按在终端台面上一路顶到天亮。'],
    ['home','执勤','BJ-1137','29:50','1.68 GB','1080P','外环岗亭避雨记：全身湿透后跟路过支援的玫瑰花区前辈躲进值班室取暖','铁砧小队副手',87300,'突降暴雨困在西闸岗亭，前辈的制服湿透贴在身上若隐若现。帮彼此擦干身体时手指顺着腰线滑下去，雨声把喘息盖得严严实实。'],
    ['home','剧情','BJ-1162','48:15','2.74 GB','1080P','《模拟考核不及格的补习》：被严厉教官留在训练室一对一矫正姿势','薄荷放映室',112800,'次领域展开考核连续三次慢半拍，被留堂的菜鸟巡防官以为要加练体能，结果教官反锁了训练室大门，亲自手把手教什么叫“深度同步”。'],
    ['home','偷拍','BJ-1190','19:44','1.12 GB','1080P','蜜露之馆三层包厢门缝实录：两位高阶巡防官庆功喝多后的贴身缠绵','匿名潜行镜头',143500,'据说是刚拿下 S 级委托的两位前辈在三楼包厢庆功，微醺后互相扯开领带吻成一团，镜头虽有点抖但喘息和亲吻声清晰无比。'],
    ['home','自拍','BJ-1208','22:36','1.26 GB','1080P','用完便携采集器后的余韵清理｜宿舍床头固定机位全记录','奶糖味圣杯',64900,'刚出完外勤回来，圣杯刚密封好，自己这边却被勾得彻底睡不着，拿震动棒抵着腿心拍给同好们解馋。'],
    ['home','制服','BJ-1225','31:12','1.78 GB','1080P','鸢尾花区礼服巡防官的丝袜足交教学：高跟鞋踩着大腿根慢慢磨','巴黎夜未眠',98400,'刚从交流会回来还穿着蕾丝吊带袜和漆皮高跟，教大家怎么用鞋尖和丝袜包裹着一点点逼出对方投降。'],
    ['hall','无码原档','VIP-4011','56:40','4.82 GB','4K','【会员无码原档】雏菊王牌小队队长私人泄密：更衣室双人互舔到高潮痉挛','暗房原片库',246800,'未经过任何打码与剪辑的 4K 原始母带，完整收录从解开战术腰带到两人交叠潮吹的全过程，特写镜头连每一滴水光都清晰可见。'],
    ['hall','伊菈特辑','VIP-4036','52:18','4.35 GB','4K','【伊菈专属特辑】过载期伊菈姐姐的双倍浓度原液榨取：连续三次射满圣杯','伊菈观察日记',218900,'难得一见的伊菈高阶巡防官主动出镜特辑！在伊芙以太共鸣诱发下彻底进入过载状态，从轻柔磨蹭一路失控到按着腰深顶内射。'],
    ['hall','次领域','VIP-4062','47:09','3.96 GB','4K','在展开的次领域里做爱是什么体验？重力失衡悬空体位实拍','穹顶秘密社',184200,'利用私下调试的低功率次领域制造半失重环境，两人在半空中毫无支撑点地紧贴纠缠，每一个动作都带来成倍的感官放大。'],
    ['hall','欲魔实录','VIP-4088','44:53','3.72 GB','4K','【高危禁片】战败模拟演习：被拟态史莱姆欲魔缠住四肢后的全身敏感开发','外环档案室',205400,'采用安全无害的训练用拟态胶质复刻外勤遇敌名场面，半透明触手顺着制服缝隙钻入不断挑逗，演技与真实生理反应几乎难分真假。'],
    ['hall','调教','VIP-4105','61:20','5.14 GB','4K','【项圈与安全词】洋甘菊花区硬核前辈的纪律管教：蒙眼束缚下的忍耐测试','霜狼驯导室',162700,'纯正北方硬核风格！双手反绑在战术支架上，蒙住双眼后用羽毛、冰块与震动器交替刺激，不许发出声音否则重来一遍。'],
    ['hall','多人','VIP-4129','68:45','5.88 GB','4K','【五花区联谊之夜】休假别墅 4P 混战实录：伊芙与伊菈的交替贴身狂欢','永不凋谢放映厅',279300,'跨花区联合演习结束后的私人庆功夜，四位来自不同花区的巡防官卸下防备，客厅地毯、落地窗边与大床多机位无死角切换。'],
    ['hall','定制委托','VIP-4150','38:12','3.24 GB','4K','【金主高价定制】第一视角点名台词：穿着破损执勤服跪在镜头前求饶','定制片场 09',134600,'按匿名会员要求定制的全程盯镜头互动片，台词羞耻度拉满，含三段不同称呼与节奏的喘息特写。'],
    ['hall','4K蓝光','VIP-4177','54:30','6.12 GB','4K','【4K60帧蓝光典藏】温泉旅馆私汤双人水下缠绵：雾气氤氲中的慢镜美学','琉璃光影馆',151900,'全站最高码率蓝光压制，水波折射与柔光打光堪比电影级质感，附带双声道耳边 ASMR 舔舐与水声收录。']
  ].map(([channel,category,code,duration,size,quality,title,author,views,summary],i)=>({id:'sample'+i,channel,category,code,duration,size,quality,title,author,views,summary}));
  const boards=['全部版块','求片寻源','观影交流','自拍分享','会员专区'];
  const topics=[
    {id:1,board:'会员专区',pin:'置顶',author:'暗房管理员',replies:142,views:18600,lastTime:'3分钟前',title:'【站务公告】会员制影厅新增「伊菈特辑 / 次领域 / 欲魔实录」等专属分类，欢迎下载体验',posts:[
      {who:'暗房管理员',time:'昨天 21:00',text:'各位同好晚上好，本周已正式对会员制影厅完成扩容，新增「无码原档、伊菈特辑、次领域、欲魔实录、调教、多人、定制委托、4K蓝光」八大专属分区。\n所有影片均采用按需下载制：刷新片单仅拉取目录与简介，点击下载链接后才会完整拉取正片内容，省流不卡顿。'},
      {who:'樱花味抑制剂',time:'昨天 21:18',text:'刚下了 VIP-4036 那部伊菈特辑，画质和细节描写绝了，建议戴耳机躲被窝看！'},
      {who:'夜班咖啡续命',time:'3分钟前',text:'蹲一个次领域新片，上次那部半失重体位看麻了。'}
    ]},
    {id:2,board:'求片寻源',pin:'精华',author:'三号穹顶摸鱼王',replies:86,views:9420,lastTime:'12分钟前',title:'求一部前阵子刷到的雏菊宿舍制服自拍！记得片尾还响了执勤闹钟',posts:[
      {who:'三号穹顶摸鱼王',time:'今天 14:20',text:'如题！女主穿着白色高开叉巡防服，镜头架在床头柜上，做到一半终端突然响了执勤提醒把她吓了一跳直接夹紧了，求好心姐妹指路编号！'},
      {who:'匿名潜行镜头',time:'今天 14:35',text:'是不是 BJ-1089 或者 BJ-1042？BJ-1042 后面好像有终端震动的声音。'},
      {who:'三号穹顶摸鱼王',time:'12分钟前',text:'找到了找到了！就是 BJ-1042，谢谢老司机，已火速收藏！'}
    ]},
    {id:3,board:'观影交流',author:'巴黎夜未眠',replies:54,views:6180,lastTime:'25分钟前',title:'大家平时更吃伊菈反推强攻，还是两个伊芙互相贴贴慢慢磨？',posts:[
      {who:'巴黎夜未眠',time:'今天 16:05',text:'个人还是偏爱制服+伊菈过载反推，那种从理智克制到彻底失控的反差感太顶了。'},
      {who:'奶糖味圣杯',time:'今天 16:22',text:'小孩子才做选择，VIP-4129 五花区联谊 4P 混战直接全都要！'},
      {who:'铁砧小队副手',time:'25分钟前',text:'投伊芙双人慢节奏一票，琉璃光影馆那部温泉私汤百看不厌。'}
    ]},
    {id:4,board:'自拍分享',author:'奶糖味圣杯',replies:39,views:4850,lastTime:'41分钟前',title:'【新人发片试水】刚买的新款蕾丝袜，今晚值完班回宿舍拍一段发普通厅',posts:[
      {who:'奶糖味圣杯',time:'今天 17:10',text:'第一次自己架三脚架拍，有点紧张……大家比较想看全程穿着丝袜还是撕开一点呀？'},
      {who:'薄荷放映室',time:'今天 17:28',text:'必须先完整穿十分钟再亲手撕开！记得把灯光打暖一点，期待成片！'},
      {who:'樱花味抑制剂',time:'41分钟前',text:'前排占座！已点关注，发了第一时间去下载支持~'}
    ]},
    {id:5,board:'会员专区',author:'霜狼驯导室',replies:63,views:7920,lastTime:'1小时前',title:'【洋甘菊区投稿】下期调教专题征集玩法：蒙眼忍耐 vs 战术束缚二选一',posts:[
      {who:'霜狼驯导室',time:'今天 15:00',text:'VIP-4105 反响超出预期，准备抽空拍续集。评论区投票，呼声高的下周安排上会员厅。'},
      {who:'伊菈观察日记',time:'今天 15:44',text:'蒙眼忍耐！最好加上不许出声的惩罚机制，刺激度拉满。'}
    ]},
    {id:6,board:'求片寻源',author:'外环档案室',replies:27,views:3310,lastTime:'2小时前',title:'求推荐高质量的「欲魔实录 / 战败模拟」向长片，不要太敷衍的那种',posts:[
      {who:'外环档案室',time:'今天 12:15',text:'看过 VIP-4088 之后胃口被养刁了，有没有同类细节描写到位、压迫感足的推荐？'},
      {who:'穹顶秘密社',time:'2小时前',text:'建议直接去会员厅切「欲魔实录」分类点刷新，最近新刷出来的几部质量都很高。'}
    ]},
    {id:7,board:'观影交流',author:'薄荷放映室',replies:45,views:5290,lastTime:'3小时前',title:'吐槽：蜜露之馆三楼包厢隔音是不是该修修了，怎么偷拍区一半都在那拍的',posts:[
      {who:'薄荷放映室',time:'今天 11:30',text:'笑死，翻了半天偷拍分类，十部里有六部背景都是蜜露三楼那个标志性雕花门帘。'},
      {who:'匿名潜行镜头',time:'3小时前',text:'嘘，别说破，三楼服务员都睁一只眼闭一只眼，主打一个心照不宣~'}
    ]},
    {id:8,board:'自拍分享',author:'铁砧小队副手',replies:18,views:2410,lastTime:'5小时前',title:'问下大家平时发布视频都怎么写简介，才更容易上站内热榜？',posts:[
      {who:'铁砧小队副手',time:'今天 09:40',text:'上次发了一部岗亭避雨的片子反响还不错，这次想再写详细一点，有什么加分关键词吗？'},
      {who:'夜班咖啡续命',time:'5小时前',text:'把场景、制服细节、反差感和收音亮点写清楚，下载率蹭蹭涨！'}
    ]}
  ];

  function mount(root,ctx){
    const vars=ctx.globals;
    const raw=vars?.get(key)||{};
    const data={
      profile:Object.assign({name:'',bio:'',fans:0},raw.profile||{}),
      posts:Array.isArray(raw.posts)?raw.posts:[],
      stars:Array.isArray(raw.stars)?raw.stars:[],
      vipUnlocked:Boolean(raw.vipUnlocked),
      catalog:(raw.catalog&&typeof raw.catalog==='object')?raw.catalog:{home:null,hall:null},
      downloads:(raw.downloads&&typeof raw.downloads==='object')?raw.downloads:{},
      forumTopics:Array.isArray(raw.forumTopics)&&raw.forumTopics.length?raw.forumTopics:null
    };
    let gardenCoins=Number(ctx.snapshot?.mvuStatus?.economy?.花园币 ?? 3000);
    if(!Number.isFinite(gardenCoins))gardenCoins=3000;
    const nickname=()=>data.profile.name||ctx.snapshot?.userName||'花园用户';
    const author=v=>v.author||nickname();
    const channelCatalog=ch=>Array.isArray(data.catalog[ch])&&data.catalog[ch].length?data.catalog[ch]:examples.filter(v=>v.channel===ch);
    const allCatalog=()=>channelCatalog('home').concat(channelCatalog('hall'));
    const find=id=>data.posts.find(v=>v.id===id)||allCatalog().find(v=>v.id===id)||examples.find(v=>v.id===id);
    const owned=v=>data.posts.includes(v);
    const feed=ch=>data.posts.filter(v=>!v.draft&&v.channel===ch).concat(channelCatalog(ch));
    const forumList=()=>data.forumTopics||topics;
    const findTopic=id=>forumList().find(t=>String(t.id)===String(id));
    let tab='home',sub='posts',view=null,query='',category='全部',board=boards[0],sort='latest',scroll=0;
    let buffer=null,noticeTimer,busyAction='';
    root.__bjSyncCoins=ec=>{
      if(ec&&ec.花园币!=null&&Number.isFinite(Number(ec.花园币))){
        gardenCoins=Number(ec.花园币);
        const w=root.querySelector('.bj-wallet');
        if(w)w.textContent='💰 '+gardenCoins+' 花园币';
      }
    };
    const bar=()=>'<header class="bj-top"><div class="bj-brand">'+logo+'<b>BAOJU<span>.NET</span></b></div>'+
      '<span class="bj-wallet" title="当前花园币余额">💰 '+gardenCoins+' 花园币</span>'+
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
      const i=catStyleIdx(v.category);
      const primary=v.draft?'edit:':'read:';
      const hasDl=Boolean(data.downloads[v.id]);
      const byline=[v.code,author(v),v.duration,v.quality,owned(v)?date(v.updated):'',tab==='me'?sections[v.channel]:''].filter(Boolean).map(esc).join(' · ');
      return '<article class="bj-row">'+btn(primary+v.id,
        '<span class="bj-cat bj-c'+i+'">'+icon(catIcons[i])+esc(v.category)+'</span>'+
        '<span class="bj-copy"><strong>'+esc(v.title)+(hasDl?'<span class="bj-dl-badge">已下载</span>':'')+'</strong><small>'+byline+'</small></span>'+
        (v.draft?'':'<small class="bj-views">'+icon('eye')+count(v.views)+'</small>'),'bj-open')+
        (owned(v)?btn('edit:'+v.id,icon('edit'),'bj-icon','编辑视频'):star(v))+'</article>';
    }
    function titleRows(){
      const q=query.toLowerCase().trim();
      const all=feed(tab).filter(v=>(category==='全部'||v.category===category)&&[v.title,author(v),v.category,v.code||''].join(' ').toLowerCase().includes(q));
      if(sort==='hot')all.sort((a,b)=>b.views-a.views);
      return all.map(videoRow).join('')||'<div class="bj-empty">没有匹配的标题'+btn('reset','清除筛选','bj-soft')+'</div>';
    }
    function vipGate(){
      const enough=gardenCoins>=VIP_PRICE;
      return '<section class="bj-vip-gate">'+
        '<div class="bj-kicker">'+icon('hall')+'VIP ACCESS REQUIRED</div>'+
        '<h2>👑 会员制影厅 · 永久通行证</h2>'+
        '<p>解锁后即可进入爆菊网「会员制影厅」，浏览并按需下载 8 大高阶专属分类（无码原档、伊菈特辑、次领域、欲魔实录、调教、多人、定制委托、4K蓝光），支持随时刷新最新会员片单与下载完整正片。</p>'+
        '<div class="bj-vip-cats">'+channelCategories.hall.map(c=>'<span>'+esc(c)+'</span>').join('')+'</div>'+
        '<div class="bj-vip-foot">'+
          '<div><strong>一次性解锁费用：'+VIP_PRICE+' 花园币</strong><br><small>当前余额：'+gardenCoins+' 花园币'+(enough?'（余额充足，支付后当前存档永久生效）':'（还差 '+(VIP_PRICE-gardenCoins)+' 花园币）')+'</small></div>'+
          '<button type="button" class="bj-primary" data-bj="unlock-vip"'+(busyAction==='vip'?' disabled':'')+'>'+(busyAction==='vip'?'支付处理中…':'👑 支付 '+VIP_PRICE+' 花园币立即解锁')+'</button>'+
        '</div></section>';
    }
    function channel(){
      if(tab==='hall'&&!data.vipUnlocked)return vipGate();
      const list=feed(tab);
      const featured=list[0]||examples.find(v=>v.channel===tab);
      const hot=list.filter(v=>v.id!==featured.id).sort((a,b)=>b.views-a.views).slice(0,5);
      const refreshing=busyAction==='refresh-'+tab;
      return btn('read:'+featured.id,
        '<span class="bj-kicker">'+icon(tab==='hall'?'hall':'shine')+(tab==='hall'?'会员精选':'今日精选')+'</span>'+
        '<strong>'+esc(featured.title)+'</strong><span class="bj-sub">'+esc(author(featured))+'　·　'+count(featured.views)+' 次浏览</span>'+
        '<span class="bj-link">查看详情与下载 '+icon('next')+'</span>','bj-hero')+
        '<div class="bj-columns"><section><div class="bj-tools">'+
        btn('sort:latest','最新',sort==='latest'?'is-on':'')+btn('sort:hot','热门',sort==='hot'?'is-on':'')+
        '<button type="button" class="bj-refresh-btn" data-bj="refresh-cat"'+(refreshing?' disabled':'')+'>'+(refreshing?'⏳ 刷新中…':'🔄 刷新影片')+'</button>'+
        '<label class="bj-search">'+icon('search')+'<input type="search" autocomplete="off" aria-label="搜索标题或作者" placeholder="搜索标题或作者" value="'+esc(query)+'"></label>'+
        '<select class="bj-select" aria-label="按分类筛选" data-select="category">'+options(opts(['全部',...catsFor(tab)]),category)+'</select></div>'+
        '<div class="bj-list">'+titleRows()+'</div></section>'+
        '<aside class="bj-rank"><h3>'+icon('hot')+(tab==='hall'?'影厅热榜':'站内热榜')+'</h3>'+
        hot.map((v,i)=>btn('read:'+v.id,'<b>0'+(i+1)+'</b><span>'+esc(v.title)+'</span>','bj-hit')).join('')+'</aside></div>';
    }
    function video(v){
      if(!v)return back()+'<div class="bj-empty">影片不存在</div>';
      const mine=owned(v);
      const dl=data.downloads[v.id]||null;
      const dlBusy=busyAction==='dl-'+v.id;
      const metaTags=[v.code,v.quality,v.duration,v.size].filter(Boolean).map(m=>'<span class="bj-meta-tag">'+esc(m)+'</span>').join('');
      const dlUrl='baoju://cdn.garden/'+(v.channel==='hall'?'vip':'std')+'/'+(v.code||v.id)+'.'+(v.quality==='4K'?'mkv':'mp4');
      const dlHtml='<section class="bj-dl-box">'+
        '<div class="bj-dl-head"><strong>'+(dl?'✅ 完整正片已下载（本地存档缓存）':'⬇️ 正片下载通道（按需调用 API 写出完整影片）')+'</strong>'+
          '<div class="bj-actions">'+
            '<button type="button" class="bj-primary" data-bj="download:'+esc(v.id)+'"'+(dlBusy?' disabled':'')+'>'+(dlBusy?'⏳ 正在下载并解析正片…':(dl?'🔄 重新下载正片':'⬇️ 点击下载链接'))+'</button>'+
            (dl?btn('copy-dl:'+v.id,'📋 复制正片','bj-soft'):'')+
          '</div></div>'+
        '<div class="bj-dl-url">'+esc(dlUrl)+'</div>'+
        (dl?('<div class="bj-script-box">'+
          (Array.isArray(dl.highlights)&&dl.highlights.length?'<div class="bj-highlights">'+dl.highlights.map(h=>'<span>★ '+esc(h)+'</span>').join('')+'</div>':'')+
          '<div class="bj-script-body">'+esc(dl.script)+'</div>'+
          (Array.isArray(dl.comments)&&dl.comments.length?'<div class="bj-reply"><small>下载区热评</small>'+dl.comments.map(c=>'<p style="margin:6px 0"><b>'+esc(c.author||'匿名')+'：</b>'+esc(c.text)+'</p>').join('')+'</div>':'')+
        '</div>'):'<small>提示：点击上方下载链接后将发送 API 请求，按本片标题与简介完整写出正片文字实录，下载后可随时免费重看。</small>')+
      '</section>';
      return back()+'<article class="bj-detail"><div class="bj-eyebrow">'+icon(v.channel)+' '+sections[v.channel]+'　/　'+esc(v.category)+'</div>'+
        '<h1>'+esc(v.title)+'</h1><div class="bj-info"><span>'+esc(author(v))+'</span><small>'+count(v.views)+' 次浏览</small>'+star(v)+'</div>'+
        (metaTags?'<div class="bj-meta-row">'+metaTags+'</div>':'')+
        '<h3>视频简介</h3><p>'+esc(v.summary||'暂未填写简介')+'</p>'+
        dlHtml+
        (mine?btn('edit:'+v.id,icon('edit')+'编辑视频','bj-soft'):'')+'</article>';
    }
    function forum(){
      const list=forumList();
      const refreshing=busyAction==='refresh-forum';
      return '<div class="bj-forum"><div class="bj-forum-bar"><h2>'+icon('forum')+'爆菊论坛</h2>'+
        '<div class="bj-actions">'+
          '<button type="button" class="bj-refresh-btn" data-bj="refresh-forum"'+(refreshing?' disabled':'')+'>'+(refreshing?'⏳ 刷新中…':'🔄 刷新帖子')+'</button>'+
          btn('new-topic',icon('plus')+'发布新帖','bj-primary')+
        '</div></div>'+
        '<div class="bj-boards">'+boards.map((b,i)=>btn('board:'+i,b,board===b?'is-on':'')).join('')+'</div>'+
        '<div class="bj-table"><div class="bj-topic bj-head"><span>主题</span><span>作者</span><span>回复 / 浏览</span><span>最后回复</span></div>'+
        list.filter(t=>board===boards[0]||t.board===board).map(t=>btn('topic:'+t.id,
          '<span><b>'+esc(t.pin||t.board)+'</b>'+esc(t.title)+'<small>'+esc(t.board)+' · '+esc(t.author)+' · '+esc(t.lastTime)+'</small></span><span>'+esc(t.author)+'</span><span>'+t.replies+' / '+count(t.views)+'</span><span>'+esc(t.lastTime)+'</span>','bj-topic')).join('')+'</div></div>';
    }
    function thread(t){
      if(!t)return back()+'<div class="bj-empty">帖子不存在</div>';
      const list=Array.isArray(t.posts)&&t.posts.length?t.posts:[{who:t.author,time:t.lastTime,text:'暂无正文'}];
      return back()+'<section class="bj-detail"><div class="bj-eyebrow">爆菊论坛 / '+esc(t.board)+'</div><h2>'+esc(t.title)+'</h2>'+
        list.map((p,i)=>'<article class="bj-reply"><small>'+esc(p.who)+' · '+esc(p.time)+'　#'+(i+1)+'</small><p>'+esc(p.text)+'</p></article>').join('')+
        '<form class="bj-reply-form" data-bj-form="reply" data-topic-id="'+esc(t.id)+'"><textarea name="reply" required maxlength="600" placeholder="加入讨论，写下你的回复…"></textarea><div class="bj-actions"><button type="submit" class="bj-primary">💬 发表回复</button></div></form></section>';
    }
    function profile(){
      const dlIds=Object.keys(data.downloads||{});
      const lists={
        posts:data.posts.filter(v=>!v.draft),
        downloads:dlIds.map(find).filter(Boolean),
        drafts:data.posts.filter(v=>v.draft),
        stars:data.stars.map(find).filter(v=>v&&!v.draft)
      };
      const empty={posts:'还没有发布作品',downloads:'还没有下载过正片',drafts:'还没有保存草稿',stars:'还没有收藏视频'};
      return '<div class="bj-profile"><div class="bj-identity"><div class="bj-avatar">'+esc(Array.from(nickname())[0])+'</div>'+
        '<div><h2>'+esc(nickname())+'</h2><p>'+esc(data.profile.bio||'还没有填写个人简介')+'</p></div></div>'+
        '<div class="bj-stats"><b>'+count(data.profile.fans)+'</b> 粉丝 <b>'+lists.posts.length+'</b> 作品 <b>'+lists.downloads.length+'</b> 已下载'+(data.vipUnlocked?' · <span style="color:#ffe697">👑 会员影厅已解锁</span>':'')+'</div>'+
        '<div class="bj-actions">'+btn('profile',icon('edit')+'编辑资料','bj-soft')+btn('new',icon('plus')+'发布视频','bj-primary')+'</div></div>'+
        '<div class="bj-tabs">'+Object.entries(library).map(([id,name])=>btn('shelf:'+id,name+' '+lists[id].length,id===sub?'is-on':'')).join('')+'</div>'+
        (lists[sub].map(videoRow).join('')||'<div class="bj-empty">'+empty[sub]+(sub==='stars'||sub==='downloads'?btn('tab:home','浏览视频','bj-soft'):'')+'</div>');
    }
    function editor(){
      const isProfile=view.page==='profile';
      const isTopic=view.page==='new-topic';
      const published=!isProfile&&!isTopic&&buffer.id&&!buffer.draft;
      const action=isProfile?'编辑资料':isTopic?'发布论坛新帖':published?'编辑视频':buffer.id?'继续编辑草稿':'发布视频';
      const fields=isProfile?
        '<label>昵称<input name="name" maxlength="20" placeholder="'+esc(ctx.snapshot?.userName||'花园用户')+'" value="'+esc(buffer.name)+'"></label>'+
        '<label>个人简介<textarea name="bio" rows="4" maxlength="160" placeholder="介绍一下自己">'+esc(buffer.bio)+'</textarea></label>':
        isTopic?
        '<label>帖子标题<input name="title" required maxlength="80" placeholder="输入讨论标题" value="'+esc(buffer.title||'')+'"></label>'+
        '<label>所属版块<select name="board">'+options(opts(boards.slice(1)),buffer.board||boards[1])+'</select></label>'+
        '<label>正文内容<textarea name="body" required maxlength="1200" rows="5" placeholder="聊聊求片、观影心得或分享…">'+esc(buffer.body||'')+'</textarea></label>':
        '<label>视频标题<input name="title" required maxlength="80" placeholder="给视频起个标题" value="'+esc(buffer.title)+'"></label>'+
        '<div class="bj-pair"><label>发布到<select name="channel" data-select="editor-channel">'+options({home:sections.home,hall:sections.hall},buffer.channel)+'</select></label>'+
        '<label>分类<select name="category">'+options(opts(catsFor(buffer.channel)),catsFor(buffer.channel).includes(buffer.category)?buffer.category:catsFor(buffer.channel)[0])+'</select></label></div>'+
        '<label>视频简介<textarea name="summary" maxlength="1200" rows="5" placeholder="写下这部作品的故事…">'+esc(buffer.summary)+'</textarea></label>';
      return back()+'<form class="bj-form"><h2>'+action+'</h2>'+fields+
        (isProfile||isTopic?'':'<small>标题和简介保存在当前聊天存档中，发布后可随时点击下载生成完整正片。</small>')+
        '<div class="bj-actions">'+(isProfile||isTopic||published?'':'<button class="bj-soft" type="submit" value="draft">存为草稿</button>')+
        '<button class="bj-primary" type="submit" value="save">'+(isProfile||published?'保存修改':'确认发布')+'</button></div></form>';
    }
    async function fetchWorldBook(section){
      const mode=section==='vip'?'baoju-vip':(section==='forum'?'baoju-forum':'baoju-normal');
      try{
        const f=await ctx.bridge?.request?.('host:getForumContext',{mode});
        return {worldBook:(f&&f.worldBook)||'',baojuGuide:(f&&f.baojuGuide)||''};
      }catch(_){return {worldBook:'',baojuGuide:''};}
    }
    async function unlockVip(){
      if(busyAction||data.vipUnlocked)return;
      busyAction='vip';draw();
      try{
        const res=await ctx.bridge?.request?.('mvu:adjustEconomy',{
          deltaGardenCoins:-VIP_PRICE,requireSufficient:true,reason:'爆菊网开通会员制影厅'
        });
        if(!res||res.ok===false){
          const errMsg=(res&&res.error)||('花园币不足，需要 '+VIP_PRICE+' 花园币');
          notify(errMsg);ctx.showToast?.('爆菊网 // '+errMsg);return;
        }
        if(res.economy&&res.economy.花园币!=null)gardenCoins=Number(res.economy.花园币);
        data.vipUnlocked=true;
        await persist('👑 会员制影厅已永久解锁！');
        ctx.showToast?.('爆菊网 // 已支付 '+VIP_PRICE+' 花园币，永久解锁「会员制影厅」（余额 '+gardenCoins+'）');
      }catch(err){
        const msg=(err&&err.message)||'支付失败';
        notify(msg);ctx.showToast?.('爆菊网 // 会员解锁失败：'+msg);
      }finally{busyAction='';draw();}
    }
    async function refreshCatalog(ch){
      if(busyAction)return;
      const P=window.LPBaojuPrompts;
      if(!P){notify('提示词模块未加载');return;}
      busyAction='refresh-'+ch;draw();
      try{
        const wbCtx=await fetchWorldBook(ch==='hall'?'vip':'normal');
        const cats=catsFor(ch);
        const req=P.buildRefreshCatalogPrompt({channel:ch,category,categories:cats,worldBook:wbCtx.worldBook,baojuGuide:wbCtx.baojuGuide,userName:nickname()});
        const res=await ctx.bridge.request('api:call',{messages:req.messages,options:req.apiOptions});
        const parsed=P.parseJsonSafe(res&&res.text);
        const arr=Array.isArray(parsed?.videos)?parsed.videos:(Array.isArray(parsed)?parsed:[]);
        if(!arr.length)throw new Error('未解析出有效片单，请重试');
        const ts=Date.now().toString(36);
        data.catalog[ch]=arr.slice(0,10).map((it,idx)=>({
          id:ch+'-'+ts+'-'+idx,
          channel:ch,
          category:cats.includes(it.category)?it.category:cats[idx%cats.length],
          code:String(it.code||((ch==='hall'?'VIP-':'BJ-')+(2000+idx))).slice(0,24),
          duration:String(it.duration||'32:10').slice(0,16),
          size:String(it.size||(ch==='hall'?'4.20 GB':'1.65 GB')).slice(0,16),
          quality:String(it.quality||(ch==='hall'?'4K':'1080P')).slice(0,12),
          title:String(it.title||'未命名影片').slice(0,90),
          author:String(it.author||'匿名巡防官').slice(0,30),
          views:Math.max(100,Number(it.views)||Math.floor(20000+Math.random()*180000)),
          summary:String(it.summary||'').slice(0,600)
        }));
        await persist('已刷新 '+data.catalog[ch].length+' 部最新影片');
        ctx.showToast?.('爆菊网 // 已为「'+sections[ch]+'」刷新 '+data.catalog[ch].length+' 部影片');
      }catch(err){
        const msg=(err&&err.message)||'刷新片单失败';
        notify(msg);ctx.showToast?.('爆菊网 // 刷新影片失败：'+msg);
      }finally{busyAction='';draw();}
    }
    async function downloadVideo(vid){
      const v=find(vid);
      if(!v||busyAction)return;
      const P=window.LPBaojuPrompts;
      if(!P){notify('提示词模块未加载');return;}
      busyAction='dl-'+vid;draw();
      try{
        const wbCtx=await fetchWorldBook(v.channel==='hall'?'vip':'normal');
        const req=P.buildDownloadVideoPrompt({video:v,worldBook:wbCtx.worldBook,baojuGuide:wbCtx.baojuGuide,userName:nickname()});
        const res=await ctx.bridge.request('api:call',{messages:req.messages,options:req.apiOptions});
        const rawText=P.stripThink(res&&res.text);
        if(!rawText)throw new Error('接口返回为空');
        const parsed=P.parseJsonSafe(rawText);
        const script=(parsed&&typeof parsed.script==='string'&&parsed.script.trim())?parsed.script.trim():rawText;
        data.downloads[vid]={
          script,
          highlights:Array.isArray(parsed?.highlights)?parsed.highlights.map(String).slice(0,6):[],
          comments:Array.isArray(parsed?.comments)?parsed.comments.slice(0,6):[],
          downloadedAt:Date.now()
        };
        await persist('正片下载完成，已存入存档');
        ctx.showToast?.('爆菊网 // 正片下载完成：「'+v.title.slice(0,26)+'」');
      }catch(err){
        const msg=(err&&err.message)||'下载失败';
        notify(msg);ctx.showToast?.('爆菊网 // 正片下载失败：'+msg);
      }finally{busyAction='';draw();}
    }
    async function refreshForum(){
      if(busyAction)return;
      const P=window.LPBaojuPrompts;
      if(!P){notify('提示词模块未加载');return;}
      busyAction='refresh-forum';draw();
      try{
        const wbCtx=await fetchWorldBook('forum');
        const req=P.buildRefreshForumPrompt({board,boards,worldBook:wbCtx.worldBook,baojuGuide:wbCtx.baojuGuide});
        const res=await ctx.bridge.request('api:call',{messages:req.messages,options:req.apiOptions});
        const parsed=P.parseJsonSafe(res&&res.text);
        const arr=Array.isArray(parsed?.topics)?parsed.topics:(Array.isArray(parsed)?parsed:[]);
        if(!arr.length)throw new Error('未解析出有效帖子');
        const validBoards=boards.slice(1);
        const ts=Date.now().toString(36);
        const generated=arr.slice(0,8).map((t,idx)=>({
          id:'t-'+ts+'-'+idx,
          board:validBoards.includes(t.board)?t.board:validBoards[idx%validBoards.length],
          pin:String(t.pin||'').slice(0,6),
          author:String(t.author||'匿名同好').slice(0,24),
          replies:Math.max(1,Number(t.replies)||((Array.isArray(t.posts)?t.posts.length:1))),
          views:Math.max(50,Number(t.views)||Math.floor(800+Math.random()*8000)),
          lastTime:String(t.lastTime||'刚刚').slice(0,16),
          title:String(t.title||'新讨论帖').slice(0,90),
          posts:Array.isArray(t.posts)&&t.posts.length?t.posts.map(p=>({who:String(p.who||'匿名'),time:String(p.time||'刚刚'),text:String(p.text||'')})):[{who:String(t.author||'匿名'),time:'刚刚',text:String(t.title||'')}]
        }));
        data.forumTopics=generated.concat(forumList().filter(t=>String(t.id).startsWith('u-'))).slice(0,24);
        await persist('论坛已刷新 '+generated.length+' 篇新帖');
        ctx.showToast?.('爆菊网 // 爆菊论坛已刷新 '+generated.length+' 篇讨论帖');
      }catch(err){
        const msg=(err&&err.message)||'刷新论坛失败';
        notify(msg);ctx.showToast?.('爆菊网 // 刷新论坛失败：'+msg);
      }finally{busyAction='';draw();}
    }
    function draw(y=0){
      let content;
      if(view?.page==='read')content=video(find(view.id));
      else if(view?.page==='topic')content=thread(findTopic(view.id));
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
      if(e.target.dataset.select==='editor-channel'){
        const nextCats=catsFor(e.target.value);
        const catSel=root.querySelector('form.bj-form select[name="category"]');
        if(catSel)catSel.innerHTML=options(opts(nextCats),nextCats[0]);
        return;
      }
      if(e.target.dataset.select!=='category')return;
      category=e.target.value;
      root.querySelector('.bj-list').innerHTML=titleRows();
    };
    root.onsubmit=e=>{
      e.preventDefault();
      if(e.target.dataset.bjForm==='reply'){
        const tid=e.target.dataset.topicId;
        const txt=String(new FormData(e.target).get('reply')||'').trim();
        if(!txt)return;
        if(!data.forumTopics)data.forumTopics=JSON.parse(JSON.stringify(topics));
        const t=data.forumTopics.find(x=>String(x.id)===String(tid));
        if(!t)return;
        t.posts=Array.isArray(t.posts)?t.posts:[];
        t.posts.push({who:nickname(),time:'刚刚',text:txt});
        t.replies=(Number(t.replies)||0)+1;
        t.lastTime='刚刚';
        draw(root.querySelector('.bj-main').scrollTop);
        persist('回复已发布');
        return;
      }
      if(!buffer)return;
      const fields=Object.fromEntries(new FormData(e.target));
      let message;
      if(view.page==='profile'){
        Object.assign(data.profile,{name:fields.name.trim(),bio:fields.bio.trim()});
        message='个人资料已保存';
      }else if(view.page==='new-topic'){
        const title=fields.title.trim(),bodyTxt=fields.body.trim();
        if(!title||!bodyTxt){notify('请填写标题和正文');return;}
        if(!data.forumTopics)data.forumTopics=JSON.parse(JSON.stringify(topics));
        const nt={id:'u-'+Date.now().toString(36),board:fields.board||boards[1],author:nickname(),replies:1,views:1,lastTime:'刚刚',title,posts:[{who:nickname(),time:'刚刚',text:bodyTxt}]};
        data.forumTopics.unshift(nt);
        buffer=null;view={page:'topic',id:nt.id};tab='forum';draw();persist('新帖已发布到爆菊论坛');return;
      }else{
        const title=fields.title.trim();
        if(!title){notify('请填写视频标题');e.target.elements.title.focus();return;}
        const draft=e.submitter?.value==='draft'&&(!buffer.id||buffer.draft);
        const item={
          id:buffer.id||'post-'+Date.now(),views:buffer.views||0,updated:Date.now(),
          code:buffer.code||((fields.channel==='hall'?'VIP-':'BJ-')+String(Date.now()).slice(-4)),
          duration:buffer.duration||'28:00',quality:fields.channel==='hall'?'4K':'1080P',size:fields.channel==='hall'?'3.60 GB':'1.45 GB',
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
        case 'unlock-vip':unlockVip();return;
        case 'refresh-cat':refreshCatalog(tab==='hall'?'hall':'home');return;
        case 'download':downloadVideo(id);return;
        case 'copy-dl':{
          const dl=data.downloads[id];
          if(dl&&navigator.clipboard?.writeText){
            navigator.clipboard.writeText(dl.script).then(()=>notify('已复制完整正片'),()=>notify('复制失败，请手动框选'));
          }else notify('请手动框选正片复制');
          return;
        }
        case 'refresh-forum':refreshForum();return;
        case 'new-topic':buffer={board:board===boards[0]?boards[1]:board,title:'',body:''};show('new-topic');return;
        case 'board':board=boards[Number(id)];break;
        case 'shelf':sub=id;break;
        case 'profile':buffer={...data.profile};show('profile');return;
        case 'new':{
          const ch=tab==='hall'?'hall':'home';
          buffer={channel:ch,category:catsFor(ch)[0]};
          show('editor');return;
        }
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
    wheel:{id:'bj:open',name:'爆菊网\nBaojuNet',icon:'forum',order:70},
    getMeta(){return {kicker:'GHUD / BAOJU',title:'爆菊网',code:'BJN-01'};},
    onEvent(event,_payload,ctx){
      if(!portalEl)return;
      const root=portalEl.querySelector('.bj-win');
      if(event==='mvu-updated'&&_payload&&_payload.economy){
        if(typeof root.__bjSyncCoins==='function')root.__bjSyncCoins(_payload.economy);
        return;
      }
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
