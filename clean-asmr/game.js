'use strict';
const $=s=>document.querySelector(s),{clamp,rng}=Art,mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const stage=$('.stage'),c=$('#scene'),g=c.getContext('2d'),skinCanvas=$('#skin'),skin=Art.skin(skinCanvas);
const configs={skin:{title:'피지 뽑기',tools:[['◎','압출 링','피지'],['⟋⟍','정밀 핀셋','블랙헤드']]},ear:{title:'귀지 뽑기',tools:[['◜','스푼','부드러운 귀지'],['⟋⟍','정밀 핀셋','단단한 귀지']]}};
// Scenes use photo pixels. view: the part that must fit on screen; zones: ellipses [x,y,rx,ry] where targets may sit.
const PHOTO=[1277,1591],CANAL=[541,797];
const scenes={
 skin:[
  {name:'NOSE · MACRO',src:'nose',view:[60,60,1157,1471],zones:[[230,480,150,270],[385,1010,70,130],[850,960,330,430],[760,500,260,220]]},
  {name:'CHEEK · MACRO',src:'nose',flip:true,view:[20,480,860,1040],zones:[[425,1000,320,430]]},
  {name:'CHIN · MACRO',src:'chin',view:[40,130,1160,1200],zones:[[540,715,420,350]]},
  {name:'FOREHEAD · MACRO',src:'forehead',view:[60,160,1157,1400],zones:[[640,900,500,540]]}],
 ear:[
  {name:'LEFT EAR',src:'ear',view:[130,30,1060,1500],hole:CANAL},
  {name:'RIGHT EAR',src:'ear',flip:true,view:[87,30,1060,1500],hole:[PHOTO[0]-CANAL[0],CANAL[1]]}]
};
const requestedMode=new URLSearchParams(location.search).get('mode'),isPlaying=requestedMode==='skin'||requestedMode==='ear';
$('#menu').hidden=isPlaying;$('#gameView').hidden=!isPlaying;
let mode=requestedMode==='ear'?'ear':'skin',level=1,scene=scenes.skin[0],targets=[],total=0,selected=0,muted=false,lastHint='',doneAt=0,best=0;
let W=360,H=480,dpr=1,cam={x:0,y:0,s:.3},camTo=null,dirty=true,last=0,idleFrom=0;
// photo: pulling on the skin photo; outer: looking at the ear; dive: going in; canal: inside with the lamp
let phase='photo',explore=null,lamp={x:0,y:0},rest={angle:null},diveAge=0,blocked=0,quality=1,slow=0;
let grab=null,held=null,recoil=null;
const photos={};
function photo(src){return photos[src]??=new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=e=>{delete photos[src];no(e)};im.src='art/'+src+'.webp'})}

// ---- layout and camera ----
function home(){if(phase==='canal')return{x:W/2,y:H/2,s:1};const [x,y,w,h]=scene.view;return{x:x+w/2,y:y+h/2,s:Math.min(W/w,H/h)}}
const toScreen=(x,y)=>({x:(x-cam.x)*cam.s+W/2,y:(y-cam.y)*cam.s+H/2});
function fitSkin(){const k=phase==='canal'?Math.min(dpr,1.3)*quality:dpr;skinCanvas.width=Math.round(W*k);skinCanvas.height=Math.round(H*k);dirty=true}
function resize(){
 const r=stage.getBoundingClientRect();if(r.width<10||r.height<10)return;
 W=stage.clientWidth;H=stage.clientHeight;dpr=Math.min(window.devicePixelRatio||1,2.5);
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);fitSkin();
 if(!grab){cam=home();camTo=null}dirty=true;
}
new ResizeObserver(resize).observe(stage);

