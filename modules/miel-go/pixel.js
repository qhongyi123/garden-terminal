(function(){
  'use strict';
  const ink='#432939',hair='#743e39',snow='#fffbea',gold='#ffbf24',light='#ffe87b',orange='#f36a23',teal='#328881',dark='#244659',mint='#92d696';
  const white='#ffffff',ice='#e9f5f6',steel='#a4bbc5',edge='#436374',leaf='#92e5bb',deep='#287c70',glow='#61fff4';
  // Native transparent art. Decode just the active scene, once per document.
  const images=new Map();
  function loadArt(state){
    if(state==='delivered')return Promise.resolve();
    if(!images.has(state)){
      const image=new Image();
      image.src=window.MielCrewArt[state];
      images.set(state,{image,ready:image.decode()});
    }
    return images.get(state).ready;
  }
  // Sprite-space joint anchors and outlines along the ink seams of the bob.
  // Tips overlap at their roots and move as independent rigid locks.
  const locks=[
    {x:693,y:234,delay:1.5,swing:.105,
      mask:new Path2D('M588 265 Q600 237 620 225 L694 187 713 220 720 331 626 319 605 287Z')},
    {x:684,y:188,delay:.7,swing:.163,
      mask:new Path2D('M539 204 L578 182 621 176 690 150 709 206 670 220 620 228 Q604 229 597 246 L598 267 574 266 537 234Z')},
    {x:679,y:130,delay:0,swing:.225,
      mask:new Path2D('M532 68 H694 L707 155 Q669 192 605 180 Q565 170 543 201 H532Z')}
  ];
  const fixedBody=new Path2D('M0 0H1774V887H0Z M514 83H684 Q671 134 689 189 Q696 255 714 332 L614 326 604 272 535 251Z');
  // Rasterize the stationary sprite once on the same grid as the moving locks.
  // This keeps the face and jacket aligned across the suspension cycle.
  function bodyLayer(car){
    const art=images.get('riding');
    if(!art.body){
      const layer=document.createElement('canvas');
      layer.width=384;layer.height=160;
      const g=layer.getContext('2d');
      const ratio=140/car.naturalHeight;
      g.translate(192-car.naturalWidth*ratio/2,6);
      g.scale(ratio,ratio);
      g.imageSmoothingQuality='high';
      g.clip(fixedBody,'evenodd');
      g.drawImage(car,0,0);
      art.body=layer;
    }
    return art.body;
  }
  function drawWind(c,car,t){
    // Gusts come from the front of the car. Shorter locks lift less.
    const phase=t*Math.PI/8;
    c.save();
    c.fillStyle='#21372f';
    c.beginPath();c.moveTo(624,165);c.lineTo(695,116);c.lineTo(714,282);
    c.lineTo(681,283);c.lineTo(640,212);c.lineTo(602,216);c.fill();
    c.restore();
    for(const lock of locks){
      const p=phase-lock.delay;
      const angle=lock.swing*(.2+.77*Math.sin(p)+.28*Math.sin(2*p+.6)+.17*Math.sin(p*.5));
      c.save();
      c.translate(lock.x,lock.y);c.rotate(angle);c.translate(-lock.x,-lock.y);
      c.clip(lock.mask);
      c.drawImage(car,510,40,245,310,510,40,245,310);
      c.restore();
    }

  }
  const stirCycle=[0,0,1,1,2,2,1,1,0,0,1,1,2,2,3,1];
  function frame(canvas,state,t){
    const scale=state==='riding'?2:state==='delivered'?3:5;
    if(canvas.width!==192*scale||canvas.height!==80*scale){
      canvas.width=192*scale;
      canvas.height=80*scale;
    }
    const c=canvas.getContext('2d');
    c.setTransform(scale,0,0,scale,0,0);
    c.imageSmoothingEnabled=false;
    function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
    function box(x,y,w,h,color,edge=ink){
      r(x+1,y,w-2,h,edge);r(x,y+1,w,h-2,edge);r(x+1,y+1,w-2,h-2,color);
    }
    function oval(x,y,w,h,color){
      for(let j=-h;j<=h;j++){const a=Math.round(w*Math.sqrt(1-j*j/(h+.35)**2));r(x-a,y+j,2*a+1,1,color);}
    }
    function line(x,y,u,v,width,color){
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,width,width,color);
    }
    function spark(x,y,n,color=snow){
      const s=[1,2,3,2,1,0,0,0][(t+n)%8];
      if(s){r(x-s,y,2*s+1,1,color);r(x,y-s,1,2*s+1,color);}
    }
    function plant(x,y){
      box(x-6,y-9,13,10,white,edge);box(x-7,y-10,15,4,ice,edge);
      for(const i of [-1,0,1]){
        line(x,y-11,x+i*6,y-19+Math.abs(i)*4,2,teal);
        oval(x+i*6,y-20+Math.abs(i)*4,4,4,teal);oval(x+i*6-1,y-22+Math.abs(i)*4,3,2,mint);
      }
    }
    function cook(){
      // Each cell is a full action pose including both hands, sleeves, spatula and pan.
      const sheet=images.get('cooking').image;
      const cell=stirCycle[t%stirCycle.length];
      const size=sheet.naturalWidth/2;
      c.save();
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality='high';
      c.drawImage(sheet,(cell%2)*size,Math.floor(cell/2)*size,size,size,60,0,72,72);
      c.restore();
      for(let i=0;i<3;i++){
        const age=(t+i*5)%14;
        for(let j=0;j<4;j++)r(92+i*5+Math.sin((age+j)*.7),62-(age+j)*.6,1,1,'#ffffff53');
      }
    }
    function jeep(){
      // Snap suspension to the sprite grid so only moving parts change pixels.
      const car=images.get('riding').image;
      const s=70/car.naturalHeight;
      const bounce=[0,0,-.5,0,0,.5,0,0][t%8];
      c.save();
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality='high';
      c.translate(96-car.naturalWidth*s/2,3+bounce);
      c.scale(s,s);
      drawWind(c,car,t);
      c.save();
      c.setTransform(1,0,0,1,0,bounce*2);
      c.drawImage(bodyLayer(car),0,0);
      c.restore();
      for(const x of [437,1307]){
        c.save();
        c.translate(x,750);
        c.beginPath();c.arc(0,0,110,0,Math.PI*2);c.clip();
        c.rotate(t*4/(145*s));
        c.drawImage(car,-x,-750);
        c.restore();
      }
      c.restore();
    }
    function kitchen(){
      r(0,0,192,80,ice);
      for(let i=0;i<192;i+=12)for(let j=0;j<60;j+=6)r(i,j,11,5,'#bbe6d4');
      // Back wall units, under-cabinet lights and induction controls
      for(let i=0;i<8;i++){
        const x=i*24;
        box(x,-3,24,22,i%3===0?'#72c49e':white,steel);
        r(x+2,14,20,2,i%3===0?deep:steel);
        r(x,19,24,2,teal);r(x+2,21,20,1,white);
      }
      box(46,-7,61,41,steel,edge);
      r(49,0,55,31,'#98dbe6');oval(62,12,11,3,white);oval(61,10,6,4,white);
      for(let x=49;x<102;x+=9)r(x,23+x%5,8,8,'#70bba9');
      r(74,0,3,31,white);r(49,30,55,2,white);r(44,33,65,3,teal);
      r(0,39,192,22,'#6fbb9c');r(0,38,192,4,white);r(0,42,192,1,edge);
      for(let i=0;i<8;i++){r(i*24,43,1,18,teal);r(i*24+6,45,11,1,white);}
      r(0,59,192,3,edge);r(0,62,192,18,'#deecec');
      for(let x=-16;x<210;x+=24)line(x,62,x-9,79,1,'#c2d9dd');
      r(0,70,192,1,'#c2d9dd');
      box(7,24,30,15,ice,edge);box(9,26,20,11,dark);r(11,28,16,1,steel);r(31,27,4,3,teal);r(32,33,2,2,orange);
      plant(170,38);
      for(let x=143;x<162;x+=9){box(x,28,7,11,x===143?gold:white,edge);r(x+1,27,5,2,deep);}
      box(113,0,23,12,steel,edge);box(107,11,35,5,white,edge);r(110,16,29,1,glow);
      // Foreground worktop and induction hob align beneath the pan across all poses.
      r(0,65,192,15,white);r(0,72,192,2,steel);r(0,74,192,6,leaf);
      oval(98,70,26,2,'#c1d8d8');box(76,68,47,5,dark);r(79,71,41,1,glow);
      box(83,75,33,7,edge);r(86,77,9,1,glow);
      for(const x of [105,111])oval(x,78,1,1,steel);
      cook();
      spark(125,50,2);
    }
    function road(){
      r(0,0,192,80,'#73c8ee');
      for(let i=0;i<5;i++){
        const x=(i*60+300-Math.floor(t/4)%300)%300-30;
        oval(x,10+i%3*5,14,3,'#cfedff');oval(x-4,7+i%3*5,6,4,'#cfedff');
      }
      // Translucent dome lattice stays above the distant skyline.
      for(let x=-60;x<250;x+=28){
        line(x,0,x+42,42,1,'#ffffff65');line(x,0,x-42,42,1,'#ffffff65');
        r(x+13,13,3,3,'#ffffff70');
      }
      for(let i=0;i<12;i++){
        const x=i*20-Math.floor(t/2)%20;
        r(x,34,18,22,'#8bafcb');r(x+1,29,9,10,'#8bafcb');r(x+2,30,2,16,ice);
        for(let j=0;j<3;j++)r(x+5+j*4,36,2,8,'#c3eef3');
      }
      r(0,53,192,12,teal);
      for(let i=0;i<6;i++){
        const x=i*48-(t*2)%48;
        r(x,36,4,21,hair);oval(x,36,11,13,deep);oval(x-2,33,10,10,'#5fb990');oval(x-4,29,7,6,'#a5de78');
        oval(x+20,53,17,6,'#63b769');r(x+18,50,3,2,light);
      }
      r(0,58,192,5,ice);r(0,60,192,2,steel);r(0,63,192,17,'#627183');
      for(let x=0;x<250;x+=44)r(x-(t*4)%44,75,23,2,snow);
      oval(95,71,56,3,'#39475aa6');
      jeep();
      for(let i=0;i<3;i++)r(24-(t*3+i*11)%25,37+i*9,11-i*2,1,snow);
    }
    function doorstep(){
      r(0,0,192,80,'#dce5ec');
      for(let x=0;x<192;x+=28){r(x,0,1,59,'#b7c6d2');r(x+1,0,1,59,white);}
      r(0,57,192,4,steel);r(0,61,192,19,'#eff4f7');r(0,74,192,1,'#cedde4');
      for(let x=0;x<200;x+=36)line(x,61,x-10,79,1,'#cedde4');
      box(57,-6,78,69,steel,edge);box(61,-5,70,65,white,'#93aab6');
      r(64,0,2,56,ice);r(127,0,2,57,ice);r(66,56,61,2,ice);
      for(let y=12;y<=48;y+=12)r(67,y,58,1,'#e1e9ec');
      box(117,21,8,16,dark,edge);r(119,23,4,2,glow);box(109,29,14,4,steel,edge);
      box(137,21,9,15,edge,dark);r(139,23,5,6,glow);r(140,32,3,2,white);
      for(const x of [39,151]){box(x,8,5,20,white,steel);r(x+1,10,3,16,'#ffffd7');}
      box(56,63,82,13,deep,edge);r(60,65,74,9,'#7cc9ac');
      for(const x of [27,161]){plant(x,64);plant(x+10,69);}
      box(80,37,34,33,'#cf692b');box(80,37,29,33,'#ffbd43');box(78,36,37,5,orange);
      box(87,28,14,11,hair);r(90,30,8,7,white);
      box(84,45,21,17,snow);oval(94,54,6,4,gold);r(91,51,2,7,hair);r(96,51,2,7,hair);oval(93,49,3,2,'#b2e5e3');
      spark(70,39,0,gold);spark(122,53,4,gold);spark(75,56,2,gold);
    }
    if(state==='cooking')kitchen();
    if(state==='riding')road();
    if(state==='delivered')doorstep();
  }
  function play(canvas,state){
    if(!canvas||state==='exception')return;
    const token=(canvas._mielPlayToken||0)+1;
    canvas._mielPlayToken=token;
    canvas.style.imageRendering=state==='riding'?'pixelated':'auto';
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start=performance.now();
    function tick(){
      if(!canvas.isConnected||canvas._mielPlayToken!==token)return;
      frame(canvas,state,1+Math.floor((performance.now()-start)/100));
      if(!still)setTimeout(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)tick();},100);
    }
    // The initial render may precede attachment to the HUD.
    loadArt(state).then(()=>requestAnimationFrame(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)tick();}))
      .catch(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)canvas.replaceWith('配送动画加载失败，请重新打开订单。');});
  }
  function playLoop(canvas,states,intervalMs){
    if(!canvas)return;
    const list=Array.isArray(states)&&states.length?states:['cooking','riding','delivered'];
    const stepMs=Math.max(400,Number(intervalMs)||2000);
    const token=(canvas._mielPlayToken||0)+1;
    canvas._mielPlayToken=token;
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start=performance.now();
    let lastState='';
    function tick(){
      if(!canvas.isConnected||canvas._mielPlayToken!==token)return;
      const elapsed=performance.now()-start;
      const idx=Math.floor(elapsed/stepMs)%list.length;
      const curState=list[idx];
      if(curState!==lastState){
        lastState=curState;
        canvas.style.imageRendering=curState==='riding'?'pixelated':'auto';
      }
      const localT=1+Math.floor((elapsed%stepMs)/100);
      frame(canvas,curState,localT);
      if(!still)setTimeout(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)tick();},100);
    }
    Promise.all(list.map(s=>loadArt(s)))
      .then(()=>requestAnimationFrame(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)tick();}))
      .catch(()=>{if(canvas.isConnected&&canvas._mielPlayToken===token)canvas.replaceWith('配送动画加载失败，请重新打开订单。');});
  }
  window.MielPixel={frame,play,playLoop};
})();

