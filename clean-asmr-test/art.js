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
 // Original cel-animated character artwork. Coordinates match the existing game board,
 // allowing the same stage seeds, camera, progress and tool physics in both art modes.
 // Coordinates here are the same normalized 1000 x 1246 used by toonCharacter.
 function toonSafeSpot(name,x,y,w,h,pad=18){
  const X=x/w*1000,Y=y/h*1246,m=pad/w*1000,n=pad/h*1246;
  if(X<m+30||X>970-m||Y<n+30||Y>1216-n)return false;
  const near=(cx,cy,rx,ry)=>((X-cx)/(rx+m))**2+((Y-cy)/(ry+n))**2<1;
  if(name.startsWith('beard-'))return Y>285+n&&!near(500,330,111,58)&&!near(500,505,132,44)&&!near(230,238,102,72)&&!near(770,238,102,72);
  if(name.startsWith('FOREHEAD'))return Y>318+n&&Y<1110-n;
  if(name.startsWith('CHIN'))return Y>217+n;
  if(name.startsWith('CHEEK'))return Y>310+n&&!near(325,570,119,41)&&!near(340,1124,117,43)&&!near(735,262,118,82)&&!near(246,262,100,75);
  return Y>305+n&&!near(370,663,43,23)&&!near(584,663,43,23)&&!near(500,1121,152,59)&&!near(188,235,118,83)&&!near(790,235,118,83);
 }

 // Fictional adult salon clients. The order is intentionally interleaved so even the
 // exact same anatomical treatment returns with a different identity on its next visit.
 const clientRoster=Object.freeze([
  {id:'yuna',name:'유나',gender:'여성',age:24,build:'슬림형',avatar:0,tone:[15,10,9],skin:['#ffe8d4','#ffd2b8','#eeb2a3'],hair:'#392a2c',hairHi:'#755347',ink:'#684a44',cloth:'#e2b39f',width:-.085,shape:'oval',eye:1.02,lip:1.06,freckle:.1},
  {id:'minjun',name:'민준',gender:'남성',age:41,build:'탄탄형',avatar:1,tone:[-12,-14,-12],skin:['#e6b790','#d9a079','#bc815f'],hair:'#34312b',hairHi:'#6b6256',ink:'#674a39',cloth:'#83a6a7',width:.075,shape:'square',eye:.84,lip:.8,freckle:.18},
  {id:'sohee',name:'소희',gender:'여성',age:55,build:'풍성형',avatar:2,tone:[-26,-31,-25],skin:['#dca784','#c98b6c','#ad705d'],hair:'#694031',hairHi:'#b87d5b',ink:'#6f453d',cloth:'#c394b7',width:.105,shape:'round',eye:.94,lip:.95,freckle:.25},
  {id:'dongho',name:'동호',gender:'남성',age:68,build:'슬림형',avatar:3,tone:[8,4,2],skin:['#f8d9c6','#efbca9','#d69b8c'],hair:'#90908d',hairHi:'#d3d0c8',ink:'#745754',cloth:'#809a86',width:-.09,shape:'long',eye:.8,lip:.78,freckle:.35},
  {id:'hana',name:'하나',gender:'여성',age:31,build:'탄탄형',avatar:4,tone:[-64,-66,-62],skin:['#b87857','#9d5f42','#78462f'],hair:'#2c2522',hairHi:'#594036',ink:'#4b302a',cloth:'#e6c77c',width:.035,shape:'square',eye:1.08,lip:1.13,freckle:.12},
  {id:'eunjung',name:'은정',gender:'여성',age:61,build:'풍성형',avatar:5,tone:[5,-4,-3],skin:['#f8d5c0','#eab2a4','#d99590'],hair:'#83706c',hairHi:'#cec1b1',ink:'#76565d',cloth:'#a4a6d0',width:.12,shape:'round',eye:.89,lip:.88,freckle:.42},
  {id:'jiho',name:'지호',gender:'남성',age:29,build:'균형형',avatar:6,tone:[2,2,-1],skin:['#f5d3ad','#efc19e','#d49b83'],hair:'#3c302c',hairHi:'#806049',ink:'#674b42',cloth:'#a6b9a2',width:-.025,shape:'oval',eye:.91,lip:.91,freckle:.08},
  {id:'taeho',name:'태호',gender:'남성',age:47,build:'탄탄형',avatar:7,tone:[-48,-52,-47],skin:['#c28763','#a96d4b','#855238'],hair:'#2b2928',hairHi:'#5e5244',ink:'#543629',cloth:'#7894b3',width:.06,shape:'square',eye:.83,lip:1.02,freckle:.22},
 ]);
 const rosterOrders={skin:[0,5,1,4,2,6,3,7],ear:[1,0,3,5,7,2,6,4],beard:[6,3,7,1,5,0,2,4]};
 function customerProfile(mode,level=1){const order=rosterOrders[mode]||rosterOrders.skin,i=Math.max(0,Math.floor(Number(level)||1)-1),cycle=Math.floor(i/order.length);return clientRoster[order[(i+cycle*3)%order.length]]}
 const photoVariants=new WeakMap(),variantHistory=[];
 // Keep gameplay coordinates and the ear entrance invariant. Subtle localized shape
 // changes, complexion variation, diffuse texture and age detail are painted at load,
 // once per client. We do not synthesize extra blackheads or permanent beard hairs.
 function customerPhoto(im,name,profile){
  if(!profile)return im;
  let variants=photoVariants.get(im);if(!variants){variants=new Map();photoVariants.set(im,variants)}
  const key=(name||'')+'|'+profile.id;if(variants.has(key))return variants.get(key);
  const ow=im.naturalWidth||im.width,oh=im.naturalHeight||im.height,scale=Math.min(1,970/Math.max(ow,oh)),iw=Math.max(1,Math.round(ow*scale)),ih=Math.max(1,Math.round(oh*scale));
  // Work on a compact raster then restore the full coordinate canvas. This is
  // important on older Android phones; the profile renderer never runs per frame.
  const work=make(iw,ih),wctx=work.getContext('2d',{willReadFrequently:true});wctx.drawImage(im,0,0,iw,ih);
  const src=wctx.getImageData(0,0,iw,ih),dst=wctx.createImageData(iw,ih),a=src.data,b=dst.data;
  const ear=(name||'').includes('EAR'),beard=(name||'').startsWith('beard-'),nose=(name||'').startsWith('NOSE'),chin=(name||'').startsWith('CHIN'),cheek=(name||'').startsWith('CHEEK'),canal=name==='CANAL';
  const adultAge=clamp((profile.age-34)/36,0,1),shape=profile.width||0;
  const anchor=ear?.424:cheek?.28:beard&&['beard-cheek','beard-mature'].includes(name)?.69:.5,fac=1.55*shape;
  const edges=new Float32Array(iw),us=new Float32Array(iw),waves=new Float32Array(iw),noiseX=new Float32Array(iw),unit=t=>t<0?0:t>1?1:t;
  for(let i=0;i<iw;i++){const u=i/Math.max(1,iw-1);us[i]=u;edges[i]=Math.sin(Math.PI*u)*(u-anchor);waves[i]=Math.sin(i*.073)*Math.cos(i*.029);noiseX[i]=Math.sin(i*1.92)*Math.cos(i*.755)}
  const [dr,dg,db]=profile.tone,ageTexture=adultAge*1.1,skinTexture=profile.freckle*5;
  for(let y=0;y<ih;y++){
   const v=y/Math.max(1,ih-1),jaw=beard?unit((v-.57)*4):chin?unit((v-.33)*2.8):0;
   const envelope=canal?0:ear?1:nose?Math.sin(Math.PI*unit(v/.65))*.6:beard?jaw:chin?jaw:cheek?.58:.62;
   const gy=Math.sin(y*.041)*Math.cos(y*.047),dy=Math.cos(y*2.45)*Math.sin(y*1.06),holeY=(v-.501)*(v-.501),row=y*iw;
   const salt=profile.age>=60&&((ear&&v<.19)||((name||'').startsWith('FOREHEAD')&&v<.105));
   for(let i=0;i<iw;i++){
    const u=us[i],dx=u-.424,holeProtect=ear?unit((dx*dx+holeY-.019)*22):1;
    const xx=i+fac*edges[i]*envelope*holeProtect*iw,sx=xx<0?0:xx>iw-1?iw-1:xx,ix=sx|0,j=ix+1<iw?ix+1:ix,t=sx-ix,p=(row+ix)*4,q=(row+j)*4,o=(row+i)*4;
    const R=a[p]+(a[q]-a[p])*t,G=a[p+1]+(a[q+1]-a[p+1])*t,B=a[p+2]+(a[q+2]-a[p+2])*t;
    const lum=(R+G+B)*.333333,skinWeight=unit((R-B-9)*.0357)*unit((R-G-1)*.08333)*unit((lum-44)*.01613);
    const texture=skinWeight*(ageTexture*noiseX[i]*dy+skinTexture*waves[i]*gy),toneScale=(.58+.001647*lum)*skinWeight;
    b[o]=R+dr*toneScale+texture;b[o+1]=G+dg*toneScale+texture;b[o+2]=B+db*toneScale+texture*.85;b[o+3]=255;
    if(salt||(profile.age>=60&&ear&&u>.88)){const gray=.18*adultAge*(1-skinWeight)*unit((waves[i]+1)*.5);b[o]+=gray*(184-b[o]);b[o+1]+=gray*(184-b[o+1]);b[o+2]+=gray*(184-b[o+2])}
   }
  }
  wctx.putImageData(dst,0,0);const c=make(ow,oh),x=c.getContext('2d');x.drawImage(work,0,0,ow,oh);
  // Fine adult expression lines, kept outside the interactive center and not dark
  // enough to be mistaken for a removable object. Forehead is the age showcase.
  if(adultAge>.25&&!canal){x.save();x.scale(ow/1000,oh/1246);x.lineCap='round';const arc=(a,b,rx,ry,alpha)=>{x.strokeStyle='rgba(101,62,43,'+alpha.toFixed(3)+')';x.lineWidth=1.3+adultAge;x.beginPath();x.moveTo(a-rx,b);x.quadraticCurveTo(a,b-ry,a+rx,b);x.stroke();x.strokeStyle='rgba(255,230,205,'+(alpha*.82).toFixed(3)+')';x.beginPath();x.moveTo(a-rx,b+2.3);x.quadraticCurveTo(a,b-ry+2.3,a+rx,b+2.3);x.stroke()};
   if((name||'').startsWith('FOREHEAD'))for(let i=0;i<3;i++)arc(500,204+i*38,260-i*17,24-i*3,adultAge*.15);
   if(ear){arc(225,875,55,19,adultAge*.13);arc(765,1090,74,21,adultAge*.10)}
   if(beard&&adultAge>.5){arc(148,690,63,19,.07*adultAge);arc(842,690,59,16,.07*adultAge)}
   x.restore();
  }
  variants.set(key,c);variantHistory.push([variants,key]);if(variantHistory.length>9){const [m,k]=variantHistory.shift();m.delete(k)}return c;
 }
 const characterCache=new Map();
 function toonCharacter(name,profile=null){
  const key=(name==='RIGHT EAR'?'LEFT EAR':name)||'NOSE · MACRO',cacheKey=key+'|'+(profile?.id||'legacy');if(characterCache.has(cacheKey))return characterCache.get(cacheKey);
  const beard=key.startsWith('beard-'),c=make(1277,beard?1277:1591),x=c.getContext('2d');x.scale(1277/1000,c.height/1246);
  const ink=profile?.ink||'#673d4b',shade=profile?.skin[2]||'#ee9a88',light=profile?.skin[0]||'#ffe7ca',hair=profile?.hair||'#47304e',hairHi=profile?.hairHi||'#77516f';
  const skin=x.createLinearGradient(90,0,960,1230);skin.addColorStop(0,profile?.skin[0]||'#ffe0c1');skin.addColorStop(.48,profile?.skin[1]||'#ffceb0');skin.addColorStop(1,profile?.skin[2]||'#f6b39f');
  const masculine=profile?.gender==='남성',adultAge=profile?clamp((profile.age-34)/36,0,1):0,faceWidth=profile?.width||0;
  const tint=(a,b,m)=>{if(!profile)return a;const n=parseInt(a.slice(1),16),v=parseInt(b.slice(1),16),ch=k=>Math.round(((n>>k)&255)*(1-m)+((v>>k)&255)*m);return '#'+((ch(16)<<16)|(ch(8)<<8)|ch(0)).toString(16).padStart(6,'0')};
  x.lineCap='round';x.lineJoin='round';
  function path(fn,fill,stroke=null,w=5){x.beginPath();fn(x);if(fill){x.fillStyle=fill;x.fill()}if(stroke){x.strokeStyle=stroke;x.lineWidth=w;x.stroke()}}
  function oval(a,b,rx,ry,fill,stroke=null,w=5,rot=0){path(p=>p.ellipse(a,b,rx,ry,rot,0,Math.PI*2),fill,stroke,w)}
  function blush(a,b,rx,ry){if(masculine&&profile){rx*=.8;ry*=.7}oval(a,b,rx,ry,tint('#f8aa9b',shade,.75));oval(a-12,b-8,rx*.76,ry*.6,tint('#ffb6a4',profile?.skin[1]||light,.7));if(!masculine)for(let i=0;i<3;i++)path(p=>{p.moveTo(a-29+i*19,b+5);p.lineTo(a-19+i*19,b-10)},null,tint('#e68d91',shade,.55),3)}
  function eye(a,b,scale=1){x.save();x.translate(a,b);x.scale(scale*(profile?.eye||1),scale*(masculine?.78:1));path(p=>{p.moveTo(-68,5);p.quadraticCurveTo(-8,-62,68,4);p.quadraticCurveTo(5,50,-68,5);p.closePath()},'#fff7ec',ink,6);oval(1,0,31,34,'#63465d',ink,4);oval(3,10,24,22,'#ba8d9e');oval(1,-4,17,23,'#36263d');oval(-11,-13,10,13,'#fff');oval(12,12,5,6,'#fff4dd');path(p=>{p.moveTo(-68,5);p.quadraticCurveTo(-7,-65,68,4);if(!masculine){p.moveTo(-62,0);p.lineTo(-77,-11);p.moveTo(60,-3);p.lineTo(72,-16)}},null,ink,7);path(p=>{p.moveTo(-78,-40);p.quadraticCurveTo(-7,masculine?-63:-82,67,-42)},null,ink,masculine?15:11);if(adultAge>.35)path(p=>{p.moveTo(-61,24);p.quadraticCurveTo(0,47,60,24)},null,tint('#b47b7b',shade,.42),4);x.restore()}
  function mouth(a,b,s=1){x.save();x.translate(a,b);x.scale(s*(profile?.lip||1),s*(masculine?.72:1));path(p=>{p.moveTo(-94,0);p.quadraticCurveTo(-45,-25,0,-11);p.quadraticCurveTo(46,-25,94,0);p.quadraticCurveTo(0,78,-94,0);p.closePath()},tint('#e59a9d',shade,.56),tint('#c47980',ink,.25),3.5);path(p=>{p.moveTo(-85,0);p.quadraticCurveTo(0,20,85,0)},null,'#aa6574',3.5);path(p=>{p.moveTo(-32,35);p.quadraticCurveTo(0,43,30,34)},null,'#ffd2bc',6);x.restore()}
  function nose(a,b,s=1){x.save();x.translate(a,b);x.scale(s*(1+faceWidth*.6),s*(profile?.shape==='long'?1.05:1));path(p=>{p.moveTo(-18,-142);p.bezierCurveTo(-18,-81,-103,-21,-85,20);p.quadraticCurveTo(-58,54,0,43);p.quadraticCurveTo(60,56,85,20);p.bezierCurveTo(100,-12,28,-84,24,-143);p.quadraticCurveTo(4,-176,-18,-142)},tint('#f3a18d',shade,.72));path(p=>{p.moveTo(-5,-155);p.bezierCurveTo(-20,-75,-65,-17,-53,10);p.quadraticCurveTo(-11,43,50,9);p.quadraticCurveTo(53,-22,20,-70);p.quadraticCurveTo(7,-105,-5,-155);p.closePath()},tint('#ffd9b9',light,.8));path(p=>{p.moveTo(-78,18);p.quadraticCurveTo(-62,1,-42,22);p.moveTo(40,22);p.quadraticCurveTo(62,1,79,18)},null,'#b87573',5);oval(-11,-17,25,10,light,null,0,-.1);x.restore()}
  x.fillStyle='#f3c2b6';x.fillRect(0,0,1000,1246);
  if(key==='LEFT EAR'){
   // Side of the same character: the concha and ear opening retain the playable coordinates.
   x.fillStyle='#e8c6bb';x.fillRect(0,0,1000,1246);
   path(p=>{p.moveTo(0,0);p.lineTo(1000,0);p.lineTo(1000,1246);p.lineTo(870,1246);p.bezierCurveTo(825,1068,829,957,760,891);p.bezierCurveTo(736,826,806,658,815,525);p.bezierCurveTo(824,366,649,178,0,174);p.closePath()},hair,ink,8);
   path(p=>{p.moveTo(655,155);p.bezierCurveTo(842,171,976,325,999,522);p.lineTo(1000,1246);p.lineTo(615,1246);p.bezierCurveTo(675,1057,721,989,699,894);p.bezierCurveTo(655,797,681,628,702,507);p.closePath()},skin,ink,7);
   path(p=>{p.moveTo(796,302);p.quadraticCurveTo(909,344,978,435);p.moveTo(714,94);p.quadraticCurveTo(867,118,955,223)},null,hairHi,22);
   // Outer rim, a cel-shaded inner bowl, separate antihelix folds and earlobe.
   path(p=>{p.moveTo(626,275);p.bezierCurveTo(569,99-faceWidth*135,305,94-faceWidth*135,187-faceWidth*80,232);p.bezierCurveTo(69-faceWidth*130,370,100-faceWidth*100,598,176,746);p.bezierCurveTo(248,883,238-faceWidth*120,1050,400,1114+faceWidth*150);p.bezierCurveTo(545,1171+faceWidth*100,692,1079,692,920);p.bezierCurveTo(692,785,633,722,643,624);p.bezierCurveTo(658,495,706,418,626,275);p.closePath()},skin,ink,10);
   path(p=>{p.moveTo(575,314);p.bezierCurveTo(513,181,346,183,262,267);p.bezierCurveTo(156,374,198,581,251,696);p.bezierCurveTo(294,790,288,931,391,1001);p.bezierCurveTo(451,1043,556,1007,564,938);p.bezierCurveTo(578,839,491,759,518,686);p.bezierCurveTo(568,554,628,442,575,314);p.closePath()},shade,'#bb777b',8);
   path(p=>{p.moveTo(558,312);p.bezierCurveTo(493,225,351,227,290,308);p.bezierCurveTo(208,415,267,589,321,622);p.bezierCurveTo(366,650,447,641,487,566);p.bezierCurveTo(535,466,610,418,558,312);p.closePath()},tint('#f7b39e',shade,.52),tint('#c78282',ink,.32),6);
   path(p=>{p.moveTo(516,413);p.bezierCurveTo(430,384,370,424,359,506);p.bezierCurveTo(345,589,322,723,391,776);p.bezierCurveTo(456,833,534,784,546,715);p.bezierCurveTo(553,648,480,620,496,566);p.quadraticCurveTo(544,476,516,413);p.closePath()},tint('#d88483',shade,.5),tint('#a95e6b',ink,.35),8);
   oval(424,624,77,104,'#8c4e62',ink,8,-.28);oval(424,624,48,65,'#493047',null,0,-.28);oval(407,604,19,30,'#302237',null,0,-.28);
   path(p=>{p.moveTo(302,590);p.bezierCurveTo(321,526,365,524,377,583);p.quadraticCurveTo(388,641,328,683)},tint('#ffccb0',profile?.skin[1]||light,.7),tint('#b77477',ink,.3),8);
   path(p=>{p.moveTo(189,299);p.bezierCurveTo(194,221,267,176,348,182);p.moveTo(284,943);p.quadraticCurveTo(320,1072,423,1083)},null,light,18);
   oval(478,1023,68,34,tint('#ffdaba',light,.8),null,0,-.15);
   if(profile&&adultAge>.5)path(p=>{p.moveTo(405,976);p.quadraticCurveTo(447,963,477,977);p.moveTo(412,992);p.quadraticCurveTo(447,981,470,992)},null,tint('#a96e6b',shade,.25),3.5);
  }else if(beard){
   // Four editable beard profiles, all drawn independently of the photographic art.
   const mature=key==='beard-mature',dense=key==='beard-dense',cheek=key==='beard-cheek';
   const hairColor=profile?hair:mature?'#65506b':dense?'#3e3348':cheek?'#6b4350':hair;
   x.fillStyle='#9bb8b1';x.fillRect(0,0,1000,1246);
   path(p=>{p.moveTo(0,0);p.lineTo(1000,0);p.lineTo(1000,1115);p.quadraticCurveTo(500,1257,0,1115);p.closePath()},hairColor);
   path(p=>{p.moveTo(0,1246);p.quadraticCurveTo(52,1081,265,1074);p.lineTo(730,1074);p.quadraticCurveTo(952,1084,1000,1246);p.closePath()},profile?.cloth||'#70a9a0',ink,8);
   path(p=>{p.moveTo(270,948);p.lineTo(266,1128);p.quadraticCurveTo(506,1244,742,1114);p.lineTo(733,948);p.closePath()},shade,ink,8);
   path(p=>{p.moveTo(35,306);p.bezierCurveTo(44,63,248,5,492,23);p.bezierCurveTo(768,13,959,80,971,309);p.lineTo(955,740);p.bezierCurveTo(937,958+faceWidth*90,782+faceWidth*240,1110,504,1126+faceWidth*100);p.bezierCurveTo(222-faceWidth*240,1113,69,978+faceWidth*90,48,738);p.closePath()},skin,ink,9);
   path(p=>{p.moveTo(42,385);p.bezierCurveTo(57,709,112,965,357,1082);p.quadraticCurveTo(507,1161,666,1084);p.bezierCurveTo(887,985,934,750,963,380);p.lineTo(955,740);p.bezierCurveTo(937,958+faceWidth*90,782+faceWidth*240,1110,504,1126+faceWidth*100);p.bezierCurveTo(222-faceWidth*240,1113,69,978+faceWidth*90,48,738);p.closePath()},shade);
   path(p=>{p.moveTo(31,269);p.bezierCurveTo(41,67,194,0,411,0);p.quadraticCurveTo(528,50,615,0);p.bezierCurveTo(852,7,976,96,974,269);p.quadraticCurveTo(872,205,824,91);p.bezierCurveTo(723,194,441,201,285,109);p.quadraticCurveTo(170,233,31,269);p.closePath()},hairColor,ink,9);
   path(p=>{p.moveTo(130,95);p.quadraticCurveTo(279,21,416,53);p.moveTo(676,61);p.quadraticCurveTo(832,63,910,151)},null,'#ffffff26',21);
   eye(230,238,1.12);eye(770,238,1.12);nose(500,326,1.12);mouth(500,501,1.24);
   blush(176,433,86,36);blush(824,433,86,36);
   // Smooth color regions imply the shave area; all actual hair is drawn by the game and removable.
   const wash=dense?'#8c667a27':cheek?'#a2768622':mature?'#7f7a8820':'#b6808616';
   path(p=>{p.moveTo(82,454);p.bezierCurveTo(227,553,242,644,313,732);p.quadraticCurveTo(499,844,691,733);p.bezierCurveTo(761,642,774,553,918,454);p.bezierCurveTo(924,794,870,978,501,1076);p.bezierCurveTo(131,975,77,795,82,454);p.closePath()},wash);
   if(dense)path(p=>{p.moveTo(339,409);p.quadraticCurveTo(499,378,661,409);p.quadraticCurveTo(510,460,339,409);p.closePath()},wash);
   if(mature||adultAge>.36){path(p=>{p.moveTo(143,314);p.lineTo(166,327);p.moveTo(852,314);p.lineTo(829,327)},null,tint('#b47b7b',shade,.38),5)}
   oval(489,698,132,37,tint('#ffdec2',light,.86),null,0,-.09);
  }else if(key.startsWith('FOREHEAD')){
   // Close-up of a pulled-back fringe, broad forehead and two eyes at the lower edge.
   x.fillStyle=hair;x.fillRect(0,0,1000,1246);
   path(p=>{p.moveTo(22,1246);p.lineTo(25,470);p.bezierCurveTo(30,135,225,106,510,103);p.bezierCurveTo(820,98,970,215,978,490);p.lineTo(987,1246);p.closePath()},skin,ink,7);
   path(p=>{p.moveTo(25,500);p.bezierCurveTo(70,240,260,185,510,187);p.bezierCurveTo(780,184,915,265,978,490);p.lineTo(978,300);p.bezierCurveTo(870,84,650,47,486,49);p.bezierCurveTo(240,42,51,115,25,300);p.closePath()},profile?.cloth||'#9a9dd9',ink,8);
   path(p=>{p.moveTo(54,350);p.bezierCurveTo(274,132,707,130,952,350)},null,tint('#c8c8f0',profile?.cloth||light,.4),19);
   path(p=>{p.moveTo(65,490);p.bezierCurveTo(55,680,61,990,120,1246);p.lineTo(55,1246);p.bezierCurveTo(14,940,25,700,25,490);p.closePath()},shade);
   path(p=>{p.moveTo(824,1246);p.bezierCurveTo(894,1020,919,790,908,625);p.quadraticCurveTo(969,850,978,1246);p.closePath()},shade);
   oval(434,425,230,74,tint('#ffdcc0',light,.8),null,0,-.15);eye(244,1212,1.25);eye(750,1212,1.25);if(adultAge>.32){for(let i=0;i<Math.ceil(adultAge*3);i++)path(p=>{p.moveTo(252,390+i*43);p.quadraticCurveTo(500,362+i*43,748,390+i*43)},null,tint('#c3887d',shade,.4),3)}
  }else if(key.startsWith('CHIN')){
   x.fillStyle=skin;x.fillRect(0,0,1000,1246);
   path(p=>{p.moveTo(0,0);p.lineTo(0,970);p.bezierCurveTo(128-faceWidth*220,1180,266-faceWidth*180,1246,500,1246);p.bezierCurveTo(740+faceWidth*180,1246,880+faceWidth*220,1160,1000,970);p.lineTo(1000,0);p.closePath()},skin,ink,8);
   path(p=>{p.moveTo(0,520);p.bezierCurveTo(70,935,208,1100,490,1118);p.bezierCurveTo(806,1136,940,890,1000,510);p.lineTo(1000,970);p.bezierCurveTo(860,1160,730,1246,500,1246);p.bezierCurveTo(258,1246,128,1180,0,970);p.closePath()},shade);
   nose(500,-28,1.4);mouth(500,132,1.75);blush(145,215,100,45);blush(850,220,100,45);
   oval(485,425,180,42,light,null,0,-.04);
   path(p=>{p.moveTo(325,246);p.quadraticCurveTo(498,284,675,246)},null,tint('#e99a89',shade,.5),8);
  }else{
   // Main face. The full-sized character extends behind the camera close-ups.
   x.fillStyle=hair;x.fillRect(0,0,1000,1246);
   path(p=>{p.moveTo(0,230);p.bezierCurveTo(60,15,380,-30,554,10);p.bezierCurveTo(835,-30,1000,105,1000,340);p.lineTo(1000,1246);p.lineTo(0,1246);p.closePath()},hairHi);
   path(p=>{p.moveTo(7,1246);p.lineTo(12,340);p.bezierCurveTo(12,113,225,50,500,64);p.bezierCurveTo(774,50,987,117,989,340);p.lineTo(993,1246);p.closePath()},skin,ink,8);
   path(p=>{p.moveTo(16,325);p.bezierCurveTo(70,masculine?125:170,166,masculine?110:169,300,masculine?120:170);p.bezierCurveTo(450,masculine?120:170,570,113,642,59);p.bezierCurveTo(694,masculine?105:180,794,masculine?138:218,984,masculine?210:265);p.bezierCurveTo(967,105,820,1,625,0);p.lineTo(300,0);p.bezierCurveTo(130,6,20,59,16,325);p.closePath()},hair,ink,8);
   path(p=>{p.moveTo(96,117);p.quadraticCurveTo(300,1,510,47);p.moveTo(694,62);p.quadraticCurveTo(775,136,900,146)},null,hairHi,22);
   path(p=>{p.moveTo(14,385);p.bezierCurveTo(36-faceWidth*100,710,58-faceWidth*160,1000,150-faceWidth*220,1246);p.lineTo(13,1246);p.closePath()},shade);
   path(p=>{p.moveTo(987,400);p.bezierCurveTo(936+faceWidth*100,780,921+faceWidth*160,1100,844+faceWidth*220,1246);p.lineTo(993,1246);p.closePath()},shade);
   if(key.startsWith('CHEEK')){ // The existing scene flips the texture horizontally.
    eye(735,262,1.38);eye(246,262,1.05);nose(325,540,1.4);mouth(340,1124,1.1);blush(760,733,145,65);oval(740,495,146,53,light,null,0,-.18);
   }else{eye(188,235,1.2);eye(790,235,1.2);nose(477,628,1.8);mouth(500,1121,1.4);blush(175,710,125,56);blush(817,710,126,58);oval(330,416,77,27,light,null,0,-.25)}
  }
  if(profile&&profile.freckle>.2&&!beard&&!key.includes('EAR')){const rr=rng(profile.avatar*823+90);for(let i=0;i<8;i++){const xx=75+rr()*80,yy=390+rr()*180;oval(xx,yy,1.6+rr()*1.1,1.5,tint('#c18b79',shade,.7));oval(1000-xx,yy+5,1.8,1.5,tint('#c18b79',shade,.7));}}
  characterCache.set(cacheKey,c);if(characterCache.size>14)characterCache.delete(characterCache.keys().next().value);return c;
 }


 function toonReaction(ctx,x,y,age,success,mode='skin'){
  const k=success?1+.09*Math.sin(age*19)*Math.exp(-age*4):1+.035*Math.sin(age*11);
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.lineJoin='round';ctx.lineCap='round';
  const oval=(a,b,rx,ry,fill,stroke=null,w=2)=>{ctx.beginPath();ctx.ellipse(a,b,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}};
  oval(0,0,31,31,'#fff0d9','#865064',2);oval(0,-3,23,25,mode==='beard'?'#43405a':'#53374f','#704354',1.7);oval(0,3,20,21,'#ffceb1','#875263',1.5);
  ctx.beginPath();ctx.moveTo(-20,-2);ctx.quadraticCurveTo(-21,-26,8,-23);ctx.quadraticCurveTo(26,-20,21,2);ctx.quadraticCurveTo(7,-1,5,-13);ctx.quadraticCurveTo(-6,0,-20,-2);ctx.closePath();ctx.fillStyle=mode==='beard'?'#43405a':'#53374f';ctx.fill();
  oval(-13,10,5,2.7,'#f9a5a1');oval(13,10,5,2.7,'#f9a5a1');ctx.strokeStyle='#663748';ctx.lineWidth=2.3;
  for(const i of [-1,1]){ctx.beginPath();ctx.moveTo(i*8-4,2);ctx.quadraticCurveTo(i*8,success?-5:7,i*8+4,2);ctx.stroke();}
  if(success){oval(0,12,5,5,'#9b4a58');oval(0,14,3,1.6,'#f7ac9f');}
  else{ctx.beginPath();ctx.arc(0,13,3,Math.PI,Math.PI*2);ctx.stroke();}
  ctx.restore();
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
  if(toon>.5){float ww=wall(p);n=normalize(vec3(wall(p+h.xyy)-ww,wall(p+h.yxy)-ww,wall(p+h.yyx)-ww));}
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
 if(toon>.5){
  // A painted storybook tunnel: three broad rose/peach bands, inked folds and warm light.
  float shade=clamp(.20+.27*dif+.48*spot*fall+.16*halo,0.,1.);
  float band=floor(shade*5.+.25)/5.;
  vec3 deep=vec3(.23,.12,.23),rose=vec3(.81,.43,.45),peach=vec3(1.,.80,.65);
  vec3 cartoon=mix(mix(deep,rose,smoothstep(0.,.58,band)),peach,smoothstep(.48,1.,band));
  float fold=abs(sin(p.z*3.1+.48*sin(a*2.)));
  if(p.z<end-.03){cartoon=mix(cartoon,vec3(.36,.18,.29),.28*(1.-smoothstep(.01,.12,fold)));cartoon+=vec3(.09,.035,.018)*smoothstep(.91,1.,fold)*shade;}
  else{float r=length(v);cartoon=mix(vec3(.44,.25,.35),vec3(.98,.79,.73),shade)*(.85+.15*(1.-smoothstep(.2,.95,r)));}
  o=cartoon;
 }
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
 vec2 z=s/view-.5;c*=1.-dot(z,z)*mix(.35,.9,close)*(1.-toon*.85);
 if(toon>.5)c=mix(c, floor(c*32.+.5)/32.,.10);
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
     plain.setTransform(v.dpr,0,0,v.dpr,0,0);
     if(v.toon){plain.fillStyle='#d58d8e';plain.fillRect(0,0,v.w,v.h);const cx=v.w/2,cy=v.h/2,rx=v.w*.75,ry=v.h*.64;
      for(let i=0;i<7;i++){const k=1-i*.13;plain.fillStyle=['#f7be9f','#db9090','#b76d80','#995971','#69425f','#4f3452','#38243d'][i];plain.beginPath();plain.ellipse(cx+Math.sin(v.time*.25+i*.8)*v.w*.035,cy,rx*k,ry*k,.12,0,Math.PI*2);plain.fill();plain.strokeStyle='#985a6c';plain.lineWidth=1.8;plain.stroke()}
      const lx=(v.lamp.x-v.cam.x)*v.scale+cx,ly=(v.lamp.y-v.cam.y)*v.scale+cy,ll=plain.createRadialGradient(lx,ly,1,lx,ly,v.focal*.8*v.scale);ll.addColorStop(0,'#ffe6bc78');ll.addColorStop(1,'#ffe6bc00');plain.fillStyle=ll;plain.fillRect(0,0,v.w,v.h);return;
     }
     plain.fillStyle='#120605';plain.fillRect(0,0,v.w,v.h);const x=(v.lamp.x-v.cam.x)*v.scale+v.w/2,y=(v.lamp.y-v.cam.y)*v.scale+v.h/2,l=plain.createRadialGradient(x,y,4,x,y,v.focal*.6*v.scale);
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
 return{clamp,rng,blob,strand,tool,skin,paint,make,toonPhoto,toonSafeSpot,toonCharacter,toonReaction,toonBlob,toonStrand,customerProfile,customerPhoto};
})();