// ---- progress ----
const saveKey=()=>'seailab.cleanAsmr.'+mode;
function saveStage(){try{const done=targets.flatMap((t,i)=>t.done?[i]:[]),partial=targets.flatMap((t,i)=>!t.done&&(t.p>0||t.broken)?[[i,t.p,t.length,t.broken||0]]:[]);localStorage.setItem(saveKey(),JSON.stringify(done.length===total?{level:level+1,done:[]}:{level,done,partial}))}catch{}}
function resume(){
 let saved=null;try{saved=JSON.parse(localStorage.getItem(saveKey())||'null')}catch{}
 const ok=Number.isSafeInteger(saved?.level)&&saved.level>0;reset(ok?saved.level:1);
 if(ok&&Array.isArray(saved.done)&&saved.done.length<total){saved.done.forEach(i=>{const t=targets[i];if(t&&!t.done){t.done=true;t.doneAt=-1e9}});if(Array.isArray(saved.partial))saved.partial.forEach(a=>{const t=targets[a[0]];if(t&&!t.done&&Number.isFinite(a[1])&&Number.isFinite(a[2])){t.p=clamp(a[1],0,.99);t.length=clamp(a[2],20,260);t.broken=clamp(Number(a[3])||0,0,999)}});update()}
}
function reset(newLevel=1){
 level=newLevel;grab=held=recoil=explore=null;c.removeEventListener('pointermove',follow);doneAt=0;best=0;selected=0;idleFrom=performance.now();
 const ear=mode==='ear',rand=rng(8903+level*953+(ear?420:0)),n=Math.min(8+level*2,24);
 scene=scenes[mode][(level-1)%scenes[mode].length];targets=[];phase=ear?'outer':'photo';fitSkin();
 const unit=scene.view[2]/360,zones=scene.zones||[],area=zones.map(z=>z[2]*z[3]),sum=area.reduce((a,b)=>a+b,0);
 const add=(x,y,r,type,extra)=>targets.push({x,y,r,type,seed:Math.floor(rand()*1e8),angle:rand()*TAU,length:0,p:0,dir:Math.PI/2,done:false,doneAt:0,...extra});
 if(ear)Canal.build(rand,level,n).forEach((q,i)=>{const long=i===n-1||i%6===4;add(0,0,1,long||rand()>.53?1:0,long?{...q,canal:true,length:120+rand()*55}:{...q,length:62+rand()*34})});
 for(let tries=0;targets.length<n&&tries<6000;tries++){
  let k=0,pick=rand()*sum;while(pick>area[k]&&k<area.length-1)pick-=area[k++];
  const z=zones[k],a=rand()*TAU,d=Math.sqrt(rand()),x=z[0]+Math.cos(a)*d*z[2],y=z[1]+Math.sin(a)*d*z[3];
  const type=rand()<.53?0:1,r=(type?4+rand()*2.8:5+rand()*3.6)*unit,gap=15*unit;
  if(targets.some(t=>Math.hypot(t.x-x,t.y-y)<t.r+r+(tries>4000?0:gap)))continue;
  add(x,y,r,type,{length:type?70+rand()*55:105+rand()*85});
 }
 for(const t of targets){t.length=Math.min(235,t.length*(1+Math.min(level-1,12)*.018));t.broken=0;}
 total=targets.length;
 $('#title').textContent=configs[mode].title;$('#level').textContent=String(level).padStart(2,'0');$('#modal').hidden=true;document.title=configs[mode].title+' · 세아이랩';
 document.querySelectorAll('[data-mode]').forEach(v=>v.classList.toggle('active',v.dataset.mode===mode));
 $('#tools').innerHTML=configs[mode].tools.map((t,i)=>'<button class="tool '+(i===0?'active':'')+'" data-tool="'+i+'"><b>'+t[0]+'</b><span>'+t[1]+'<small>'+t[2]+'</small></span></button>').join('');
 document.querySelectorAll('[data-tool]').forEach(v=>v.onclick=()=>{if(grab)return;selected=Number(v.dataset.tool);document.querySelectorAll('[data-tool]').forEach(w=>w.classList.toggle('active',w===v));hint(phase==='outer'?'귓구멍을 눌러 안으로 들어가세요':'대상을 누른 채로 천천히 당겨보세요')});
 cam=home();camTo=null;dirty=true;update();hint(ear?'귓구멍을 눌러 안으로 들어가세요':'대상을 누른 채로 천천히 당겨보세요');
 const want=scene;photo(scene.src).then(im=>{if(scene===want){skin.photo(im);dirty=true}}).catch(()=>{if(scene===want)hint('그림을 불러오지 못했어요. 새로고침해 주세요')});
}
function hint(s){if(lastHint!==s){$('#hint').textContent=s;lastHint=s}}
function update(){const count=targets.filter(t=>t.done).length;$('#counter').textContent=count+' / '+total;$('#progress').style.width=(count/total*100)+'%';if(count===total&&total)doneAt=performance.now()+1500}

// ---- sound ----
let audio=null,rub=null;
function wake(){
 if(muted)return null;
 try{
  audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});
  if(!rub){ // looping hiss, louder and higher as the skin tightens
   const bu=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),d=bu.getChannelData(0);let o=0;for(let i=0;i<d.length;i++){o=.72*o+.28*(Math.random()*2-1);d[i]=o*(.55+.45*Math.sin(i*.013)*Math.sin(i*.0017))}
   const s=audio.createBufferSource(),f=audio.createBiquadFilter(),v=audio.createGain();s.buffer=bu;s.loop=true;f.type='bandpass';f.Q.value=1.3;v.gain.value=0;s.connect(f).connect(v).connect(audio.destination);s.start();rub={f,v};
  }
  return audio;
 }catch{return null}
}
function strain(x){if(!rub||!audio)return;const t=audio.currentTime;rub.v.gain.setTargetAtTime(muted?0:x*.5,t,.04);rub.f.frequency.setTargetAtTime(380+x*1500,t,.05)}
function sound(kind,power=1){
 const a=wake();if(!a)return;const t=a.currentTime;
 const burst=(len,freq,vol,type='lowpass',at=0)=>{const n=Math.floor(a.sampleRate*len),bu=a.createBuffer(1,n,a.sampleRate),d=bu.getChannelData(0);let o=0;for(let i=0;i<n;i++){o=.5*o+.5*(Math.random()*2-1);d[i]=o*Math.exp(-i/(n*.2))}const s=a.createBufferSource(),f=a.createBiquadFilter(),v=a.createGain();s.buffer=bu;f.type=type;f.frequency.value=freq;v.gain.value=vol;s.connect(f).connect(v).connect(a.destination);s.start(t+at)};
 const tone=(from,to,len,vol,at=0)=>{const o=a.createOscillator(),v=a.createGain();o.frequency.setValueAtTime(from,t+at);o.frequency.exponentialRampToValueAtTime(to,t+at+len*.7);v.gain.setValueAtTime(.0001,t+at);v.gain.exponentialRampToValueAtTime(vol,t+at+.006);v.gain.exponentialRampToValueAtTime(.0001,t+at+len);o.connect(v).connect(a.destination);o.start(t+at);o.stop(t+at+len+.02)};
 if(kind==='grip'){burst(.05,2600,.3,'bandpass');tone(2400,1700,.05,.03)}
 if(kind==='tick'){burst(.045,900+Math.random()*900,.5*power,'bandpass');tone(190+Math.random()*60,110,.05,.1*power)}
 if(kind==='pop'){tone(150,560,.085,.4);tone(330,80,.16,.22,.07);burst(.16,1500,.7);burst(.09,3200,.25,'bandpass',.05)}
 if(kind==='slip'){burst(.07,2200,.35,'bandpass');tone(500,200,.09,.08)}
 if(kind==='snap'){burst(.09,3400,.6,'bandpass');tone(270,65,.07,.22)}
 if(kind==='found'){tone(880,1320,.16,.05);tone(1320,1760,.22,.035,.08)}
 if(kind==='drop')burst(.05,500,.35);
}
const buzz=x=>{try{navigator.vibrate?.(x)}catch{}};

