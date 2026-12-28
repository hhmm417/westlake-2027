(() => {
  'use strict';
  const here = window.parent===window ? null : window.parent.__lake;
  const canvas=document.getElementById('lights'), g=canvas.getContext('2d');
  const mask=document.createElement('canvas'), fog=mask.getContext('2d');
  const elPlace=document.getElementById('place'), elName=document.querySelector('h1');
  const elWords=document.getElementById('words'), elHint=document.getElementById('hint');
  const elStamp=document.getElementById('stamp'), elLine=document.getElementById('line');
  let lake=document.getElementById('lake'), surface;
  function fallback() {
    const flat=lake.cloneNode();
    lake.replaceWith(flat);
    lake=flat;
    surface=canvasLake(lake);
  }
  function initBackground() {
    if(surface) return;
    try {
      surface=createLake(lake);
      lake.addEventListener('webglcontextlost',fallback,{once:true});
    } catch(e) {
      console.warn('切换至 Canvas 湖面',e);
      fallback();
    }
  }
  const DURATION=12, TOTAL=60;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(a,b,t) {
    const k=clamp((t-a)/(b-a)); return k*k*(3-2*k);
  }
  const stations=[
    ['壹','集贤亭','傍晚，最先亮的是这里。',['轻点水面，唤来红鲤','轻点水面，唤来金鲤'],5,3,'双鲤相逢'],
    ['贰','三潭印月','三座石塔，替西湖点了三盏灯。',['点亮左边的石塔','点亮右边的石塔'],1,1,'三灯齐明'],
    ['叁','断桥','晴天有白鹭，雾里像没干的水墨。',['向左滑动，拂开桥上的雾','向右滑动，拂开桥上的雾'],10,11,'雾散见桥'],
    ['肆','雷峰塔','塔一亮，天就快黑了。',['按住红灯，等光圈满了再松手','按住金灯，等光圈满了再松手'],8,9,'天灯同飞'],
    ['伍','湖山','最后看一眼，这整片湖。',['把左边的荷灯拖向湖心','把右边的荷灯拖向湖心'],4,6,'灯路已亮']
  ];
  const elNote=document.getElementById('note');
  const elPraise=document.getElementById('praise'), elPraiseWord=elPraise?.querySelector('.pr-word'), elPraiseWhere=elPraise?.querySelector('.pr-where');
  const PRAISE=['不愧是天才少女','可以可以','火眼金睛','太棒啦','哈哈哈永远的mvp'];
  function showPraise(i) {
    if(!elPraise) return;
    elPraiseWord.textContent=PRAISE[i]||'';
    elPraiseWhere.textContent='第 '+['一','二','三','四','五'][i]+' 站 · '+stations[i][1];
    elPraise.classList.remove('show');
    // Late automatic completions still leave a quiet beat before the next view.
    elPraise.style.animationDuration=Math.min(4.2,Math.max(.6,11.05-lt))+'s';
    elPraise.classList.add('show');
  }
  elPraise?.addEventListener('animationend',e=>{ if(e.target===elPraise) elPraise.classList.remove('show'); });
  const route=[...document.querySelectorAll('#route i')];
  const flames=[...document.querySelectorAll('.duo use')];
  const names=['掌舵','提灯'];
  const role=()=>here?.role?.()===1 ? 1 : 0;
  const gate=()=>station===2 ? 4.5 : station===0 ? .5 : .92;
  const solved=who=>!!(progress & 1<<who);
  const side=who=>who ? 1 : -1;
  // Each focal point lives in the original photograph. Near and far views use
  // separate crops to keep the pagoda, egret and boat away from the captions.
  const plates={
    1:['三潭印月',.505,.517,.591,1.06,1.15],
    2:['断桥_日',.403,.475,.49,1.16,1.09],
    3:['集贤亭_落日',.545,.526,.461,1.024,1.092],
    4:['湖山_日出',.478,.335,.49,1.065,1.14],
    5:['集贤亭_白天',.541,.532,.478,1.035,1.135],
    6:['远山湖面',.555,.494,.522,1.18,1.045],
    8:['雷峰塔_晚霞',.904,.135,.602,1.24,1.14],
    9:['雷峰塔_蓝调',.627,.492,.471,1.025,1.068],
    10:['断桥_晴',.594,.47,.53,1.055,1.115],
    11:['断桥_雾',.705,.491,.54,1.06,1.145]
  };
  let W,H,pr,pan=0,wantPan=0,previous=-1,now=0,station=-1,lt=0;
  let drag=null,lastRipple=-2,progress=0,sent=false,joinedAt=-100;
  let fish=[],ignite=[],ripples=[],sky=[],wipes=[],stones=[];
  let slide=[0,0],targets=[0,0],lastSend=-1,wrongUntil=0,lastText='',dirty=true;
  const TAU=Math.PI*2;
  function resize() {
    W=Math.max(innerWidth,1);H=Math.max(innerHeight,1);
    pr=Math.min(devicePixelRatio||1,2,Math.sqrt(1900000/(W*H)));
    canvas.width=lake.width=Math.round(W*pr);
    canvas.height=lake.height=Math.round(H*pr);
    mask.width=Math.max(180,Math.round(780*W/Math.max(W,H)));
    mask.height=Math.max(180,Math.round(780*H/Math.max(W,H)));
    g.setTransform(pr,0,0,pr,0,0);
    fog.setTransform(mask.width/W,0,0,mask.height/H,0,0);
    dirty=true;
  }
  let resizePending=false;
  addEventListener('resize',()=>{resizePending=true});
  resize();
  let loaded=0,first=null,towerImage=null;
  const photos={};
  for (const id of [5,3,1,10,2,11,8,9,4,6]) {
    const im=new Image();
    im.onload=()=>{
      loaded++; window.lakePhotoReady=true; first??=im; photos[id]=im;
      if(id===1) towerImage=cutTower(im);
      dirty=true;
    };
    im.onerror=()=>{
      if(!im.dataset.retried){
        im.dataset.retried='1';setTimeout(()=>{im.src=im.src+'?retry=1'},900);
      }
    };
    im.src='../assets/'+String(id).padStart(2,'0')+'_'+plates[id][0]+'.jpg';
  }
  function camera(id,time) {
    if(id===10 && (W/H<.78 || W/H>1.05)) id=2;
    const [,water,cx,cy,z0,z1]=plates[id],im=photos[id]||first;
    const duration=(id===1 ? 12 : [3,6,9,11].includes(id) ? 7 : 5);
    const u=clamp(time/duration);
    const wide=ease(.85,1.55,W/H);
    const zoom=mix(z0,z1,u);
    const scale=Math.max(W/im.width,H/im.height)*zoom;
    const sw=W/scale/im.width,sh=H/scale/im.height;
    let focusY=cy;
    if(id===9) focusY=mix(cy,.362+.3*ease(.52,.94,u),wide);
    if(id===3) focusY=mix(cy,.29+Math.min(.178,sh*.46),wide);
    if(id===1) focusY-=wide*.055;
    if(id===8) focusY+=wide*.022;
    const offX=(u-.5)*(id%2 ? .049 : -.057)+Math.sin(now*.55)*.003;
    const offY=.003*Math.sin(now*1.38)+.002*Math.cos(now*.7);
    const x=clamp(cx+sw*(offX-pan-.5),0,1-sw),y=clamp(focusY+sh*(offY-.5),0,1-sh);
    const night=id===1 ? ease(.7,7.8,time)*.92 : id===6 ? .25+.75*ease(-.3,5.9,time) : 0;
    return {id,im,crop:[x,y,sw,sh],water,night,px:v=>(v-x)*W/sw,py:v=>(v-y)*H/sh};
  }
  function shot(i,clock) {
    const [, , , ,id1,id2]=stations[i];
    if(id1===id2) return camera(id1,clock);
    return clock<5 ? camera(id1,clock) : camera(id2,clock-5);
  }
  function scene() {
    if(station>0 && lt<1.2) {
      return [shot(station-1,lt+DURATION),shot(station,lt),ease(-1.2,1.2,lt)];
    } else if(station<4 && lt>10.8) {
      return [shot(station,lt),shot(station+1,lt-DURATION),ease(10.8,13.2,lt)];
    } else if(station!==1 && lt>4.37 && lt<5.63) {
      const [, , , ,a,b]=stations[station];
      return [camera(a,lt),camera(b,lt-5),ease(4.37,5.63,lt)];
    }
    const frame=shot(station,lt);
    return [frame,frame,0];
  }
  function enter(i) {
    station=i;
    elPraise?.classList.remove('show');
    elStamp.textContent=stations[i][0];elName.textContent=stations[i][1];
    route.forEach((dot,k)=>dot.className=k<i ? 'done' : k===i ? 'on' : '');
    progress=0; sent=false; lastText=''; wrongUntil=0; joinedAt=-100;
    lastRipple=lastSend=-2; drag=null; pan=wantPan=0;
    fish=[]; sky=[]; wipes=[]; ripples=[]; stones=[];
    slide=[0,0]; targets=[0,0]; ignite=[Infinity,Infinity,Infinity];
    flames.forEach(el=>el.classList.remove('lit'));
  }
  function write() {
    const title=ease(.23,1.34,lt)*(1-ease(10.35,11.35,lt));
    const opacity=ease(.51,1.46,lt)*(1-ease(10.18,11.16,lt));
    elPlace.style.opacity=title;
    elPlace.style.transform='translateY('+((1-title)*-8)+'px)';
    elWords.style.opacity=opacity;
    elWords.style.transform='translateY('+((1-opacity)*9)+'px)';
    const me=role(), done=progress===3;
    const intro=station===2 && lt<gate();
    const key=[progress,me,intro,now<wrongUntil].join();
    if(key===lastText) return;
    lastText=key;
    const data=stations[station], waiting=solved(me);
    elWords.classList.toggle('solved',done);
    flames.forEach((el,k)=>el.classList.toggle('lit',solved(k)));
    elNote.textContent=done ? data[6] : intro ? '白鹭过桥' : '你来'+names[me];
    elLine.textContent=done || intro ? data[2] : waiting ?
      ['你的鲤鱼游来了','你的灯亮了','这一侧的雾散了','你的天灯升空了','你的荷灯到了'][station] : data[3][me];
    elHint.textContent=done ? (station===4?'准备靠岸，去红枫树下':'') :
      intro ? '起雾时，一人拂开一边' :
      waiting ? '等同伴一起'+['唤鱼','点灯','拂雾','放灯','会合'][station] :
      now<wrongUntil ? ['轻点发光的水纹','点金色光圈里的塔灯','沿着箭头多划一点','按住有光圈的灯，别急着松手','按住你的荷灯，滑向中间'][station] :
      solved(1-me) && !here?.solo?.() ? '同伴已经完成，轮到你了' :
      ['让两尾鲤鱼在湖心相遇','两束光会在中间相遇','拂开两侧的雾，等白鹭回来','两盏灯升空，满天灯就亮了','两盏灯靠在一起，就能找到岸'][station];
  }
  function glow(x,y,r,tint,strength=1) {
    if(strength<=0) return;
    const brush=g.createRadialGradient(x,y,0,x,y,r);
    brush.addColorStop(0,'rgba(255,252,220,'+strength+')');
    brush.addColorStop(.14,'rgba('+tint+','+strength*.82+')');
    brush.addColorStop(.44,'rgba('+tint+','+strength*.24+')');
    brush.addColorStop(1,'rgba('+tint+',0)');
    g.fillStyle=brush;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function oval(x,y,rx,ry,fill,rotation=0) {
    g.beginPath();g.ellipse(x,y,rx,ry,rotation,0,TAU);
    g.fillStyle=fill;g.fill();
  }
  function reflected(x,y,r,length,alpha) {
    if(y>=H || r<.25 || alpha<=0) return;
    g.save();g.globalCompositeOperation='lighter';
    for(let j=0;j<27;j++) {
      const k=j/27;
      const glint=Math.sin(j*52+now*2.9)+Math.cos(j*37-now*3.3);
      const jitter=.13*Math.sin(j*6.47+now*4);
      const xx=x+glint*r*(.28+.57*k),yy=y+length*((j+jitter)/27);
      const width=Math.max(.2,r*(.50+.16*glint+.38*Math.cos(j*3+now)));
      const colour=(j%4===2?'255,228,136':'255,126,28');
      oval(xx,yy,width,.6+(1-k)*.8,'rgba('+colour+','+(1-k)*alpha*(.56+.18*glint)+')');
    }
    g.restore();
  }

  // The two smaller stone lanterns use a silhouette lifted from this same
  // photograph. Their height is proportional to their distance from the shore.
  function cutTower(im) {
    const tile=document.createElement('canvas');
    tile.width=130;tile.height=140;
    const c=tile.getContext('2d');
    c.scale(1/3,1/3);
    c.clip(new Path2D('M 201 43 L208 52 210 64 229 76 226 98 235 108 225 133 260 143 236 156 235 177 245 199 269 211 248 221 Q310 272 250 318 L249 340 270 358 275 397 310 402 310 418 91 418 92 401 129 397 131 364 158 343 155 317 Q102 277 158 220 L139 210 166 199 176 155 150 142 178 132 168 109 179 97 176 72 194 64 Z'));
    c.drawImage(im,760,540,130,140,0,0,390,420);
    return tile;
  }
  function stonePositions(cam) {
    const stone=cam.px(.517), base=cam.py(.7485);
    const wt=W*.08125/cam.crop[2],ht=H*.15487/cam.crop[3];
    const horizon=cam.py(.49), separation=Math.min(W*.277,W*.169/cam.crop[2]);
    return [.65,1,.77].map((scale,i)=>{
      const x=stone+(i-1)*separation;
      const y=mix(horizon,base,scale),w=wt*scale,h=ht*scale;
      const strength=Number.isFinite(ignite[i]) ? ease(ignite[i],ignite[i]+.37,now) : 0;
      return {x,y,w,h,cx:x-w*.028,cy:y-h*.35,strength};
    });
  }
  function towers(fade,modeled) {
    if(!towerImage) return;
    for (let i=0;i<3;i++) {
      const {x,y,w,h,cx,cy,strength}=stones[i];
      g.save();g.globalAlpha=fade;
      if(!modeled && i!==1) {
        g.globalAlpha*=.90;
        g.drawImage(towerImage,x-w*.52,y-h,w,h);
        g.globalAlpha=fade*.57;
        g.save();g.translate(x,y);g.scale(1,-1);
        for(let j=0;j<32;j++) {
          const dx=(Math.sin(j*6.6+now*2)+Math.cos(j*4.1-now*2.9))*1.4;
          g.drawImage(towerImage,0,j*4.375,130,4.375,dx-w*.52,(j/32-1)*h,w,h/32+.65);
        }
        g.restore();
      }
      g.globalAlpha=fade;
      if(!modeled) oval(cx,cy,Math.max(1,w*.037),Math.max(1,w*.036),'#29251d');
      if(strength>.001) {
        g.globalCompositeOperation='lighter';
        glow(cx,cy,w*(.72+.025*Math.sin(now*5+i)),'255,127,24',strength*.69);
        glow(cx,cy,w*.25,'255,174,44',strength);
        if(!modeled) glow(cx,y+h*.32,w*.41,'242,115,26',strength*.48);
        if(!modeled) reflected(cx,y,w*.116,h*.68,strength*.90);
      }
      g.restore();
    }
  }

  // The fish follow two different arcs to the finger. Each section of the
  // flexible tail lags the head a little farther with every stroke.
  function koi(g,origin,direction,age,fade) {
    if(age<0) return;
    const n=direction,span=Math.min(W,H*.82,620);
    const u=1-Math.exp(-1.4*age), phase=age*1.7+n*.04;
    const ox=origin.x*W,oy=origin.y*H;
    const x=ox+n*span*(.155*Math.sin(phase)*u-.52*(1-u));
    const y=oy+n*span*.052*Math.cos(phase)*u;
    const angle=Math.atan2(-.052*Math.sin(phase)*u,.155*Math.cos(phase)*u+.45*(1-u));
    const roll=Math.sin(age*7+n*3);
    const length=clamp(span*.235,60,130);
    g.save();g.globalAlpha=fade*.93*ease(0,.4,age);
    g.translate(x,y);g.scale(n*length/100,n*length/100);g.rotate(angle);
    const warm=n===1;
    function marking(x,y,rx,ry,color,rotation=0) {
      g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,rotation,0,TAU);g.fill();
    }
    const ivory=warm?'#ffb662':'#fff4a1';
    const body=g.createLinearGradient(0,-11,0,10);
    body.addColorStop(0,warm?'#cb6331':'#c29166');
    body.addColorStop(.42,ivory);body.addColorStop(1,warm?'#d65319':'#d6b47b');
    const bend=roll*5,tip=Math.sin(age*7+n*3-1.2)*19;
    g.fillStyle='rgba(254,225,159,.69)';
    g.beginPath();g.moveTo(-24,bend);g.bezierCurveTo(-38,bend,-38,tip-9,-65,tip-11);
    g.quadraticCurveTo(-38,tip,-61,tip+9);g.quadraticCurveTo(-48,tip+11,-24,bend);g.fill();
    for(const s of [-1,1]) marking(13,s*9,9,3.8,ivory,-s*(.42+roll*.23));
    g.beginPath();g.moveTo(36,0);g.bezierCurveTo(33,-15,2,-12,-15,bend-5);
    g.quadraticCurveTo(-22,bend-2,-35,bend-2);g.lineTo(-35,bend+2);
    g.bezierCurveTo(-14,bend+2,7,15,26,7);g.quadraticCurveTo(36,5,36,0);
    g.fillStyle=body;g.fill();g.clip();
    marking(21,-3,7,10,warm?'#e84318':'#e69428',-.12);
    marking(4,4,7,8,warm?'#f47524':'#f6ad26',.49);
    marking(-13,bend-2,6,4,warm?'#ed7730':'#eee2c1');
    marking(31,-4,1.2,1,'#0b1a20');
    marking(31,4,1.2,1,'#0b1a20');
    g.restore();
  }
  function lantern(x,y,r,alpha,color=1) {
    g.save();g.translate(x,y);g.scale(r,r);g.globalAlpha=alpha;
    glow(0,0,3.85,'255,137,42',.56);
    const paper=g.createRadialGradient(0,.62,0,0,.15,1.72);
    paper.addColorStop(0,'#ffffd3');paper.addColorStop(.45,color ? '#ffd86d' : '#ff8746');paper.addColorStop(1,color ? '#ff8d20' : '#c92017');
    g.fillStyle=paper;
    g.rotate(Math.sin(now*.97+x)*.12);
    g.beginPath();g.moveTo(-.99,-1);g.quadraticCurveTo(0,-1.51,.99,-1);
    g.quadraticCurveTo(1.07,.39,.59,1.07);g.quadraticCurveTo(0,1.36,-.59,1.07);
    g.quadraticCurveTo(-1.07,.39,-.99,-1);g.fill();
    g.strokeStyle='rgba(181,55,22,.52)';g.lineWidth=.035;
    g.beginPath();g.moveTo(-.55,-1.13);g.lineTo(-.31,1.11);g.moveTo(.55,-1.13);g.lineTo(.31,1.11);g.stroke();
    oval(0,1.065,.57,.144,'#ba481e');oval(0,1.04,.38,.112,'#fff493');
    g.restore();
  }
  function lift(s,alpha) {
    const age=now-s.at;
    if(age<=0 || age>10) return;
    const x=s.x+.047*W*(Math.sin(age*.71+s.at)-Math.sin(s.at));
    const y=s.y-age*H*.075;
    const sz=s.size*(1-age*.061);
    lantern(x,y,sz,alpha*ease(0,.47,age)*(1-ease(8.3,10,age)),s.color);
  }
  function lotus(x,y,r,alpha,color=1) {
    g.save();g.globalAlpha=alpha;
    reflected(x,y+4,r*.56,r*2.26,.91);
    glow(x,y,r*2.1,'255,148,34',.43);
    g.translate(x,y);g.scale(r,r);
    g.rotate(Math.sin(x/80+now*2)*.029);
    const petal=g.createLinearGradient(0,-.71,0,.18);
    petal.addColorStop(0,'#fff2b8');petal.addColorStop(.48,color ? '#ffc350' : '#ff8962');petal.addColorStop(1,color ? '#ed8222' : '#d93329');
    for (let j=-2;j<=2;j++) {
      g.save();g.rotate(.6*j);g.beginPath();g.moveTo(0,.047);
      g.quadraticCurveTo(-.43,-.34,0,-.89);g.quadraticCurveTo(.43,-.34,0,.047);
      g.fillStyle=petal;g.fill();g.restore();
    }
    glow(0,-.39,1.03,'255,200,68',1);
    oval(0,-.50,.082,.24,'#ffffeb',Math.sin(now*8)*.16);
    for(const side of [-1,1]) {
      g.save();g.scale(side,1);
      g.beginPath();g.moveTo(0,.10);g.quadraticCurveTo(.54,-.64,1.18,-.37);
      g.quadraticCurveTo(.74,.14,0,.10);g.fillStyle=petal;g.fill();g.restore();
    }
    g.restore();
  }
  function planefx() {
    if(station!==0 && station!==2) return;
    fog.clearRect(0,0,W,H);
    if(station===0) {
      fish.forEach((k,i)=>{
        // The two fish circle a common point when their owners have both tapped.
        if(!k) return;
        const center=progress===3 ? ease(0,1.2,now-joinedAt) : 0;
        const wide=ease(.9,1.4,W/H);
        const origin={x:mix(k.x,.55+wide*.273,center),y:mix(k.y,.733+wide*.091,center)};
        koi(fog,origin,i===0?1:-1,mix(now-k.at,now-joinedAt+1.1,center),1-ease(10.32,11.42,lt));
      });
    }
    if(station!==2) return;
    wipes=wipes.filter(p=>now-p.at<3.6);
    function brush(x,y,r,opacity) {
      const grad=fog.createRadialGradient(x,y,r*.24,x,y,r);
      grad.addColorStop(0,'rgba(255,255,255,'+opacity+')');grad.addColorStop(1,'rgba(255,255,255,0)');
      fog.fillStyle=grad;fog.fillRect(x-r,y-r,2*r,2*r);
    }
    for(const p of wipes) brush(p.x,p.y,clamp(W*.27,110,230),1-ease(1.58,3.6,now-p.at));
    for(let i=0;i<2;i++) if(solved(i)) brush(W*(.5+side(i)*.2),H*.5,Math.max(.48*W,H*.4),.82);
    if(progress===3) brush(W*.5,H*.54,1+Math.max(W,H)*ease(0,1.6,now-joinedAt),.95);
    // Make an atmospheric layer from the alpha mask before giving the 3D
    // material a fully opaque grayscale texture suitable for sampling.
    if(window.stage3D && !window.stage3D.handlesFog && lt>4.25) {
      g.save();
      const shade=g.createLinearGradient(0,0,0,H);
      shade.addColorStop(0,'#e2eff455');
      shade.addColorStop(.43,'#e0e8edbf');
      shade.addColorStop(.72,'#e7f2fa9a');
      shade.addColorStop(1,'#f0f7fb18');
      g.globalAlpha=ease(4.25,5.9,lt)*(1-ease(10.45,11.55,lt))*.87;
      g.fillStyle=shade;
      g.fillRect(0,0,W,H);
      g.globalAlpha=1;g.globalCompositeOperation='destination-out';
      g.drawImage(mask,0,0,W,H);
      g.restore();
    }
    fog.globalCompositeOperation='destination-over';
    fog.fillStyle='#000';fog.fillRect(0,0,W,H);
    fog.globalCompositeOperation='source-over';
  }
  function rings(frame) {
    for(const p of ripples) {
      const age=now-p.at;
      const y=p.y;
      if(y<frame.py(frame.water)-24 || (station===2 && y<H*.62)) continue;
      g.save();g.lineWidth=1.36;
      for (let k=0;k<3;k++) {
        const a=age-k*.14;
        if(a<=0) continue;
        const radius=a*158;
        g.strokeStyle='rgba(255,242,198,'+(1-ease(0,1.21,a))*(.71-.14*k)+')';
        g.beginPath();g.ellipse(p.x,y,radius,radius*.34,0,0,TAU);g.stroke();
      }
      g.globalCompositeOperation='lighter';
      glow(p.x,p.y,25,'255,174,79',.73*(1-ease(0,.78,age)));
      for(let k=0;k<18;k++) {
        const angle=k*3.127+k*k*.753, length=age*(72+(k%4)*16);
        const x=p.x+Math.sin(angle)*length;
        const yy=y+.35*length*Math.cos(angle)-52*age*(1-k%3*.2)+age*age*86;
        glow(x,yy,3.1+Math.cos(k),'255,185,72',1-ease(.14,.72,age));
      }
      g.restore();
    }
  }
  // The route is timed by the film clock. Its input effects, the glints on
  // the lake and the finger guides continue on a separate clock while waiting.
  function marker(who) {
    const n=side(who);
    if(station===0) {
      const wide=ease(.9,1.4,W/H);
      return {x:W*(.56+n*.078+wide*.26),y:H*(.721+wide*.105)};
    }
    if(station===1) {
      const point=stones[2*who];
      return point ? {x:point.cx,y:point.cy} : {x:W*(.5+n*.23),y:H*.61};
    }
    if(station===2) return {x:W*(.5+n*.035),y:H*.502};
    if(station===3) return {x:W*.5+n*Math.min(W*.20,213),y:H*.495+4*Math.sin(now*1.8+n)};
    return {x:W*.5+n*Math.min(W*.294,308),y:H*.67+2*Math.sin(now*2.17+n)};
  }
  function hint(fade) {
    const me=role(),n=side(me),point=marker(me);
    if(solved(me)||lt<gate()) return;
    const swipe=station===2 || station===4, path=station===2 ? n*Math.min(.32*W,237) : -n*Math.min(W*.294,308);
    const x=point.x+(station===4 ? path*slide[me] : 0),y=point.y;
    const r=station===3 || station===4 ? 33 : 20;
    const strength=ease(gate(),gate()+.6,lt)*fade;
    const cycle=(now*.7)%1;
    g.save();g.globalAlpha=strength;
    const anchor=station===0 || station===2;
    g.shadowColor='#301d0d';g.shadowBlur=4;
    g.translate(x,y);
    g.lineCap='round';g.lineJoin='round';
    for(let j=0;j<2;j++){
      const a=j ? cycle : .08;
      g.lineWidth=j?1.2:1.8;
      g.strokeStyle='rgba(255,231,155,'+(1-a)+')';
      g.beginPath();g.arc(0,0,r+a*17,0,TAU);g.stroke();
    }
    if(station===3 && drag?.valid) {
      g.strokeStyle='#fffaca';g.lineWidth=4;
      g.beginPath();g.arc(0,0,r,-Math.PI/2,-Math.PI/2+TAU*clamp((now-drag.at)/.85));g.stroke();
    }
    if(anchor) {
      glow(0,0,24,'255,141,29',.85);
      oval(0,0,4.1,4.1,'#fffbcd');
    }
    if(swipe) {
      const length=path+(point.x-x);
      g.beginPath();g.moveTo(0,0);
      g.lineTo(length,0);g.setLineDash([3,6]);g.strokeStyle='#fff2ba';g.lineWidth=1.8;g.stroke();
      g.setLineDash([]);g.beginPath();g.moveTo(length-9*Math.sign(path),-7);
      g.lineTo(length,0);g.lineTo(length-9*Math.sign(path),7);g.stroke();
      const bead=length*ease(0,.84,cycle);
      glow(bead,0,16,'255,154,30',1);
      oval(bead,0,3,3,'#ffffd7');
    }
    g.restore();
  }
  function joinTowers(age) {
    if(age>2 || stones.length!==3) return;
    const middle=stones[1];
    const dpr=Math.min(W/650,1);
    g.save();g.globalCompositeOperation='lighter';
    for(const start of [stones[0],stones[2]]) {
      for(let i=0;i<27;i++) {
        const u=age*1.16-i*.016;
        if(u<0 || u>1) continue;
        const x=mix(start.cx,middle.cx,u);
        const y=mix(start.cy,middle.cy,u)-Math.sin(Math.PI*u)*90*dpr;
        glow(x,y,4+(1-i/27)*8,'255,139,42',(1-i/27)*.8);
      }
    }
    if(age>.78) glow(middle.cx,middle.cy,110,'255,181,51',.4*(1-ease(.8,1.9,age)));
    g.restore();
  }
  function flock(age,alpha) {
    for(let k=0;k<2;k++) {
      const t=age-k*.34;
      if(t<0 || t>4.3) continue;
      const span=clamp(W*.05,16,30)*(1+.13*k);
      const x=W*(.32+.205*t),y=H*(.6-.16*t+.018*t*t+k*.043);
      const flap=Math.sin(t*7+k)*.54;
      g.save();g.translate(x,y);g.scale(span,span);g.globalAlpha=alpha*ease(0,.34,t);
      g.shadowColor='#18243580';g.shadowBlur=3;
      g.fillStyle='#edeae0';
      g.beginPath();g.moveTo(-.65,.08);g.quadraticCurveTo(-.33,-.11,.31,-.04);
      g.bezierCurveTo(.65,.08,.57,-.24,.88,-.12);g.bezierCurveTo(.62,-.09,.61,.29,-.65,.08);g.fill();
      g.beginPath();g.moveTo(.84,-.14);g.lineTo(1.18,-.06);g.lineTo(.8,-.05);g.fillStyle='#a66936';g.fill();
      for(const sign of [-1,1]){
        g.beginPath();g.moveTo(.08,.08);
        g.quadraticCurveTo(.05,-.22+sign*flap,-1,sign*(flap-.04));
        g.quadraticCurveTo(-.65,sign*.18+.73*sign*flap,-.29,.08);
        g.fillStyle=sign===1 ? '#fffef6':'#d7d6d3';g.fill();
      }
      g.restore();
    }
  }
  function lotusPath(age,alpha) {
    for(let i=14;i>=0;i--){
      const u=i/14,dx=Math.sin(u*5.6-.2)*.078;
      const light=alpha*ease(i*.095,i*.095+.58,age);
      if(light<=0) continue;
      const x=W*.5+Math.min(700,W)*dx,y=H*(.648-u*.127);
      const size=clamp(W*.019,9,14)*(1-.72*u);
      for(const n of [-1,1]) {
        lotus(x+n*size*4.8,y+.7*Math.sin(now+i),size,light,i%2);
      }
    }
  }
  function extras(frame,modeled) {
    if(modeled && station===0 && fish.length && lt<11.42) {
      // Dapple the bodies below moving highlights, rather than fixing them to
      // the photographed shoreline when the camera is over a model.
      g.save();
      g.globalAlpha=.80;
      const sy=mask.height/H;
      const start=Math.max(0,Math.floor(H*.53)), end=Math.ceil(H*.98);
      for(let j=start;j<end;j+=5) {
        const dx=Math.sin(j*.246+now*2.8)*.63+Math.sin(j*.093-now*1.4)*.78;
        g.drawImage(mask,0,j*sy,mask.width,5*sy,dx,j,W,5.1);
      }
      g.restore();
    }
    const fade=ease(.14,1.13,lt)*(1-ease(10.16,station===1?10.8:11.46,lt));
    const age=now-joinedAt;
    if(station===1) {
      if(fade>0)towers(fade,modeled);
      if(progress===3) joinTowers(age);
    }
    if(station===2 && progress===3) flock(age,fade);
    if(station===3) {
      if(progress===3) {
        for(let j=0;j<16;j++){
          lift({x:W*(.08+.84*((j*.71124)%1)),y:H*(.52+.12*Math.sin(j*37)),
            size:7+Math.sin(j)*3,at:joinedAt+j*.082,color:j%2},fade*.89);
        }
      }
      sky.forEach(s=>lift(s,fade));
    }
    if(station===4 && progress===3) lotusPath(age,fade);
    if(station>=3) {
      for(const who of [0,1]) {
        const p=marker(who),mine=who===role();
        const opacity=fade*(mine || solved(who) ? 1 : .49);
        if(station===3 && !solved(who)) {
          lantern(p.x,p.y,clamp(W*.046,17,22),opacity,who);
        }
        if(station===4){
          const r=clamp(W*.05,18,29);
          const cx=mix(p.x,W*.5+side(who)*r*1.25,slide[who]);
          lotus(cx,p.y,r,opacity,who);
        }
      }
    }
    rings(frame);hint(fade);
  }
  function ripple(x,y) {
    ripples.push({x,y,at:now});if(ripples.length>4) ripples.shift();
    lastRipple=now;
  }
  function wipe(x,y) {
    const last=wipes[wipes.length-1];
    if(!last || Math.hypot(last.x-x,last.y-y)>13 || now-last.at>.22) {
      wipes.push({x,y,at:now});if(wipes.length>32) wipes.shift();
    }
  }
  function signal(kind,x,y,force=false) {
    if(!force && now-lastSend<.105) return;
    lastSend=now;
    here?.signal?.({kind,x:clamp(x/W),y:clamp(y/H),i:station+1});
  }
  function runAction(who,p=marker(who)) {
    if(station===0) fish[who]={x:clamp(p.x/W,.22,.895),y:clamp(p.y/H,.70,.83),at:now};
    if(station===1) ignite[2*who]=now;
    if(station===2) wipe(p.x,p.y);
    if(station===3) sky.push({...marker(who),size:clamp(W*.046,17,23),at:now,color:who});
    if(station===4) targets[who]=1;
  }
  function updateProgress(value,p) {
    const next=(value|progress)&3;
    if(next===progress) return;
    for(let i=0;i<2;i++) if(!solved(i) && (next & 1<<i)) runAction(i,i===role()?p:undefined);
    progress=next;
    if(progress===3) {
      joinedAt=now;
      if(station===1) ignite[1]=now+.78;
      route[station].className='done';
      showPraise(station);
    }
    dirty=true;
  }
  function finish(x,y) {
    if(sent || solved(role()) || lt<gate() || lt>=11.65) return;
    sent=true;
    updateProgress(1<<role(),{x,y});
    signal(['tap','light','fog','light','light'][station],x,y,true);
    here?.complete?.(station+1);
    here?.drop?.();
    if(!here) updateProgress(3);
  }
  window.partnerEvent=e=>{
    if(!e || station<0 || e.i!==station+1 || e.role===role()) return;
    const x=clamp(+e.x)*W,y=clamp(+e.y)*H;
    if(!Number.isFinite(x+y)) return;
    dirty=true;
    if(e.kind==='fog' && station===2) wipe(x,y);
    if(e.kind==='tap' || e.kind==='light') {
      const other=1-role();
      if(station===0) {
        fish[other]={x:clamp(x/W,.22,.895),y:clamp(y/H,.70,.83),at:now};
      }
      if(station===3 && e.kind==='tap' && solved(other)) {
        sky.push({x,y,size:19,at:now,color:other});if(sky.length>12) sky.shift();
      }
      if(station===4 && !solved(other)){
        const p=marker(other);
        targets[other]=clamp((x-p.x)/(W*.5-p.x));
      }
      if(station!==1) ripple(x,y);
    }
  };
  function hold() {
    if(station===3 && drag?.valid && performance.now()/1000-drag.at>=.85) finish(drag.x,drag.y);
  }
  addEventListener('pointerdown',e=>{
    if(previous<0 || station<0 || e.button!==0 || drag) return;
    e.preventDefault();here?.gesture?.();
    const x=e.clientX,y=e.clientY,who=role(),p=marker(who);
    drag={id:e.pointerId,x,y,at:performance.now()/1000,valid:false};
    lake.setPointerCapture?.(e.pointerId);
    dirty=true;
    if(y>H*(station===2?.62:.47)) ripple(x,y);
    if(solved(who) || lt<gate()){
      if(station===0 && y>H*.52 && solved(who)) {
        runAction(who,{x,y});signal('tap',x,y);
      }
      if(station===2 && lt>=gate()) wipe(x,y);
      if(station===3 && y<H*.65 && solved(who)) {
        signal('tap',x,y);
        sky.push({x,y,size:19,at:now,color:who});if(sky.length>12) sky.shift();
      }
      if(y>H*.47) here?.drop?.();
      return;
    }
    const close=Math.hypot(x-p.x,y-p.y)<=clamp(Math.min(W,H)*.132,57,110);
    if(station===0 && y>=H*.49) finish(x,y);
    else if(station===1 && close) finish(x,y);
    else if(station===2){drag.valid=true;wipe(x,y);}
    else if(station>=3 && close) drag.valid=true;
    else wrongUntil=now+1.9;
  });
  function stroke(x,y) {
    const who=role(),n=side(who),p=marker(who),dx=x-drag.x;
    if(station===2 && lt>=gate()){
      wipe(x,y);
      signal('fog',x,y);
      if(dx*n>=Math.min(.186*W,115)) finish(x,y);
    } else if(station===4 && !solved(who) && drag.valid) {
      const k=clamp(-n*dx/Math.abs(p.x-W*.5));
      slide[who]=targets[who]=k;
      signal('light',mix(p.x,W*.5,k),p.y);
      if(k>=.68) finish(W*.5,p.y);
    } else if(station===3 && drag.valid && Math.hypot(dx,y-drag.y)>74) {
      drag.valid=false;wrongUntil=now+1.7;
    } else if(station!==3 || !drag.valid) {
      wantPan=clamp(dx/W*.21,-.069,.069);
      if(y>=H*.52 && now-lastRipple>.16) ripple(x,y);
    }
  }
  addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id || station<0) return;
    stroke(e.clientX,e.clientY);
  });
  function release(e) {
    if(e.pointerId!==drag?.id) return;
    if(e.type==='pointerup'){
      if(station===2 || station===4) stroke(e.clientX,e.clientY);
      if(station===3) hold();
    }
    if(!solved(role()) && drag.valid) {
      wrongUntil=now+1.7;
      if(station===4) {
        targets[role()]=0;
        const p=marker(role());signal('light',p.x,p.y,true);
      }
    }
    drag=null;wantPan=0;dirty=true;
  }
  addEventListener('pointerup',release);
  addEventListener('pointercancel',release);
  addEventListener('lostpointercapture',release);

  let epoch=performance.now(),paused=null;
  function clock() {
    if(here) return here.tourTime();
    return paused??Math.min(TOTAL,(performance.now()-epoch)/1000);
  }
  let stageDisabled=false,seat=-1;
  const modelCanvas=document.getElementById('model');
  const seatId=()=>role()+(here?.solo?.()?2:0);
  function drawStage(args) {
    if(!window.stage3D || stageDisabled) return false;
    try { return window.stage3D.draw(args); }
    catch(err) {
      stageDisabled=true;
      console.warn('已切换至照片场景',err);
      document.getElementById('model').hidden=true;
      document.getElementById('model').style.display='none';
      return false;
    }
  }
  function draw(time) {
    if(resizePending){resizePending=false;resize()}
    if(time<0) {
      if(previous>=0) {
        previous=-1;station=-1;surface?.release();g.clearRect(0,0,W,H);
        if(!stageDisabled) window.stage3D?.rest?.();
      }
      return;
    }
    if(!first || window.stage3D?.preparing || (!here && time>=TOTAL && !dirty && previous===time && !drag)) return;
    // Keep the full-resolution first frame on slower devices during the
    // dissolve. Resize and image-load events still force a fresh frame.
    if(time===0&&previous===0&&!dirty&&here?.holdFirstFrame)return;
    const film=clamp(time,0,TOTAL);
    const index=Math.min(4,Math.floor(film/DURATION));
    lt=film-index*DURATION;
    const next=performance.now()/1000,dt=clamp(next-now,0,.09);
    now=next;
    if(index!==station || seat!==seatId() || film<previous-.3) {
      seat=seatId();
      enter(index);
    }
    pan=mix(pan,wantPan,1-Math.exp(-dt*7));
    previous=film;dirty=false;
    const [a,b,f]=scene(),cam=f<.5?a:b;
    let reported=here?.mask?.(station+1)||0;
    // In practice, time the second role's cue to the user's gesture. Keep
    // the lantern in frame instead of letting it fly away before input.
    if(here?.solo?.() && !sent && reported===2 && lt<6.8) reported=0;
    updateProgress(reported);
    // Only the New Year's Eve run or standalone projection can pass 8.5 s
    // without both marks. Finish the shot locally without faking a player event.
    // 双人游玩：到点没做完也算完成，并把这一站记成 done，时间才会接着走。
    if(lt>=8.5 && progress!==3){
      updateProgress(3);
      if(here?.solo?.()) here.complete?.(station+1);
    }
    hold();
    for(let k=0;k<2;k++) slide[k]=mix(slide[k],targets[k],1-Math.exp(-dt*9));
    ripples=ripples.filter(p=>now-p.at<1.5);
    g.clearRect(0,0,W,H);
    planefx();
    stones=station===1?stonePositions(cam):[];
    const modeled=drawStage({station,lt,now,pan,W,H,ripples,mask,cam,a,b,f,towers:stones,progress,
      approach:station===0?here?.approach:0});
    const visible=modeled ? 'visible' : 'hidden';
    if(modelCanvas.style.visibility!==visible) modelCanvas.style.visibility=visible;
    if(!modeled) {
      initBackground();
      surface.draw(a,b,f,now,W,H,ripples,mask,station===0||station===2);
    }
    extras(cam,modeled);
    write();
  }
  function loop() {requestAnimationFrame(loop);draw(clock());}
  requestAnimationFrame(loop);
  window.__mission=()=>({station,lt,role:role(),progress,target:marker(role()),sent});
  if(!here) {
    const seek=v=>{paused=clamp(Number(v)||0,0,TOTAL);dirty=true;draw(paused);};
    const play=()=>{epoch=performance.now()-clock()*1000;paused=null;};
    window.__tour={
      get t(){return previous;},get station(){return station;},seek,play,
      info(){return {t:previous,station,loaded,total:TOTAL,playing:paused===null};}
    };
    addEventListener('message',e=>{
      if(e.origin!==location.origin || e.source!==parent) return;
      if(e.data?.cmd==='seek') seek(e.data.t);
      if(e.data?.cmd==='play') play();
    });
  }
})();
