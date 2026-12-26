// Real photographs stay in source-space. All moving water is masked by the
// shoreline of that photograph, regardless of the viewport's current crop.
function createLake(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha:false, antialias:false, depth:false, stencil:false, powerPreference:'low-power'
  });
  if (!gl) return canvasLake(canvas);

  const vertex = `
    attribute vec2 p;
    varying vec2 uv;
    void main() {
      uv=vec2(.5+.5*p.x,.5-.5*p.y);
      gl_Position=vec4(p,0.,1.);
    }`;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D photoA,photoB,clearings;
    uniform vec4 cropA,cropB;
    uniform vec3 specA,specB; // photo index, waterline and turn to night
    uniform float t,blend;
    uniform vec2 size;
    uniform vec3 touches[4]; // touch centre, age in seconds
    uniform int touchCount;
    float hash(vec2 p) {
      vec3 p3=fract(p.xyx*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p) {
      vec2 a=floor(p),b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
                 mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.)),b.x),b.y);
    }
    float circular(vec2 p,vec2 center,float inner,float outer){
      return 1.-smoothstep(inner,outer,length(p-center));
    }
    vec3 paint(sampler2D tex,vec4 crop,vec3 spec,vec2 ripple) {
      int id=int(spec.x+.1);
      vec2 p=uv*crop.zw+crop.xy;
      float deep=smoothstep(spec.y,1.,p.y);
      float water=smoothstep(spec.y,spec.y+.024,p.y);
      if(id==5 || id==3) {
        // Keep the stone path, pavilion, and the ends of the willow branches still.
        float edge=id==5 ? .654-.134*p.x : .696-.168*p.x;
        float nearEdge=id==5 ? .737-.248*p.x : .810-.369*p.x;
        float pier=smoothstep(edge-.007,edge+.003,p.y)*(1.-smoothstep(nearEdge-.004,nearEdge+.005,p.y));
        water*=1.-pier*(1.-smoothstep(.49,.55,p.x));
        water*=smoothstep(id==5?.586:.616,id==5?.599:.63,p.y)+
               (1.-smoothstep(id==5?.586:.616,id==5?.599:.63,p.y))*smoothstep(.16,.19,abs(p.x-.53));
        float sway=sin(p.x*8.+t*1.34)+.38*sin(p.x*22.+t*2.);
        p.x+=.0045*sway*(1.-smoothstep(.13,.35,p.y))*(.2+1.7*p.y);
      } else if(id==1) {
        water*=1.-circular(p*vec2(1.,.32),vec2(.517,.221),.023,.04);
      } else if(id==10) {
        water*=1.-circular(p*vec2(1.,.53),vec2(.374,.431),.033,.049);
      } else if(id==2) {
        water*=1.-circular(p*vec2(1.,.53),vec2(.51,.35),.022,.034);
      } else if(id==9) {
        // Preserve the boat's hard silhouette and its small canopy.
        water*=1.-(1.-smoothstep(.33,.35,abs(p.x-.50)))*(1.-smoothstep(.76,.79,p.y));
      }

      float sheen=0.;
      float wave=0.;
      if(water>.001) {
        float y=(p.y-spec.y)*148.;
        float x=p.x*22.;
        float a=sin(y*2.14+sin(x*1.1+t*.59)+t*1.75);
        float b=sin(y*4.7+x*.78+sin(x*.9-t*1.25)-t*2.9);
        float c=sin(y*8.4-x*1.31+t*3.1);
        vec2 bend=vec2(a*1.4+b+.48*c,b*.55+c*.29);
        float scale=.00046+deep*.00105;
        if(id==1) scale*=.58;
        if(id==8) scale*=3.;
        p+=water*(ripple*crop.zw+scale*bend);
        sheen=smoothstep(.64,1.,.5*a+.27*b+.23*c)*water*(.036+.046*deep);
        wave=(a+b+c)/3.;
      }
      // The panorama ends just below the horizon. A reflected lake fills the
      // lower part of portrait screens, leaving space for the evening sky.
      float lakeDepth=0.;
      if(id==8 && crop.w>1.) {
        lakeDepth=max(0.,p.y-.914);
        p.y-=lakeDepth*1.87;
      }
      vec3 col=texture2D(tex,p).rgb;
      if(id==9) {
        float cutout=1.-smoothstep(.031,.037,length((p-vec2(.763,.446))*vec2(1.,1.45)));
        col=mix(col,texture2D(tex,p-vec2(.065,-.002)).rgb,cutout);
      }
      float l=dot(col,vec3(.21,.68,.11));
      // Soft blue shadows and warm highlights. Preserve gold in the pagodas.
      col=mix(vec3(l),col,.90);
      col=col*vec3(.97,.96,.95)+vec3(.009,.030,.056)*(1.-l);
      col+=smoothstep(.63,1.,l)*vec3(.06,.04,.009);
      if(lakeDepth>0.) {
        vec3 tint=mix(vec3(.055,.098,.188),vec3(.19,.132,.12),smoothstep(.02,.43,p.x));
        vec3 reflection=mix(col,tint,.51);
        reflection+=vec3(.92,.48,.17)*exp(-abs(p.x-.127)*68.)*(.55+wave*.35);
        col=mix(col,reflection,smoothstep(0.,.023,lakeDepth));
      }
      if(id==1 || id==6) {
        float night=spec.z;
        vec3 dusk=col*vec3(.21,.34,.54)+vec3(.008,.022,.064);
        dusk+=vec3(.155,.079,.029)*exp(-abs(p.y-spec.y)*7.)*l;
        col=mix(col,dusk,night);
      }
      if(id==11) {
        // A stroke makes a temporary window in the moving mist; the same
        // photograph is exposed underneath, so the bridge never changes shape.
        float wiped=texture2D(clearings,uv).r;
        float cloud=noise(p*vec2(5.,15.)+vec2(.085*t,0.));
        float film=(.18+.40*cloud)*(1.-wiped);
        vec3 ink=max(vec3(.025,.059,.094),col*1.62-vec3(.70,.665,.625));
        col=mix(ink,vec3(.83,.88,.93),film);
        col+=vec3(.075,.04,.012)*wiped;
      }
      if(id==3) col+=vec3(.041,.02,.0)*smoothstep(.28,.78,col.r);
      if((id==5 || id==3) && water>.01) {
        vec2 refraction=(p-crop.xy)/crop.zw;
        vec4 koi=texture2D(clearings,mix(uv,refraction,.58));
        vec3 scales=koi.rgb*(.83+.17*wave)+col*vec3(.08,.16,.26);
        col=mix(col,scales,koi.a*water*(.8+.18*wave));
      }
      col+=sheen*vec3(1.,.84,.57);
      return col;
    }
    void main() {
      vec2 ripple=vec2(0.);
      for(int i=0; i<4; i++) {
        if(i>=touchCount) break;
        float age=touches[i].z;
        vec2 d=(uv-touches[i].xy)*size*vec2(1.,2.65);
        float r=length(d);
        float dist=r-age*158.;
        float wave=sin(dist*.29)*exp(-abs(dist)*.039)*(1.-smoothstep(.0,1.45,age));
        ripple+=d/(r+1.)*wave*vec2(8.,3.)/size;
      }
      vec3 col=paint(photoA,cropA,specA,ripple);
      if(blend>.001) {
        float fog=noise(uv*vec2(3.4,4.6)+vec2(t*.19,0.));
        float f=smoothstep(0.,1.,(blend-.5)*1.44+.50+.37*(fog-.5));
        col=mix(col,paint(photoB,cropB,specB,ripple),f);
        col+=f*(1.-f)*vec3(.28,.31,.32)*(.5+.5*fog);
      }
      vec2 v=(uv-.50)*1.33;
      col*=1.-.30*dot(v,v);
      col+=(hash(gl_FragCoord.xy+floor(t*12.))-.5)*.018;
      gl_FragColor=vec4(col,1.);
    }`;
  const program = gl.createProgram();
  function compile(type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,vertex);
  compile(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'p');
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  const u={};
  for (const name of ['cropA','cropB','specA','specB','t','size','blend','touches[0]','touchCount','photoA','photoB','clearings']) {
    u[name]=gl.getUniformLocation(program,name);
  }
  gl.uniform1i(u.photoA,0);
  gl.uniform1i(u.photoB,1);
  gl.uniform1i(u.clearings,2);
  const textures=new Map();
  function bind(image,unit,refresh=false) {
    gl.activeTexture(gl.TEXTURE0+unit);
    let tex=textures.get(image);
    if (!tex) {
      tex=gl.createTexture();
      textures.set(image,tex);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    } else {
      gl.bindTexture(gl.TEXTURE_2D,tex);
      if (refresh) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    }
  }
  const touches=new Float32Array(12);
  function release() {
    for (const texture of textures.values()) gl.deleteTexture(texture);
    textures.clear();
  }
  function draw(a,b,blend,t,w,h,ripples,mask,changed) {
    gl.viewport(0,0,canvas.width,canvas.height);
    for(const [im,tex] of textures) {
      if(im!==a.im && im!==b.im && im!==mask) {
        gl.deleteTexture(tex);
        textures.delete(im);
      }
    }
    bind(a.im,0);
    bind(b.im,1);
    bind(mask,2,changed);
    gl.uniform4fv(u.cropA,a.crop);
    gl.uniform4fv(u.cropB,b.crop);
    gl.uniform3f(u.specA,a.id,a.water,a.night);
    gl.uniform3f(u.specB,b.id,b.water,b.night);
    gl.uniform2f(u.size,w,h);
    gl.uniform1f(u.t,t);
    gl.uniform1f(u.blend,blend);
    gl.uniform1i(u.touchCount,ripples.length);
    ripples.forEach((p,i)=>{
      touches[i*3]=p.x/w;touches[i*3+1]=p.y/h;touches[i*3+2]=t-p.at;
    });
    gl.uniform3fv(u['touches[0]'],touches);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {draw,release,reflective:true};
}

// Older browsers still get full-bleed photographs, ripples, the moving
// foreground, and the same interactive timing without a WebGL context.
function canvasLake(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  function draw(a,b,blend,t,w,h,ripples,mask) {
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    function paint(cam,alpha) {
      const [x,y,dw,dh]=cam.crop, im=cam.im, iw=im.width, ih=im.height;
      ctx.globalAlpha=alpha;
      ctx.drawImage(im,x*iw,y*ih,dw*iw,dh*ih,0,0,w,h);
      if(cam.id===9) {
        // The photograph has a tiny sticker beside the hill.
        const sx=cam.px(.764),sy=cam.py(.446),radius=.032*w/dw;
        ctx.save();ctx.beginPath();ctx.arc(sx,sy,radius,0,Math.PI*2);ctx.clip();
        ctx.drawImage(im,x*iw,y*ih,dw*iw,dh*ih,.067*w/dw,0,w,h);
        ctx.restore();
      }
      const start=Math.max(0,(cam.water-y)/dh*h);
      const step=Math.max(3,Math.ceil(h/130));
      for(let j=start;j<h;j+=step) {
        const dx=(Math.sin(j*.068+1.5*t)*2.9+Math.sin(j*.13-t)*1.7)*(j-start)/(h-start);
        let row=y+j/h*dh;
        if(cam.id===8 && dh>1 && row>.914) row=.914-(row-.914)*.86;
        ctx.drawImage(im,x*iw,row*ih,dw*iw,(step+1)/h*dh*ih,dx,j,w,step+1);
      }
      if(cam.id===8 && dh>1) {
        ctx.fillStyle='rgba(10,25,52,.60)';
        ctx.fillRect(0,start,w,h-start);
      }
      if(cam.night>0) {
        ctx.fillStyle='rgba(5,28,61,'+cam.night*.66+')';
        ctx.fillRect(0,0,w,h);
      }
      if (cam.id===3 || cam.id===5) ctx.drawImage(mask,0,0,w,h);
      if(cam.id===11) {
        ctx.globalCompositeOperation='overlay';
        ctx.globalAlpha=alpha*.38;
        ctx.filter='invert(1)';
        ctx.drawImage(mask,0,0,w,h);
        ctx.filter='none';
        ctx.globalCompositeOperation='source-over';
      }
      ctx.globalAlpha=1;
    }
    paint(a,1);
    if(blend>0) paint(b,blend);
  }
  return {draw,release(){}};
}