// ---- sprites ----
const kindOf=t=>mode==='ear'?(t.type?'hard':'soft'):(t.type?'black':'sebum');
const capOf=t=>t.cap??=Art.blob(t.seed,kindOf(t),mode==='ear'?.62+(t.seed%30)/100:.86);
const strandOf=t=>t.tex??=mode==='ear'?Art.strand(t.seed,'hard','soft'):t.type?Art.strand(t.seed,'black','sebum'):Art.strand(t.seed,'sebum');
const isStrand=t=>mode==='skin'||t.canal;
function girth(t,u){ // width of a strand from gripped head (0) to root (1), as a share of its radius
 const slim=t.seed%5!==0&&t.seed%3===0?.68:1;const wob=(1+.09*Math.sin(u*17+t.seed)+.06*Math.sin(u*41+t.seed*.3))*slim;
 if(t.canal)return(1.25+.35*Math.sin(u*Math.PI))*wob*Math.min(1,(1-u)*7+.25)*Math.min(1,u*9+.55);
 if(t.type)return(1.5-.85*Math.pow(u,.8))*wob*Math.min(1,(1-u)*6+.2)*Math.min(1,u*14+.6);
 return(1.12-.2*u)*wob*Math.min(1,(1-u)*9+.3)*Math.min(1,u*16+.65);
}
function sprite(ctx,img,x,y,size,angle){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-size/2,-size/2,size,size);ctx.restore()}
function along(pts,step){const out=[];let left=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.y-a.y),an=Math.atan2(b.y-a.y,b.x-a.x);let q=left;for(;q<d;q+=step)out.push({x:a.x+(b.x-a.x)*q/d,y:a.y+(b.y-a.y)*q/d,a:an});left=q-d}return out}
// pts run from the head to the lowest visible part; shown is how much of the strand that covers.
function drawStrand(ctx,t,pts,r,shown,lift=1,rooted=false){
 const tex=strandOf(t),list=along(pts,1.4),n=list.length;if(n<2)return;
 for(const [w,al] of [[1.25,.10],[.9,.14],[.55,.16]]){ctx.strokeStyle='rgba(60,20,10,'+al+')';ctx.lineWidth=r*w*1.3;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();list.forEach((q,i)=>{const h=lift*(1-i/n*.8);ctx.lineTo(q.x+7*h+1,q.y+9*h+2)});ctx.stroke()}
 for(let i=n-1;i>=0;i--){const q=list[i],u=i/n*shown,w=girth(t,u)*r;ctx.save();if(rooted)ctx.globalAlpha=clamp((n-i)*1.4/(r*.7),0,1);ctx.translate(q.x,q.y);ctx.rotate(q.a);if(Math.cos(q.a)-Math.sin(q.a)*.8<0)ctx.scale(1,-1);ctx.drawImage(tex,clamp(u*250,0,252),0,3,48,-1.2,-w/2*1.1,3.2,w*1.1);ctx.restore()}
}

// ---- pulling ----
const point=e=>{const r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
function nearest(p){let hit=null,far=1e9;for(const t of targets)if(!t.done&&(phase!=='canal'||t.seen>.4&&t.z>Canal.z+.5&&t.z<Canal.z+3.4)){const q=toScreen(t.x,t.y),d=Math.hypot(p.x-q.x,p.y-q.y)-t.r*cam.s;if(d<far){far=d;hit=t}}return far<24?hit:null}
function start(e){
 if(grab||!$('#modal').hidden||!$('#collectionView').hidden)return;e.preventDefault();wake();idleFrom=performance.now();
 if(held)drop();
 const p=point(e);if(phase==='dive')return;if(phase==='outer'){dive();return}
 const t=nearest(p);if(!t&&phase==='canal'){explore={id:e.pointerId,at:p,age:0};blocked=0;try{c.setPointerCapture(e.pointerId)}catch{}return}
 if(!t){hint('눈에 보이는 대상을 선택하세요');return}
 if(t.type!==selected){hint(configs[mode].tools[t.type][1]+'으로 바꿔보세요');const b=document.querySelector('[data-tool="'+t.type+'"]');b?.animate?.([{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:260,iterations:2});return}
 // Move the close-up so the target sits clear of the fingertip, which ends up on the tool's handle.
 const base=home(),s=mode==='ear'?clamp(31/t.r,1.15,3.2):clamp(25/t.r,base.s*1.7,1.15);
 const spot=p.y>190?{x:clamp(mix(p.x,W/2,.3),80,W-80),y:Math.min(p.y-120,H*.55)}:{x:p.x<W/2?p.x+130:p.x-130,y:Math.max(p.y,95)};
 camTo={s,x:t.x-(spot.x-W/2)/s,y:t.y-(spot.y-H/2)/s};
 grab={t,id:e.pointerId,from:p,at:p,age:0,d:0,dx:0,dy:0,vx:0,vy:0,slack:0,slip:false,loose:0,turn:0,tent:0,knot:1,angle:null,reach:60/s,strain:0,fast:0};
 try{c.setPointerCapture(e.pointerId)}catch{}
 sound('grip');buzz(6);hint(t.p>.05?'이어서 당겨보세요':'잡았어요! 천천히 당겨보세요');
}
function move(e){if(explore&&e.pointerId===explore.id)explore.at=point(e);if(grab&&e.pointerId===grab.id)grab.at=point(e)}
function letGo(e){
 if(e&&grab&&e.pointerId!==grab.id)return;
 if(explore&&(!e||e.pointerId===explore.id)){explore=null;strain(0);idleFrom=performance.now();return}
 if(phase==='outer'||phase==='dive')return;
 if(held)drop();
 if(grab){const {t}=grab;recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*grab.tent,dy:Math.sin(t.dir)*grab.tent,reach:grab.reach,age:0,press:0};if(t.p>.05&&!t.done)hint('조금 나왔어요. 다시 잡고 당겨보세요');else if(!t.done)hint('누른 채로 당겨야 뽑혀요');grab=null;saveStage()}
 camTo=home();strain(0);idleFrom=performance.now();
}
c.addEventListener('pointerdown',start);c.addEventListener('pointermove',move);c.addEventListener('pointerup',letGo);c.addEventListener('pointercancel',letGo);c.addEventListener('lostpointercapture',letGo);c.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>letGo());document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo()});

