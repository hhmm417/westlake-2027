// Each point is two bytes. 255 marks the first sample of the next stroke.
window.ink=(()=>{
  const pad=document.getElementById('pad'),g=pad.getContext('2d'),sky=document.getElementById('show'),fx=sky.getContext('2d');
  let path=[],hold=null,traces=[],rect,ratio,W,H,old=-1;
  function dot(c,x,y,r,color,alpha=1){
    c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  function record(e,down){
    if(hold!==e.pointerId)return;
    const n=a=>Math.min(253,Math.max(0,Math.round(a*253)));
    const x=n((e.clientX-rect.left)/rect.width),y=n((e.clientY-rect.top)/rect.height);
    const prev=path.at(-1);
    if(!down && Math.hypot(x-prev.x,y-prev.y)<3.2)return;
    if(path.length>=650)return;
    path.push({x,y,down});drawPad();
  }
  pad.onpointerdown=e=>{rect=pad.getBoundingClientRect();hold=e.pointerId;pad.setPointerCapture(hold);record(e,true)};
  pad.onpointermove=e=>record(e,false);
  pad.onlostpointercapture=()=>hold=null;
  function drawPad(){
    g.clearRect(0,0,pad.width,pad.height);g.save();
    if(!path.length){
      g.fillStyle='#ffeac9aa';g.font='29px Song,serif';g.textAlign='center';g.fillText('用指尖画在这里',384,280)
    }
    g.shadowBlur=15;g.shadowColor='#ffac43';g.lineWidth=4;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#ffdf95';
    g.beginPath();
    for(const p of path){const x=p.x*768/253,y=p.y*528/253;p.down?g.moveTo(x,y):g.lineTo(x,y)}
    g.stroke();
    for(let i=0;i<path.length;i+=3)dot(g,path[i].x*768/253,path[i].y*528/253,3.6,'#ffffd8');
    g.restore();
  }
  function encode(){
    let points=path.slice();
    while(points.length>166){
      points=points.filter((p,i)=>i%2===0||p.down||points[i+1]?.down).slice(0,430);
      if(points.length>166&&points.every((p,i)=>!(i%2)||p.down||points[i+1]?.down)){points=points.slice(0,166);break}
    }
    const data=[];for(const p of points){if(p.down)data.push(255);data.push(p.x,p.y)}
    return btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  }
  function decode(str){
    const arr=[];if(!str)return arr;
    try{
      const raw=atob(str.replaceAll('-','+').replaceAll('_','/'));
      for(let i=0;i<raw.length;i++){
        const down=raw.charCodeAt(i)===255;
        if(down)i++;
        const x=raw.charCodeAt(i)/253,y=raw.charCodeAt(++i)/253;
        if(!Number.isFinite(x+y)||x>1||y>1)break;
        const p=arr.at(-1);
        if(!down&&p){
          const len=Math.ceil(Math.hypot(p.x-x,p.y-y)*76);
          for(let k=1;k<len;k++)arr.push({x:p.x+(x-p.x)*k/len,y:p.y+(y-p.y)*k/len});
        }
        arr.push({x,y,down});if(arr.length>1000)break
      }
    }catch{}
    return arr
  }
  function set(codes){
    traces=codes.map(decode).filter(a=>a.length);
    if(!traces.length){
      const heart=[];
      for(let i=0;i<164;i++){
        const a=i*Math.PI/82;
        heart.push({x:.5+.364*Math.sin(a)**3,y:.45-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*.027});
      }
      traces.push(heart)
    }
  }
  function sparkle(c,w,h,elapsed,cy){
    c.save();c.globalCompositeOperation='lighter';
    traces.forEach((pts,n)=>{
      const dur=elapsed-n*.72;
      if(dur<0)return;
      const span=Math.min(h*.52,w*(traces.length===1?.83:.49));
      const cx=w/2+(traces.length===1?0:(n?1:-1)*span*.46);
      const shade=n?'#92ceff':'#ffa548',core=n?'#d6efff':'#ffefb5';
      const max=Math.ceil(Math.min(1,dur/3.25)*pts.length);
      const disperse=Math.max(0,dur-5.12),end=Math.max(0,1-disperse*.31);
      for(let j=0;j<max;j++){
        const p=pts[j],v=.5+.5*Math.sin(j*243.4),a=j*7.3,k=disperse*(.21+.78*v);
        const x=cx+span*(p.x-.5+Math.cos(a)*k*.17);
        const y=cy+span*((p.y-.5)*.678+.13*k*Math.sin(a)+disperse**2*.095);
        const size=Math.max(1,span*.0055)*(.75+v*.68)*(dur<3.25&&max-j<5?2:1);
        const flicker=(.69+.31*Math.sin(dur*9+j*21))*end;
        dot(c,x,y,size*5,shade,.063*flicker);dot(c,x,y,size*2.4,shade,.22*flicker);dot(c,x,y,size,core,flicker);
        for(let k=0;k<2;k++){
          const s=(dur*.8+v+.5*k)%1;
          dot(c,x+Math.sin(a+k*4)*s*span*.034,y+s*s*span*.097,size*.53,shade,(1-s)*end*.81);
        }
      }
    });c.restore()
  }
  function draw(t){
    if(t<208||t>217){if(old>=0){fx.clearRect(0,0,W,H);old=-1}return}
    if(t===old)return;old=t;
    if(W!==innerWidth||H!==innerHeight){
      W=innerWidth;H=innerHeight;ratio=Math.min(devicePixelRatio||1,2);
      sky.width=W*ratio;sky.height=H*ratio;fx.setTransform(ratio,0,0,ratio,0,0);
    }
    fx.clearRect(0,0,W,H);sparkle(fx,W,H,t-208,H*.34)
  }
  async function souvenir(){
    const card=document.createElement('canvas');card.width=960;card.height=1560;
    const c=card.getContext('2d'),image=vista.load('dusk-portrait.webp');
    await Promise.all([image.decode(),document.fonts.ready]);
    c.drawImage(image,0,-144,960,1830);
    const mask=c.createLinearGradient(0,0,0,1560);mask.addColorStop(0,'#02081224');mask.addColorStop(.55,'#05132402');mask.addColorStop(1,'#071325ea');c.fillStyle=mask;c.fillRect(0,0,960,1560);
    sparkle(c,960,1560,4.7,344);
    c.strokeStyle='#e8c487aa';c.lineWidth=2;c.strokeRect(38,38,884,1484);
    c.textAlign='center';c.fillStyle='#fce1b4';c.font='30px Georgia,Song,serif';c.fillText('2 0 2 7     ·     西 湖 同 舟',480,118);
    c.font='148px Ink,serif';c.fillStyle='#fff2d8';c.fillText('游西湖',480,1107);
    c.font='42px Song,serif';c.fillText('2027，我们继续打王者',480,1210);
    c.font='25px Song,serif';c.fillStyle='#e5ceab';c.fillText('集贤亭　 · 　三潭印月　 · 　断桥　 · 　雷峰塔　 · 　湖山',480,1348);
    c.font='28px Georgia,Song,serif';c.fillText('2026.12.31   23:57:27      —      2027.01.01   00:01:26',480,1443);
    return card.toDataURL('image/png');
  }
  set([]);return {drawPad,encode,set,draw,souvenir,clear(){path=[];drawPad()}}
})();
