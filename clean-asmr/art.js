'use strict';
// Drawing helpers: lit sprites for sebum, blackheads and earwax, the metal tools, and the skin shader.
const Art=(()=>{
 const clamp=(x,a,z)=>Math.min(z,Math.max(a,x));
 function rng(n){return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}}
 function noise(seed){
  const h=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+seed|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
  const n2=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
   return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
  return (x,y,o=4)=>{let s=0,a=.5;while(o--){s+=a*n2(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s}
 }
 const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const toonCache=new WeakMap();
 // Smooth, inked cel shading is generated once from each scene so the anatomy and hit targets never shift.
 function toonPhoto(im){
  if(toonCache.has(im))return toonCache.get(im);
  const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,k=310/Math.max(iw,ih),w=Math.max(1,Math.round(iw*k)),h=Math.max(1,Math.round(ih*k));
  const c=make(w,h),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,w,h);
  const original=x.getImageData(0,0,w,h),d=original.data,blur=new Float32Array(w*h*3),L=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
   const i=y*w+xx;let weight=0;
   for(let yy=-2;yy<=2;yy++)for(let dx=-2;dx<=2;dx++){let q=(clamp(y+yy,0,h-1)*w+clamp(xx+dx,0,w-1))*4,z=(3-Math.abs(yy))*(3-Math.abs(dx));weight+=z;for(let j=0;j<3;j++)blur[3*i+j]+=d[q+j]*z;}
   for(let j=0;j<3;j++)blur[3*i+j]/=weight;L[i]=.299*blur[3*i]+.587*blur[3*i+1]+.114*blur[3*i+2];
  }
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
   const i=y*w+xx,m=L[i],gx=L[y*w+Math.min(w-1,xx+2)]-L[y*w+Math.max(0,xx-2)],gy=L[Math.min(h-1,y+2)*w+xx]-L[Math.max(0,y-2)*w+xx];
   const ink=clamp((Math.hypot(gx,gy)-12)/50,0,.67),band=Math.round(m/19)*19;
   for(let j=0;j<3;j++){const vivid=band+(blur[i*3+j]-m)*1.28,light=vivid*.94+([15,9,13][j]);d[4*i+j]=clamp(light*(1-ink)+[82,42,55][j]*ink,0,255)}d[4*i+3]=255;
  }
  x.putImageData(original,0,0);toonCache.set(im,c);return c;
 }
 function toonBlob(seed,kind,stretch=1){
  const c=make(132,132),x=c.getContext('2d'),r=rng(seed),col=kind==='black'?['#5e3934','#2d2229']:kind==='sebum'?['#ffe2a2','#b7874c']:kind==='hard'?['#daa055','#874d32']:['#f5c25f','#a56835'];
  x.save();x.translate(66,66);x.scale(1,clamp(stretch,.62,1.35));x.beginPath();
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2,rad=47+(r()-.5)*(kind==='hard'?13:5);x.lineTo(Math.cos(a)*rad,Math.sin(a)*rad)}x.closePath();x.fillStyle=col[0];x.fill();x.strokeStyle=col[1];x.lineWidth=5;x.stroke();x.fillStyle='#ffffff99';x.beginPath();x.ellipse(-15,-19,14,6,-.65,0,Math.PI*2);x.fill();x.restore();return c;
 }
 function toonStrand(kind,tail){const c=make(256,48),x=c.getContext('2d');const f=x.createLinearGradient(0,0,256,0);const col=k=>k==='black'?'#674439':k==='hard'?'#be7f43':k==='soft'?'#efbc61':'#ffe2a6';f.addColorStop(0,col(kind));f.addColorStop(.35,col(tail||kind));f.addColorStop(1,col(tail||kind));x.fillStyle=f;x.fillRect(0,2,256,44);x.fillStyle='#80552e88';x.fillRect(0,1,256,5);x.fillRect(0,42,256,5);x.fillStyle='#ffffff80';x.fillRect(0,12,256,7);return c;}

 // dark: shaded side, mid: body, glow: light passing through thin edges
 const paint={
  sebum:{dark:[196,158,108],mid:[241,226,196],glow:[255,251,232],rough:.32,gloss:.42},
  black:{dark:[22,15,12],mid:[74,52,38],glow:[132,94,64],rough:.9,gloss:.35},
  soft:{dark:[122,66,26],mid:[194,126,54],glow:[236,184,104],rough:.42,gloss:.34},
  hard:{dark:[92,56,30],mid:[168,118,68],glow:[220,180,124],rough:.72,gloss:.1}
 };
 // Turns a height map into a shaded sprite, with light from the upper left like the photos.
 function shade(w,h,height,alpha,color,rough,gloss){
  const c=make(w,h),x=c.getContext('2d'),im=x.createImageData(w,h),d=im.data,H=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)H[j*w+i]=height(i,j);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=j*w+i,a=alpha(i,j);if(a<=0)continue;
   const gx=(H[j*w+Math.min(w-1,i+1)]-H[j*w+Math.max(0,i-1)])*rough,gy=(H[Math.min(h-1,j+1)*w+i]-H[Math.max(0,j-1)*w+i])*rough;
   const l=1/Math.hypot(gx,gy,1),lit=(gx*.52+gy*.6+.61)*l;
   const spec=Math.pow(clamp((gx*.3+gy*.36+.88)*l,0,1),42)*gloss;
   const col=color(i,j,clamp(lit,0,1),H[k]);
   d[k*4]=col[0]+spec*235;d[k*4+1]=col[1]+spec*225;d[k*4+2]=col[2]+spec*205;d[k*4+3]=clamp(a,0,1)*255;
  }
  x.putImageData(im,0,0);return c;
 }
 const tone=(p,lit,thin)=>{const m=clamp(lit*1.25,0,1);return [0,1,2].map(i=>{const v=p.dark[i]+(p.mid[i]-p.dark[i])*m;return v+(p.glow[i]-v)*clamp(thin+(lit-.72)*1.1,0,1)})};
 function blob(seed,kind,stretch=1){
  const S=132,c=S/2,p=paint[kind],n=noise(seed),flaky=kind==='hard',rough=kind==='sebum'||kind==='black'?.16:flaky?.84:.35;
  const edge=(i,j)=>{const dx=(i-c)/(c*.8),dy=(j-c)/(c*.8*stretch),a=Math.atan2(dy,dx);
   return Math.hypot(dx,dy)/(1-rough*.5+rough*n(3+Math.cos(a)*1.7,3+Math.sin(a)*1.7,3)+(flaky?.08*Math.cos(a*5+seed):0))};
  const lump=(i,j)=>{let v=n(i*.055,j*.055,5);if(flaky)v=Math.floor(v*8)/8*.72+v*.28;return v};
  return shade(S,S,(i,j)=>{const e=edge(i,j);return Math.sqrt(Math.max(0,1-e*e))*c*(flaky?.36:.62)+lump(i,j)*(kind==='sebum'?4:kind==='black'?9:flaky?30:13)},
   (i,j)=>(1-edge(i,j))*(kind==='sebum'?2.6:kind==='black'?6:7),
   (i,j,lit)=>{const e=edge(i,j),v=n(i*.09+40,j*.09,3);return tone(p,lit*(flaky?.60+v*.75:.82+v*.32),Math.pow(clamp(e,0,1),4)*(flaky?.65:.42))},p.rough*.55,p.gloss);
 }
 // A strand texture: x runs from the gripped head to the root, y goes across it.
 function strand(seed,kind,tail){
  const w=256,h=48,n=noise(seed),p=paint[kind],q=paint[tail||kind];
  return shade(w,h,(i,j)=>{const v=(j-h/2)/(h/2);return Math.sqrt(Math.max(0,1-v*v))*h*.42+(kind==='sebum'?n(i*.035,j*.06,3)*9:n(i*.06,j*.1,3)*12)},
   (i,j)=>(h/2-1-Math.abs(j-h/2)-n(i*.12,j<h/2?1:9,3)*7)/2.2,
   (i,j,lit)=>{const k=clamp((i-24-n(i*.1,j*.14,3)*26)/34,0,1),v=Math.abs(j-h/2)/(h/2),t=.72+n(i*.05+9,j*.08,3)*.55;
    const a=tone(p,lit*t,Math.pow(v,3)*.3),b=tone(q,lit*(kind==='black'?t*.35+.68:t),Math.pow(v,3)*.45);return a.map((x,m)=>x+(b[m]-x)*k)},kind==='sebum'?.24:kind==='black'?.3:.5,Math.max(p.gloss,q.gloss)*.7);
 }
 // Steel tools, drawn once with the working tip at (60,60) and the handle pointing down.
 const steel=(x,a,b,k=1)=>{const g=x.createLinearGradient(a,0,b,0);[[0,'#2c3536'],[.12,'#8b9899'],[.26,'#eef4f3'],[.36,'#ffffff'],[.47,'#a9b5b6'],[.66,'#5d6a6c'],[.82,'#c3cdcd'],[1,'#30393b']].forEach(s=>g.addColorStop(s[0]*k,s[1]));return g};
 function arm(){
  const c=make(120,560),x=c.getContext('2d');x.fillStyle=steel(x,58,76);
  x.beginPath();x.moveTo(59,60);x.lineTo(62.5,60);x.bezierCurveTo(66,120,72,150,74,230);x.lineTo(75,470);x.quadraticCurveTo(74,520,66,540);x.lineTo(60,540);x.bezierCurveTo(63,440,61,260,59.5,170);x.closePath();x.fill();
  x.save();x.clip();x.globalAlpha=.5;for(let y=235;y<350;y+=7){x.fillStyle='#1d2628';x.fillRect(58,y,20,1.6);x.fillStyle='#fff';x.fillRect(58,y+1.8,20,1)}
  x.globalAlpha=.1;const r=rng(5);for(let i=0;i<260;i++){x.fillStyle=r()<.5?'#000':'#fff';x.fillRect(58+r()*18,60+r()*480,.6,14+r()*50)}x.restore();return c;
 }
 function rod(kind){
  const c=make(120,560),x=c.getContext('2d');
  x.fillStyle=steel(x,57,63);x.beginPath();x.moveTo(58,78);x.lineTo(62,78);x.lineTo(64,210);x.lineTo(56,210);x.closePath();x.fill();
  x.fillStyle=steel(x,50,70);x.beginPath();x.moveTo(56,206);x.quadraticCurveTo(50,216,50,232);x.lineTo(50,520);x.quadraticCurveTo(60,540,70,520);x.lineTo(70,232);x.quadraticCurveTo(70,216,64,206);x.closePath();x.fill();
  x.save();x.clip();for(let y=240;y<400;y+=6){x.fillStyle='#10191b88';x.fillRect(48,y,24,2.2);x.fillStyle='#ffffff66';x.fillRect(48,y+2.4,24,1)}x.restore();
  if(kind==='loop'){
   x.lineWidth=4.6;x.strokeStyle='#263032';x.beginPath();x.ellipse(60,60,15,20,0,0,7);x.stroke();
   const g=x.createLinearGradient(44,38,78,84);g.addColorStop(0,'#fff');g.addColorStop(.35,'#a5b1b2');g.addColorStop(.6,'#5e6b6d');g.addColorStop(1,'#e8eeee');x.lineWidth=3.2;x.strokeStyle=g;x.stroke();
  }else{
   const g=x.createRadialGradient(56,66,1,60,62,19);g.addColorStop(0,'#5d696b');g.addColorStop(.5,'#99a6a7');g.addColorStop(.8,'#eaf0f0');g.addColorStop(1,'#59666a');
   x.fillStyle=g;x.beginPath();x.ellipse(60,62,11,18,0,0,7);x.fill();x.strokeStyle='#ffffffcc';x.lineWidth=1.2;x.beginPath();x.ellipse(60,62,10,17,0,2.6,5);x.stroke();
  }
  return c;
 }
 function shadow(img){ // soft silhouette, built by smearing because canvas filters are missing on older iPhones
  const one=make(120,560),o=one.getContext('2d');o.drawImage(img,0,0);o.globalCompositeOperation='source-in';o.fillStyle='#2a0f08';o.fillRect(0,0,120,560);
  const c=make(120,560),x=c.getContext('2d');x.globalAlpha=.035;for(let i=0;i<14;i++)x.drawImage(one,Math.cos(i*2.4)*Math.sqrt(i)*2,Math.sin(i*2.4)*Math.sqrt(i)*2);return c;
 }
 let tools=null;
 function tool(ctx,kind,x,y,angle,scale,grip,toon=false){
  if(toon){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);ctx.lineCap='round';ctx.lineJoin='round';
   const line=(pts,w,fill)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle='#293d40';ctx.lineWidth=w+4;ctx.stroke();ctx.strokeStyle=fill;ctx.lineWidth=w;ctx.stroke()};
   if(kind==='tweezers'){const spread=3+7*(1-grip);for(const dir of [-1,1])line([[dir*spread,0],[dir*9,60],[dir*20,154],[dir*14,255]],9,'#c1dce3');}
   else{line([[0,12],[0,120],[0,250]],12,'#b9d4d6');line([[0,125],[0,250]],20,'#377d76');ctx.beginPath();ctx.ellipse(0,0,kind==='loop'?15:11,19,0,0,Math.PI*2);ctx.strokeStyle='#344b49';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#e4edf1';ctx.lineWidth=3;ctx.stroke();if(kind==='spoon'){ctx.fillStyle='#b0cbd1';ctx.fill();}}
   ctx.restore();return;
  }
  tools??=Object.fromEntries([['arm',arm()],['loop',rod('loop')],['spoon',rod('spoon')]].map(([k,img])=>[k,{img,shadow:shadow(img)}]));
  const blit=(img,dx,dy,rot,flip)=>{ctx.save();ctx.translate(x+dx,y+dy);ctx.rotate(angle);ctx.scale(scale*(flip?-1:1),scale);ctx.rotate(rot);ctx.drawImage(img,-60,-60);ctx.restore()};
  for(const [dx,dy,part] of [[11,14,'shadow'],[0,0,'img']]){
   if(kind==='tweezers')for(const f of [true,false])blit(tools.arm[part],dx,dy,-.012-.05*(1-grip),f);
   else blit(tools[kind][part],dx,dy,0,false);
  }
 }
 // The skin photo, bent around the pull point and lit again so the skin really seems to lift.
 const MAX=24;
 // Inside of the ear canal: a bending tube of wet skin, seen from within and lit only by the lamp on the tool.
 const caveFs=`precision highp float;
uniform sampler2D img;uniform vec2 cam,view,at,pull,lamp;uniform float scale,dpr,reach,focal,end,cone,power,time,toon;uniform vec3 eye,fwd,rt,dn;uniform vec4 bendA,bendB;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 mid(float z){return vec2(bendA.x*sin(bendA.y*z+bendA.z),bendB.x*sin(bendB.y*z+bendB.z));}
float wide(float z,float a){return 1.+.09*sin(z*1.7+bendA.w)+.07*sin(2.*a+z*.9)+.05*sin(3.*a-z*1.3+bendB.w)+.45*exp(-z*1.6);}
float wall(vec3 p){vec2 v=p.xy-mid(p.z);return wide(p.z,atan(v.y,v.x))-length(v);}
float rough(vec3 p){return wall(p)-.075*vn3(p*3.4)-.02*vn3(p*13.)-.0065*vn3(p*41.);}
vec3 ray(vec2 w){return normalize(fwd*focal+rt*(w.x-view.x*.5)+dn*(w.y-view.y*.5));}
void main(){
 vec2 s=vec2(gl_FragCoord.x,view.y*dpr-gl_FragCoord.y)/dpr,w=(s-view*.5)/scale+cam,q=w;
 for(int i=0;i<4;i++){vec2 e=(q-at)/reach;q=w-pull*exp(-dot(e,e));}
 vec2 e=(q-at)/reach;float g=exp(-dot(e,e)),amt=length(pull)/reach,lift=dot(-2.*e*g,vec2(-.62,-.78))*amt*.7;
 vec3 d=ray(q),p=eye;float t=.05;
 for(int i=0;i<56;i++){p=eye+d*t;float m=min(wall(p),(end-p.z)*1.1);if(m<.006||t>13.)break;t+=m*.72;}
 vec2 v=p.xy-mid(p.z);float a=atan(v.y,v.x);vec3 n,c;float wet;
 if(p.z>end-.03){ // eardrum
  float r=length(v);float cen=smoothstep(.95,.0,r);
  c=mix(vec3(.80,.62,.55),vec3(.86,.80,.74),cen);
  float ves=smoothstep(.62,.8,vn(vec2(a*5.+vn(v*6.)*2.,r*3.)));c=mix(c,vec3(.74,.30,.24),ves*.45*smoothstep(.3,.9,r));
  vec2 k=v-vec2(-.08,-.42);float along=clamp(dot(k,normalize(vec2(.18,.8)))/.5,0.,1.);float bone=length(k-normalize(vec2(.18,.8))*along*.5);c=mix(c,vec3(.95,.88,.78),smoothstep(.13,.0,bone)*.6);
  n=normalize(vec3(v*.55,-1.));wet=.55;c*=1.-.45*smoothstep(.8,1.05,r);
 }else{
  vec2 h=vec2(.012,0.);float o=rough(p);n=normalize(vec3(rough(p+h.xyy)-o,rough(p+h.yxy)-o,rough(p+h.yyx)-o));
  vec2 u=vec2(.42+.5*abs(a)/3.1416,.48+.4*abs(mod(p.z*.42,2.)-1.));
  c=texture2D(img,u).rgb;float gr=dot(c,vec3(.33));c=mix(vec3(gr),c,.8)*vec3(1.10,.90,.79);
  c=mix(c,vec3(.66,.27,.20),.34*smoothstep(.42,.8,vn3(p*1.9+7.)));
  float ves=abs(vn3(p*4.3+3.)-.5);c=mix(c,vec3(.55,.16,.13),.3*smoothstep(.035,.0,ves));
  c*=.8+.36*vn3(p*21.);wet=.42;
 }
 vec3 L0=eye+rt*.22+dn*.30,aim=eye+ray(lamp)*3.2,ld=normalize(aim-L0),to=p-L0;float dist=length(to);to/=dist;
 float ang=acos(clamp(dot(to,ld),-1.,1.)),spot=smoothstep(cone,cone*.42,ang),halo=exp(-ang*ang/(cone*cone*2.2));
 float fall=power*2.35/(1.+.13*dist*dist),dif=clamp(dot(n,-to)*1.15+.12,0.,1.);
 float sp=pow(max(0.,dot(reflect(to,n),-d)),34.)*wet*2.2;
 vec3 o=c*vec3(1.,.95,.86)*dif*spot*fall+vec3(1.,.96,.88)*sp*(spot+.1*halo)*fall;
 o+=vec3(.40,.13,.075)*c*halo*fall*.62; // light bleeding through the skin around the beam
 o+=c*vec3(.055,.026,.022)/(1.+.3*dist);
 o*=1.+lift;o+=c*g*amt*.12*spot;
 o=o/(1.+o*.28);o=pow(o,vec3(.92));
 o+=(h1(gl_FragCoord.xy+fract(time)*91.)-.5)*.018*(1.-toon);
 if(toon>.5)o=mix(floor(o*14.+.5)/14.,o,.22)*vec3(1.10,1.02,1.03)+vec3(.035,.018,.025);
 gl_FragColor=vec4(o,1.);
}`;
 const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
 const fs=`precision highp float;
uniform sampler2D img;uniform vec2 size,cam,view,at,pull;uniform float scale,dpr,flip,reach,press,ear,toon;uniform vec4 pore[${MAX}];
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 s=vec2(gl_FragCoord.x,view.y*dpr-gl_FragCoord.y)/dpr;
 vec2 w=(s-view*.5)/scale+cam,q=w;
 for(int i=0;i<4;i++){vec2 e=(q-at)/reach;q=w-pull*exp(-dot(e,e));}
 vec2 e=(q-at)/reach;float g=exp(-dot(e,e));
 vec2 L=vec2(-.62,-.78);
 float amt=length(pull)/reach,lift=dot(-2.*e*g,L)*amt*.72;
 q-=(q-at)*press*.22*exp(-dot(e,e)*5.);
 lift-=dot(e*exp(-dot(e,e)*4.),L)*press*.5;
 vec2 u=q/size,m=clamp(u,vec2(.001),vec2(.999));
 if(flip>.5)m.x=1.-m.x;
 vec3 c=texture2D(img,m).rgb;
 vec2 outside=max(max(-w/size,w/size-1.),vec2(0.));float edge=smoothstep(0.,.045,max(outside.x,outside.y));
 float close=smoothstep(.5,1.,scale);
 float grain=vn(q*.32)*.6+vn(q*.75)*.4-.5;c*=1.+grain*.1*close*(1.-toon);
 for(int i=0;i<${MAX};i++){
  vec4 o=pore[i];if(o.z<=0.)continue;
  vec2 v=(q-o.xy)/o.z;float l=length(v);if(l>4.)continue;
  if(o.w<.5){ // raised whitehead
   float b=exp(-l*l*.55);c=mix(c,c*vec3(1.03,.74,.7),.62*smoothstep(3.4,.7,l));c*=1.+dot(v*b,L)*.42;c*=1.-.16*smoothstep(1.2,.9,l);
  }else if(o.w<1.5){ // blackhead sitting in a stretched pore
   c=mix(c,c*vec3(1.,.8,.76),.4*smoothstep(3.,.8,l));c*=1.+dot(v*exp(-l*l*.8),-L)*.3;c*=1.-.45*smoothstep(1.15,.7,l);
  }else if(o.w<2.5){ // contact shadow and mild irritation under earwax
   c=mix(c,c*vec3(.98,.76,.68),.5*smoothstep(2.3,.6,l));vec2 t=v-vec2(.16,.22);c*=1.-.42*smoothstep(1.35,.5,length(t));
  }else{ // just emptied, heals over time
   float f=o.w-3.;c=mix(c,c*vec3(1.06,.66,.62),(.18+.5*f)*smoothstep(3.6,.4,l)*(ear>.5?.6:1.));
   if(ear<.5){float hole=smoothstep(.72,.3,length(v*vec2(1.,1.15)));c=mix(c,vec3(.27,.1,.075),hole*(.34+.6*f));c*=1.+dot(v*exp(-l*l*1.4),-L)*.45*(.4+f);}
  }
 }
 c=mix(c,c*vec3(1.09,1.03,.98)+.03,clamp(amt*g*1.1,0.,.55)); // stretched skin blanches
 c*=1.+lift;c+=pow(max(0.,lift),2.)*vec3(.5,.47,.43);
 vec2 z=s/view-.5;c*=1.-dot(z,z)*mix(.35,.9,close);
 if(toon>.5)c=mix(c, floor(c*20.+.5)/20.,.55);
 gl_FragColor=vec4(mix(c,vec3(.065,.09,.09),edge),1.);
}`;
 function skin(canvas){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false});let U={},V={},main=null,cave=null,tex=null,plain=null;
  function build(code,names){
   const pr=gl.createProgram(),at={};for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,code]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())console.error(gl.getShaderInfoLog(o));gl.attachShader(pr,o)}
   gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);for(const n of names)at[n]=gl.getUniformLocation(pr,n);return[pr,at];
  }
  function setup(){
   [main,U]=build(fs,['size','cam','view','at','pull','scale','dpr','flip','reach','press','ear','toon','pore']);[cave,V]=build(caveFs,['cam','view','at','pull','lamp','scale','dpr','reach','focal','end','cone','power','time','toon','eye','fwd','rt','dn','bendA','bendB']);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
   if(photo)upload();
  }
  let photo=null;const upload=()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,photo);
  if(gl){setup();canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',setup)}
  else plain=canvas.getContext('2d');
  const list=new Float32Array(MAX*4);
  return{
   photo(im){photo=im;if(gl&&im&&!gl.isContextLost())upload()},
   draw(v){
    if(!photo)return;
    if(plain){ // no WebGL: same photo, without the stretching
     plain.setTransform(v.dpr,0,0,v.dpr,0,0);plain.fillStyle='#3a2620';plain.fillRect(0,0,v.w,v.h);plain.translate(v.w/2,v.h/2);plain.scale(v.scale,v.scale);plain.translate(-v.cam.x,-v.cam.y);
     if(v.flip){plain.translate(v.size[0],0);plain.scale(-1,1)}plain.drawImage(photo,0,0,v.size[0],v.size[1]);return;
    }
    if(gl.isContextLost())return;
    gl.useProgram(main);gl.viewport(0,0,canvas.width,canvas.height);list.fill(0);v.pores.slice(0,MAX).forEach((o,i)=>list.set(o,i*4));
    gl.uniform2f(U.size,...v.size);gl.uniform2f(U.cam,v.cam.x,v.cam.y);gl.uniform2f(U.view,v.w,v.h);gl.uniform2f(U.at,v.at.x,v.at.y);gl.uniform2f(U.pull,v.pull.x,v.pull.y);
    gl.uniform1f(U.scale,v.scale);gl.uniform1f(U.dpr,v.dpr);gl.uniform1f(U.flip,v.flip?1:0);gl.uniform1f(U.reach,v.reach);gl.uniform1f(U.press,v.press);gl.uniform1f(U.ear,v.ear?1:0);gl.uniform1f(U.toon,v.toon?1:0);gl.uniform4fv(U.pore,list);
    gl.drawArrays(gl.TRIANGLES,0,3);
   },
   cave(v){
    if(plain){ // no WebGL: a dark hollow with a pool of light
     plain.setTransform(v.dpr,0,0,v.dpr,0,0);plain.fillStyle='#120605';plain.fillRect(0,0,v.w,v.h);const x=(v.lamp.x-v.cam.x)*v.scale+v.w/2,y=(v.lamp.y-v.cam.y)*v.scale+v.h/2,l=plain.createRadialGradient(x,y,4,x,y,v.focal*.6*v.scale);
     l.addColorStop(0,'#e0a48c');l.addColorStop(.5,'#8d4a3a');l.addColorStop(1,'#12060500');plain.fillStyle=l;plain.fillRect(0,0,v.w,v.h);return;
    }
    if(!photo||gl.isContextLost())return;
    gl.useProgram(cave);gl.viewport(0,0,canvas.width,canvas.height);
    for(const k of ['cam','at','pull','lamp'])gl.uniform2f(V[k],v[k].x,v[k].y);gl.uniform2f(V.view,v.w,v.h);
    for(const k of ['scale','dpr','reach','focal','end','cone','power','time'])gl.uniform1f(V[k],v[k]);
    gl.uniform1f(V.toon,v.toon?1:0);
    for(const k of ['eye','fwd','rt','dn'])gl.uniform3f(V[k],...v[k]);gl.uniform4f(V.bendA,...v.bendA);gl.uniform4f(V.bendB,...v.bendB);
    gl.drawArrays(gl.TRIANGLES,0,3);
   }
  }
 }
 return{clamp,rng,blob,strand,tool,skin,paint,make,toonPhoto,toonBlob,toonStrand};
})();