function pull(dt){
 const k=grab,t=k.t;k.age+=dt;
 const ease=1-Math.exp(-dt*22),fx=k.at.x-k.from.x,fy=k.at.y-k.from.y,ox=k.dx,oy=k.dy;
 k.dx+=(fx-k.dx)*ease;k.dy+=(fy-k.dy)*ease;
 const far=Math.hypot(k.dx,k.dy),speed=Math.hypot(k.dx-ox,k.dy-oy)/Math.max(dt,.001);
 if(far>10){ // rocking side to side loosens the root
  const want=Math.atan2(k.dy,k.dx);let turn=Math.atan2(Math.sin(want-t.dir),Math.cos(want-t.dir));
  if(k.aimed)k.loose=clamp(k.loose+Math.abs(turn)*Math.min(dt*14,1)*.16,0,1);k.aimed=true;
  t.dir+=turn*(1-Math.exp(-dt*16));
 }
 const L=t.length,out=t.p*L,stretch=far*1.35-out;k.stretch=stretch;
 // Held by friction until the tension passes a limit, then it slides and catches again.
 const difficulty=Math.min(1.65,1+(level-1)*.065),limit=(30+10*Math.sin(t.p*9+t.seed)+(t.p<.12?9:0)-(t.p>.8?10:0))*difficulty*(1-.38*k.loose);
 if(!k.slip&&stretch>limit){k.slip=true;sound('tick',clamp(.45+stretch/140,0,1));buzz(8)}
 if(k.slip){const rate=clamp((stretch-limit*.3)*4.6,16,195)/Math.sqrt(difficulty);t.p+=rate*dt/L;if(stretch<limit*.45)k.slip=false}
 else if(t.type===0&&t.p<.1&&k.age>.15)t.p=Math.min(.1,t.p+dt*.22); // squeezing alone brings the head up
 const tight=clamp(stretch/70,0,1);
 k.tent+=((stretch>0?34*(1-Math.exp(-stretch/42)):0)/cam.s-k.tent)*(1-Math.exp(-dt*26));
 k.strain=tight;strain(k.slip?.35+tight*.65:tight*.35);
 // Speed is measured in screen widths per second, so it feels similar on phones and desktops.
 // Brief jitter does not count as a yank. Higher stages tolerate progressively less speed.
 const threshold=(1.82-Math.min(level-1,12)*.055)*Math.max(270,W);
 const rushing=speed>threshold&&far>24&&stretch>Math.max(20,limit*.72);
 k.fast=rushing?k.fast+dt:Math.max(0,k.fast-dt*2);
 if(!t.done&&t.p<1&&k.fast>=.028){
  if(t.p>=.13&&t.length>32){snap(t,k);return}
  releaseGrip(t,k,'너무 빨랐어요. 천천히 당겨보세요');return;
 }

 if(t.p>=1)pop();
 else if(t.p>.72)hint('거의 다 나왔어요!');else if(k.slip&&t.p>.15)hint('쭈욱… 나오고 있어요');else if(k.age>1.6&&far<16)hint('누른 채로 바깥쪽으로 당겨보세요');else if(k.age>2.2&&!k.slip&&stretch>8)hint('조금 더! 좌우로 흔들면 잘 빠져요');
}
function releaseGrip(t,k,message,snapped=false){
 sound(snapped?'snap':'slip');buzz(snapped?[25,30,18]:[12,24,12]);hint(message);
 recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*k.tent,dy:Math.sin(t.dir)*k.tent,reach:k.reach,age:0,press:0};
 grab=null;strain(0);camTo=home();saveStage();
}
function snap(t,k){
 const removed=Math.min(t.length-20,Math.max(4,t.length*t.p*.8));
 if(removed>0){recordSpecimen(t,removed,true);t.length-=removed;t.broken=(t.broken||0)+1;t.p=0;dirty=true;}
 releaseGrip(t,k,'뚝! 끊어졌어요. 남은 부분을 다시 뽑아보세요',true);
}
function rootAt(){const {t,tent}=grab;return toScreen(t.x+Math.cos(t.dir)*tent,t.y+Math.sin(t.dir)*tent)}
function tipAt(){const t=grab.t,q=rootAt(),give=Math.max(0,grab.stretch||0)*.1,slack=Math.min(0,grab.stretch||0)*.8,d=Math.max(0,t.p*t.length+give+slack);return{x:q.x+Math.cos(t.dir)*d,y:q.y+Math.sin(t.dir)*d,d}}
function linePoints(){ // the part already out, from the tool back to the pore
 const t=grab.t,a=tipAt(),b=rootAt(),n=14,full=t.p*t.length,slack=Math.sqrt(Math.max(0,full*full-a.d*a.d))*.5,side=t.seed%2?1:-1,sway=side*(slack+Math.sin(t.p*7+t.seed)*Math.min(7,full*.07)*(1-grab.strain)+(t.seed%5===0?Math.min(15,full*.12):0));
 return Array.from({length:n+1},(_,i)=>{const u=i/n,o=Math.sin(u*Math.PI)*sway;return{x:mix(a.x,b.x,u)-Math.sin(t.dir)*o,y:mix(a.y,b.y,u)+Math.cos(t.dir)*o}});
}
function pop(){
 const k=grab,t=k.t,tip=tipAt(),pts=linePoints().map(q=>({...q,ox:q.x-Math.cos(t.dir)*3,oy:q.y-Math.sin(t.dir)*3}));
 t.p=1;t.done=true;t.doneAt=performance.now();
 recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*k.tent*1.5,dy:Math.sin(t.dir)*k.tent*1.5,reach:k.reach,age:0,press:0};
 held={t,s:cam.s,tip,pts,seg:t.length/14,id:k.id,from:k.at,at:k.at,angle:k.angle??0,age:0,swing:.5,spin:0};grab=null;
 c.addEventListener('pointermove',follow);
 const mm=recordSpecimen(t,t.length,false);best=Math.max(best,mm);
 strain(0);sound('pop');buzz([28,18,12]);update();saveStage();hint('시원하게 뽑았어요! '+mm.toFixed(1)+'mm · 도감에 저장');
}
function follow(e){if(held&&e.pointerId===held.id)held.at=point(e)}
function drop(){
 if(!held)return;held=null;c.removeEventListener('pointermove',follow);if(!grab)camTo=home();
}

