(function () {
  'use strict';
  const S = window.LPGardenStore, M = window.LPMomoUtils, e = S.esc;
  const labels = { messages:'消息', friends:'好友', groups:'群聊', saved:'收藏' };
  const statuses = ['未知','在线','忙碌','离线','休息中'];
  const pref = (app,key) => (app.store.getState().desk.prefs[key] ||= {});
  const save = app => app.store.saveDesk().catch(err => app.showToast(err.message));
  const button = (act,label,cls='') => '<button type="button" class="gc-btn '+cls+'" data-do="'+e(act)+'">'+e(label)+'</button>';
  const nameOf = p => p.nickname || p.realName || p.terminalId;
  const day = app => {
    const d = String(app.snapshot?.worldTime?.date || app.snapshot?.gardenClock?.date || '').match(/(\d{4})[年./-](\d{1,2})[月./-](\d{1,2})/);
    return d ? d.slice(1).map(x=>x.padStart(2,'0')).join('-') : '';
  };
  const time = stamp => new Date(stamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const art = '<svg viewBox="0 0 180 120" class="gc-art" aria-hidden="true"><ellipse cx="90" cy="61" rx="78" ry="51" fill="#e1f4e8"/><g fill="#76c59b"><path d="M46 90Q0 85 16 53Q41 57 46 90M131 88Q137 42 166 44Q172 77 131 88"/><circle cx="128" cy="18" r="4"/></g><g stroke="#30835c" stroke-width="2.5" stroke-linejoin="round"><path d="M40 45L89 14 140 45V99H40Z" fill="#91d4ab"/><rect x="55" y="27" width="70" height="61" rx="6" fill="white"/><path d="M90 58C68 45 85 36 90 44C95 36 112 45 90 58" fill="#ea8665" stroke="none"/><path d="M40 45L90 78 140 45V99H40Z" fill="#c0eed3"/><path d="M40 99L90 66 140 99Z" fill="#a3e2bb"/></g></svg>';

  // New messages enter here. The producer owns scheduling and generation.
  async function receive(app, event) {
    if (!app.store || !event || !event.chatId || event.chatId !== app.snapshot?.chatId || !app.ready) return false;
    const st = app.store.getState(), d = st.desk;
    const {terminalId:id, text, nickname, status} = event;
    if (!/^G-\d{6}-[A-Z]$/.test(id) || typeof text !== 'string' || !text.trim() || text.length>5000) return false;
    const key='chat:'+id, p=pref(app,key);
    const known=st.friends.some(f=>f.terminalId===id)||d.accepted.includes(id);
    if (!known) {
      if (!d.allowRequests) return false;
      const request = d.requests.find(x=>x.id===id);
      if (request) request.text = (request.text+'\n'+text).slice(-8000);
      else d.requests.unshift({id,name:String(nickname||id),text,at:Date.now()});
    } else {
      if (statuses.includes(status)) p.status=status;
      await app.store.appendChat(id,'contact',text,app.snapshot?.worldTime);
      if (app.store.getState()!==st) return false;
      if (!app.isViewing(key,app.store.getChatId())) p.unread=(p.unread||0)+1;
      if (!p.muted && !p.archived) app.showToast((p.note || nickname || id)+' 发来了新消息');
    }
    await save(app);
    if (app.contactUI?.last==='requests' || (!app.contactUI?.last && !document.querySelector('#gt-view-body :focus'))) app.rerender();
    else if (known && app.isViewing(key,app.store.getChatId())) app.rerender();
    return true;
  }

  function bindProfile(el,app,id,person) {
    const p=pref(app,'chat:'+id), desk=app.store.getState().desk;
    const fields={note:'好友备注',label:'联系人分组',relation:'当前关系',met:'初识日期',area:'所属花区',org:'所属组织',location:'当前所在地',tags:'特殊标签',past:'共同经历',plans:'未完成约定',memo:'私人笔记'};
    const defaults={area:person.region,org:person.organization,relation:person.relationship,location:person.location};
    const form=document.createElement('section');
    form.className='gc-file';
    const age=()=> {
      const today=day(app), met=form.querySelector('[name=met]').value;
      return today && met && today>=met ? Math.floor((Date.parse(today)-Date.parse(met))/86400000)+' 天' : '待补充游戏日期';
    };
    form.innerHTML='<div class="gc-line"><strong>关系档案</strong><span data-days></span></div>'+
      '<div class="gc-fields">'+Object.entries(fields).map(([k,title])=>{
        const v=e(p[k]??defaults[k]??'');
        const long=['plans','past','memo'].includes(k);
        return '<label '+(long?'class="gc-wide"':'')+'>'+title+(long?'<textarea rows="2" name="'+k+'">'+v+'</textarea>':
          '<input name="'+k+'" type="'+(k==='met'?'date':'text')+'" value="'+v+'" '+(k==='label'?'list="gc-labels" placeholder="输入或选择分组"':'')+'>')+'</label>';
      }).join('')+'<label>在线状态<select name="status">'+statuses.map(x=>'<option '+(p.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label></div>'+
      '<datalist id="gc-labels">'+desk.labels.map(x=>'<option value="'+e(x)+'"></option>').join('')+'</datalist>'+
      '<p data-last>最后联系 · 暂无记录</p>'+button('save','保存关系档案','primary');
    el.querySelector('[data-tag="DOSSIER"]').after(form);
    const updateAge=()=>form.querySelector('[data-days]').textContent='相识 '+age();
    form.querySelector('[name=met]').onchange=updateAge;
    updateAge();
    app.store.loadChat(id).then(list=>{
      const m=list.at(-1);
      if(m) form.querySelector('[data-last]').textContent='最后联系 · '+(m.gameTime?.text || (m.at?new Date(m.at).toLocaleString('zh-CN'):m.time));
    });
    if(storedFriend()) {
      form.insertAdjacentHTML('beforeend',button('simulate','模拟好友来信'));
      form.querySelector('[data-do=simulate]').onclick=async()=>{
        const ok=await receive(app,{chatId:app.snapshot.chatId,terminalId:id,nickname:nameOf(person),text:'【模拟来信】刚经过花园，看到你上次说的花开了。要来看看吗？'});
        if(ok)app.openSubView('chat:'+id);
      };
    }
    function storedFriend(){return app.store.getState().friends.some(f=>f.terminalId===id);}
    form.querySelector('[data-do=save]').onclick=async ()=>{
      form.querySelectorAll('[name]').forEach(n=>p[n.name]=n.value.trim());
      if(p.label&&!desk.labels.includes(p.label))desk.labels.push(p.label);
      await save(app);
      app.rerender();
      app.showToast('关系档案已保存');
    };
  }

  function clearDraft(app,key){ delete pref(app,key).draft; save(app); }
  function bindChat(el,app,key,msgs,name) {
    const st=app.store.getState(),d=st.desk,p=pref(app,key);
    const input=el.querySelector('.gt-composer input');
    input.value=p.draft||'';
    input.oninput=()=>{p.draft=input.value;save(app);};
    if(p.unread){p.unread=0;save(app);}
    if(p.note)el.querySelector('.gt-chat-hdr>div>div').textContent=p.note+' · '+name;
    const bar=document.createElement('div');
    bar.className='gc-tools';
    const actions={star:['☆ 特别关注','★ 已关注'],muted:['免打扰','已静音'],archived:['归档','移出归档']};
    bar.innerHTML=Object.keys(actions).map(k=>button(k,actions[k][+!!p[k]],p[k]?'on':'')).join('');
    if (key.startsWith('chat:')) {
      const id=key.slice(5);
      if(d.accepted.includes(id))bar.innerHTML+=button('add','加好友','primary');
      bar.insertAdjacentHTML('afterbegin','<span class="gc-state">'+e(p.status||'状态未知')+'</span>');
    }
    el.querySelector('.gt-chat-hdr').after(bar);
    bar.onclick=async ev=>{
      const k=ev.target.dataset.do;
      if(k==='add') await befriend(app,key.slice(5));
      else if(Object.hasOwn(actions,k)){p[k]=!p[k];await save(app);}
      else return;
      app.rerender();
    };
    el.querySelectorAll('[data-keep]').forEach(b=>{
      const m=msgs[Number(b.dataset.keep)];
      const match=()=>d.collections.findIndex(x=>x.key===key&&x.when===(m.at||m.time)&&x.content===m.content&&x.sender===m.sender);
      const reflect=()=>{const yes=match()>=0;b.textContent=yes?'★':'☆';b.title=yes?'取消收藏':'收藏消息';b.classList.toggle('kept',yes);};
      reflect();
      b.onclick=async ()=>{
        const i=match();
        if(i>=0)d.collections.splice(i,1);
        else d.collections.unshift({key,name,when:m.at||m.time,content:m.content,sender:m.sender,at:Date.now()});
        try{await app.store.saveDesk();}catch(err){if(i<0)d.collections.shift();app.showToast(err.message);}
        reflect();
      };
    });
    const add=el.querySelector('[data-pack-add]');
    if(add)add.onclick=async()=>{
      try{
        const src=await M.pickLocalImage({maxSize:210});
        if(!src||app.store.getState()!==st||d.packs.includes(src))return;
        if(!M.isImageContent(src))throw Error('请选择 PNG、JPG、WebP 或 GIF 图片');
        d.packs.unshift(src);
        try{await app.store.saveDesk();}catch(err){d.packs.shift();throw err;}
        app.rerender();
      }catch(err){app.showToast(err.message);}
    };
    el.querySelectorAll('[data-drop-pack]').forEach(b=>b.onclick=async()=>{
      d.packs.splice(+b.dataset.dropPack,1);await save(app);app.rerender();
    });
  }

  async function befriend(app,id) {
    const st=app.store.getState(),p=st.profiles[id];
    if(!st.friends.some(f=>f.terminalId===id))st.friends.push({...p});
    st.desk.accepted=st.desk.accepted.filter(x=>x!==id);
    pref(app,'chat:'+id).met ||= day(app);
    await app.store.saveAll();
  }
  function inbox(el,app) {
    const st=app.store.getState(),d=st.desk;
    el.innerHTML='<section class="gc-file"><div class="gc-line"><strong>陌生人消息</strong>'+button('back','返回')+'</div>'+
      '<label class="gc-line">允许陌生人来信<input type="checkbox" '+(d.allowRequests?'checked':'')+'></label>'+
      '<p>接收后可以私聊，只有选择加好友才会进入好友列表。</p>'+
      d.requests.map((x,i)=>'<article class="gc-request" data-i="'+i+'"><b>'+e(x.name)+'</b> · '+e(x.id)+'<p>'+e(x.text)+'</p><div class="gc-tools">'+button('accept','接收消息','primary')+button('friend','加好友')+button('ignore','忽略')+'</div></article>').join('')+
      (d.requests.length?'':'<div class="gc-blank">'+art+'<strong>暂无新来信</strong></div>')+
      (d.allowRequests?button('sample','模拟一封来信'):'')+'</section>';
    el.querySelector('input').onchange=async ev=>{d.allowRequests=ev.target.checked;await save(app);app.rerender();};
    el.onclick=async ev=>{
      const k=ev.target.dataset.do;
      if(!k)return;
      if(k==='back')return app.openSubView(null);
      if(k==='sample'){
        const terminalId=S.generateUniqueTerminalId({},[...Object.keys(st.profiles),...d.requests.map(r=>r.id)]);
        return receive(app,{chatId:app.snapshot.chatId,terminalId,nickname:'雨铃 · 示例',text:'你好，我在温室门口捡到一枚叶片形的胸针，是你落下的吗？'});
      }
      const card=ev.target.closest('[data-i]');
      if(!card||card.inert)return;
      card.inert=true;
      const x=d.requests.splice(+card.dataset.i,1)[0];
      if(k==='ignore'){await save(app);app.rerender();return;}
      st.profiles[x.id] ||= {terminalId:x.id,nickname:x.name,source:'request',avatar:S.generateAvatar(x.name)};
      d.accepted.push(x.id);
      await app.store.appendChat(x.id,'contact',x.text,app.snapshot.worldTime);
      if(st!==app.store.getState())return;
      if(k==='friend')await befriend(app,x.id);else await app.store.saveAll();
      app.contactUI.tab='messages';
      app.openSubView('chat:'+x.id);
    };
  }
  async function render(root,app,view) {
    const st=app.store.getState(), d=st.desk;
    const ui=app.contactUI ||= {tab:'messages',q:'',filter:'',last:null};
    const chat=window.LPGardenChat;
    if(ui.last!==view)chat.closeStickers();
    ui.last=view;
    root.classList.add('gc-root');
    root.classList.toggle('gc-open',!!view);
    root.innerHTML='<aside class="gc-nav"></aside><section class="gc-detail"></section>';
    const nav=root.firstChild, el=root.lastChild;
    const rows=[];
    async function row(id,group) {
      const key=(group?'group:':'chat:')+id,p=pref(app,key);
      const f=group||st.profiles[id]||st.friends.find(x=>x.terminalId===id);
      if(!f)return;
      const messages=await (group?app.store.loadGroupChat(id):app.store.loadChat(id));
      const m=messages.at(-1);
      const text=m?(M.isImageContent(m.content)?'[图片 / 表情]':m.content):'';
      const base=group?group.groupName:nameOf(f);
      const name=p.note||base;
      const pinned=(group?st.pinnedGroups:st.pinnedContacts).includes(id);
      return {key,id,name,p,group,avatar:S.getActiveAvatar(f),pinned,at:m?.at||0,
        search:[name,base,id,f.realName,f.aliases,p.label,p.tags,f.region,text].join(' ').toLowerCase(),
        hint:p.draft?'[草稿] '+p.draft:(text||f.bio||f.identity||(group?group.members.length+' 位成员':'开始对话')),
        clock:m?.time?.slice(0,5),status:f.vitalStatus==='deceased'?'已故':p.status||'未知',
        friend:!group&&!d.accepted.includes(id)};
    }
    rows.push(...(await Promise.all([...new Set([...st.friends.map(x=>x.terminalId),...d.accepted])].map(id=>row(id)).concat(st.groups.map(g=>row(g.groupId,g))))).filter(Boolean));
    if(st!==app.store.getState()||!root.isConnected)return;
    rows.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||Number(!!b.p.star)-Number(!!a.p.star)||b.at-a.at);
    const tabs=Object.entries(labels).map(([id,title])=>button(id,title,id===ui.tab?'selected':'')).join('');
    nav.innerHTML='<div class="gc-line gc-title"><strong>联络</strong><div>'+button('discover','找人')+button('manage','管理')+button('create-group','＋ 建群','primary')+'</div></div>'+
      '<div class="gc-tabs">'+tabs+'</div><input id="gt-contact-search" aria-label="搜索" placeholder="搜索好友、群聊、备注或标签" value="'+e(ui.q)+'">'+
      '<div class="gc-shortcuts">'+button('requests','陌生人消息  '+d.requests.length)+button('archive','归档  '+rows.filter(r=>r.p.archived).length,ui.tab==='messages'&&ui.filter==='archive'?'on':'')+'</div>'+
      (ui.tab==='friends'?'<select aria-label="分组筛选"><option value="">全部分组</option>'+d.labels.map(x=>'<option '+(ui.filter===x?'selected':'')+'>'+e(x)+'</option>').join('')+'</select>':'')+
      '<div class="gc-rows"></div>';
    const list=nav.lastChild;
    function populate(){
      const query=ui.q.trim().toLowerCase();
      if(ui.tab==='saved'){
        list.innerHTML=d.collections.map((item,i)=>{
          if(query&&!String(item.name+' '+item.content).toLowerCase().includes(query))return '';
          return '<article class="gc-save"><div class="gc-line"><b>'+e(item.name)+'</b>'+button('remove:'+i,'取消收藏')+'</div>'+
            (M.isImageContent(item.content)?'<img src="'+e(item.content)+'" alt="收藏图片">':'<p>'+e(item.content)+'</p>')+
            '<small>'+e(new Date(item.at).toLocaleDateString())+'</small></article>';
        }).join('')||'<div class="gc-none">没有匹配的收藏<br>点击消息旁的 ☆ 保存文字或图片</div>';
        return;
      }
      const visible=rows.filter(r=>r.search.includes(query)&&(ui.tab==='friends'?r.friend&&(!ui.filter||ui.filter===r.p.label):ui.tab==='groups'?r.group:!!r.p.archived===(ui.tab==='messages'&&ui.filter==='archive')));
      list.innerHTML=visible.map(r=>{
        const route=ui.tab==='friends'?'profile:'+r.id:r.key;
        const sub=ui.tab==='friends'?[r.p.label||'未分组',r.p.relation||'好友'].join(' · '):r.hint;
        const badge=r.p.unread&&!r.p.muted?'<em>'+r.p.unread+'</em>':'';
        return '<button class="gc-row '+(view===route?'current':'')+'" data-route="'+e(route)+'"><img src="'+e(r.avatar)+'" alt="">'+
          '<span><b>'+ (r.p.star?'★ ':'')+e(r.name)+'</b><small>'+e(sub)+'</small></span><span class="gc-tail">'+
          (r.group?'群聊':'<i data-status="'+e(r.status)+'"></i>'+e(r.status))+'<small>'+e(r.p.muted?'静音':r.pinned?'置顶':r.clock||'')+badge+'</small></span></button>';
      }).join('') || '<div class="gc-none">'+(query?'没有匹配结果':ui.tab==='messages'&&ui.filter==='archive'?'暂无归档会话':ui.tab==='groups'?'暂无群聊':ui.filter?'该组暂无好友':'还没有联络人')+'<br>'+button('discover','前往发现 →')+'</div>';
    }
    populate();
    nav.querySelector('input').oninput=ev=>{ui.q=ev.target.value;populate();};
    const select=nav.querySelector('select');
    if(select)select.onchange=()=>{ui.filter=select.value;populate();};
    nav.onclick=async ev=>{
      const b=ev.target.closest('button');
      if(!b)return;
      if(b.dataset.route)return app.openSubView(b.dataset.route);
      const k=b.dataset.do;
      if(k==='discover')return app.openTab('discover');
      if(k.startsWith('remove:')){d.collections.splice(Number(k.slice(7)),1);await save(app);app.rerender();return;}
      if(Object.hasOwn(labels,k)||k==='archive'){
        const archive=k==='archive';
        const wasArchive=ui.tab==='messages'&&ui.filter==='archive';
        ui.tab=archive?'messages':k;
        ui.filter=archive&&!wasArchive?'archive':'';
        ui.q='';app.openSubView(null);return;
      }
      app.openSubView(k);
    };
    if(!view){
      el.innerHTML='<div class="gc-blank">'+art+'<strong>'+e(ui.tab==='saved'?'收藏夹':ui.tab==='messages'&&ui.filter==='archive'?'会话归档':'花园通讯录')+'</strong><p>'+st.friends.length+' 位好友　·　'+st.groups.length+' 个群聊　·　'+d.collections.length+' 条收藏</p><div>'+button('discover','前往发现','primary')+button('requests','陌生人消息')+'</div></div>';
      el.onclick=ev=>{if(ev.target.dataset.do==='requests')app.openSubView('requests');if(ev.target.dataset.do==='discover')app.openTab('discover');};
      return;
    }
    if(view==='requests')return inbox(el,app);
    if(view==='manage'){
      const groups=document.createElement('section');
      groups.className='gc-file';
      groups.innerHTML='<strong>联系人分组</strong><div class="gc-line"><input placeholder="输入新分组" maxlength="24">'+button('new','新建')+'</div>'+
        d.labels.map((label,i)=>'<div class="gc-line"><input value="'+e(label)+'" maxlength="24">'+button('rename:'+i,'改名')+button('delete:'+i,'解散')+'</div>').join('')+
        '<small>解散分组后，好友会回到未分组。</small>';
      groups.onclick=async ev=>{
        const action=ev.target.dataset.do;
        if(!action)return;
        const [kind,index]=action.split(':');
        const label=ev.target.parentElement.querySelector('input').value.trim();
        const old=d.labels[+index];
        if(kind!=='delete'&&(!label||d.labels.includes(label)))return app.showToast('请输入不重复的分组名称');
        if(kind==='new')d.labels.push(label);
        else {
          const next=kind==='delete'?'':label;
          if(next)d.labels[index]=next;else d.labels.splice(+index,1);
          Object.values(d.prefs).forEach(info=>{if(info.label===old)info.label=next;});
          if(ui.filter===old)ui.filter=next;
        }
        await save(app);app.rerender();
      };
      const inner=document.createElement('div');
      el.innerHTML=button('back','← 返回联络');el.firstChild.onclick=()=>{app.editMode=false;app.openSubView(null);};
      el.append(groups,inner);return chat.renderContactsView(inner,app);
    }
    const id=view.slice(view.indexOf(':')+1);
    if(view==='create-group')chat.renderCreateGroupView(el,app);
    else if(view.startsWith('profile:'))window.LPGardenSocial.renderProfileView(el,app,id);
    else if(view.startsWith('group-cfg:'))chat.renderGroupSettings(el,app,id);
    else if(view.startsWith('group:'))await chat.renderGroupChat(el,app,id);
    else if(view.startsWith('chat:'))await chat.renderPrivateChat(el,app,id);
  }
  window.GardenContacts={render,bindProfile,bindChat,clearDraft,receive};
})();

