(() => {
'use strict';
const $=id=>document.getElementById(id), modal=$('modal'),tour=$('tour'),bench=$('bench');
const START=Date.parse('2026-12-31T23:57:27+08:00'),TOTAL=239,ZERO=153,TAIL_AT=205.5;
const stops=[10,21.5,33.5,45.5,57.5,69.5,77,142.7];
const liveAt=()=> (Date.now()-START)/1000;
const soloSound=SW.tour(), st=new URL(location.href);
let mode='gate', t=-1, soloAt=0, soloStart=-1, done=[], movieSound, awake, hot=false,muted=false;
let invite='',room='',user='',after=0,snapshot=null,sample=0, clockOld=0, running=false, cmd=[], pollTimer,generation=0,noticeTimer,lastBoard=-1;
let draft='',held=null,loadMovie=false,healthy=false,wasOffline=false,hasSketch=false;
let music,ctx,buffer,volume,startTime,preparing,unavailable=false;
let tourMusic,tourBuffer,tourStart,tourGain;
let memMusic,memBuffer,memStart,memGain;
let tailMusic,tailBuffer,tailGain;
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
const role=()=>snapshot?.role||0;
const mask=i=>done[i]||0;
const solo=()=>mode!=='duo';
const tick=()=>performance.now()/1000;
let catUntil=0;
const playing=()=>t>=0&&t<TOTAL;
function note(text,ms=3000){$('notice').textContent=text; clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',ms)}
function open(id){
  for(const s of modal.querySelectorAll('section'))s.hidden=s.id!==id;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function close(){
  if(!$('painting').hidden){open('room');return}
  if(!$('room').hidden&&room&&t<0){exitRoom();return}
  modal.close()
}
$('cancel').onclick=close;modal.oncancel=e=>{e.preventDefault();close()};
$('help').onclick=()=>open('manual');$('got').onclick=()=>modal.close();
$('home').onclick=()=>{
  $('exitText').textContent=room?'离开后，同伴可以等待你回来，或切换成单人继续。':'本次试玩将结束，随时可以从候场页重新出发。';
  $('stay').textContent=room&&(!snapshot?.online[1-role()]||wasOffline)?'单人继续':'继续同游';
  open('exit')
};
$('stay').onclick=()=>{
  if($('stay').textContent==='单人继续'){
    const pos=t;leave();startSolo(pos,true)
  }
  modal.close()
};
$('quit').onclick=()=>exitRoom();
function wake(){
  if(awake||!navigator.wakeLock||document.hidden)return;
  navigator.wakeLock.request('screen').then(lock=>{awake=lock;lock.onrelease=()=>{awake=null}}).catch(()=>{})
}
function prepareMusic(){
  if(preparing||unavailable)return;
  try{
    ctx=new (window.AudioContext||window.webkitAudioContext)();volume=ctx.createGain();volume.gain.value=.55;volume.connect(ctx.destination);
    preparing=fetch('audio/bgm.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(r=>{buffer=r}).catch(()=>{unavailable=true})
    tourGain=ctx.createGain();tourGain.gain.value=.42;tourGain.connect(ctx.destination);
    fetch('audio/bgm-tour.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(r=>{tourBuffer=r}).catch(()=>{})
    memGain=ctx.createGain();memGain.gain.value=.45;memGain.connect(ctx.destination);
    fetch('audio/bgm-memoir.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(r=>{memBuffer=r}).catch(()=>{})
    tailGain=ctx.createGain();tailGain.gain.value=.5;tailGain.connect(ctx.destination);
    fetch('audio/bgm-tail.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(r=>{tailBuffer=r}).catch(()=>{})
  }catch{unavailable=true}
}
function silence(){if(music){music.onended=null;music.stop();music=null}}
function silenceTour(){if(tourMusic){tourMusic.onended=null;try{tourMusic.stop()}catch{};tourMusic=null}}
function syncTourMusic(){
  const on=ctx&&tourBuffer&&ctx.state==='running'&&!muted&&hot&&!document.hidden&&t>=0&&t<73;
  if(!on){if(tourMusic)silenceTour();return}
  if(tourMusic&&Math.abs((ctx.currentTime-tourStart)-t)<.35)return;
  silenceTour();tourMusic=ctx.createBufferSource();tourMusic.buffer=tourBuffer;tourMusic.connect(tourGain);tourStart=ctx.currentTime-t;
  tourMusic.onended=()=>{tourMusic=null};tourMusic.start(0,t)
}
function silenceMem(){if(memMusic){memMusic.onended=null;try{memMusic.stop()}catch{};memMusic=null}}
function syncMemMusic(){
  const on=ctx&&memBuffer&&ctx.state==='running'&&!muted&&hot&&!document.hidden&&t>=83&&t<140;
  if(!on){if(memMusic)silenceMem();return}
  const off=t-83;
  if(memMusic&&Math.abs((ctx.currentTime-memStart)-off)<.35)return;
  silenceMem();memMusic=ctx.createBufferSource();memMusic.buffer=memBuffer;memMusic.connect(memGain);memStart=ctx.currentTime-off;
  memMusic.onended=()=>{memMusic=null};memMusic.start(0,off)
}
function syncMusic(){
  const off=t-ZERO;
  if(!ctx||!buffer||ctx.state!=='running'||muted||!hot||document.hidden||off<0||off>=buffer.duration){if(music)silence();return}
  if(music&&Math.abs((ctx.currentTime-startTime)-off)<.4)return;
  silence();music=ctx.createBufferSource();music.buffer=buffer;music.connect(volume);startTime=ctx.currentTime-off;
  music.onended=()=>{music=null};music.start(0,off)
}
function silenceTail(){if(tailMusic){tailMusic.onended=null;try{tailMusic.stop()}catch{};tailMusic=null}}
function syncTailMusic(){
  const on=ctx&&tailBuffer&&ctx.state==='running'&&!muted&&hot&&!document.hidden&&t>=TAIL_AT;
  if(!on){if(tailMusic)silenceTail();return}
  if(tailMusic)return;
  tailMusic=ctx.createBufferSource();tailMusic.buffer=tailBuffer;tailMusic.loop=true;tailMusic.connect(tailGain);
  tailMusic.onended=()=>{tailMusic=null};tailMusic.start(0,0)
}
function balance(){
  for(const [snd,active] of [[soloSound,t<73],[movieSound,t>=73]]){
    if(!snd)continue;
    const audible=hot&&active&&!muted&&!document.hidden&&t<TOTAL;
    if(audible)snd.ensure();if(snd.muted===audible)snd.mute();
  }
  $('sound').classList.toggle('on',hot&&!muted);
  $('sound').setAttribute('aria-label',hot&&!muted?'关闭声音':'开启声音');
  syncMusic()
}
function gesture(){
  wake();if(!hot){hot=true;prepareMusic()}
  if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  if(!muted){soloSound.ensure();movieSound?.ensure()}
  balance()
}
$('sound').onclick=()=>{muted=hot?!muted:false;gesture()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&hot)wake();balance()});
function complete(i){
  if((mask(i)&1<<role())||t<0)return;
  if(mode==='duo')queue({op:'act',stage:i});
  else done[i]=3;
  soloSound.tap('lamp')
}
function signal(event){
  if(mode==='duo')queue({op:'act',event})
}
window.__lake={
  tourTime:()=>t>=13&&t<73?t-13:-1,
  benchTime:()=>t>=73?t-73:-1,
  catMoment(){catUntil=tick()+3.6},
  benchSound(params){movieSound=SW.bench(params);balance();return movieSound},
  gesture,drop(){soloSound.tap('drop')},solo,role,mask,signal,complete
};
function ensureBench(){
  if(loadMovie)return;loadMovie=true;
  let reduced=false;
  const backup=()=>{if(reduced)return;reduced=true;bench.src='bench/fallback.html'};
  bench.onload=()=>{
    if(!bench.contentWindow.__bench){backup();return}
    healthy=true;bench.contentDocument.getElementById('gl')?.addEventListener('webglcontextlost',backup,{once:true});
    if(hot)balance()
  };
  bench.src='bench/index.html'
}
tour.src='tour/index.html';
function reset(){
  catUntil=0;
  held=null;lastBoard=-1;hasSketch=false;done=Array(8).fill(0);t=-1;soloStart=-1;
  ink.set([draft]);silence();silenceTour();silenceMem();silenceTail();balance()
}
function startSolo(from=0,preserve=false){
  const active=mode==='live';
  modal.close();reset();mode=active&&preserve?'live':'solo';
  soloStart=from;soloAt=tick();t=from;
  stops.forEach((v,i)=>{done[i]=from>v?3:2});
  if(from>=60)ensureBench();
  gesture()
}
$('try').onclick=()=>{startSolo()};
  const chapters=[[0,'从头上船'],[13,'集贤亭'],[25,'三潭印月'],[37,'断桥'],[49,'雷峰塔'],[61,'湖山'],[73,'靠岸'],[83,'《我们》'],[140,'一起倒数'],[152,'零点烟花'],[201,'光写 2027'],[208,'手绘烟花'],[219,'红叶落下'],[229,'长椅上的猫']];
for(const [at,text] of chapters){
  const b=document.createElement('button');b.textContent=text;b.onclick=()=>startSolo(at);$('jumps').append(b)
}
$('chapters').onclick=()=>open('jump');
$('design').onclick=()=>{open('painting');ink.drawPad()};
$('finish').onclick=()=>{draft=ink.encode();$('design').textContent=draft?'✧　烟花已藏好 · 修改图案':'✧　画一朵藏在零点后的烟花';open('room')};
$('clear').onclick=()=>ink.clear();
$('save').onclick=async()=>{
  const png=await ink.souvenir();$('card').src=png;$('download').href=png;open('ticket')
};
$('again').onclick=()=>{
  if(mode==='duo'){if(t>=TOTAL)queue({op:'replay'});return}
  startSolo()
};
// Room changes are serialized. A delayed poll cannot rewind the other player's input.
function leave(){
  const id=room,p=user;
  generation++;cmd=[];room='';user='';snapshot=null;after=0;running=false;
  if(id){
    try{
      const prior=JSON.parse(localStorage.getItem('westlake-seat')||'null');
      if(prior?.room===id&&prior.id===p)localStorage.removeItem('westlake-seat');
    }catch{}
  }
  if(id)fetch('/game',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'leave',room:id,player:p})}).catch(()=>{});
  const url=new URL(location.href);url.searchParams.delete('r');history.replaceState(null,'',url)
}
function exitRoom(){
  leave();mode='gate';reset();modal.close();$('phones').hidden=!phoneLink;$('notice').textContent='';wasOffline=false;
  if(awake)awake.release().catch(()=>{})
}
function queue(action){
  if(!room)return;
  if(action.event&&cmd.length>9)return;
  cmd.push(action);if(!running)poll()
}
function accept(data,now){
  if(snapshot&&data.run!==snapshot.run){reset();modal.close()}
  if(!snapshot){
    try{
      const prior=JSON.parse(localStorage.getItem('westlake-seat')||'null');
      if(!prior||prior.room!==room||prior.id!==user||prior.expires<Date.now()){
        localStorage.setItem('westlake-seat',JSON.stringify({room,id:user,expires:Date.now()+1000*60*60*6}));
      }
    }catch{}
  }
  if(!data.started)showRoom(data);
  if(wasOffline){note('已回到同一条船');wasOffline=false}
  if(snapshot?.online[1-data.role]&&!data.online[1-data.role]&&data.started)note('同伴暂时离线，点右上角返回键可单人继续',7000);
  if(data.live&&!snapshot?.live&&draft)cmd.push({op:'ready',sketch:draft});
  sample=now;snapshot=data;done=data.done;after=data.lastId;
  if(data.started&&t<0){modal.close();t=data.t;wake()}
  if(data.live&&modal.open&&!$('room').hidden)modal.close();
  if(data.sketches){ink.set(data.sketches);hasSketch=true}
  for(const ev of data.events){
    if(ev.role===data.role||data.t-ev.t>2.8)continue;
    const frame=ev.kind==='burst'||ev.kind==='lamp'?bench:tour;
    frame.contentWindow?.partnerEvent?.(ev)
  }
}
async function poll(){
  if(!room||running)return;
  clearTimeout(pollTimer);const seq=generation;running=true;
  const action=cmd.shift()||{op:'poll'}, before=tick();
  const controller=new AbortController(),to=setTimeout(()=>controller.abort(),3700);
  try{
    const req={room,player:user,after,needSketch:!hasSketch||t>208&&t<217,...action};
    const response=await fetch('/game',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(req)});
    if(seq!==generation)return;
    if(!response.ok){
      if(response.status===409&&action.op==='join'&&!snapshot){
        try{
          const prior=JSON.parse(localStorage.getItem('westlake-seat')||'null');
          if(prior?.room===room&&prior.expires>Date.now()&&prior.id!==user){
            user=prior.id;sessionStorage.setItem('lake-'+room,user);
            cmd.unshift({op:'join'});return
          }
        }catch{}
      }
      if(response.status===409||response.status===403||response.status===404&&action.op==='join'){
        const message=response.status===409?'这条船已有两位乘客，请另开一条船。':'邀请已过期，请重新扫码。';exitRoom();note(message,6000);return
      }
      if(response.status===404){snapshot=null;after=0;reset();cmd=[{op:'join'}];return}
      throw new Error('room')
    }
    const data=await response.json();
    if(seq===generation)accept(data,(tick()+before)/2)
  }catch{
    if(seq!==generation)return;
    if(!action.event&&action.op!=='poll')cmd.unshift(action);
    if(!snapshot)$('tip').textContent='暂时连不上同伴，请检查 Wi-Fi。可以关闭船票，单人试玩。';
    else if(!wasOffline)note('正在重新连接。可点右上角返回键，单人继续。',6000);
    wasOffline=true
  }finally{
    clearTimeout(to);
    if(seq===generation){
      running=false;
      if(room)pollTimer=setTimeout(()=>{if(seq===generation&&!running)poll()},wasOffline?1100:cmd.length?0:!snapshot?.started?610:t>83&&t<139?550:180)
    }
  }
}
function showRoom(s){
  if(!s.started&&!modal.open)open('room');
  const seatNames=['掌舵','提灯'];
  $('welcome').textContent='你来'+seatNames[s.role]+'，我来'+seatNames[1-s.role];
  for(let i=0;i<2;i++){
    const el=$('seats').children[i];
    el.querySelector('span').textContent=seatNames[i]+(i===s.role?' · 你':'');
    el.querySelector('em').textContent=!s.online[i]?'等待上船':s.ready[i]?'已准备':'已上船';
    el.classList.toggle('ready',s.ready[i]&&s.online[i])
  }
  const mine=s.ready[s.role];
  $('ready').disabled=mine;$('design').hidden=mine;
  $('ready').textContent=mine?'等同伴准备好…':'我准备好了';
  $('invite').hidden=s.online[1-s.role];
  $('tip').textContent=s.online[1-s.role]?'两人准备好就开始。沿途跟随光圈，各自完成任务。':'现在可以和同伴试玩，跨年当晚按北京时间自动开船。';
}
async function join(id){
  if(room)return;
  reset();mode='duo';room=id;after=0;
  try{user=sessionStorage.getItem('lake-'+room)||uid();sessionStorage.setItem('lake-'+room,user)}catch{user=uid()}
  $('welcome').textContent='正在靠近码头…';$('tip').textContent='';$('ready').disabled=true;$('invite').hidden=true;$('url').hidden=true;
  $('design').hidden=false;open('room');
  const here=new URL(location.href);here.searchParams.set('r',id);history.replaceState(null,'',here);
  try{
    const meta=await (await fetch('/game',{cache:'no-store'})).json();if(!meta.ok)throw new Error();
    if(id!==room)return;
    if(meta.host)here.hostname=meta.host;
    if(meta.lanKey)here.searchParams.set('k',meta.lanKey);
    invite=here.href;
    const qr=qrcode(0,'M');qr.addData(invite);qr.make();$('qr').innerHTML=qr.createSvgTag({cellSize:3,margin:12});
    $('where').textContent=/^localhost$|^127\./.test(here.hostname)?'本机另一浏览器打开':'同一 Wi-Fi 下扫码登船';
    queue({op:'join'})
  }catch{
    if(room!==id)return;
    $('welcome').textContent='此处可单人试玩';$('tip').textContent='双人联机需要运行随附的「启动双人游湖」服务。关闭船票，先体验单人剧情。'
  }
}
$('create').onclick=()=>{gesture();join(uid())};
$('ready').onclick=()=>{
  gesture();$('ready').disabled=true;queue({op:'ready',sketch:draft})
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(invite);$('copy').textContent='已复制邀请';setTimeout(()=>$('copy').textContent='复制邀请链接',1800)}
  catch{$('url').hidden=false;$('url').value=invite;$('url').select();if(document.execCommand('copy'))$('copy').textContent='已复制邀请'}
};
function requestHold(e){
  if(!e.isPrimary&&e.type==='pointerdown'||held||lastBoard<0||$('commit').disabled)return;
  e.preventDefault();gesture();held={start:tick(),stage:lastBoard};
  if(e.pointerId!==undefined)$('commit').setPointerCapture(e.pointerId)
}
const commit=$('commit');commit.onpointerdown=requestHold;
commit.onlostpointercapture=commit.onpointercancel=commit.onpointerup=()=>held=null;
commit.onkeydown=e=>{if(['Space','Enter'].includes(e.code))requestHold(e)};
commit.onkeyup=()=>held=null;commit.oncontextmenu=e=>e.preventDefault();
function prompts(){
  const i=t>=5.45&&t<12.45?0:t>=73.82&&t<77.21?6:t>=140&&t<143?7:-1;
  if(i!==lastBoard){held=null;lastBoard=i}
  $('hold').hidden=i<0;if(i<0)return;
  const width=i===0?1.2:i===6?.77:.63;
  const progress=held?Math.min(1,(tick()-held.start)/width):0;
  if(progress===1){held=null;complete(i)}
  const local=!!(mask(i)&(1<<role())),all=mask(i)===3;
  commit.style.setProperty('--charge',local?1:progress);
  commit.disabled=local;commit.querySelector('span').textContent=all?(i===0?'两人已上船':i===6?'开始放映':'点火成功'):local?'等同伴一起…':
    i===0?'长按 1.2 秒上船':i===6?(role()?'长按打开放映机':'长按装上胶片'):'按住，一起点火';
  $('pairState').textContent=t>=140?(mode==='duo'?'烟花升起后，同时轻点夜空':'烟花升起后，轻点夜空'):i===6?(all?'放映机已就绪':mode==='duo'?'两个人准备好，才放映《我们》':'长按，打开放映机'):all?'同舟 · 两盏灯都亮了':mode==='live'?'两处灯火 · 同一片湖':mode==='solo'?'双人游玩 · 他也在船上':'一人掌舵，一人提灯';
}
function advance(now){
  const live=liveAt();
  if(mode==='duo'&&live>=0&&live<TOTAL&&(wasOffline||!snapshot||now-sample>3.8)&&!snapshot?.live){
    if(t<0||t-live>3||modal.open&&$('ticket').hidden)modal.close();
    t=live;
    return
  }
  if(mode!=='duo'&&live>=0&&live<TOTAL&&mode!=='live'){
    mode='live';reset();modal.close();wake()
  }
  if(mode==='live'){t=Math.min(TOTAL,live);return}
  if(mode==='solo'){
    let candidate=soloStart+now-soloAt;
    for(let i=0;i<stops.length;i++)if(candidate>=stops[i]&&mask(i)!==3){
      candidate=stops[i];soloStart=candidate;soloAt=now;break
    }
    t=Math.min(TOTAL,candidate)
  }
  if(mode==='duo'&&snapshot?.started){
    let candidate=snapshot.t+(snapshot.held<0?Math.min(snapshot.live?Infinity:2,now-sample):0);
    if(!snapshot.live){
      for(let i=0;i<stops.length;i++)if(snapshot.t<=stops[i]&&mask(i)!==3){candidate=Math.min(stops[i],candidate);break}
    }
    t=Math.min(TOTAL,Math.max(candidate,t))
  }
}
function opacity(id,v){$(id).style.opacity=Math.max(0,Math.min(1,v))}
function draw(now){
  advance(now/1000);vista.frame(now,t);
  if(t>=13)ensureBench();
  const phase=t<0?0:t<13?1:t<73?2:t<TOTAL?3:4;
  if(phase!==clockOld){
    clockOld=phase;document.body.classList.toggle('play',phase>0);$('gate').inert=phase>0;
    tour.classList.toggle('active',phase===2);bench.classList.toggle('active',phase>=3);
    $('home').hidden=mode==='live'||!phase||snapshot?.live;$('help').hidden=phase>0;$('phones').hidden=phase>0||!phoneLink;
    $('bar').classList.toggle('faint',phase>=3);
    $('prologue').hidden=phase!==1;balance();
    if(phase===4&&awake)awake.release().catch(()=>{})
  }
  if(t<0){
    const diff=Math.ceil(-liveAt());
    if(diff!==window.lastTicker){
      window.lastTicker=diff;
      if(diff<=0){$('try').lastChild.textContent='再玩一次';$('schedule').textContent='2027 · 新年快乐';$('ticker').textContent='随时登船，再游一次西湖';$('until').hidden=true}
      else [Math.floor(diff/86400),Math.floor(diff/3600)%24,Math.floor(diff/60)%60,diff%60].forEach((v,i)=>$('ticker').children[i].textContent=String(v).padStart(2,'0'))
    }
  }
  if(phase===1){
    opacity('shade',t<5.5?.67+.3*Math.exp(-t):.55-Math.max(0,t-10)*.18);
    opacity('first',Math.min(t*2.5,(2.5-t)*3));
    opacity('sync',Math.min((t-2.45)*3,(5.52-t)*3));
    opacity('opening',Math.min((t-5.5)*2,(12.5-t)*1.6));
    $('introText').textContent=role()?'你来提灯，照亮沿途的风景。':'你掌舵，他来提灯。走吧，去看烟花。'
  }else opacity('shade',phase===2?Math.max(0,(t-72.35)*1.5):phase===3?Math.max(0,(73.72-t)*1.5):0);
  $('credits').hidden=t<233||now/1000<catUntil;$('again').hidden=mode==='duo'&&snapshot?.t<TOTAL;
  $('practice').hidden=mode!=='solo'||!playing();
  $('mate').hidden=!((mode==='solo'||mode==='live')&&playing());
  $('mateText').textContent='他也在船上';
  prompts();
  if(t>=0&&t<73)soloSound.update(t);
  ink.draw(t);syncMusic();syncTourMusic();syncMemMusic();syncTailMusic();
  requestAnimationFrame(draw)
}
$('home').hidden=true;clockOld=-1;
let phoneLink='';
$('phones').onclick=()=>{if(phoneLink)open('mobile')};
$('boarded').onclick=()=>modal.close();
if(['127.0.0.1','localhost'].includes(location.hostname)){
  fetch('/game',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(meta=>{
    if(!meta?.host||!meta.lanKey)return;
    const url=new URL(location.href);url.hostname=meta.host;
    url.searchParams.set('k',meta.lanKey);url.searchParams.set('r',uid());
    phoneLink=url.href;
    const qr=qrcode(0,'M');qr.addData(phoneLink);qr.make();
    $('dock').innerHTML=qr.createSvgTag({cellSize:5,margin:20});
    $('phones').hidden=!!room||t>=0
  }).catch(()=>{})
}
const id=st.searchParams.get('r');if(/^[A-Za-z0-9_-]{12,40}$/.test(id))join(id);
window.__full={info:()=>({t,mode,role:role(),done,online:snapshot?.online,healthy,zero:ZERO,total:TOTAL,music:!!music,tourMusic:!!tourMusic,memMusic:!!memMusic,tailMusic:!!tailMusic,errors:bench.contentWindow?.__errs}),startPreview:startSolo};
requestAnimationFrame(draw);
})();