// ---- collection: local device only ----
const COLLECTION_KEY='seailab.cleanAsmr.collection.v2';
let records=[],filterMode='skin',recordLimit=30;
try{const saved=JSON.parse(localStorage.getItem(COLLECTION_KEY)||'[]');if(Array.isArray(saved))records=saved.filter(r=>r&&['skin','ear'].includes(r.mode)&&Number.isFinite(r.mm)&&Number.isFinite(r.seed)&&Number.isFinite(r.time)).slice(0,1000)}catch{}
function dayKey(time=Date.now()){const d=new Date(time);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function recordSpecimen(t,length,broken){
 const mm=Math.max(.1,Math.round((mode==='skin'||t.canal?length/30:Math.max(1,t.size*100)*length/900)*10)/10);
 const shape=broken?'끊어진 조각':mode==='ear'&&!t.canal?'덩어리형':t.seed%5===0?'굽은형':t.seed%3===0?'가느다란형':'길쭉한형';
 records.unshift({mode,type:t.type,seed:t.seed,shape,mm,broken:!!broken,level,time:Date.now(),strand:mode==='skin'||!!t.canal});
 records=records.slice(0,1000);try{localStorage.setItem(COLLECTION_KEY,JSON.stringify(records))}catch{}
 return mm;
}
function todayLongest(){return records.filter(r=>r.mode==='skin'&&dayKey(r.time)===dayKey()).reduce((max,r)=>!max||r.mm>max.mm?r:max,null)}
function specimenArt(canvas,r){
 const x=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const kind=r.mode==='skin'?(r.type?'black':'sebum'):(r.type?'hard':'soft');
 if(!r.strand){sprite(x,Art.blob(r.seed,kind,.9),w/2,h/2,60,0);return}
 const tex=Art.strand(r.seed,kind,r.mode==='skin'?'sebum':'soft'),len=clamp(23+r.mm*11,23,w-30),bend=r.shape==='굽은형'?1.6:r.seed%7*.12;
 const start=(w-len)/2;
 for(let i=0;i<len;i++){const u=i/len,py=h/2+Math.sin(u*Math.PI)*bend*13,ang=Math.atan2(Math.cos(u*Math.PI)*bend*13*Math.PI,len),thick=(r.shape==='가느다란형'?7:11)*(1-.52*u);x.save();x.translate(start+i,py);x.rotate(ang);x.drawImage(tex,u*250,0,3,48,-1,-thick/2,3,thick);x.restore()}
}
function showCollection(){
 const longest=todayLongest();$('#todayBest').textContent=longest?longest.mm.toFixed(1)+' mm':'—';$('#todayInfo').textContent=longest?longest.shape+' · '+(longest.type?'블랙헤드':'피지')+' · '+(longest.broken?'끊어진 조각':'완전 제거'):'오늘 뽑은 피지를 기록해 보세요.';
 $('#shareBest').disabled=!longest;
 const list=$('#collectionList'),filtered=records.filter(r=>r.mode===filterMode);list.replaceChildren();$('#collectionCount').textContent='수집 '+filtered.length+'개';$('#moreRecords').hidden=filtered.length<=recordLimit;
 if(!filtered.length){const li=document.createElement('li');li.className='empty';li.textContent='아직 수집한 기록이 없어요.';list.append(li);return}
 for(const r of filtered.slice(0,recordLimit)){
  const li=document.createElement('li');li.className='specimen';const cn=document.createElement('canvas');cn.width=180;cn.height=76;cn.setAttribute('aria-hidden','true');const b=document.createElement('strong'),d=document.createElement('small'),e=document.createElement('small');
  b.textContent=r.mm.toFixed(1)+' mm';d.textContent=(r.mode==='skin'?(r.type?'블랙헤드':'피지'):(r.type?'단단한 귀지':'부드러운 귀지'))+' · '+r.shape;e.textContent=new Date(r.time).toLocaleDateString('ko-KR')+' · '+r.level+'단계';li.append(cn,b,d,e);list.append(li);specimenArt(cn,r);
 }
}
function openCollection(){if(isPlaying)letGo();filterMode=mode;recordLimit=30;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filterMode));showCollection();$('#collectionView').hidden=false;$('#closeCollection').focus()}
$('#collection').onclick=openCollection;$('#menuCollection').onclick=openCollection;
$('#closeCollection').onclick=()=>{$('#collectionView').hidden=true;$(isPlaying?'#collection':'#menuCollection').focus()};
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filterMode=b.dataset.filter;recordLimit=30;document.querySelectorAll('[data-filter]').forEach(w=>w.classList.toggle('active',w===b));showCollection()});
$('#moreRecords').onclick=()=>{recordLimit+=30;showCollection()};
$('#shareBest').onclick=async()=>{const r=todayLongest();if(!r)return;const text='쏙쏙 ASMR 오늘의 최장 피지: '+r.mm.toFixed(1)+'mm! ('+r.shape+')';const url='https://ssw3200-ops.github.io/kids-games/clean-asmr/';try{if(navigator.share){await navigator.share({title:'오늘의 최장 피지',text,url});return}if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text+' '+url);$('#todayInfo').textContent='공유할 기록과 링크를 복사했어요.';return}}catch(e){if(e?.name==='AbortError')return}window.prompt('기록과 링크 복사',text+' '+url)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#collectionView').hidden)$('#closeCollection').onclick()});

