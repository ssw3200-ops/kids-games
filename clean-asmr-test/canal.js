'use strict';
// The ear canal as a place: a bending tube, a camera travelling along it, and the lamp. Mirrors the shader in art.js.
const Canal=(()=>{
 const NEAR=2.15,{clamp}=Art;
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let A,B,end=8,cone=.30,power=.70,z=0,clock=0,eye=[0,0,0],fwd=[0,0,1],rt=[1,0,0],dn=[0,1,0],W=1,H=1,focal=1,hairs=[],dust=[],removedHairs=new Set();
 const mid=z=>[A[0]*Math.sin(A[1]*z+A[2]),B[0]*Math.sin(B[1]*z+B[2])];
 const wide=(z,a)=>1+.09*Math.sin(z*1.7+A[3])+.07*Math.sin(2*a+z*.9)+.05*Math.sin(3*a-z*1.3+B[3])+.45*Math.exp(-z*1.6);
 const onWall=(z,a,inset)=>{const m=mid(z),r=wide(z,a)-inset;return[m[0]+Math.cos(a)*r,m[1]+Math.sin(a)*r,z]};
 function build(rand,level,n,pattern='legacy'){
  const s=()=>rand()<.5?-1:1;A=[s()*(.28+rand()*.25),.34+rand()*.12,rand()*6.28,rand()*6.28];B=[s()*(.20+rand()*.23),.32+rand()*.12,rand()*6.28,rand()*6.28];
  z=0;clock=0;cone=clamp(.32-level*.003,.27,.32);power=.72;removedHairs.clear();
  const spots=[];let d=2.6,last=rand()*6.28;
  for(let i=0;i<n;i++){
   const step=1.8+rand()*1.7;last+=pattern==='cluster'?(i%4===0?Math.PI*.9:.55+step*.16):step;
   const base=.15+rand()*.09,size=pattern==='flake'?base*.82:pattern==='mixed'&&i%4===0?base*1.38:pattern==='soft'?base*1.1:base;
   spots.push({z:d,phi:last,size,pos:onWall(d,last,size*.3)});
   const gap=i%4===3?.32+rand()*.09:.12+rand()*.12;
   d+=pattern==='deep'?(i%4===3?gap*1.48:gap*.93):pattern==='cluster'?(i%4===3?gap*1.45:gap*.8):gap;
  }
  end=d+.7;
  hairs=Array.from({length:46},()=>{const hz=.45+rand()*rand()*2.4,a=rand()*6.28,l=.22+rand()*.38,t=a+(rand()-.5)*1.2;return[0,.4,.75,1].map(u=>{const p=onWall(hz-u*l*.7,a+(t-a)*u*u*.6,l*u*.85);return p})});
  dust=Array.from({length:26},()=>({x:rand(),y:rand(),v:.01+rand()*.03,r:.5+rand()*1.1}));
  return spots;
 }
 function view(w,h,dt){
  W=w;H=h;focal=Math.min(w*.74,h*.62);clock+=dt;
  const c=mid(z),t=mid(z+NEAR);eye=[c[0]+Math.sin(clock*.7)*.03,c[1]+Math.sin(clock*1.1)*.025,z];
  fwd=unit(sub([t[0],t[1],z+NEAR],eye));rt=unit(cross([0,1,0],fwd));dn=cross(fwd,rt);
 }
 function project(p){const d=sub(p,eye),k=dot(d,fwd);return{x:W/2+focal*dot(d,rt)/k,y:H/2+focal*dot(d,dn)/k,k}}
 // 0 when a bend in the canal hides the point, 1 when it is in plain view
 function seen(p){let open=1;for(let i=2;i<10;i++){const u=i/11,q=[0,1,2].map(j=>eye[j]+(p[j]-eye[j])*u),m=mid(q[2]),x=q[0]-m[0],y=q[1]-m[1];open=Math.min(open,wide(q[2],Math.atan2(y,x))-Math.hypot(x,y))}return clamp(open*14+.4,0,1)}
 function lit(p,lamp){
  const dir=unit([0,1,2].map(j=>fwd[j]*focal+rt[j]*(lamp.x-W/2)+dn[j]*(lamp.y-H/2))),from=[0,1,2].map(j=>eye[j]+rt[j]*.22+dn[j]*.3),aim=[0,1,2].map(j=>eye[j]+dir[j]*3.2);
  const to=sub(p,from),d=Math.hypot(...to),a=Math.acos(clamp(dot(to,unit(sub(aim,from)))/d,-1,1)),s=clamp((cone-a)/(cone*.58),0,1);
  return{spot:s*s*(3-2*s),light:clamp((s*s*(3-2*s)+.12*Math.exp(-a*a/(cone*cone*2.2)))*2.35/(1+.13*d*d)*1.25*power,0,1)};
 }
 function drawHairs(g,lamp,toScreen,skip=-1){
  g.lineCap='round';for(let i=0;i<hairs.length;i++){if(removedHairs.has(i)||i===skip)continue;const h=hairs[i];if(h[3][2]<z+.12)continue;const l=lit(h[2],lamp).light,p=h.map(project).map(q=>({...toScreen(q.x,q.y),k:q.k}));if(p[3].k<.12)continue;
   g.strokeStyle='rgba('+[60+90*l,34+58*l,24+38*l].map(Math.round)+','+(.12+.7*l)+')';g.lineWidth=clamp(3.4/p[0].k,.6,3.4);g.beginPath();g.moveTo(p[0].x,p[0].y);g.bezierCurveTo(p[1].x,p[1].y,p[2].x,p[2].y,p[3].x,p[3].y);g.stroke()}
 }
 function drawDust(g,at,r,dt,rush){for(const d of dust){d.y=(d.y+d.v*dt+1)%1;d.x=(d.x+Math.sin(clock+d.r*9)*.004*dt+1)%1;const cx=d.x-.5,cy=d.y-.5;if(rush){d.x+=cx*dt*.5;d.y+=cy*dt*.5}const x=d.x*W,y=d.y*H,f=1-Math.hypot(x-at.x,y-at.y)/r;if(f>0){g.fillStyle='rgba(255,240,214,'+f*.5+')';g.beginPath();g.arc(x,y,d.r,0,7);g.fill()}}}
 function setLight(tier){cone=[.29,.40,.52][clamp(tier,0,2)];power=[.72,1.02,1.32][clamp(tier,0,2)]}
 function hairScreen(i){const h=hairs[i];if(!h||removedHairs.has(i))return null;const p=h.map(project);return p.every(q=>q.k>.16)?p:null}
 function findHair(p,toScreen){let best=null,dist=18;for(let i=0;i<hairs.length;i++){const a=hairScreen(i);if(!a)continue;const tip=toScreen(a[3].x,a[3].y),d=Math.hypot(p.x-tip.x,p.y-tip.y);if(d<dist){dist=d;best=i}}return best}
 function removeHair(i){if(!hairs[i]||removedHairs.has(i))return false;removedHairs.add(i);return true}
 function restoreHairs(indices){removedHairs=new Set((indices||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<hairs.length))}
 return{NEAR,build,view,project,seen,lit,drawHairs,drawDust,setLight,hairScreen,findHair,removeHair,restoreHairs,get removedHairs(){return [...removedHairs]},get z(){return z},set z(v){z=v},get end(){return end},uniforms:()=>({eye,fwd,rt,dn,focal,end,cone,power,time:clock,bendA:A,bendB:B})};
})();


