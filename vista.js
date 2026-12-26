// The night plates retain the same horizon and tower positions across viewport crops.
window.vista=(()=>{
  const cv=document.getElementById('vista'),g=cv.getContext('2d',{alpha:false});
  function load(file){const img=new Image();img.src='assets/'+file;return img}
  const wide=load('dusk.webp'),tall=load('dusk-portrait.webp'),boat=load('skiff.svg');
  let W,H,ratio,mobile,base,sky,last=-1,t=0,lanterns=[],offset=0;
  function resize(){
    W=innerWidth;H=innerHeight;mobile=W/H<=1.1;
    ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(2450000/(W*H)));
    cv.width=Math.round(W*ratio);cv.height=Math.round(H*ratio);g.setTransform(ratio,0,0,ratio,0,0);base=null;
  }
  addEventListener('resize',resize);resize();
  function plate(){
    const image=mobile?tall:wide;
    if(!image.naturalWidth)return;
    base=document.createElement('canvas');base.width=cv.width;base.height=cv.height;
    const width=mobile?Math.max(W,H*.48):Math.max(W,H*1.49);
    const height=mobile?Math.max(H,W*1.37):Math.max(H,W*.51);
    const dx=(W-width)*(mobile?.52:.68),dy=(H-height)*(mobile?.49:.52);
    sky=dy+height*(mobile?.509:.562);
    base.getContext('2d').drawImage(image,dx*ratio,dy*ratio,width*ratio,height*ratio);
  }
  function glow(x,y,r,c,opacity){
    const b=g.createRadialGradient(x,y,0,x,y,r);
    b.addColorStop(0,'rgba('+c+','+opacity+')');b.addColorStop(.25,'rgba('+c+','+opacity*.42+')');b.addColorStop(1,'rgba('+c+',0)');
    g.fillStyle=b;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function oval(x,y,w,h,c){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
  }
  function reflect(x,y,r,n){
    for(let j=0;j<22;j++){
      const s=j/22,k=t*2+j*26+n,dx=Math.sin(k-j*5)+.4*Math.cos(1.3*k);
      oval(x+r*dx*(s+.16),y+(.06+s)*r*3.25,r*(1-s*.55)*(.48+.36*Math.sin(k+1.3)),.5+r*.052,'rgba(255,'+(150+Math.round(45*dx))+',64,'+(.42*(1-s))+')');
    }
  }
  function lamp(x,y,r,n){
    g.save();g.translate(x,y);g.rotate(Math.sin(t+n)*.07);
    reflect(0,0,r,n);glow(0,-r*.42,r*3.5,'255,113,18',.52);
    g.scale(r,r);
    const p=g.createRadialGradient(-.06,-.55,0,0,-.38,1.19);
    p.addColorStop(0,'#fffdda');p.addColorStop(.43,'#ffcc60');p.addColorStop(.72,'#ed6424');p.addColorStop(1,'#9b3221');
    g.fillStyle=p;g.beginPath();g.moveTo(-.91,-.94);g.lineTo(0,-1.15);g.lineTo(.82,-.94);g.lineTo(.76,-.11);g.lineTo(0,.06);g.lineTo(-.78,-.09);g.fill();
    g.fillStyle='#f2782747';g.beginPath();g.moveTo(0,.04);g.lineTo(-.04,-.8);g.lineTo(.82,-.94);g.lineTo(.76,-.11);g.fill();
    oval(-.04,-.95,.73,.15,'#fff5ac');oval(-.06,-1.12,.08,.24,'#fffde0');
    oval(0,.049,1.06,.074,'#451f15');glow(0,-.8,1.75,'255,175,40',.33);g.restore();
  }
  function skiff(intro){
    if(!boat.naturalWidth)return;
    const w=mobile?Math.min(W*.47,H*.24):Math.min(W*.26,H*.44),h=w*.31;
    const x=W*(mobile?.562:.696)+Math.sin(t*.18)*w*.046+w*intro*.07;
    const y=sky+H*(mobile?.093:.163)+Math.sin(t*1.1)*1.5;
    g.save();g.translate(x,y);g.rotate(Math.sin(t*.93)*.006);
    oval(0,0,w*.51,h*.058,'#051626a6');
    g.drawImage(boat,-w/2,-h,w,h);
    for(let j=0;j<38;j++){
      const s=j/38;
      g.globalAlpha=(1-s)*.53;
      g.drawImage(boat,0,boat.height*(1-(j+1)/38),boat.width,boat.height/38,-w*.5+(2.2+s*6)*Math.sin(2*t+j*14.3),s*h*.82,w,h*.82/38+.22);
    }
    g.globalAlpha=1;
    for(const nx of [-.377,-.245,-.023,.177]){
      glow(w*nx,-h*.46,w*.075,'255,140,35',.32+.09*Math.sin(t*2+nx*9));
      reflect(w*nx,2,w*.049,nx*10);
    }
    g.restore();
  }
  function frame(ms,elapsed){
    if(elapsed>=14||document.hidden||ms-last<31)return;
    last=ms;t=ms*.001;
    if(!base)plate();if(!base)return;
    const intro=Math.min(1,Math.max(0,(elapsed-8)/5)),z=1+intro*intro*.36;
    g.save();g.translate(W*(mobile?.55:.69)*(1-z),H*.6*(1-z));g.scale(z,z);
    g.drawImage(base,0,0,W,H);
    for(let j=0;j<78;j++){
      const f=j/78,y=sky+f*(H-sky),dy=(H-sky)/78,move=(.65+f*2.3)*Math.sin(t*1.48+j*1.68);
      g.drawImage(base,0,y*ratio,base.width,dy*ratio,-4+move,y,W+8,dy+.4);
    }
    for(let i=0;i<(mobile?25:46);i++){
      const px=(Math.sin(i*19+5)*.492+.5)*W+Math.sin(t*.24+i)*6;
      const k=.5+.5*Math.sin(i*22+2);
      const py=sky+H*(.01+.075*k)+Math.sin(t+i)*.85;
      if((mobile||px>W*.42)&&Math.abs(px/W-(mobile?.57:.68))>.115)lamp(px,py,1+k*k*(mobile?2.4:4.8),i);
    }
    skiff(intro);
    for(const [x,y,r] of (mobile?[[.087,.62,8],[.846,.605,5],[.972,.674,12]]:[[.046,.815,16],[.505,.751,11],[.872,.799,17],[.947,.69,8],[.656,.913,23],[.972,.95,31]])){
      lamp(W*x+Math.sin(t*.24+x*13)*6,H*y+Math.sin(t+x*23)*1.9,r*Math.min(1.6,H/850),x*13)
    }
    lanterns=lanterns.filter(l=>t-l.t<25);
    for(const l of lanterns){
      const age=t-l.t,r=Math.max(0,age*56);
      g.globalAlpha=Math.min(1,(25-age)/3);
      if(age<2.3){
        g.beginPath();g.ellipse(l.x,l.y,r,r*.29,0,0,Math.PI*2);g.strokeStyle='rgba(255,231,171,'+(.8-age*.345)+')';g.stroke();
      }
      lamp(l.x+Math.sin(age*.46)*age*2,sky+(l.y-sky)*Math.exp(-age*.053),Math.min(1,age*3)*Math.max(3,18-age*.67),l.x);g.globalAlpha=1
    }
    g.globalCompositeOperation='lighter';
    for(let i=0;i<100;i++){
      const x=W*(.5+.48*Math.sin(i*83.17+1))+12*Math.sin(t*.37+i);
      const y=H*(.52+.47*Math.cos(i*51.741))+10*Math.cos(t*.28+i*3);
      const a=(.5+.5*Math.cos(t*1.18+i))**2;
      if(a<.09)continue;
      const r=.45+.75*(Math.sin(i)+1)*.5;
      glow(x,y,r*6,'255,161,58',a*.41);oval(x,y,r,r,'rgba(255,224,141,'+a*.82+')')
    }
    g.restore();
  }
  cv.addEventListener('pointerdown',e=>{
    if(!base)return;
    window.__lake?.gesture();window.__lake?.drop();
    lanterns.push({x:e.clientX,y:Math.max(e.clientY,sky+H*.1),t});if(lanterns.length>12)lanterns.shift();
  });
  return {frame,load};
})();