// ---- frame ----
function drawWax(t){ // earwax that peels off with sticky threads
 const q=toScreen(t.x,t.y),size=t.r*cam.s*2.55,on=grab?.t===t,p=t.p;
 if(!on&&p<.02){sprite(g,capOf(t),q.x,q.y,size,t.angle);return}
 const root=on?rootAt():q,out=on?tipAt():{x:q.x+Math.cos(t.dir)*p*t.length*.35,y:q.y+Math.sin(t.dir)*p*t.length*.35},r=t.r*cam.s,rand=rng(t.seed+5);
 g.save();g.globalAlpha=(1-p)*.55;sprite(g,capOf(t),root.x,root.y,size*.82,t.angle+.4);g.restore();
 for(let i=0;i<9;i++){
  const a=rand()*TAU,d=r*(.2+rand()*.6),snap=.3+rand()*.68,bx=root.x+Math.cos(a)*d,by=root.y+Math.sin(a)*d,tx=out.x+Math.cos(a)*d*.7,ty=out.y+Math.sin(a)*d*.7;if(p>snap||p<.02)continue;
  const thin=(1-p/snap),w=(1.2+thin*r*.3),mx=(bx+tx)/2,my=(by+ty)/2+3;g.lineCap='round';
  g.strokeStyle=t.type?'#6d3d18cc':'#a8631ccc';g.lineWidth=w+1;g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(mx,my,tx,ty);g.stroke();
  g.strokeStyle=t.type?'#b57b3ecc':'#f0b04acc';g.lineWidth=w*.5;g.beginPath();g.moveTo(bx-w*.15,by-w*.15);g.quadraticCurveTo(mx-w*.15,my-w*.15,tx-w*.15,ty-w*.15);g.stroke();
 }
 const lift=5+p*12;g.fillStyle='rgba(50,18,8,.10)';for(const k of [1,.85,.65]){g.beginPath();g.ellipse(out.x+lift*.7,out.y+lift,size*.42*k,size*.34*k,t.angle,0,TAU);g.fill()}
 sprite(g,capOf(t),out.x,out.y,size*(1+.22*p),t.angle+(on?Math.sin(p*8)*.12+grab.loose*.1:0));
}
function dive(){phase='dive';diveAge=0;sound('grip');wake();hint('라이트를 켜고 들어갑니다…')}
function enter(){
 phase='canal';diveAge=0;fitSkin();const next=targets.filter(t=>!t.done).reduce((m,t)=>Math.min(m,t.z),1e9);Canal.z=clamp(next-Canal.NEAR-1.1,0,Canal.end);
 cam=home();camTo=null;lamp={x:W/2,y:H/2};rest.angle=null;blocked=0;idleFrom=performance.now();sound('tick',.6);hint('화면을 꾹 누르면 비추면서 들어가요');
 photo('nose').then(im=>{if(phase==='canal')skin.photo(im)}).catch(()=>{});
}
function travel(dt,now){ // move along the canal and place every piece of wax on screen
 if(explore){
  explore.age+=dt;const next=targets.filter(t=>!t.done).reduce((m,t)=>Math.min(m,t.z),1e9),stop=Math.min(next,Canal.end+.6)-Canal.NEAR,room=stop-Canal.z;
  if(explore.age>.18&&room>0){Canal.z+=Math.min(room,dt*1.15*clamp((explore.age-.18)*2.5,0,1)*clamp(room*2.2,.18,1));strain(.1);blocked=0;hint('귓속으로 들어가는 중…')}
  else if(room<=.02){strain(0);blocked+=dt;const t=targets.find(t=>!t.done&&t.z===next);hint(t&&t.found?'찾았어요! 귀지를 누른 채로 당겨보세요':'근처에 귀지가 있어요. 라이트로 비춰보세요')}
 }
 Canal.view(W,H,grab||held?0:dt);
 const aim=grab?{x:grab.t.x,y:grab.t.y}:held?{x:held.t.x,y:held.t.y}:explore?{x:explore.at.x,y:explore.at.y-(explore.at.y>150?84:0)}:{x:W/2+Math.sin(now/1700)*W*.13,y:H*.5+Math.sin(now/1300)*H*.07},k=1-Math.exp(-dt*(explore||grab?11:3));
 lamp.x+=(aim.x-lamp.x)*k;lamp.y+=(aim.y-lamp.y)*k;
 for(const t of targets){
  if(t===held?.t)continue;const q=Canal.project(t.pos);t.near=q.k;if(q.k<.3){t.seen=0;continue}
  if(grab?.t!==t){t.x=q.x;t.y=q.y;t.r=Canal.uniforms().focal*t.size/q.k}
  t.seen=Canal.seen(t.pos);const l=Canal.lit(t.pos,lamp);t.light=grab?.t===t?1:l.light;
  if(!t.done&&!t.found&&t.seen>.6&&l.spot>.55&&q.k<3.6){t.found=true;t.glint=now;sound('found')}
 }
}
function shaded(t,x,y,size,angle){ // the same sprite, darkened by how little lamp light reaches it
 let s=t.dark;if(!s){s=t.dark=Art.make(132,132);const k=s.getContext('2d');k.drawImage(capOf(t),0,0);k.globalCompositeOperation='source-in';k.fillStyle='#1c0705';k.fillRect(0,0,132,132)}
 const f=g.createRadialGradient(x+size*.06,y+size*.1,size*.15,x+size*.06,y+size*.1,size*.62);f.addColorStop(0,'rgba(20,4,2,.55)');f.addColorStop(1,'rgba(20,4,2,0)');g.fillStyle=f;g.beginPath();g.arc(x+size*.06,y+size*.1,size*.62,0,TAU);g.fill();
 const show=t.seen*(.62+.38*clamp(t.light*4,0,1));g.globalAlpha=show;sprite(g,capOf(t),x,y,size,angle);g.globalAlpha=show*clamp(1-t.light,0,.95);sprite(g,s,x,y,size,angle);g.globalAlpha=1;
}
function drawLamp(tip,angle,on){ // the light clipped to the tool, with its beam
 const back=96,x=tip.x-Math.sin(angle)*back,y=tip.y+Math.cos(angle)*back;
 g.save();g.translate(x,y);g.rotate(angle);g.globalCompositeOperation='lighter';
 let f=g.createLinearGradient(0,-14,0,-back-30);f.addColorStop(0,'rgba(255,236,196,'+.26*on+')');f.addColorStop(1,'rgba(255,236,196,0)');g.fillStyle=f;g.beginPath();g.moveTo(-6,-14);g.lineTo(-52,-back-30);g.lineTo(52,-back-30);g.lineTo(6,-14);g.fill();
 g.globalCompositeOperation='source-over';
 f=g.createLinearGradient(-13,0,13,0);[[0,'#15191a'],[.3,'#6c7678'],[.42,'#aeb8b9'],[.6,'#3b4345'],[1,'#0d1011']].forEach(s=>f.addColorStop(...s));
 g.fillStyle=f;g.beginPath();g.roundRect?g.roundRect(-11,-8,22,34,5):g.rect(-11,-8,22,34);g.fill();g.fillStyle='#0b0e0f';g.fillRect(-13,6,26,4);g.fillRect(-13,15,26,4);
 g.fillStyle='#fffdf2';g.beginPath();g.ellipse(0,-8,9,4,0,0,TAU);g.fill();
 g.globalCompositeOperation='lighter';f=g.createRadialGradient(0,-10,1,0,-10,38);f.addColorStop(0,'rgba(255,246,220,'+.95*on+')');f.addColorStop(.25,'rgba(255,232,186,'+.38*on+')');f.addColorStop(1,'rgba(255,220,160,0)');g.fillStyle=f;g.beginPath();g.arc(0,-10,38,0,TAU);g.fill();g.restore();
}
function drawTarget(t){
 if(t.done||grab?.t===t)return;
 if(phase==='canal'){
  if(t.near<.3||t.near>7||t.seen<=0)return;const q=toScreen(t.x,t.y),r=t.r*cam.s;
  if(t.p>.05&&!isStrand(t))drawWax(t);else shaded(t,q.x,q.y,r*(t.canal?2.3:2.55),t.angle);
  const a=(performance.now()-t.glint)/700;if(a<1){g.strokeStyle='rgba(255,244,205,'+(1-a)+')';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,r*(1+a*.9),0,TAU);g.stroke()}
  if(t.p<=.12||!isStrand(t))return;
 }
 if(!isStrand(t))return drawWax(t);
 const q=toScreen(t.x,t.y),r=t.r*cam.s;
 if(t.p>.12){const L=t.p*t.length*(cam.s*t.r/26),pts=[];let a=t.dir+Math.PI,x=q.x+Math.cos(t.dir)*L*.8,y=q.y+Math.sin(t.dir)*L*.8;for(let i=0;i<=8;i++)pts.push({x:mix(x,q.x,i/8)+Math.sin(i/8*Math.PI)*L*.16*Math.sin(a),y:mix(y,q.y,i/8)-Math.sin(i/8*Math.PI)*L*.16*Math.cos(a)});drawStrand(g,t,pts,r,t.p,.4,true);return}
 sprite(g,capOf(t),q.x,q.y,r*(t.canal?1.9:t.type?1.9:1.5),t.angle);
}
const toolName=()=>selected?'tweezers':mode==='ear'?'spoon':'loop';
function drawTool(tip,hand,o,grip,dt){
 let want=Math.atan2(hand.y-tip.y,hand.x-tip.x)-Math.PI/2;if(o.angle===null)o.angle=want;else o.angle+=Math.atan2(Math.sin(want-o.angle),Math.cos(want-o.angle))*(1-Math.exp(-dt*12));
 Art.tool(g,toolName(),tip.x,tip.y,o.angle,toolName()==='tweezers'?1.05:1.3,grip);if(phase==='canal')drawLamp(tip,o.angle,1);
}
function drawGrab(dt){
 const k=grab,t=k.t,tip=tipAt(),root=rootAt(),r=t.r*cam.s,close=clamp(k.age/.16,0,1);
 const tool=()=>drawTool({x:mix(tip.x+18,tip.x,close),y:mix(tip.y+26,tip.y,close)},k.at,k,close,dt),spoon=toolName()==='spoon';
 if(spoon)tool(); // the scoop slides under the wax
 if(!isStrand(t))drawWax(t);
 else{
  if(t.p*t.length>5){drawStrand(g,t,linePoints(),r,t.p,1,true);const f=g.createRadialGradient(root.x,root.y,1,root.x,root.y,r*.95);f.addColorStop(0,'rgba(58,20,12,.62)');f.addColorStop(.6,'rgba(58,20,12,.28)');f.addColorStop(1,'rgba(58,20,12,0)');g.fillStyle=f;g.beginPath();g.arc(root.x,root.y,r,0,TAU);g.fill()}
  sprite(g,capOf(t),tip.x,tip.y,r*(t.canal?1.9:t.type?2:mix(1.75,1.55,Math.min(1,t.p*4))),t.angle);
 }
 if(!spoon)tool();
}
function drawHeld(dt){
 const h=held,t=h.t;h.age+=dt;const x=h.tip.x+(h.at.x-h.from.x),y=h.tip.y+(h.at.y-h.from.y),r=t.r*h.s,spoon=toolName()==='spoon';h.shift={x:x-h.tip.x,y:y-h.tip.y};if(spoon)drawTool({x,y},h.at,h,1,dt);
 if(isStrand(t)){
  const p=h.pts,st=Math.min(dt,.03);p[0].x=x;p[0].y=y;for(let i=1;i<p.length;i++){const q=p[i],vx=(q.x-q.ox)*.955,vy=(q.y-q.oy)*.955;q.ox=q.x;q.oy=q.y;q.x+=vx;q.y+=vy+1150*st*st}
  for(let n=0;n<9;n++)for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],d=Math.hypot(b.x-a.x,b.y-a.y)||1,f=(d-h.seg)/d*(i===1?1:.5);b.x-=(b.x-a.x)*f;b.y-=(b.y-a.y)*f;if(i>1){a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f}
   if(i>1){const o=p[i-2],X=b.x-o.x,Y=b.y-o.y,e=Math.hypot(X,Y)||1,k=(e-h.seg*1.93)/e*.5;if(k<0){b.x-=X*k;b.y-=Y*k}}} // stiff enough not to crumple
 
  drawStrand(g,t,p,r,1,1.6);sprite(g,capOf(t),x,y,r*(t.canal?1.9:t.type?2:1.55),t.angle);
 }else{h.spin+=(-h.swing*90-h.spin*5)*dt;h.swing+=h.spin*dt;sprite(g,capOf(t),x,y,r*2.55*1.22,t.angle+h.swing*.5)}
 if(!spoon)drawTool({x,y},h.at,h,1,dt);if(h.age>1.3)drop();
}
function heal(t,now){return clamp(1-(now-t.doneAt)/6000,0,1)}
function draw(now){
 const dt=Math.min((now-last)/1000||.016,.04);last=now;
 if(camTo){const k=1-Math.exp(-dt*13);cam.x+=(camTo.x-cam.x)*k;cam.y+=(camTo.y-cam.y)*k;cam.s*=Math.pow(camTo.s/cam.s,k);if(Math.abs(cam.s/camTo.s-1)<.002&&Math.hypot(cam.x-camTo.x,cam.y-camTo.y)*cam.s<.4){cam={...camTo};camTo=null}dirty=true;}
 if(phase==='canal')travel(dt,now);
 if(phase==='dive'){diveAge+=dt;const u=clamp(diveAge/1.15,0,1),v=home(),e=u*u*u,s=v.s*Math.pow(16,e),k=1-Math.pow(1-u,3);cam={s,x:mix(v.x,scene.hole[0],k),y:mix(v.y,scene.hole[1],k)};dirty=true;if(u>=1)enter()}
 if(grab)pull(dt);
 let bend={at:{x:0,y:0},pull:{x:0,y:0},reach:60,press:0};
 if(grab){const {t,tent}=grab;bend={at:t,pull:{x:Math.cos(t.dir)*tent,y:Math.sin(t.dir)*tent},reach:Math.max(t.r*2.1,58/cam.s),press:mode==='skin'?clamp(grab.age*5,0,1)*(1-t.p*.6)*.9:.25};dirty=true}
 else if(recoil){recoil.age+=dt;const w=Math.exp(-recoil.age*8)*Math.cos(recoil.age*42);bend={at:recoil,pull:{x:recoil.dx*w,y:recoil.dy*w},reach:Math.max(recoil.reach,50/cam.s),press:0};if(recoil.age>.8)recoil=null;dirty=true}
 if(!dirty&&targets.some(t=>t.done&&now-t.doneAt<6100))dirty=true;
 if(phase==='canal'){
  skin.cave({w:W,h:H,dpr:skinCanvas.width/W,cam,scale:cam.s,lamp,...bend,...Canal.uniforms()});dirty=false;
  // Draw the canal more coarsely if this phone can't keep up.
  slow=clamp(slow+(dt>.03?1:-1),0,45);if(slow>=45&&quality>.5){quality*=.78;slow=0;fitSkin()}
 }
 if(dirty){
  const ear=mode==='ear';skin.draw({w:W,h:H,dpr,cam,scale:cam.s,size:PHOTO,flip:scene.flip,ear,...bend,pores:ear?[]:targets.map(t=>[t.x,t.y,t.canal?0:t.r,t.done?3+heal(t,now):ear?2:t.type])});dirty=false;
 }
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 if(phase==='canal'){Canal.drawHairs(g,lamp,toScreen);for(let i=targets.length;i--;)drawTarget(targets[i])}
 else if(phase==='photo')for(const t of targets)drawTarget(t);
 else if(phase==='outer'){const q=toScreen(...scene.hole),u=now%1500/1500;for(const k of [u,(u+.5)%1]){g.strokeStyle='rgba(255,246,214,'+.95*(1-k)+')';g.lineWidth=2.5;g.beginPath();g.arc(q.x,q.y,15+k*24,0,TAU);g.stroke()}}
 if(phase==='canal'){
  Canal.drawDust(g,toScreen(lamp.x,lamp.y),W*.36,dt,!!explore);
  if(!grab&&!held){const q=toScreen(lamp.x,lamp.y),tip={x:q.x+(explore?0:26),y:q.y+(explore?0:60)};drawTool(tip,explore?{x:explore.at.x+10,y:explore.at.y+30}:{x:W*.72,y:H+150},rest,.35,dt)}
 }
 if(grab)drawGrab(dt);if(held)drawHeld(dt);
 const veil=phase==='dive'?clamp((diveAge-.6)/.5,0,1):phase==='canal'?1-clamp((diveAge+=dt)/.7,0,1):0;if(veil>0){g.fillStyle='rgba(8,3,2,'+veil+')';g.fillRect(0,0,W,H)}
 if(doneAt&&now>=doneAt&&!grab&&!held){doneAt=0;$('#result').textContent=(mode==='ear'?'고막 앞까지 귀지 ':'')+total+'개를 깨끗하게 뽑았어요.'+(best?' 가장 큰 건 '+best.toFixed(1)+'mm였어요.':'');$('#modal').hidden=false}
 requestAnimationFrame(draw);
}
document.querySelectorAll('[data-mode]').forEach(v=>v.onclick=()=>{mode=v.dataset.mode;try{history.replaceState(null,'','?mode='+mode)}catch{}resume()});
$('#sound').onclick=()=>{muted=!muted;$('#sound').textContent=muted?'×':'♪';$('#sound').setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');if(muted)strain(0);else sound('grip')};
// First tap restarts this stage; tapping again before removing anything goes back to stage 1.
$('#restart').onclick=()=>{const again=level>1&&!targets.some(t=>t.done);reset(again?1:level);saveStage();if(level>1)hint('한 번 더 누르면 1단계부터 시작해요')};
$('#next').onclick=()=>{reset(level+1);saveStage()};
if(isPlaying){resize();resume();requestAnimationFrame(draw)}

