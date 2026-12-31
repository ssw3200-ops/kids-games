'use strict';
const $=s=>document.querySelector(s),{clamp,rng}=Art,mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const stage=$('.stage'),c=$('#scene'),g=c.getContext('2d'),skinCanvas=$('#skin'),skin=Art.skin(skinCanvas);
const configs={skin:{title:'피지 뽑기',tools:[['◎','압출 링','누르고 밀어서 압출'],['⟋⟍','정밀 핀셋','블랙헤드']]},ear:{title:'귀지 뽑기',tools:[['◜','스푼','부드러운 귀지'],['⟋⟍','정밀 핀셋','단단한 귀지']]},beard:{title:'수염 제모',tools:[['▰','왁스 스트립','붙이고 떼기'],['⟋⟍','핀셋','한 가닥']]}};
// Scenes use photo pixels. view: the part that must fit on screen; zones: ellipses [x,y,rx,ry] where targets may sit.
const PHOTO=[1277,1591],CANAL=[541,797];
const scenes={
 skin:[
  // Nose, cheek, chin and forehead always rotate; alternate focus on the next circuit.
  {name:'NOSE · TIP',region:'코끝 · 코팩 가능',src:'nose-front',view:[190,240,900,1120],zones:[[640,930,170,125],[640,610,95,245],[410,880,105,145],[870,880,105,145]],toonZones:[[610,810,125,65],[610,620,55,130],[520,730,60,70],[710,730,60,70]]},
  {name:'CHEEK · LEFT',region:'왼쪽 볼',src:'nose',view:[480,160,760,1300],zones:[[830,600,285,260],[950,1090,245,280],[650,1020,120,210]],toonZones:[[900,720,150,190],[970,1040,150,225],[780,1060,110,150]]},
  {name:'CHIN · CENTER',region:'턱 중앙',src:'chin',view:[80,180,1110,1050],zones:[[640,750,310,285],[380,500,200,185],[880,500,220,190]],toonZones:[[640,755,300,275],[370,600,220,180],[890,600,220,180]]},
  {name:'FOREHEAD · CENTER',region:'이마 중앙',src:'forehead',view:[70,180,1137,1280],zones:[[640,810,320,440],[300,450,180,210],[970,1000,180,290]],toonZones:[[640,740,250,270],[310,660,135,180],[970,820,140,210]]},
  {name:'NOSE · BRIDGE',region:'콧등 · 코팩 가능',src:'nose-front',view:[190,180,900,1180],zones:[[640,700,135,175],[640,960,165,100],[440,810,100,190],[850,810,100,190]],toonZones:[[610,680,75,125],[610,805,125,60],[515,720,55,85],[705,720,55,85]]},
  {name:'CHEEK · RIGHT',region:'오른쪽 볼',src:'nose',flip:true,view:[37,160,760,1300],zones:[[447,640,280,260],[325,1090,245,270],[635,1020,110,220]],toonZones:[[377,720,150,190],[307,1040,150,225],[497,1060,110,150]]},
  {name:'CHIN · JAW',region:'턱선',src:'chin',view:[90,220,1100,1000],zones:[[370,820,200,210],[850,800,205,220],[640,960,200,145]],toonZones:[[365,840,175,215],[910,830,175,215],[640,1000,200,140]]},
  {name:'FOREHEAD · SIDES',region:'이마 양옆',src:'forehead',view:[70,180,1137,1280],zones:[[310,680,205,390],[965,820,220,400],[640,400,175,145]],toonZones:[[310,720,155,230],[965,790,155,235],[640,570,140,110]]}],
 beard:[
  {name:'가벼운 턱수염',src:'beard-sparse',size:[1277,1277],view:[90,320,1097,780],density:.66,zones:[[640,858,260,100],[375,435,120,58],[900,435,118,58]]},
  {name:'볼·턱수염',src:'beard-cheek',size:[1277,1277],view:[55,200,1170,950],density:1,zones:[[355,603,240,190],[850,845,235,105],[925,405,125,55]]},
  {name:'풍성한 수염',src:'beard-dense',size:[1277,1277],view:[50,230,1177,910],density:1.42,zones:[[355,635,95,205],[918,635,85,205],[630,865,275,145],[640,347,180,65]]},
  {name:'가는 볼수염',src:'beard-mature',size:[1277,1277],view:[45,200,1187,950],density:.85,zones:[[422,615,148,165],[825,850,135,100],[940,435,78,65]]}
 ],
 ear:[
  {name:'LEFT EAR',src:'ear',view:[130,30,1060,1500],hole:CANAL},
  {name:'RIGHT EAR',src:'ear',flip:true,view:[87,30,1060,1500],hole:[PHOTO[0]-CANAL[0],CANAL[1]]}]
};
const params=new URLSearchParams(location.search),requestedMode=params.get('mode'),isPlaying=['skin','ear','beard'].includes(requestedMode);
const activity=isPlaying&&['customer','relax','trial'].includes(params.get('activity'))?params.get('activity'):'campaign',sandbox=activity==='relax'||activity==='trial',ordinary=activity==='campaign',trialId=params.get('gear')||'',requestedLevel=clamp(Math.floor(Number(params.get('level'))||1),1,20);
const sessionDay=dateKey(new Date());let combo=0,roundInitial=[],comparisonReady=false,comparisonPhoto=null;
$('#menu').hidden=isPlaying;$('#gameView').hidden=!isPlaying;
const SETTINGS_KEY='seailab.cleanAsmr.test.settings.v1';
let preferences={sound:true,vibration:true,visual:'real',volume:70,vibrationStrength:70,autoZoom:false,leftHand:false,easy:false,brightness:100,theme:'forest',soundStyle:'natural'};
try{const v=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'null');if(v){preferences={sound:v.sound!==false,vibration:v.vibration!==false,visual:v.visual==='toon'?'toon':'real',volume:Number.isFinite(v.volume)?clamp(v.volume,0,100):70,vibrationStrength:Number.isFinite(v.vibrationStrength)?clamp(v.vibrationStrength,0,100):70,autoZoom:v.autoZoom===true,leftHand:v.leftHand===true,easy:v.easy===true,brightness:Number.isFinite(v.brightness)?clamp(v.brightness,75,125):100,theme:['forest','ocean','rose'].includes(v.theme)?v.theme:'forest',soundStyle:v.soundStyle==='soft'?'soft':'natural'}}}catch{}
let mode=isPlaying?requestedMode:'skin',level=1,scene=scenes.skin[0],targets=[],total=0,selected=0,muted=!preferences.sound,lastHint='',doneAt=0,best=0;
const toon=()=>preferences.visual==='toon';
const characterKey=s=>s.src.startsWith('beard-')?s.src:s.name;
// Stable stage profiles: the same customer and pattern survive a reload or art-style change.
const patternSets={
 skin:[['균형 분포','scatter'],['모공 밀집','cluster'],['넓은 범위','spread'],['두 구역 집중','double'],['대형 피지 혼합','mixed'],['모공 라인','arc'],['잔피지 밀집','fine']],
 ear:[['고른 귀지','scatter'],['건성 조각','flake'],['습성 귀지','soft'],['한쪽 벽 집중','cluster'],['돌돌 말린 귀지','roll'],['크고 작은 혼합','mixed'],['깊은 구역 집중','deep']],
 beard:[['짧은 수염','fine'],['볼·턱 밀집','cluster'],['긴 수염 혼합','mixed'],['부분 군집','double'],['뻣뻣한 수염','coarse'],['수염 라인','arc'],['가는 털 분포','spread']]
};
let roundPattern=patternSets.skin[0],customer=null,legacyRound=false,arrivalUntil=0;
function getRoundPattern(m,l){const a=patternSets[m];return a[(l-1+Math.floor((l-1)/a.length)*2)%a.length]}
function profileText(v){if(!v)return '';return [Number.isFinite(v.age)?v.age+'세':v.age,v.gender,v.build].filter(Boolean).join(' · ')}
function avatarPosition(v){return (v.avatar%4)*100/3+'% '+Math.floor(v.avatar/4)*100+'%'}
function hideArrival(){const a=$('#arrivalCard');if(a)a.hidden=true;arrivalUntil=0}
function updateCustomerLabels(){const a=$('#customerProfile'),b=$('#roundPattern');if(a){a.hidden=!customer;a.textContent=profileText(customer);a.title=profileText(customer)}if(b){b.hidden=legacyRound;b.textContent=roundPattern[0];b.title=roundPattern[0]}const arrival=$('#arrivalCard');if(arrival){arrival.hidden=!customer;arrivalUntil=customer?performance.now()+2400:0;if(customer){$('#arrivalAvatar').style.backgroundPosition=avatarPosition(customer);$('#arrivalName').textContent=customer.name+' 고객님';$('#arrivalDetails').textContent=profileText(customer)}}}
function patternPoint(z,rand,kind,index,tries){
 const [cx,cy,rx,ry]=z;let a=rand()*TAU,d=Math.sqrt(rand());
 // Relax constraints as crowded zones fill; never spill over the scene's valid ellipse.
 if(tries<2200){if(kind==='cluster'||kind==='fine')d*=.60+rand()*.17;
 else if(kind==='double'){a=(index%2?Math.PI:0)+Math.PI*(rand()-.5)*.9;d=.25+rand()*.55}
 else if(kind==='arc'){a=(index%2?Math.PI:0)+Math.PI*(rand()-.5)*.48;d=.50+rand()*.47}
 else if(kind==='spread')d=.48+rand()*.49;}
 return [cx+Math.cos(a)*d*rx,cy+Math.sin(a)*d*ry];
}
function savePreferences(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(preferences))}catch{}}
document.documentElement.classList.toggle('toon-mode',toon());
let W=360,H=480,dpr=1,cam={x:0,y:0,s:.3},camTo=null,dirty=true,last=0,idleFrom=0;
// photo: pulling on the skin photo; outer: looking at the ear; dive: going in; canal: inside with the lamp
let phase='photo',explore=null,lamp={x:0,y:0},rest={angle:null},diveAge=0,blocked=0,quality=1,slow=0;
let grab=null,held=null,recoil=null,rupture=null,rollAnim=null,hairGrab=null,comicPop=null,cleanFlash=null,roundAward=0,roundMissionAward=0,tutorialActive=false;
let earCursor=null,earPointer=null;
let viewLocked=false,viewDrag=null,sugarPatch=null,sugarGesture=null,packPatch=null,carePhase=false,careFlash=null;
const photoTouches=new Map();let pinch=null,pinchLatch=false,pendingPhoto=null,sugarBeforeTouch=null;
const photos={};
function photo(src){return photos[src]??=new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=e=>{delete photos[src];no(e)};im.src='art/'+src+'.webp?v=20261230-15'})}

// ---- layout and camera ----
const photoSize=()=>scene.size||PHOTO;
function boundedCamera(v){
 if(phase==='canal')return v;
 const [pw,ph]=photoSize(),hx=W/(2*v.s),hy=H/(2*v.s);
 return {s:v.s,x:hx*2>=pw?pw/2:clamp(v.x,hx,pw-hx),y:hy*2>=ph?ph/2:clamp(v.y,hy,ph-hy)};
}
function home(){
 if(phase==='canal')return{x:W/2,y:H/2,s:1};
 const [x,y,w,h]=scene.view,[pw,ph]=photoSize(),active=targets.filter(t=>mode==='skin'?(!t.done||!t.cared):!t.done);
 const margin=mode==='beard'?14:24;let left=x,right=x+w,top=y,bottom=y+h;
 if(phase==='photo'&&active.length){left=Math.min(...active.map(t=>t.x-t.r*2));right=Math.max(...active.map(t=>t.x+t.r*2));top=Math.min(...active.map(t=>t.y-t.r*2));bottom=Math.max(...active.map(t=>t.y+t.r*2));}
 const fit=Math.min((W-margin*2)/Math.max(1,right-left),(H-margin*2)/Math.max(1,bottom-top));
 const scale=Math.max(.05,Math.min(Math.max(W/pw,H/ph),fit));
 return boundedCamera({s:scale,x:clamp((left+right)/2,0,pw),y:clamp((top+bottom)/2,0,ph)});
}
const toScreen=(x,y)=>({x:(x-cam.x)*cam.s+W/2,y:(y-cam.y)*cam.s+H/2});
const photoNav=()=>phase==='photo'&&(mode==='skin'||mode==='beard');
function syncView(){ $('#toonLegend').hidden=!(photoNav()&&toon());$('#toonLegend').textContent=mode==='beard'?'○ 표시된 수염':'● 블랙헤드 · ◉ 피지'; }
function returnCamera(){if(!photoNav()||!viewLocked)camTo=home()}
function returnWhole(){if(photoNav()){viewLocked=false;camTo=home()}}
function beginViewDrag(e,p){camTo=null;viewLocked=true;viewDrag={id:e.pointerId,p,cam:{...cam}};try{c.setPointerCapture(e.pointerId)}catch{}}
function resetPhotoInput(){photoTouches.clear();pinch=pendingPhoto=sugarBeforeTouch=null;pinchLatch=false;viewDrag=null}
function photoTouchAllowed(){return photoNav()&&$('#skinPicker').hidden&&$('#modal').hidden&&$('#shopView').hidden&&$('#missionView').hidden&&$('#settingsView').hidden}
function touchPair(){return [...photoTouches.values()].slice(0,2)}
function startPinch(){
 const pair=touchPair();if(pair.length<2)return;
 pendingPhoto=null;if(grab&&!grab.t.done){grab.t.p=grab.startP??grab.t.p;grab=null;saveStage()}if(sugarGesture){sugarPatch=sugarBeforeTouch;sugarGesture=null}if(held)drop();viewDrag=null;recoil=null;strain(0);camTo=null;
 const [a,b]=pair,m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};pinch={distance:Math.max(12,Math.hypot(a.x-b.x,a.y-b.y)),scale:cam.s,anchor:worldPoint(m)};pinchLatch=true;viewLocked=true;dirty=true;
}
function updatePinch(){
 const pair=touchPair();if(!pinch||pair.length<2)return;
 const [a,b]=pair,m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},base=home(),scale=clamp(pinch.scale*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,base.s,Math.max(base.s*5,2.2));
 cam=scale<=base.s*1.001?base:boundedCamera({s:scale,x:pinch.anchor.x-(m.x-W/2)/scale,y:pinch.anchor.y-(m.y-H/2)/scale});viewLocked=scale>base.s*1.001;dirty=true;
}
function commitPhotoTouch(){if(!pendingPhoto||pinchLatch)return;const p=pendingPhoto;pendingPhoto=null;if(photoTouches.has(p.event.pointerId)&&photoTouchAllowed())start(p.event)}
function pointerDown(e){
 hideArrival();
 if(e.pointerType!=='touch'||!photoNav()){start(e);return}if(!photoTouchAllowed())return;e.preventDefault();const p=point(e);photoTouches.set(e.pointerId,p);try{c.setPointerCapture(e.pointerId)}catch{}
 if(photoTouches.size>=2){if(!pinch)startPinch();return}
 if(pinchLatch)return;
 sugarBeforeTouch=sugarPatch?{...sugarPatch,strokes:sugarPatch.strokes.map(st=>st.map(q=>({...q})))}:null;
 pendingPhoto={event:e,point:p,at:performance.now()};
}
function pointerMove(e){
 if(e.pointerType==='touch'&&photoNav()&&photoTouches.has(e.pointerId)){const p=point(e);photoTouches.set(e.pointerId,p);if(pinch){updatePinch();return}if(pinchLatch)return;if(pendingPhoto){if(Math.hypot(p.x-pendingPhoto.point.x,p.y-pendingPhoto.point.y)<8)return;commitPhotoTouch()}}
 move(e)
}
function pointerEnd(e){
 if(e.pointerType==='touch'&&photoNav()&&photoTouches.has(e.pointerId)){
  if(pendingPhoto?.event.pointerId===e.pointerId&&!pinchLatch){if(e.type==='pointerup')commitPhotoTouch();else pendingPhoto=null}
  photoTouches.delete(e.pointerId);
  if(pinchLatch){pinch=null;if(photoTouches.size>=2)startPinch();else if(!photoTouches.size){pinchLatch=false;sugarBeforeTouch=null;hint(gameInstruction())}return}
  sugarBeforeTouch=null;letGo(e);return
 }
 if(e.pointerType==='touch'&&photoNav())return;letGo(e)
}
function cancelInput(){resetPhotoInput();letGo()}
function fitSkin(){const k=phase==='canal'?Math.min(dpr,1.3)*quality:dpr;skinCanvas.width=Math.round(W*k);skinCanvas.height=Math.round(H*k);dirty=true}
function resize(){
 const r=stage.getBoundingClientRect();if(r.width<10||r.height<10)return;
 const nw=stage.clientWidth,nh=stage.clientHeight,ndpr=Math.min(window.devicePixelRatio||1,2.5);
 if(nw===W&&nh===H&&ndpr===dpr&&c.width===Math.round(nw*ndpr))return;
 if(grab){saveStage();grab=null;strain(0)}if(held)drop();
 explore=recoil=rupture=rollAnim=hairGrab=earCursor=earPointer=null;
 W=nw;H=nh;dpr=ndpr;c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);fitSkin();
 cam=viewLocked&&photoNav()?boundedCamera(cam):home();camTo=null;resetPhotoInput();packPatch=null;if(sugarGesture){sugarGesture=null;if(sugarPatch)sugarPatch.ready=true}dirty=true;
}
new ResizeObserver(resize).observe(stage);

// ---- progress ----
const saveKey=()=>'seailab.cleanAsmr.test.'+mode;
const TX_KEY='seailab.cleanAsmr.test.pending.v1';let rewardTransaction=false;
function recoverTransaction(){try{const tx=JSON.parse(localStorage.getItem(TX_KEY)||'null');if(tx&&tx.stage&&tx.wallet&&['skin','ear','beard'].includes(tx.mode)){localStorage.setItem('seailab.cleanAsmr.test.'+tx.mode,JSON.stringify(tx.stage));localStorage.setItem('seailab.cleanAsmr.test.wallet.v1',JSON.stringify(tx.wallet));localStorage.removeItem(TX_KEY)}}catch{}}
recoverTransaction();
function stageData(){const done=targets.flatMap((t,i)=>t.done?[i]:[]),cared=targets.flatMap((t,i)=>t.cared?[i]:[]),partial=targets.flatMap((t,i)=>!t.done&&(t.p>0||t.broken)?[[i,t.p,t.length,t.broken||0,t.rolls||0]]:[]),finished=done.length===total&&(mode!=='skin'||cared.length===total);
 const records=mode==='ear'?null:targets.map(t=>({seed:t.seed,type:t.type,form:t.form,length:t.length,angle:t.angle,r:t.r,rare:!!t.rare,x:t.x,y:t.y,layouts:{...t.layouts,[preferences.visual]:[t.x,t.y]},careP:t.careP||0}));
 return finished?{level:level+1,done:[],schema:3}:{schema:3,layoutVersion:legacyRound?1:2,visual:preferences.visual,level,count:total,done,cared,partial,records,best,hairs:mode==='ear'?Canal.removedHairs:[]}}
function saveStage(){if(!isPlaying||!total)return;if(sandbox){rewardTransaction=false;return}if(activity==='customer'){if(localDay()!==sessionDay){rewardTransaction=false;return}try{const entry=customerEntry();entry.stage=stageData();localStorage.setItem(WALLET_KEY,JSON.stringify(wallet))}catch{}finally{rewardTransaction=false}return}try{const data=stageData();if(rewardTransaction){localStorage.setItem(TX_KEY,JSON.stringify({mode,stage:data,wallet}));localStorage.setItem(saveKey(),JSON.stringify(data));localStorage.setItem(WALLET_KEY,JSON.stringify(wallet));localStorage.removeItem(TX_KEY)}else localStorage.setItem(saveKey(),JSON.stringify(data));}catch{}finally{rewardTransaction=false}}
function restoreRecords(saved){if(mode==='ear'||!Array.isArray(saved.records)||saved.records.length!==total)return;const available=targets.slice(),next=[];
 for(const r of saved.records){if(!r||!Number.isFinite(r.seed)||!Number.isFinite(r.length)||!Number.isFinite(r.r)||![0,1].includes(r.type))return;let i=available.findIndex(t=>t.type===r.type);if(i<0)i=0;const t=available.splice(i,1)[0],layout=r.layouts?.[preferences.visual]||(saved.visual===preferences.visual?[r.x,r.y]:null);
  const pos=layout?.length===2&&layout.every(Number.isFinite)?layout:[t.x,t.y];next.push({...t,x:pos[0],y:pos[1],layouts:{...r.layouts,[preferences.visual]:pos},seed:r.seed,type:r.type,form:typeof r.form==='string'?r.form:t.form,length:clamp(r.length,12,260),angle:Number.isFinite(r.angle)?r.angle:t.angle,r:clamp(r.r,1,55),rare:!!r.rare,careP:clamp(Number(r.careP)||0,0,1)})}
 targets=next;
}
function resume(){
 let saved=null;try{saved=ordinary?JSON.parse(localStorage.getItem(saveKey())||'null'):activity==='customer'?customerEntry().stage:null}catch{}
 const ok=Number.isSafeInteger(saved?.level)&&saved.level>0;const keepOld=ok&&(saved.layoutVersion===1||(saved.schema!==3&&(saved.records?.length||saved.done?.length||saved.partial?.length||saved.hairs?.length)));reset(ok&&ordinary?saved.level:activity==='customer'?customerLevel(mode):sandbox?requestedLevel:1,ok&&mode==='beard'&&(saved.done?.length||saved.partial?.length||saved.records?.length)?(Number.isSafeInteger(saved.count)?saved.count:Math.min(8+saved.level*2,24)):null,!!keepOld);
 if(activity==='customer'&&customerEntry().paid){targets.forEach(t=>{t.done=t.cared=true;t.p=t.careP=1});cam=home();dirty=true;update();return}
 if(ok&&Array.isArray(saved.done)&&(saved.done.length<total||mode==='skin')){restoreRecords(saved);roundInitial=targets.map(t=>({...t}));saved.done.forEach(i=>{const t=targets[i];if(t&&!t.done){t.done=true;t.p=1;t.doneAt=-1e9}});if(mode==='skin'&&Array.isArray(saved.cared))saved.cared.forEach(i=>{const t=targets[i];if(t?.done){t.cared=true;t.careP=1}});if(Array.isArray(saved.partial))saved.partial.forEach(a=>{const t=targets[a[0]];if(t&&!t.done&&Number.isFinite(a[1])&&Number.isFinite(a[2])){t.p=clamp(a[1],0,.99);t.length=clamp(a[2],12,260);t.broken=clamp(Number(a[3])||0,0,999);t.rolls=clamp(Number(a[4])||0,0,1)}});if(mode==='ear')Canal.restoreHairs(saved.hairs);best=Math.max(0,Number(saved.best)||0);cam=home();dirty=true;update();syncTutorial()}
 if(isPlaying&&total)saveStage();
}
// Lengths are visual simulation pixels, not clinical measurements.
function growth(stage){return clamp((Math.max(1,stage)-1)/15,0,1)}
function stageLength(base,mode,type,stage,seed){const v=growth(stage),scale=mode==='skin'?type?mix(.36,1,v):mix(.29,1,v):mode==='ear'?mix(.48,1,v):mix(.28,.92,v);return Math.round(clamp(base*scale*(1+.09*v*(seed%4))*(1+.14*clamp((stage-15)/15,0,1)),12,235))}
function reset(newLevel=1,countOverride=null,keepOld=false){
 level=newLevel;legacyRound=keepOld;roundPattern=getRoundPattern(mode,level);customer=legacyRound?null:Art.customerProfile?.(mode,level)||null;combo=0;comparisonReady=false;comparisonPhoto=null;roundInitial=[];earCursor=earPointer=null;viewLocked=false;resetPhotoInput();viewDrag=sugarPatch=sugarGesture=packPatch=careFlash=null;carePhase=false;grab=held=recoil=explore=rupture=rollAnim=hairGrab=comicPop=cleanFlash=null;roundAward=roundMissionAward=0;c.removeEventListener('pointermove',follow);doneAt=0;best=0;selected=mode==='beard'?1:0;idleFrom=performance.now();
 const ear=mode==='ear',rand=rng(8903+level*953+(ear?420:0)),pattern=legacyRound?'legacy':roundPattern[1];
 scene=scenes[mode][(level-1)%scenes[mode].length];const n=activity==='trial'?6:mode==='beard'?clamp(countOverride??Math.round(Math.min(8+level*2,24)*scene.density),5,34):Math.min(8+level*2,24);targets=[];phase=ear?'outer':'photo';fitSkin();
 const unit=scene.view[2]/360,zones=(mode==='skin'&&toon()&&scene.toonZones)||scene.zones||[],area=zones.map(z=>z[2]*z[3]),sum=area.reduce((a,b)=>a+b,0),noseRound=mode==='skin'&&scene.name.startsWith('NOSE'),blackQuota=noseRound?Math.max(5,Math.round(n*.58)):0;
 const add=(x,y,r,type,extra)=>targets.push({x,y,r,type,seed:Math.floor(rand()*1e8),angle:rand()*TAU,length:0,p:0,dir:Math.PI/2,done:false,doneAt:0,cared:false,careP:0,...extra});
 if(ear)Canal.build(rand,level,n,pattern).forEach((q,i)=>{const long=i===n-1||i%6===4,hard=long||rand()>(pattern==='soft'?.82:pattern==='flake'?.20:.53);add(0,0,1,hard?1:0,long?{...q,canal:true,length:120+rand()*55}:{...q,length:62+rand()*34})});
 for(let tries=0;targets.length<n&&tries<6000;tries++){
  let k=0,pick=rand()*sum;while(pick>area[k]&&k<area.length-1)pick-=area[k++];if(noseRound)k=targets.length<blackQuota?0:1+Math.floor(rand()*(zones.length-1));
  if(!noseRound&&zones.length>1&&pattern!=='legacy'&&tries<2000){if(pattern==='cluster'||pattern==='fine')k=(level+Math.floor(targets.length/Math.max(1,n*.72)))%zones.length;else if(pattern==='double')k=(level+targets.length%2)%zones.length;else if(pattern==='spread')k=targets.length%zones.length;}
  const z=zones[k],[x,y]=patternPoint(z,rand,pattern,targets.length,tries);
  const type=mode==='beard'?1:noseRound?Number(targets.length<blackQuota):rand()<(pattern==='fine'?.83:pattern==='mixed'?.43:.64)?0:1,r=(mode==='beard'?3+rand()*2:type?3.8+rand()*2.8:5+rand()*3.6)*unit*(pattern==='fine'?.82:pattern==='mixed'&&targets.length%4===0?1.29:1),gap=(mode==='beard'?8:noseRound?5:15)*unit;
  if(mode==='skin'&&toon()){const [pw,ph]=photoSize();if(!Art.toonSafeSpot(characterKey(scene),scene.flip?pw-x:x,y,pw,ph,Math.max(15,r+12)))continue}if(targets.some(t=>Math.hypot(t.x-x,t.y-y)<t.r+r+(tries>4000?0:gap)))continue;
  add(x,y,r,type,{length:mode==='beard'?65+rand()*52:type?70+rand()*55:105+rand()*85});
 }
 // Keep interactive spots away from the illustrated eye, nostril and lip shapes.
 if(toon()&&mode==='beard'){const [pw,ph]=photoSize();const safe=(t,x,y)=>Art.toonSafeSpot(characterKey(scene),scene.flip?pw-x:x,y,pw,ph,Math.max(15,t.r+12));
  const placed=[];for(const t of targets){const valid=(x,y)=>safe(t,x,y)&&placed.every(v=>Math.hypot(v.x-x,v.y-y)>v.r+t.r+8);
   if(!valid(t.x,t.y)){const x=t.x,y=t.y;let found=false;for(let d=18;d<=360&&!found;d+=18)for(let i=0;i<24;i++){const a=i*TAU/24,xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d;if(valid(xx,yy)){t.x=xx;t.y=yy;found=true;break}}}
   placed.push(t);
  }
 }
 for(const t of targets){t.length=stageLength(t.length,mode,t.type,level,t.seed);t.broken=0;t.rolls=0;t.form=mode==='ear'?(t.type?t.seed%3===0?'flake':'chunk':'soft'):mode==='skin'?(t.type?(t.seed%3===0?'tapered':t.seed%3===1?'plug':'rounded'):t.seed%4===0?'curl':t.seed%4===1?'thick':'filament'):(t.seed%3===0?'curly':t.seed%3===1?'coarse':'fine');}if(!legacyRound)for(const [i,t] of targets.entries()){
  if(pattern==='mixed'&&i%4===0)t.length=Math.min(235,Math.round(t.length*1.37));
  if(pattern==='fine'){t.length=Math.max(12,Math.round(t.length*.78));if(mode==='beard')t.form='fine'}
  if(mode==='beard'&&pattern==='coarse'){t.form='coarse';t.length=Math.min(235,Math.round(t.length*1.16))}
  if(mode==='ear'&&pattern==='flake'&&t.type)t.form='flake';
  if(mode==='ear'&&pattern==='roll'&&!t.type)t.form='soft';
 }if(ear)Canal.setLight(lightTier());
 if(level%5===0&&targets.length){const rare=targets[targets.length-1];rare.rare=true;rare.length=Math.min(235,Math.round(rare.length*1.55+12));}
 if(ordinary&&level%10===0){for(const t of targets.slice(-Math.min(level%20===0?5:3,targets.length))){t.rare=true;t.length=Math.min(235,Math.round(t.length*1.35+22));t.form=mode==='skin'?(t.type?'plug':'thick'):mode==='ear'?'chunk':'coarse';if(mode==='ear'){t.type=1}}}
 roundInitial=targets.map(t=>({...t}));
 total=targets.length;
 $('#specialStage').hidden=level%5!==0||!ordinary;$('#specialStage').textContent=level%20===0?'★ 마스터 도전':level%10===0?'★ 대형 연속 도전':'★ 스페셜';$('#skinRegion').hidden=mode!=='skin';$('#skinRegion').textContent=mode==='skin'?scene.region:'';
 updateCustomerLabels();$('#title').textContent=configs[mode].title;$('#level').textContent=String(level).padStart(2,'0');const difficultyLabel=level>=16?'전문가':level>=9?'고급':level>=4?'보통':'입문';$('#level').setAttribute('title',difficultyLabel);$('#difficulty').textContent=difficultyLabel;if(skinCanvas.style)skinCanvas.style.filter='none';$('#modal').hidden=true;$('#careCount').hidden=true;document.title=configs[mode].title+' · 세아이랩';
 document.querySelectorAll('[data-mode]').forEach(v=>v.classList.toggle('active',v.dataset.mode===mode));
 
 if(activity==='trial'&&trialId){const item=GEAR.find(v=>v.id===trialId&&v.mode===mode);if(item){if(gearSlot(item)!==undefined){wallet.loadout[mode]=[0,1].map(g=>groupsFor(item).includes(g)?item.id:null);wallet.activeGroup[mode]=groupsFor(item)[0]}else wallet.owned.push(item.id)}}renderTools();walletSave();
 cam=home();camTo=null;dirty=true;syncView();update();syncTutorial();hint(ear?'귓구멍을 눌러 안으로 들어가세요':gameInstruction());
 const want=scene,wantedLevel=level,wantedCustomer=customer,current=()=>scene===want&&level===wantedLevel&&customer===wantedCustomer&&phase!=='canal';if(toon()){comparisonPhoto=Art.toonCharacter(characterKey(scene),customer);skin.photo(comparisonPhoto);dirty=true;}else photo(scene.src).then(im=>{if(current()){comparisonPhoto=customer&&Art.customerPhoto?Art.customerPhoto(im,characterKey(scene),customer):im;skin.photo(comparisonPhoto);dirty=true}}).catch(()=>{if(current())hint('그림을 불러오지 못했어요. 새로고침해 주세요')});
}
function hint(s){if(lastHint!==s){$('#hint').textContent=s;lastHint=s}}
function update(){const count=targets.filter(t=>t.done).length;$('#counter').textContent=count+' / '+total;$('#progress').style.width=(total?count/total*100:0)+'%';if(mode==='skin')syncCare();if(count===total&&total){if(ordinary)grantRound();if(mode==='skin'&&targets.some(t=>!t.cared)){carePhase=true;doneAt=0;syncCare();if(!held)hint('진정 크림으로 자동 케어 중…')}else{carePhase=false;syncCare();if(activity==='customer')grantRound();if(ordinary){const rec=recordFor();if(mode==='skin')rec.care=Math.max(Number(rec.care)||0,Math.round(targets.filter(t=>t.cared).length/total*100))}doneAt=performance.now()+1500}}}
function syncCare(){const done=mode==='skin'?targets.filter(t=>t.done).length:0,cared=mode==='skin'?targets.filter(t=>t.cared).length:0;$('#careCount').hidden=!done;$('#careCount').textContent='자동 케어 '+cared+'/'+done}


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
function strain(x){if(!rub||!audio)return;const t=audio.currentTime;rub.v.gain.setTargetAtTime(muted?0:x*.5*preferences.volume/100,t,.04);rub.f.frequency.setTargetAtTime(380+x*1500,t,.05)}
function sound(kind,power=1){if(preferences.soundStyle==='soft')power*=.63;
 const a=wake();if(!a||preferences.volume===0)return;const t=a.currentTime,gain=preferences.volume/100;
 const burst=(len,freq,vol,type='lowpass',at=0)=>{const n=Math.floor(a.sampleRate*len),bu=a.createBuffer(1,n,a.sampleRate),d=bu.getChannelData(0);let o=0;for(let i=0;i<n;i++){o=.5*o+.5*(Math.random()*2-1);d[i]=o*Math.exp(-i/(n*.2))}const s=a.createBufferSource(),f=a.createBiquadFilter(),v=a.createGain();s.buffer=bu;f.type=type;f.frequency.value=freq;v.gain.value=vol*gain;s.connect(f).connect(v).connect(a.destination);s.start(t+at)};
 const tone=(from,to,len,vol,at=0)=>{const o=a.createOscillator(),v=a.createGain();o.frequency.setValueAtTime(from,t+at);o.frequency.exponentialRampToValueAtTime(to,t+at+len*.7);v.gain.setValueAtTime(.0001,t+at);v.gain.exponentialRampToValueAtTime(Math.max(.0001,vol*gain),t+at+.006);v.gain.exponentialRampToValueAtTime(.0001,t+at+len);o.connect(v).connect(a.destination);o.start(t+at);o.stop(t+at+len+.02)};
 if(kind==='grip'){burst(.05,2600,.3,'bandpass');tone(2400,1700,.05,.03)}
 if(kind==='tick'){burst(.045,900+Math.random()*900,.5*power,'bandpass');tone(190+Math.random()*60,110,.05,.1*power)}
 if(kind==='pop'){tone(150,560,.085,.4);tone(330,80,.16,.22,.07);burst(.16,1500,.7);burst(.09,3200,.25,'bandpass',.05)}
 if(kind==='slip'){burst(.07,2200,.35,'bandpass');tone(500,200,.09,.08)}
 if(kind==='crack'){burst(.13,1200,.52,'bandpass');burst(.08,3500,.25,'bandpass',.06);tone(210,100,.08,.08)}
 if(kind==='roll'){burst(.07,650,.3);tone(115,70,.07,.07)}
 if(kind==='waxpop'){burst(.21,1000,.55);burst(.07,2800,.22,'bandpass',.03);tone(140,60,.12,.15)}
 if(kind==='snap'){burst(.09,3400,.6,'bandpass');tone(270,65,.07,.22)}
 if(kind==='found'){tone(880,1320,.16,.05);tone(1320,1760,.22,.035,.08)}
 if(kind==='drop')burst(.05,500,.35);
 if(kind==='suction'){burst(.22,780,.38,'bandpass');tone(125,270,.15,.12);burst(.11,1300,.32,'bandpass',.09)}
 if(kind==='gel'){burst(.20,620,.36);tone(180,80,.16,.10);burst(.06,2400,.18,'bandpass',.12)}
 if(kind==='peel'){burst(.27,1800,.46,'bandpass');burst(.12,3200,.25,'bandpass',.11);tone(140,75,.14,.12)}
 if(kind==='pluck'){tone(350,100,.08,.20);burst(.055,2200,.40,'bandpass')}

}
const buzz=x=>{if(!preferences.vibration||!preferences.vibrationStrength)return;const k=preferences.vibrationStrength/100;try{if(window.NativeHaptics?.vibrateWithStrength){window.NativeHaptics.vibrateWithStrength(JSON.stringify(Array.isArray(x)?x:[x]),preferences.vibrationStrength);return}x=Array.isArray(x)?x.map((v,i)=>i%2?v:Math.round(v*k)):Math.round(x*k);if(window.NativeHaptics?.vibrate){window.NativeHaptics.vibrate(JSON.stringify(Array.isArray(x)?x:[x]));return}navigator.vibrate?.(x)}catch{}};
function stopBuzz(){try{if(window.NativeHaptics?.cancel)window.NativeHaptics.cancel();else navigator.vibrate?.(0)}catch{}}

// ---- sprites ----
const kindOf=t=>mode==='ear'?(t.type?'hard':'soft'):(t.type?'black':'sebum');
const capOf=t=>t.cap??=(toon()?Art.toonBlob:Art.blob)(t.seed,t.broken&&mode==='skin'?'sebum':kindOf(t),mode==='ear'?(t.form==='flake'?.53:t.form==='chunk'?.92:.86):t.broken?.46:t.type?.72:.78);
const strandOf=t=>t.tex??=(toon()?Art.toonStrand(mode==='ear'?'hard':t.type&&!t.broken?'black':'sebum',mode==='ear'?'soft':'sebum'):mode==='ear'?Art.strand(t.seed,'hard','soft'):t.type&&!t.broken?Art.strand(t.seed,'black','sebum'):Art.strand(t.seed,'sebum'));
const isStrand=t=>mode!=='ear';
function girth(t,u){ // width of a strand from gripped head (0) to root (1), as a share of its radius
 const slim=t.form==='thick'?1.23:t.form==='tapered'?.72:t.form==='rounded'?1.19:t.seed%5!==0&&t.seed%3===0?.68:1;const wob=(1+.09*Math.sin(u*17+t.seed)+.06*Math.sin(u*41+t.seed*.3))*slim;
 if(t.canal)return(1.25+.35*Math.sin(u*Math.PI))*wob*Math.min(1,(1-u)*7+.25)*Math.min(1,u*9+.55);
 if(t.type)return(1.04-.60*Math.pow(u,.8))*wob*Math.min(1,(1-u)*6+.2)*Math.min(1,u*14+.6);
 return((t.form==='curl'?.97:.72)-.18*u)*wob*Math.min(1,(1-u)*9+.3)*Math.min(1,u*16+.65);
}
function sprite(ctx,img,x,y,size,angle){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-size/2,-size/2,size,size);ctx.restore()}
function along(pts,step){const out=[];let left=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.y-a.y),an=Math.atan2(b.y-a.y,b.x-a.x);let q=left;for(;q<d;q+=step)out.push({x:a.x+(b.x-a.x)*q/d,y:a.y+(b.y-a.y)*q/d,a:an});left=q-d}return out}
// pts run from the head to the lowest visible part; shown is how much of the strand that covers.
function drawStrand(ctx,t,pts,r,shown,lift=1,rooted=false,tension=0,startU=0){
 const list=along(pts,1.4),n=list.length;if(n<2)return;
 if(toon()&&mode==='skin'){
  // Continuous inked silhouette, not stacked slices: a flexible, cel-shaded elastic ribbon.
  const sides=[[],[]];for(let i=0;i<n;i++){const q=list[i],u=startU+i/(n-1)*shown,w=Math.max(1.1,girth(t,u)*r*(1-tension*.24*Math.sin(i/(n-1)*Math.PI))*.6);for(let j=0;j<2;j++){const dir=j?1:-1;sides[j].push({x:q.x-Math.sin(q.a)*w*dir,y:q.y+Math.cos(q.a)*w*dir})}}
  const trace=points=>{ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y))};
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.translate(3*lift,4*lift);trace(list);ctx.strokeStyle='#9b5b5860';ctx.lineWidth=r*.9;ctx.stroke();ctx.translate(-3*lift,-4*lift);
  trace(sides[0].concat(sides[1].slice().reverse()));ctx.closePath();ctx.fillStyle=['#ffdc8c','#f6c77b','#ffe7ad','#eab87b'][t.seed%4];ctx.fill();ctx.strokeStyle='#a16240';ctx.lineWidth=clamp(r*.12,1.4,3);ctx.stroke();
  const highlights=list.map((q,i)=>({x:mix(q.x,sides[0][i].x,.5),y:mix(q.y,sides[0][i].y,.5)}));trace(highlights);ctx.strokeStyle='#fff2c7';ctx.lineWidth=clamp(r*.2,1.4,4);ctx.stroke();ctx.restore();return;
 }
 const tex=strandOf(t);
 for(const [w,al] of [[1.25,.10],[.9,.14],[.55,.16]]){ctx.strokeStyle='rgba(60,20,10,'+al+')';ctx.lineWidth=r*w*1.3;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();list.forEach((q,i)=>{const h=lift*(1-i/n*.8);ctx.lineTo(q.x+7*h+1,q.y+9*h+2)});ctx.stroke()}
 for(let i=n-1;i>=0;i--){const q=list[i],u=startU+i/n*shown,w=girth(t,u)*r*(1-tension*(t.type?.12:.30)*Math.sin(Math.PI*i/n));ctx.save();if(rooted)ctx.globalAlpha=clamp((n-i)*1.4/(r*.7),0,1);ctx.translate(q.x,q.y);ctx.rotate(q.a);if(Math.cos(q.a)-Math.sin(q.a)*.8<0)ctx.scale(1,-1);ctx.drawImage(tex,clamp(u*250,0,252),0,3,48,-1.2,-w/2*1.1,3.2,w*1.1);ctx.restore()}
}

// ---- pulling ----
const HAND=9;
const handMode=()=>selected===HAND;
const pressing=()=>mode==='skin'&&(selected===0||handMode());
const skinSpecial=()=>mode==='skin'&&selected>=2&&selected<=5;
const skinSuction=()=>mode==='skin'&&(selected===2||selected===5);
const earSpecial=()=>mode==='ear'&&selected>=3&&selected<=5;
const earExtra=[
 {slot:3,id:'ear_vacuum',name:'전동 귀지 흡입기',hint:'꾹 눌러 흡입',art:'ear-vacuum'},
 {slot:4,id:'ear_gel',name:'끈끈이 젤 귀이개',hint:'붙이고 당기기',art:'ear-gel'},
 {slot:5,id:'ear_spiral',name:'나선형 귀이개',hint:'둥글게 돌리기',art:'ear-spiral'}
];
function earInstruction(){return phase==='outer'?'화면을 눌러 귓속을 살펴보세요':handMode()?'손끝을 귀지에 대고 그대로 당겨보세요':selected===2?'집게 끝을 귓털에 맞추고 당기세요':selected===3?'귀지 위를 꾹 눌러 흡입하세요':selected===4?'귀지에 젤을 붙이고 천천히 당기세요':selected===5?'귀지를 잡고 손끝을 둥글게 돌리세요':'귀이개를 귀지에 대고 그대로 당겨보세요'}
function gameInstruction(){return mode==='skin'?skinInstruction():mode==='ear'?earInstruction():handMode()?'수염을 손끝으로 잡고 천천히 당기세요':selected===2?'드래그해 슈가링을 바르고, 다시 잡아 쭉 떼세요':selected===0?(gearActive()?.id==='beard_wax'?'넓은 스트립을 붙이고 짧게 당겨 떼세요':'스트립을 붙이고 당겨 떼세요'):'수염을 잡고 천천히 당기세요'}
const skinExtra=[
 {slot:2,id:'skin_vacuum',name:'피지 흡입기',hint:'꾹 눌러 흡입',art:'vacuum'},
 {slot:3,id:'skin_brush',name:'실리콘 브러시',hint:'좌우로 문지르기',art:'brush'},
 {slot:4,id:'skin_pack',name:'블랙헤드 코팩',hint:'붙이고 떼기',art:'pack'},
 {slot:5,id:'skin_aqua',name:'아쿠아 모공 흡입기',hint:'물순환 흡입',art:'aqua-vacuum'}
];
const isNose=()=>scene.name.startsWith('NOSE');
function skinInstruction(){return handMode()?'손끝으로 누른 뒤 좌우로 움직여 짜보세요':skinSuction()?'모공 위를 꾹 눌러 흡입하세요':selected===3?'피지 위를 좌우로 문질러주세요':selected===4?(isNose()?'블랙헤드를 꾹 누르고 코팩을 떼세요':'코팩은 코 라운드에서 사용할 수 있어요'):selected===0?'피지를 누른 뒤 링을 밀어주세요':'블랙헤드를 잡고 천천히 당겨보세요'}
const point=e=>{const r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
function nearest(p){let hit=null,far=1e9;for(const t of targets)if(!t.done&&(phase!=='canal'||t.seen>.4&&t.z>Canal.z+.5&&t.z<Canal.z+3.4)){const q=toScreen(t.x,t.y),d=Math.hypot(p.x-q.x,p.y-q.y)-t.r*cam.s;if(d<far){far=d;hit=t}}return far<24?hit:null}
const worldPoint=p=>({x:(p.x-W/2)/cam.s+cam.x,y:(p.y-H/2)/cam.s+cam.y});
function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,u=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy)}
function patchContains(p,patch=sugarPatch){return !!patch&&patch.strokes.some(st=>st.some((a,i)=>segmentDistance(p,a,st[Math.max(0,i-1)])<=patch.radius))}
function sugarCovered(patch=sugarPatch){return targets.filter(t=>!t.done&&patchContains(t,patch))}
function startSugar(e,p){
 camTo=null;const q=worldPoint(p);let peel=sugarPatch?.ready&&patchContains(q);
 if(!peel){if(!sugarPatch)sugarPatch={radius:Math.min(40,W*.115)/cam.s,strokes:[],ready:false};sugarPatch.ready=false;sugarPatch.strokes.push([q]);}
 sugarGesture={id:e.pointerId,kind:peel?'peel':'paint',from:p,at:p};try{c.setPointerCapture(e.pointerId)}catch{};hint(peel?'한 방향으로 쭉 당겨 떼세요':'손가락을 움직여 설탕 페이스트를 발라주세요');sound('grip');
}
function moveSugar(p){
 const k=sugarGesture;k.at=p;if(k.kind==='paint'){const st=sugarPatch.strokes.at(-1),q=worldPoint(p);if(Math.hypot(q.x-st.at(-1).x,q.y-st.at(-1).y)*cam.s>=2&&st.length<1600)st.push(q);hint('도포 중 · '+sugarCovered().length+'가닥');return}
 const d=Math.hypot(p.x-k.from.x,p.y-k.from.y);if(d<42)return;
 const batch=sugarCovered(),patch=sugarPatch;sugarGesture=sugarPatch=null;if(!batch.length){hint('수염 위에 슈가링을 발라주세요');return}
 const t=batch.shift();grab={t,batch,id:k.id,at:p,from:k.from,age:0,tent:0,reach:60/cam.s,strain:0,angle:null,stretch:0,sugarPatch:patch};t.p=1;pop();
}
function finishSugar(e){if(!sugarGesture||e&&e.pointerId!==sugarGesture.id)return false;const k=sugarGesture;sugarGesture=null;if(k.kind==='paint'){if(sugarCovered().length){sugarPatch.ready=true;hint('도포 완료 · '+sugarCovered().length+'가닥! 다시 잡고 쭉 떼세요');buzz(10)}else hint('수염 위까지 더 발라주세요')}else hint('다시 잡고 조금 더 길게 당겨 떼세요');return true}
function stripGeometry(t){const wide=gearActive()?.id==='beard_wax',q=toScreen(t.x,t.y),w=Math.min(wide?232:104,W-8),h=Math.min(wide?132:58,H-8);return {wide,w,h,x:clamp(q.x,w/2,W-w/2),y:clamp(q.y,h/2,H-h/2)}}
function stripTargets(shape,t){return targets.filter(v=>{const q=toScreen(v.x,v.y);return v!==t&&!v.done&&Math.abs(q.x-shape.x)<=shape.w/2&&Math.abs(q.y-shape.y)<=shape.h/2})}
// A single captured pointer steers the tool, makes contact and pulls. No second tap.
function earTip(p,offset={x:0,y:0}){return {x:clamp(p.x+offset.x,8,W-8),y:clamp(p.y+offset.y,8,H-8)}}
function earContact(a,b=a){let best=null,dist=Infinity;for(const t of targets){if(t.done||t.seen<.32||t.near<.5||t.near>3.6||t.z<Canal.z+.4)continue;const q=toScreen(t.x,t.y);if(q.x<0||q.x>W||q.y<0||q.y>H)continue;const d=segmentDistance(q,a,b),radius=clamp(t.r*cam.s*1.05+9,15,34);if(d<=radius&&d/radius<dist){best=t;dist=d/radius}}return best}
function beginEarExplore(p,id,offset={x:0,y:0}){earPointer={id,at:p,offset};earCursor=earTip(p,offset);explore={id,at:p,age:0,offset};blocked=0;try{c.setPointerCapture(id)}catch{}}
function tryEarContact(a,b){if(!explore||grab||held||hairGrab||rollAnim)return false;const k=explore,p=k.at,t=earContact(a,b);
 if(selected===2&&owned('ear_hair')){const index=Canal.findHair(b,toScreen);if(index!==null){explore=null;hairGrab={index,from:p,at:p,id:k.id,age:0,angle:0};sound('grip');hint('가상 귓털을 잡았어요. 그대로 당겨주세요');return true}}
 if(!t)return false;explore=null;earCursor=toScreen(t.x,t.y);startTarget(t,p,{pointerId:k.id});if(!grab)explore=k;return !!grab
}
// Automatically apply cream after extraction. No pointer action or tool switch is required.
function careStep(dt){
 if(mode!=='skin'||!total||!Number.isFinite(dt)||dt<=0)return;
 let completed=0,started=false;const now=performance.now();
 for(const t of targets){
  if(!t.done||t.cared)continue;
  // Keep extraction visible, particularly when a nose pack or vacuum leaves the skin.
  if(held&&(held.t===t||held.batch?.includes(t))&&held.age<.42)continue;
  const old=clamp(Number(t.careP)||0,0,1);t.careP=Math.min(1,old+dt/0.88);dirty=true;
  if(old===0&&t.careP>0)started=true;
  if(t.careP>=1){t.cared=true;completed++;careFlash={x:t.x,y:t.y,at:now};}
 }
 if(started)sound('gel',.29);
 if(!completed)return;
 rewardTransaction=true;if(ordinary)earn(completed*2);
 syncCare();sound('tick',.48);buzz(7);
 if(targets.every(t=>t.done&&t.cared)){carePhase=false;syncCare();if(activity==='customer')grantRound();if(ordinary){grantRound();recordFor().care=100}if(!grab&&!held)returnWhole();doneAt=now+600;hint('깨끗하게 정리했어요!')}
 else if(!grab&&!held)hint('자동 케어 완료 · '+(ordinary?'+'+completed*2+'P · ':'')+'남은 피지를 뽑아보세요');
 saveStage();
}
function packGeometry(){const z=(toon()?scene.toonZones:scene.zones)[0],q=toScreen(z[0],z[1]),w=Math.min(W-12,Math.max(105,(toon()?440:660)*cam.s)),h=Math.min(H-12,Math.max(72,(toon()?240:340)*cam.s));return{x:clamp(q.x,w/2+3,W-w/2-3),y:clamp(q.y,h/2+3,H-h/2-3),w,h}}
function inPack(p,shape){return Math.abs(p.x-shape.x)<=shape.w*.5&&Math.abs(p.y-shape.y)<=shape.h*.51}
function start(e){
 if(!$('#settingsView').hidden||!$('#skinPicker').hidden||grab||viewDrag||sugarGesture||explore||rupture||rollAnim||hairGrab||e.isPrimary===false||!$('#modal').hidden||!$('#shopView').hidden||!$('#missionView').hidden)return;e.preventDefault();wake();idleFrom=performance.now();
 if(held)drop();
 const p=point(e);if(phase==='dive')return;if(phase==='outer'){dive();return}
 if(mode==='beard'&&selected===2){startSugar(e,p);return}
 if(phase==='canal'){
  const direct=earContact(p);
  const tip=earCursor||{x:W/2,y:H*.65},handle={x:tip.x+(tip.x<W/2?22:-22),y:tip.y+105};
  const onHandle=!direct&&segmentDistance(p,tip,handle)<30&&Math.hypot(p.x-tip.x,p.y-tip.y)>22;
  const offset=onHandle?{x:tip.x-p.x,y:tip.y-p.y}:{x:0,y:0};
  beginEarExplore(p,e.pointerId,offset);tryEarContact(earCursor,earCursor);return
 }
 let t=nearest(p);
 if(mode==='skin'){
  if(packPatch&&selected===4&&inPack(p,packGeometry())){const target=targets.find(v=>!v.done&&v.type===1&&inPack(toScreen(v.x,v.y),packGeometry()));if(target){startTarget(target,p,e);return}}
  if(selected===4&&isNose()&&inPack(p,packGeometry()))t=targets.find(v=>!v.done&&v.type===1&&inPack(toScreen(v.x,v.y),packGeometry()))||t;
 }
 if(!t){if(photoNav()&&viewLocked&&!handMode()){beginViewDrag(e,p);return}hint(handMode()?'대상을 눌러 제거하세요 · 화면 이동은 두 손가락으로':'눈에 보이는 대상을 선택하세요');return}
 startTarget(t,p,e);
}
function startTarget(t,p,e){
 if(mode==='skin'&&groupNow()!==t.type)equipGroup(t.type);
 if(mode==='ear'){const group=t.type&&t.form!=='flake'?1:0;if(groupNow()!==group)equipGroup(group);}
 if(skinSpecial()&&((selected===3&&t.type!==0)||(selected===4&&t.type!==1))){hint(selected===3?'브러시는 일반 피지에 사용하세요':'코팩은 검은 블랙헤드에 붙이세요');return}
 if(mode==='ear'&&selected===2){hint('귀지는 정밀 제거 칸에서 귀지용 장비로 바꿔주세요');return}
 if(earSpecial()&&((selected===3||selected===4)&&t.type&&t.form!=='flake')){hint('단단한 귀지는 손 또는 나선형·핀셋 장비로 제거하세요');return}
 if(mode!=='beard'&&!handMode()&&!earSpecial()&&!skinSpecial()&&(mode==='ear'?(t.type&&t.form!=='flake'?1:0):t.type)!==selected){hint('해당 칸에서 장비를 변경해 보세요');const b=document.querySelector('[data-tool="'+t.type+'"]');b?.animate?.([{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:260,iterations:2});return}
 // Move the close-up so the target sits clear of the fingertip, which ends up on the tool's handle.
 const base=home(),strip=(mode==='beard'&&(selected===0||selected===2))||(mode==='skin'&&selected===4),s=strip?cam.s:mode==='ear'?clamp(31/t.r,1.15,3.2):Math.max(viewLocked?(camTo||cam).s:0,base.s,clamp(25/t.r,base.s*1.4,1.15));
 const spot={x:clamp(p.x,Math.min(72,W*.24),W-Math.min(72,W*.24)),y:skinSuction()?clamp(Math.max(p.y,Math.min(H*.66,260)),72,H-45):clamp(p.y-36,72,H-72)};
 const steadyHand=photoNav()&&handMode()&&!preferences.autoZoom;if(preferences.leftHand&&!strip)spot.x=clamp(p.x+42,72,W-72);
 if(photoNav()&&!strip&&!steadyHand)viewLocked=true;
 camTo=steadyHand||strip||phase==='canal'?null:boundedCamera({s,x:t.x-(spot.x-W/2)/s,y:t.y-(spot.y-H/2)/s});
 grab={t,startP:t.p,batch:[],id:e.pointerId,from:p,at:p,age:0,d:0,dx:0,dy:0,vx:0,vy:0,slack:0,slip:false,loose:0,turn:0,tent:0,knot:1,angle:null,reach:60/(phase==='canal'?cam.s:s),strain:0,fast:0};
 if(mode==='beard'&&selected===0){grab.stripShape=stripGeometry(t);grab.batch=stripTargets(grab.stripShape,t)}
 if(earSpecial()){grab.action=0;grab.attached=false;grab.lastAngle=null}
 if(skinSpecial()){
  grab.startP=t.p;grab.action=0;grab.lastStroke=p;grab.attached=false;
  if(selected===4){const shape=packGeometry();grab.packCenter=shape;grab.batch=targets.filter(v=>v!==t&&!v.done&&v.type===1&&inPack(toScreen(v.x,v.y),shape));grab.attached=true;grab.peelFrom={...p};packPatch={ready:true};sound('tick');buzz(9);hint('코팩이 붙었어요. 아래나 옆으로 쭉 떼세요')}

 }
 try{c.setPointerCapture(e.pointerId)}catch{}
 if(skinSpecial()||earSpecial()||handMode()){sound('grip');buzz(6);hint(gameInstruction());return}
 sound('grip');buzz(6);hint(pressing()?(t.p>=.32?'링을 움직여 남은 피지를 밀어내세요':'압출 링을 꾹 누르세요'):t.p>.05?'이어서 당겨보세요':'잡았어요! 천천히 당겨보세요');
}
function move(e){if(viewDrag&&viewDrag.id===e.pointerId){const p=point(e),v=viewDrag;cam=boundedCamera({...v.cam,x:v.cam.x-(p.x-v.p.x)/v.cam.s,y:v.cam.y-(p.y-v.p.y)/v.cam.s});dirty=true;return}if(sugarGesture&&sugarGesture.id===e.pointerId){moveSugar(point(e));return}if(hairGrab&&hairGrab.id===e.pointerId){hairGrab.at=point(e);return}if(earPointer?.id===e.pointerId)earPointer.at=point(e);if(explore&&e.pointerId===explore.id){const prior=earCursor;explore.at=point(e);earCursor=earTip(explore.at,explore.offset);tryEarContact(prior||earCursor,earCursor);}if(grab&&e.pointerId===grab.id)grab.at=point(e)}
function letGo(e){
 if(grab&&mode==='skin'&&selected===4&&(!e||e.pointerId===grab.id)){grab=null;strain(0);hint('코팩을 다시 잡고 쭉 떼세요');return} if(earPointer&&(!e||earPointer.id===e.pointerId)){earCursor=earTip(earPointer.at,earPointer.offset);earPointer=null;} if(viewDrag&&(!e||viewDrag.id===e.pointerId)){viewDrag=null;return}if(finishSugar(e))return;
 if(hairGrab&&(!e||hairGrab.id===e.pointerId)){hairGrab=null;strain(0);return}
 if(rupture||rollAnim)return;
 if(e&&grab&&e.pointerId!==grab.id)return;
 if(explore&&(!e||e.pointerId===explore.id)){explore=null;strain(0);idleFrom=performance.now();return}
 if(phase==='outer'||phase==='dive')return;
 if(held){if(e&&e.pointerId!==held.id)return;if(!held.released){held.released=true;held.releaseAge=0;}if(!e||e.type==='pointercancel')drop();return;}
 if(grab&&(skinSpecial()||earSpecial()||handMode())){grab=null;saveStage();hint(gameInstruction());returnCamera();strain(0);idleFrom=performance.now();return}
 if(grab){const {t}=grab;recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*grab.tent,dy:Math.sin(t.dir)*grab.tent,reach:grab.reach,age:0,press:0};if(t.p>.05&&!t.done)hint(pressing()?'남은 피지가 있어요. 다시 잡고 링을 움직이세요':'조금 나왔어요. 다시 잡고 당겨보세요');else if(!t.done)hint(pressing()?'피지를 누른 뒤 링을 움직이세요':'누른 채로 당겨야 뽑혀요');grab=null;saveStage()}
 returnCamera();strain(0);idleFrom=performance.now();
}
c.addEventListener('pointerdown',pointerDown);c.addEventListener('pointermove',pointerMove);c.addEventListener('pointerup',pointerEnd);c.addEventListener('pointercancel',pointerEnd);c.addEventListener('lostpointercapture',pointerEnd);c.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{cancelInput();saveStage()});window.addEventListener('pagehide',()=>{cancelInput();saveStage()});document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelInput();saveStage()}});

function pull(dt){
 const k=grab,t=k.t;k.age+=dt;
 if(skinSpecial()){pullSkinSpecial(dt,k,t);return}
 if(earSpecial()){pullEarSpecial(dt,k,t);return}
 if(pressing()){pressSebum(dt,k,t);return}
 const ease=1-Math.exp(-dt*22),fx=k.at.x-k.from.x,fy=k.at.y-k.from.y,ox=k.dx,oy=k.dy;
 k.dx+=(fx-k.dx)*ease;k.dy+=(fy-k.dy)*ease;
 const far=Math.hypot(k.dx,k.dy),speed=Math.hypot(k.dx-ox,k.dy-oy)/Math.max(dt,.001);
 if(far>10){ // rocking side to side loosens the root
  const want=Math.atan2(k.dy,k.dx);let turn=Math.atan2(Math.sin(want-t.dir),Math.cos(want-t.dir));
  if(k.aimed)k.loose=clamp(k.loose+Math.abs(turn)*Math.min(dt*14,1)*.16,0,1);k.aimed=true;
  t.dir+=turn*(1-Math.exp(-dt*16));
 }
 if(mode==='ear'){pullWax(dt,k,t,far,speed);return}
 if(mode==='beard'&&(selected===0||selected===2)){peelBeard(dt,k,t,far,speed);return}
 if(mode==='beard'){pullBeard(dt,k,t,far);return}
 const L=t.length,out=t.p*L,stretch=far*1.35-out;k.stretch=stretch;
 // Held by friction until the tension passes a limit, then it slides and catches again.
 const difficulty=Math.min(1.95,.74+(level-1)*.065),limit=(23+8*Math.sin(t.p*9+t.seed)+(t.p<.12?7:0)-(t.p>.8?8:0))*difficulty*(1-.38*k.loose)*(mode==='skin'&&t.type?1.12:1)*toolEase();
 if(!k.slip&&stretch>limit){k.slip=true;sound('tick',clamp(.45+stretch/140,0,1));buzz(8)}
 if(k.slip){const rate=clamp((stretch-limit*.3)*(t.type?4.2:5.3),16,195)/Math.sqrt(difficulty)/Math.sqrt(toolEase());t.p+=rate*dt/L;if(stretch<limit*.45)k.slip=false}
 
 const tight=clamp(stretch/70,0,1);
 k.tent+=((stretch>0?34*(1-Math.exp(-stretch/42)):0)/cam.s-k.tent)*(1-Math.exp(-dt*26));
 k.strain=tight;strain(k.slip?.35+tight*.65:tight*.35);
 // Speed is measured in screen widths per second, so it feels similar on phones and desktops.
 // Brief jitter does not count as a yank. Higher stages tolerate progressively less speed.
 const threshold=(1.82-Math.min(level-1,12)*.055)*Math.max(270,W)/Math.sqrt(toolEase())*(preferences.easy?1.65:1)*(equippedTool()?.id?.includes('fine')||equippedTool()?.id?.includes('point')?1.18:1);
 const rushing=speed>threshold&&far>24&&stretch>Math.max(20,limit*.72);
 k.fast=rushing?k.fast+dt:Math.max(0,k.fast-dt*2);
 if(mode!=='beard'&&!t.done&&t.p<1&&k.fast>=.028){
  if(t.p>=.18&&t.length>34){snap(t,k);return}
  releaseGrip(t,k,'너무 빨랐어요. 천천히 당겨보세요');return;
 }

 if(t.p>=1)pop();
 else if(t.p>.72)hint('거의 다 나왔어요!');else if(k.slip&&t.p>.15)hint('쭈욱… 나오고 있어요');else if(k.age>1.6&&far<16)hint('누른 채로 바깥쪽으로 당겨보세요');else if(k.age>2.2&&!k.slip&&stretch>8)hint('조금 더! 좌우로 흔들면 잘 빠져요');
}
// Press first, then sweep the loop over the pore. Holding alone can never clear it.
// The drag is measured in screen pixels, independently of the zoom and frame rate.
function pullSkinSpecial(dt,k,t){
 const previous=t.p;
 if(skinSuction()){
  const force=clamp(k.age/.20,0,1),duration=(selected===5?.70:.94)+(t.length/235)*(selected===5?.14:.22);
  t.p=Math.min(1,t.p+dt*force/duration);
  k.strain=force*.78;t.dir=-Math.PI/2;strain(.55*force);
  hint(t.p>.8?'흡입 완료 직전!':selected===5?'피지가 물탱크로 이동하는 중…':'피지가 흡입구 안으로 올라오는 중…');
 }else if(selected===3){
  const dx=k.at.x-k.lastStroke.x,dy=k.at.y-k.lastStroke.y,d=Math.hypot(dx,dy);
  if(d>=2){const travel=Math.min(d,dt*440+4);k.lastStroke={...k.at};k.ringX=clamp(k.at.x-k.from.x,-27,27);k.ringY=clamp(k.at.y-k.from.y,-18,18);
   t.p=Math.min(1,t.p+travel/((105+t.length*.65)*toolEase()));strain(.42);
  }else strain(0);
  t.dir=-Math.PI/2;k.strain=.15;hint(t.p>.75?'조금 더 문질러 주세요!':'좌우로 문질러 남은 피지를 모으세요');
 }else{
  if(!k.attached){if(k.age>=.65*toolEase()){k.attached=true;k.peelFrom={...k.at};buzz(14);sound('tick');}hint('코팩을 붙이는 중…');return}
  const prev=k.action; k.action=Math.max(prev,clamp(Math.hypot(k.at.x-k.peelFrom.x,k.at.y-k.peelFrom.y)/(Math.max(65,Math.min(115,H*.3))*toolEase()),0,1)); if(Math.floor(k.action*4)>Math.floor(prev*4)){sound("roll",.42);buzz(8)}
  strain(k.action*.4);hint(k.action>.7?'거의 다 떼었어요!':'코팩이 붙었어요. 누른 채 천천히 떼세요');
  if(k.action>=1){packPatch=null;t.p=1;pop();}return
 }
 if(Math.floor(t.p*5)>Math.floor(previous*5)){sound(skinSuction()?'tick':'roll',.6);buzz(t.p>.75?14:6)}
 if(t.p>=1)pop();
}
function pullEarSpecial(dt,k,t){
 const previous=t.p,dx=k.at.x-k.from.x,dy=k.at.y-k.from.y,far=Math.hypot(dx,dy),difficulty=1+growth(level)*.65;
 if(selected===3){
  const force=clamp(k.age/.22,0,1);t.p=Math.min(1,t.p+dt*force/((1.1*difficulty+t.length/175)*toolEase()));k.strain=force*.5;t.dir=-Math.PI/2;strain(.63*force);hint(t.p>.8?'흡입 완료 직전!':'작은 귀지가 흡입되는 중…');
 }else if(selected===4){
  if(!k.attached){if(k.age>=.48*toolEase()){k.attached=true;k.peelFrom={...k.at};sound('tick');buzz(12)}hint(k.attached?'붙었어요! 천천히 당겨보세요':'젤을 붙이는 중…');return}
  const x=k.at.x-k.peelFrom.x,y=k.at.y-k.peelFrom.y,d=Math.hypot(x,y);t.dir=Math.atan2(y,x);k.strain=clamp(d/85,0,1);t.p=Math.max(t.p,Math.min(1,k.startP+(1-k.startP)*d/(62*difficulty*toolEase())));strain(k.strain*.48);hint('젤에 귀지가 붙어 나오는 중…');
 }else{
  if(far>9){const angle=Math.atan2(dy,dx);if(k.lastAngle!==null){const turn=Math.atan2(Math.sin(angle-k.lastAngle),Math.cos(angle-k.lastAngle));const step=clamp(turn,-.5,.5);k.action+=Math.abs(step);k.spin=(k.spin||0)+step;t.p=Math.min(1,t.p+Math.abs(step)/(TAU*1.15*difficulty*toolEase()))}k.lastAngle=angle;}else k.lastAngle=null;
  k.strain=.3+Math.min(.5,far/120);t.dir=-Math.PI/2;strain(far>9?.36:0);hint(t.p>.75?'조금 더 돌리면 빠져요!':'손끝을 둥글게 돌려 귀지를 감아주세요');
 }
 if(Math.floor(t.p*6)>Math.floor(previous*6)){sound(selected===3?'tick':'roll',.55);buzz(8)}
 if(t.p>=1){t.p=1;pop()}
}
const PRESS_CAP=.32;
function pressSebum(dt,k,t){
 const force=clamp(k.age/.24,0,1),difficulty=.92+Math.min(29,level-1)*.035;
 const prev=t.p,ready=t.p>=PRESS_CAP-1e-6,raw={x:k.at.x-k.from.x,y:k.at.y-k.from.y},reach=clamp(W*.29,76,112);
 const clampDrag=v=>{const d=Math.hypot(v.x,v.y)||1,f=Math.min(1,reach/d);return{x:v.x*f,y:v.y*f}};
 const pos=clampDrag(raw);
 if(!ready){
  const duration=clamp((.43+t.length/350)*difficulty*(handMode()?1.20:1)*toolEase(),.45,1.45);
  t.p=Math.min(PRESS_CAP,t.p+dt*force*PRESS_CAP/duration);
  k.sweepLast=pos;k.sweepOrigin=null;
 }else{
  k.sweepOrigin??={...pos};k.sweepLast??={...pos};
  // Ignore minute finger tremors and do not bank movement made before the first bit emerges.
  const travel=Math.hypot(pos.x-k.sweepLast.x,pos.y-k.sweepLast.y);
  if(travel>=2.2){k.sweepLast=pos;k.lastSweepAt=k.age;
   const required=(40+t.length*.47)*(1+growth(level)*.30)*(handMode()?1.18:1)*toolEase();
   const step=Math.min(travel,Math.max(12,dt*540));
   t.p=Math.min(1,t.p+(1-PRESS_CAP)*step/required);
  }
 }
 if(!k.sweepOrigin&&t.p>=PRESS_CAP-1e-6){k.sweepOrigin={...pos};k.sweepLast={...pos}}
 const base=k.sweepOrigin||pos,dx=pos.x-base.x,dy=pos.y-base.y,d=Math.hypot(dx,dy)||1;
 const maxShift=handMode()?clamp(t.r*cam.s*1.05,10,26):clamp(t.r*cam.s*.43,2.5,12),scale=Math.min(.57,maxShift/d),ease=1-Math.exp(-dt*22);
 k.ringX=mix(k.ringX||0,dx*scale,ease);k.ringY=mix(k.ringY||0,dy*scale,ease);
 k.stretch=0;k.strain=force*.25;k.tent=0;
 t.dir=-Math.PI/2+(t.seed%5-2)*.13+clamp(k.ringX/maxShift,-1,1)*.36;
 strain(force*(ready?.22:.40)*(1-t.p*.4));
 if(Math.floor(t.p*5)>Math.floor(prev*5)){sound('tick',.42+force*.3);buzz(10)}
 if(t.p>=1){pop();return}
 if(handMode()){hint(t.p>=.85?'거의 다 나왔어요! 조금 더 짜주세요':t.p>=PRESS_CAP-1e-6?'손끝을 좌우로 움직여 남은 피지를 짜세요':'손끝으로 피지를 누르는 중…');return}
 hint(t.p>=.85?'거의 다 나왔어요! 링을 조금 더 움직이세요':t.p>=PRESS_CAP-1e-6?'누른 채 링을 좌우로 밀어주세요':t.p>.10?'피지가 올라오는 중…':'압출 링을 꾹 누르세요');
}
function ringAt(k=grab){const q=rootAt();return{x:q.x+(k.ringX||0),y:q.y+(k.ringY||0)}}
// A hair's visible shaft stays nearly inextensible; the root releases sharply.
function pullBeard(dt,k,t,far){
 const resistance=(13+t.length*.29)*(1+growth(level)*.72)*toolEase();
 k.stretch=Math.max(0,far-resistance*.45);k.strain=clamp(far/resistance,0,1);
 k.tent+=(Math.min(4,far*.09)/cam.s-k.tent)*(1-Math.exp(-dt*22));
 if(far>resistance*.55){t.p=Math.min(1,t.p+dt*(far>resistance?4.8:1.6));strain(k.strain*.24)}
 if(t.p>=1){pop();return}if(k.age>.7)hint('털의 뿌리가 빠질 때까지 당겨보세요');
}
function peelBeard(dt,k,t,far,speed){
 const wide=k.stripShape?.wide,adhesive=wide?.10:.22,threshold=(wide?23:42)*(1+growth(level)*.36)*toolEase();
 k.stretch=0;k.strain=clamp(far/threshold,0,1);
 if(k.age<adhesive){hint('붙이는 중…');return}
 const progress=clamp((far-threshold*.42)/(threshold*1.4),0,1);
 t.p=Math.max(t.p,progress);if(speed>threshold*3.8&&far>threshold*.65)t.p=Math.min(1,t.p+dt*8);
 if(t.p>=.98){t.p=1;pop();return}
 hint(t.p>.3?'떼어내는 중…':'붙었어요! 당겨서 떼어내세요');strain(t.p*.3);
}
function releaseGrip(t,k,message,snapped=false){combo=0;
 sound(snapped?'snap':'slip');buzz(snapped?[25,30,18]:[12,24,12]);hint(message);
 recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*k.tent,dy:Math.sin(t.dir)*k.tent,reach:k.reach,age:0,press:0};
 grab=null;strain(0);returnCamera();saveStage();
}
function snap(t,k){
 const original=t.length,exposed=original*t.p,removed=Math.min(original-20,Math.max(4,exposed*.72));
 if(removed>0){
  const pts=linePoints(),split=clamp(Math.round(14*removed/Math.max(exposed,1)),2,12),old={...t},head=pts.slice(0,split+1),tail=pts.slice(split);
  rupture={t,old,head,tail,r:t.r*cam.s,dir:t.dir,from:{...k.at},angle:k.angle??0,age:0,shown:t.p,cut:split/14*t.p};
  t.length=Math.max(12,t.length-removed);t.broken=(t.broken||0)+1;t.p=0;t.cap=null;t.tex=null;dirty=true;
 }
 releaseGrip(t,k,'뚝! 피지가 끊어졌어요. 다시 잡아보세요',true);if(rupture)camTo=null;
}
function pullWax(dt,k,t,far,speed){
 const difficulty=Math.min(1.85,.72+(level-1)*.05),stuck=t.form==='flake'?1.06:t.type?1.28:1,bonus=toolEase();
 const limit=(t.rolls?15:22+14*Math.sin(t.seed*.0001+t.p*7)**2)*difficulty*stuck*bonus*(1-.4*k.loose),stretch=far*.94-t.p*18;
 k.stretch=stretch;const tight=clamp(stretch/72,0,1);k.strain=tight;k.tent+=(Math.min(15,Math.max(0,stretch)*.22)/cam.s-k.tent)*(1-Math.exp(-dt*20));strain(tight*(t.type?.23:.46));
 if(k.age>.14&&stretch>limit){k.slip=true;t.p=Math.min(1,t.p+dt*clamp((stretch-limit)/42+.36,.3,1.3)/(difficulty*Math.sqrt(toolEase())));if(!k.tick||k.age-k.tick>.28){k.tick=k.age;sound(t.type?'crack':'tick',.55);buzz(8)}}
 const multi=level>=3&&!t.rolls&&(t.type||t.seed%4===0),cap=k.startP<.3?.44:k.startP<.62?.78:1;
 if(multi&&!k.lifted&&cap<1&&t.p>=cap){k.lifted=true;t.p=cap;sound('crack');buzz(10);hint('조금 들렸어요. 그대로 당겨주세요');return}
 if(t.p>=1){pop();return}
 if(k.age>1.2&&stretch<limit)hint('단단히 붙어 있어요. 천천히 움직여 보세요');else if(k.slip)hint(t.type?'조금씩 들리는 중…':'부드럽게 떼어내는 중…');
}
function rollWax(t,k){
 const tip=tipAt();t.rolls=1;t.p=.78;rollAnim={t,from:{x:tip.x,y:tip.y},age:0,angle:t.angle,lastBounce:-1,r:t.r*cam.s};
 releaseGrip(t,k,'도르르! 귀지가 떨어졌어요. 다시 잡아보세요');camTo=null;sound('roll');buzz(16);
}
function rootAt(){const {t,tent}=grab,q=toScreen(t.x+Math.cos(t.dir)*tent,t.y+Math.sin(t.dir)*tent);return{x:clamp(q.x,8,W-8),y:clamp(q.y,8,H-8)}}
function tipAt(){const t=grab.t,q=rootAt(),give=Math.max(0,grab.stretch||0)*.1,slack=Math.min(0,grab.stretch||0)*.8,d=mode==='ear'?Math.max(0,t.p*Math.min(68,t.r*cam.s*mix(1.1,2.2,growth(level)),t.length*.7)+Math.max(0,grab.stretch||0)*.07):Math.max(0,t.p*t.length+give*(t.type?.62:1.8)+slack);const dx=Math.cos(t.dir),dy=Math.sin(t.dir),bx=dx>0?(W-8-q.x)/dx:dx<0?(8-q.x)/dx:Infinity,by=dy>0?(H-8-q.y)/dy:dy<0?(8-q.y)/dy:Infinity,visible=Math.max(0,Math.min(d,bx,by));return{x:q.x+dx*visible,y:q.y+dy*visible,d:visible}}
function linePoints(){ // the part already out, from the tool back to the pore
 const t=grab.t,a=tipAt(),b=rootAt(),n=14,full=t.p*t.length,slack=mode==='beard'?0:Math.sqrt(Math.max(0,full*full-a.d*a.d))*.27,side=t.seed%2?1:-1,sway=side*(slack+Math.sin(t.p*7+t.seed)*Math.min(7,full*.07)*(1-grab.strain)+(t.form==='curl'?Math.min(26,full*.24):0));
 return Array.from({length:n+1},(_,i)=>{const u=i/n,o=Math.sin(u*Math.PI)*sway;return{x:mix(a.x,b.x,u)-Math.sin(t.dir)*o,y:mix(a.y,b.y,u)+Math.cos(t.dir)*o}});
}
function missionSpecial(t,h){return mode==='skin'?Number(t.type===1):mode==='ear'?Number(!!t.type&&t.form!=='flake'):Number(mode==='beard'&&!h.strip)}
function pop(){
 const k=grab,t=k.t,tip=tipAt(),pts=linePoints().map(q=>({...q,ox:q.x-Math.cos(t.dir)*3,oy:q.y-Math.sin(t.dir)*3}));
 t.p=1;t.done=true;t.doneAt=performance.now();
 recoil={x:t.x,y:t.y,dx:Math.cos(t.dir)*k.tent*1.5,dy:Math.sin(t.dir)*k.tent*1.5,reach:k.reach,age:0,press:0};
 held={t,s:cam.s,tip,root:rootAt(),ringBase:pressing()&&!handMode()?ringAt(k):null,ringCup:gearActive()?.id==='skin_cup',ringStyle:gearActive()?.skinArt,ring:pressing()&&!handMode(),hand:handMode(),earArt:earSpecial()?(gearActive()?.skinArt||earExtra.find(v=>v.slot===selected).art):null,pts,seg:t.length/14,id:k.id,from:k.at,at:k.at,angle:skinSuction()?Math.PI:k.angle??0,age:0,swing:.5,spin:0,strip:mode==='beard'&&(selected===0||selected===2),sugar:mode==='beard'&&selected===2,skinArt:skinSpecial()?skinExtra.find(v=>v.slot===selected).art:null,packCenter:k.packCenter,stripShape:k.stripShape,sugarPatch:k.sugarPatch,batch:k.batch||[]};grab=null;
 c.addEventListener('pointermove',follow);
 const mm=specimenMM(t,t.length);best=Math.max(best,mm);let reward=toolReward(pointsFor(t,mm))+rareBonus(t),count=1,special=missionSpecial(t,held);for(const v of held.batch||[]){if(v.done)continue;v.p=1;v.done=true;v.doneAt=performance.now();const m=specimenMM(v,v.length);best=Math.max(best,m);reward+=toolReward(pointsFor(v,m))+rareBonus(v);count++;special+=missionSpecial(v,held)}
 rewardTransaction=true;if(ordinary){recordRemoval([t,...held.batch],count);const rec=recordFor();rec.longest=Math.max(Number(rec.longest)||0,best)}const missionReward=ordinary?missionRemoval(count,special,mode):0;reward=ordinary?reward+missionReward:0;earn(reward);finishTutorial();
 if(toon())comicPop={x:t.x,y:t.y,at:performance.now(),reward,seed:t.seed};else cleanFlash={x:t.x,y:t.y,at:performance.now(),reward,seed:t.seed};
 strain(0);sound(held.skinArt==='pack'?'peel':held.skinArt==='vacuum'||held.skinArt==='aqua-vacuum'||held.earArt==='ear-vacuum'?'suction':held.earArt==='ear-gel'?'gel':mode==='ear'?(t.form==='flake'?'crack':'waxpop'):mode==='beard'?(held.sugar?'gel':held.strip?'peel':'pluck'):'pop');buzz(mode==='beard'&&!held.strip?[13,13,8]:[28,18,12]);update();saveStage();hint((held.skinArt==='vacuum'||held.skinArt==='aqua-vacuum'||held.earArt==='ear-vacuum'?'흡입 완료 · '+mm.toFixed(1)+'mm':count>1?count+(mode==='beard'?'가닥 제거':'개 제거'):mm.toFixed(1)+'mm 제거')+(ordinary?' · +'+reward+'P':'')+(missionReward?' (미션 +'+missionReward+'P)':'')+(ordinary&&combo>=3?' · 연속 '+combo+'개':''));
}
function follow(e){if(held&&!held.released&&e.pointerId===held.id)held.at=point(e)}
function drop(){
 if(!held)return;const h=held;held=null;c.removeEventListener('pointermove',follow);if(phase==='canal'&&earPointer?.id===h.id&&!h.released){const ptr=earPointer;beginEarExplore(ptr.at,ptr.id,ptr.offset)}else if(!grab){if(photoNav()){returnWhole();if(mode==='skin'){syncCare();if(carePhase||targets.some(t=>t.done&&!t.cared))hint('진정 크림으로 자동 케어 중…');else hint('제거 완료 · 남은 피지를 뽑아주세요')}}else returnCamera()}
}

// ---- reward and upgrades (offline, no payments) ----
const WALLET_KEY='seailab.cleanAsmr.test.wallet.v1';
const GEAR=[
 {id:'skin_loop',mode:'skin',tool:0,name:'소프트 압출 링',icon:'◎',price:180,desc:'피지 압출 저항 감소'},
 {id:'skin_tweezer',mode:'skin',tool:1,name:'정밀 그립 핀셋',icon:'⟋⟍',price:280,desc:'당길 때 안정성·속도 허용 범위 향상'},
 {id:'ear_spoon',mode:'ear',tool:0,name:'미세 스푼',icon:'◜',price:200,desc:'붙은 귀지가 더 쉽게 들려요'},
 {id:'ear_tweezer',mode:'ear',tool:1,name:'프리미엄 귀지 핀셋',icon:'⟋⟍',price:320,desc:'단단한 귀지의 분리 저항 감소'},
 {id:'ear_lamp1',mode:'ear',name:'고휘도 라이트',icon:'☼',price:240,desc:'기본 라이트보다 넓고 밝은 빛'},
 {id:'ear_lamp2',mode:'ear',name:'광각 라이트',icon:'✺',price:520,requires:'ear_lamp1',desc:'더 넓은 영역을 밝게 탐색'},
 {id:'ear_hair',mode:'ear',slot:2,name:'귓털 핀셋',icon:'⟋⟍',price:360,desc:'가상 귓털 제거 모드 해금'},
 {id:'beard_tweezer',mode:'beard',tool:1,name:'수염 정밀 핀셋',icon:'⟋⟍',price:240,desc:'수염 제거 저항 감소'},
 {id:'beard_wax',mode:'beard',tool:0,name:'와이드 왁스 스트립',icon:'▰',price:420,desc:'넓은 범위의 수염을 한꺼번에 제거'},
 {id:'beard_sugar',mode:'beard',slot:2,name:'골드 슈가링',price:680,requires:'beard_wax',desc:'직접 바른 영역의 수염을 한 번에 떼어 제거'},
 {id:'skin_cup',mode:'skin',tool:0,name:'컵형 압출기',price:350,desc:'소프트 링보다 더 적은 동작으로 압출',skinArt:'cup'},
 {id:'skin_curved',mode:'skin',tool:1,name:'곡선 정밀 핀셋',price:420,desc:'정밀 핀셋보다 저항이 낮고 빠른 당김에 강함',skinArt:'curved'},
 {id:'skin_vacuum',mode:'skin',slot:2,name:'전동 피지 흡입기',price:450,desc:'꾹 누르면 피지와 블랙헤드를 흡입',skinArt:'vacuum'},
 {id:'skin_brush',mode:'skin',slot:3,name:'실리콘 피지 브러시',price:240,desc:'좌우로 문질러 일반 피지를 모아 제거',skinArt:'brush'},
 {id:'skin_pack',mode:'skin',slot:4,name:'블랙헤드 코팩',price:600,desc:'코에 붙인 뒤 쭉 떼어 덮인 블랙헤드를 한 번에 제거',skinArt:'pack'},
 {id:'skin_aqua',mode:'skin',slot:5,name:'아쿠아 모공 흡입기',price:850,desc:'피지와 블랙헤드를 빠르게 흡입해 물탱크에 모아요',skinArt:'aqua-vacuum'},
 {id:'skin_onyx_round',mode:'skin',tool:0,name:'오닉스 원형 링',price:260,desc:'모공 크기에 맞는 원형 링으로 압출',skinArt:'onyx-round'},
 {id:'skin_onyx_oval',mode:'skin',tool:0,name:'오닉스 롱 타원 링',price:500,desc:'긴 타원 링으로 강한 저항도 쉽게 압출',skinArt:'onyx-oval'},
 {id:'skin_onyx_micro',mode:'skin',tool:1,name:'미세 정밀 팁',price:310,desc:'작은 블랙헤드를 정밀하게 잡아 제거',skinArt:'onyx-micro'},
 {id:'skin_onyx_fine',mode:'skin',tool:1,name:'슬림 정밀 팁',price:470,desc:'긴 정밀 팁으로 블랙헤드 저항 감소',skinArt:'onyx-fine'},
 {id:'skin_onyx_hook',mode:'skin',tool:1,name:'오닉스 곡선 훅',price:390,desc:'곡선형 끝으로 블랙헤드를 잡아 당겨요',skinArt:'onyx-hook'},
 {id:'skin_onyx_tweezer',mode:'skin',tool:1,name:'오닉스 정밀 핀셋',price:620,desc:'넓은 그립으로 블랙헤드 제거 저항 감소',skinArt:'onyx-tweezer'},
 {id:'ear_vacuum',mode:'ear',slot:3,name:'전동 귀지 흡입기',price:460,desc:'부드러운 귀지·조각 귀지를 흡입',skinArt:'ear-vacuum'},
 {id:'ear_gel',mode:'ear',slot:4,name:'끈끈이 젤 귀이개',price:260,desc:'젤을 붙이고 당겨 부드러운 귀지·조각 제거',skinArt:'ear-gel'},
 {id:'ear_spiral',mode:'ear',slot:5,name:'나선형 귀이개',price:380,desc:'돌려서 단단한 귀지까지 제거',skinArt:'ear-spiral'},
 {id:'ear_led',mode:'ear',tool:0,name:'LED 와이드 귀이개',price:340,desc:'넓은 스푼과 밝은 LED로 부드러운 귀지 제거',skinArt:'ear-led'},
 {id:'ear_curved',mode:'ear',tool:1,name:'곡선 귀지 핀셋',price:420,desc:'단단한 귀지의 저항을 더 크게 줄여요',skinArt:'ear-curved'},
 {id:'ear_steel_narrow',mode:'ear',tool:0,name:'스틸 미니 스푼',price:240,desc:'작은 부드러운 귀지를 들어 올려 제거',skinArt:'steel-narrow'},
 {id:'ear_steel_wide',mode:'ear',tool:0,name:'스틸 와이드 스푼',price:390,desc:'넓은 스푼으로 귀지 저항 감소',skinArt:'steel-wide'},
 {id:'ear_steel_curve',mode:'ear',tool:0,name:'스틸 곡면 스푼',price:480,desc:'곡면 헤드로 부드러운 귀지 제거',skinArt:'steel-curve'},
 {id:'ear_steel_rings',mode:'ear',slot:5,name:'스틸 트리플 링',price:410,desc:'회전하여 귀지를 모아 제거',skinArt:'steel-rings'},
 {id:'ear_steel_spring',mode:'ear',slot:5,name:'스틸 스프링 귀이개',price:540,desc:'촘촘한 스프링 헤드로 회전 제거',skinArt:'steel-spring'},
 {id:'ear_steel_helix',mode:'ear',slot:5,name:'스틸 더블 나선',price:660,desc:'회전형 헤드로 보다 빠르게 제거',skinArt:'steel-helix'},
 {id:'ear_forceps',mode:'ear',tool:1,name:'가위형 정밀 집게',price:780,desc:'가위 손잡이로 단단한 귀지를 잡아 당겨요',skinArt:'steel-forceps'},
 {id:'beard_gold_flat',mode:'beard',tool:1,name:'골드 플랫 핀셋',price:290,desc:'넓은 직선형 팁으로 수염을 잡아 제거',skinArt:'gold-flat'},
 {id:'beard_gold_round',mode:'beard',tool:1,name:'골드 라운드 핀셋',price:390,desc:'둥근 팁으로 수염 제거 저항 감소',skinArt:'gold-round'},
 {id:'beard_gold_slant',mode:'beard',tool:1,name:'골드 사선 핀셋',price:490,desc:'사선형 팁으로 짧은 수염도 쉽게 제거',skinArt:'gold-slant'},
 {id:'beard_gold_point',mode:'beard',tool:1,name:'골드 정밀 핀셋',price:630,desc:'정밀한 좁은 팁으로 수염을 빠르게 제거',skinArt:'gold-point'},
 {id:'skin_basic_loop',mode:'skin',tool:0,basic:true,name:'기본 압출 링',price:35,desc:'피지에 맞춘 기본 압출 도구',atlas:0},
 {id:'skin_basic_tweezer',mode:'skin',tool:1,basic:true,name:'기본 정밀 핀셋',price:50,desc:'블랙헤드를 잡는 기본 도구',atlas:1},
 {id:'ear_basic_spoon',mode:'ear',tool:0,basic:true,name:'기본 귀이개',price:35,desc:'부드러운 가상 귀지를 제거',atlas:2},
 {id:'ear_basic_tweezer',mode:'ear',tool:1,basic:true,name:'기본 귀지 핀셋',price:50,desc:'단단한 가상 귀지를 제거',atlas:3},
 {id:'beard_basic_wax',mode:'beard',tool:0,basic:true,name:'기본 왁스 스트립',price:25,desc:'여러 가닥을 붙이고 떼기',atlas:8},
 {id:'beard_basic_tweezer',mode:'beard',tool:1,basic:true,name:'기본 수염 핀셋',price:12,desc:'수염 한 가닥씩 정밀하게 제거',atlas:7}
];
let wallet={records:{},salon:{day:'',entries:{}},cosmetics:[],points:0,owned:[],equipped:{},activeGear:{},lastGear:{},loadout:{},activeGroup:{},progression:2,completedRounds:{},tutorialSeen:{},daily:{day:'',count:0,paid:false,rounds:0,roundPaid:false},weekly:{week:'',count:0,paid:false,rounds:0,roundPaid:false}};
try{
 const data=JSON.parse(localStorage.getItem(WALLET_KEY)||'null');
 if(data&&Number.isFinite(data.points)){
  wallet.records=data.records&&typeof data.records==='object'?data.records:{};wallet.salon=data.salon&&typeof data.salon==='object'?data.salon:{day:'',entries:{}};wallet.cosmetics=Array.isArray(data.cosmetics)?data.cosmetics.filter(v=>['ocean','rose','soft'].includes(v)):[];wallet.points=clamp(Math.floor(data.points),0,9999999);wallet.owned=Array.isArray(data.owned)?data.owned.filter(id=>GEAR.some(g=>g.id===id)):[];
  wallet.equipped=data.equipped&&typeof data.equipped==='object'?data.equipped:{};
  wallet.activeGear=data.activeGear&&typeof data.activeGear==='object'?data.activeGear:{};
  wallet.loadout=data.loadout&&typeof data.loadout==="object"?data.loadout:{};
  wallet.activeGroup=data.activeGroup&&typeof data.activeGroup==="object"?data.activeGroup:{};
  wallet.lastGear=data.lastGear&&typeof data.lastGear==='object'?data.lastGear:{};
  wallet.completedRounds=data.completedRounds&&typeof data.completedRounds==='object'?data.completedRounds:{};
  wallet.tutorialSeen=data.tutorialSeen&&typeof data.tutorialSeen==='object'?data.tutorialSeen:{};
  if(data.daily&&typeof data.daily.day==='string'){wallet.daily={day:data.daily.day,count:clamp(Math.floor(Number(data.daily.count)||0),0,10),paid:data.daily.paid===true,rounds:clamp(Math.floor(Number(data.daily.rounds)||0),0,3),roundPaid:data.daily.roundPaid===true,byMode:data.daily.byMode&&typeof data.daily.byMode==='object'?data.daily.byMode:{}}}
  if(data.weekly&&typeof data.weekly.week==='string'){wallet.weekly={week:data.weekly.week,count:clamp(Math.floor(Number(data.weekly.count)||0),0,100),paid:data.weekly.paid===true,rounds:clamp(Math.floor(Number(data.weekly.rounds)||0),0,10),roundPaid:data.weekly.roundPaid===true,byMode:data.weekly.byMode&&typeof data.weekly.byMode==='object'?data.weekly.byMode:{}}}
  if(data.progression!==2){
   // Keep tools previously free for established players, not fresh empty wallets.
   const established=wallet.points>0||wallet.owned.length>0||['skin','ear','beard'].some(m=>localStorage.getItem('seailab.cleanAsmr.test.'+m));
   if(established){for(const item of GEAR.filter(v=>v.basic))if(!wallet.owned.includes(item.id))wallet.owned.push(item.id)}
   for(const m of ['skin','ear','beard']){
    const old=GEAR.find(v=>v.mode===m&&wallet.owned.includes(v.id)&&wallet.equipped[m+'_'+v.tool]===v.id);
    if(old)wallet.activeGear[m]=wallet.lastGear[m]=old.id;
   }
  }
 }
}catch{}
// Public beta: temporary free access, while actual purchase records remain intact.
let openTest=window.ASMR_RELEASE_CHANNEL!=='production';
try{if(window.NativeHaptics?.releaseChannel?.()==='production')openTest=false}catch{}
if(!openTest){document.querySelectorAll('.test-note,.test-game-note').forEach(e=>e.hidden=true);const n=$('#shopBetaNote');if(n)n.textContent='게임 포인트로 장비를 해금하세요'}
const owned=id=>wallet.owned.includes(id)||((openTest||activity==='relax'||activity==='trial'&&id===trialId)&&GEAR.some(g=>g.id===id)),lightTier=()=>owned('ear_lamp2')?2:owned('ear_lamp1')?1:0;
const gearSlot=item=>item.tool??item.slot;
const modeGear=(m=mode)=>GEAR.filter(v=>v.mode===m&&gearSlot(v)!==undefined&&owned(v.id));
const GROUPS={skin:['일반 피지','블랙헤드'],ear:['부드러운 귀지','정밀 제거'],beard:['한 가닥','여러 가닥']};
function groupsFor(item){const slot=gearSlot(item);if(slot===undefined)return [];if(item.mode==='skin')return slot===2||slot===5?[0,1]:[slot===1||slot===4?1:0];if(item.mode==='ear')return slot===5?[0,1]:[slot===1||slot===2?1:0];return [slot===1?0:1]}
function loadout(m=mode){
 const valid=(id,g)=>modeGear(m).some(v=>v.id===id&&groupsFor(v).includes(g));
 let slots=wallet.loadout[m];
 if(!Array.isArray(slots)){
  slots=[null,null];
  // Recover already equipped tools, respecting their actual use.
  for(const v of modeGear(m))if(wallet.equipped[m+'_'+gearSlot(v)]===v.id)for(const g of groupsFor(v))slots[g]=v.id;
  for(const id of [wallet.lastGear[m],wallet.activeGear[m]]){const item=modeGear(m).find(v=>v.id===id);if(item)for(const g of groupsFor(item))slots[g]=id;}
  const old=modeGear(m).find(v=>v.id===wallet.activeGear[m]);wallet.activeGroup[m]=old?groupsFor(old)[0]:0;
 }
 return wallet.loadout[m]=[0,1].map(g=>valid(slots[g],g)?slots[g]:null);
}
function groupNow(m=mode){loadout(m);return wallet.activeGroup[m]===1?1:0}
function groupItem(m,g,effective=true){const v=modeGear(m).find(v=>v.id===loadout(m)[g])||null;return effective&&v?.id==='skin_pack'&&m===mode&&!isNose()?null:v}
function activeItem(){return groupItem(mode,groupNow())}
function gearActive(){const v=activeItem();return v&&!v.basic&&gearSlot(v)===selected?v:null}
function equippedTool(){const v=activeItem();return v&&gearSlot(v)===selected?v:null}
// Pricing is in earned game points. Higher-cost removal tools give both
// more points and lower resistance; lights are navigation upgrades only.
function toolBonus(item=equippedTool()){return item&&gearSlot(item)!==undefined?1+Math.floor(item.price/100):0}
function toolEase(item=equippedTool()){const base=item&&gearSlot(item)!==undefined?Math.max(['skin_aqua','ear_forceps'].includes(item.id)?.40:.52,.91-item.price*.00058):1;const challenge=ordinary&&level%10===0&&grab?.t?.rare?1.15:1;return base*(preferences.easy?.8:1)*challenge}
function toolReward(base,item=equippedTool()){return base+toolBonus(item)}
function equipGroup(g){if(g!==0&&g!==1)return;wallet.activeGroup[mode]=g;renderTools();walletSave();}
const DAILY_GOAL=10,DAILY_REWARD=20;
const MISSION_RULES={daily:[{key:'count',paid:'paid',goal:DAILY_GOAL,reward:DAILY_REWARD,title:'10개 제거하기',detail:'모든 게임의 제거 횟수 합산'},{key:'rounds',paid:'roundPaid',goal:3,reward:45,title:'스테이지 3개 완료',detail:'모든 게임의 완료 스테이지 합산'}],weekly:[{key:'count',paid:'paid',goal:100,reward:150,title:'100개 제거하기',detail:'모든 게임의 제거 횟수 합산'},{key:'rounds',paid:'roundPaid',goal:10,reward:180,title:'스테이지 10개 완료',detail:'모든 게임의 완료 스테이지 합산'}]};
const MISSION_MODES=['skin','ear','beard'],MISSION_MODE_NAMES={common:'공통',skin:'피지',ear:'귀지',beard:'수염'};
const modeMissionRules=(noun,special,goals,rewards)=>[
 {key:'count',paid:'paid',goal:goals[0],reward:rewards[0],title:noun+' '+goals[0]+(noun==='수염'?'가닥':'개')+' 제거',detail:noun+' 게임에서 제거한 개수'},
 {key:'special',paid:'specialPaid',goal:goals[1],reward:rewards[1],title:special+' '+goals[1]+(noun==='수염'?'가닥':'개')+' 제거',detail:noun==='수염'?'맨손 또는 핀셋으로 한 가닥씩 제거':special+'만 별도 집계'},
 {key:'rounds',paid:'roundPaid',goal:goals[2],reward:rewards[2],title:'스테이지 '+goals[2]+'개 완료',detail:noun+' 게임에서 완료한 스테이지'}
];
const GENRE_MISSIONS={
 daily:{skin:modeMissionRules('피지','블랙헤드',[35,15,4],[45,40,60]),ear:modeMissionRules('귀지','단단한 귀지',[30,12,4],[45,40,60]),beard:modeMissionRules('수염','정밀 수염',[60,25,4],[45,40,60])},
 weekly:{skin:modeMissionRules('피지','블랙헤드',[200,90,18],[230,200,280]),ear:modeMissionRules('귀지','단단한 귀지',[180,70,18],[230,200,280]),beard:modeMissionRules('수염','정밀 수염',[350,140,18],[230,200,280])}
};
let missionTab='daily',missionMode='common';
function missionRules(period,m='common'){return m==='common'?MISSION_RULES[period]:GENRE_MISSIONS[period][m]}
function missionState(period,m='common'){
 const state=wallet[period];if(m==='common')return state;
 if(!state.byMode||typeof state.byMode!=='object')state.byMode={};
 if(!state.byMode[m]||typeof state.byMode[m]!=='object')state.byMode[m]={};
 return state.byMode[m];
}

function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function localDay(d=new Date()){return dateKey(d)}
function localWeek(d=new Date()){const monday=new Date(d.getFullYear(),d.getMonth(),d.getDate());monday.setDate(monday.getDate()-(monday.getDay()+6)%7);return dateKey(monday)}
function refreshDaily(){const day=localDay();if(wallet.daily.day!==day)wallet.daily={day,count:0,paid:false,rounds:0,roundPaid:false};}
function refreshWeekly(){const week=localWeek();if(wallet.weekly.week!==week)wallet.weekly={week,count:0,paid:false,rounds:0,roundPaid:false};}
function progressMission(period,index,count,m='common'){const rule=missionRules(period,m)[index],state=missionState(period,m);if(state[rule.paid])return 0;state[rule.key]=Math.min(rule.goal,(Number(state[rule.key])||0)+Math.max(0,Math.floor(Number(count)||0)));if(state[rule.key]<rule.goal)return 0;state[rule.paid]=true;return rule.reward}
function dailyBonus(count){refreshDaily();return progressMission('daily',0,count)}
function missionRemoval(count,special=0,m=null){if(!ordinary)return 0;
 refreshWeekly();let reward=dailyBonus(count)+progressMission('weekly',0,count);
 if(MISSION_MODES.includes(m))for(const period of ['daily','weekly'])reward+=progressMission(period,0,count,m)+progressMission(period,1,Math.min(count,special),m);
 return reward
}
function missionRound(m=null){if(!ordinary)return 0;
 refreshDaily();refreshWeekly();let reward=progressMission('daily',1,1)+progressMission('weekly',1,1);
 if(MISSION_MODES.includes(m))for(const period of ['daily','weekly'])reward+=progressMission(period,2,1,m);
 return reward
}
function missionCompleted(period,m='common'){const state=missionState(period,m);return missionRules(period,m).filter(r=>state[r.paid]===true).length}
function missionTotal(period){return ['common',...MISSION_MODES].reduce((n,m)=>n+missionRules(period,m).length,0)}
function allMissionCompleted(period){return ['common',...MISSION_MODES].reduce((n,m)=>n+missionCompleted(period,m),0)}

function syncDaily(){
 refreshDaily();refreshWeekly();
 const all=allMissionCompleted('daily'),total=missionTotal('daily'),progress=$('#dailyProgress');if(progress)progress.textContent=all+' / '+total+' 완료';const fill=$('#dailyFill');if(fill)fill.style.width=(all/total*100)+'%';
 const missionButton=$('#gameMission');if(missionButton){const done=missionCompleted('daily',mode),limit=missionRules('daily',mode).length;missionButton.classList.toggle('missions-done',done===limit);missionButton.setAttribute('aria-label','미션 · 오늘 '+done+' / '+limit+' 완료')}
 if(!$('#missionView').hidden)renderMissions();
}
function walletSave(){syncDaily();try{if(!sandbox&&!rewardTransaction)localStorage.setItem(WALLET_KEY,JSON.stringify(wallet))}catch{}document.querySelectorAll('.wallet-points').forEach(v=>v.textContent=wallet.points.toLocaleString('en-US'))}
function renderMissions(){
 const period=missionTab,rules=missionRules(period,missionMode),state=missionState(period,missionMode);
 $('#missionPeriod').textContent=period==='daily'?'매일 자정 초기화':'매주 월요일 자정 초기화';
 $('#missionSummary').textContent=missionCompleted(period,missionMode)+' / '+rules.length+' 완료';
 const earned=rules.reduce((sum,r)=>sum+(state[r.paid]?r.reward:0),0);
 $('#missionEarned').textContent=earned+'P / '+rules.reduce((sum,r)=>sum+r.reward,0)+'P';
 for(const name of ['daily','weekly'])$('#mission'+(name==='daily'?'Daily':'Weekly')).setAttribute('aria-pressed',String(name===period));
 document.querySelectorAll('[data-mission-mode]').forEach(btn=>{btn.setAttribute('aria-pressed',String(btn.dataset.missionMode===missionMode));const b=btn.querySelector('small');if(b)b.textContent=missionCompleted(period,btn.dataset.missionMode)+'/'+missionRules(period,btn.dataset.missionMode).length});
 $('#missionCard3').hidden=rules.length<3;
 rules.forEach((r,i)=>{const n=i+1,v=state[r.paid]?r.goal:Math.min(r.goal,Number(state[r.key])||0);
  $('#missionTitle'+n).textContent=r.title;$('#missionDetail'+n).textContent=r.detail;
  $('#missionReward'+n).textContent='+'+r.reward+'P';$('#missionCount'+n).textContent=v+' / '+r.goal;
  $('#missionFill'+n).style.width=(v/r.goal*100)+'%';$('#missionState'+n).textContent=state[r.paid]?'✓ 지급 완료':'진행 중';
  $('#missionCard'+n).classList.toggle('complete',!!state[r.paid]);$('#missionBar'+n).setAttribute('aria-valuenow',String(v));$('#missionBar'+n).setAttribute('aria-valuemax',String(r.goal));
 });
}
function openMissions(){
 if(isPlaying&&!ordinary)return;if(isPlaying){letGo();if(held)drop();if(grab||hairGrab||rupture||rollAnim)return;closeSkinPicker()}
 missionTab='daily';missionMode=isPlaying?mode:'common';$('#missionView').hidden=false;walletSave();$('#closeMission').focus({preventScroll:true})
}
function closeMissions(){$('#missionView').hidden=true;$(isPlaying?'#gameMission':'#menuMission').focus()}
function roundBonus(m,l){return l===1?({skin:35,ear:35,beard:12}[m]):m==='beard'?8+Math.min(l,10):12+Math.min(l,10)}
function grantRound(){if(sandbox)return 0;if(activity==='customer'){if(localDay()!==sessionDay)return 0;const entry=customerEntry();if(entry.paid)return 0;entry.paid=true;roundAward=customerReward(mode);entry.stage=null;wallet.points=clamp(wallet.points+roundAward,0,9999999);walletSave();return roundAward}if((Number(wallet.completedRounds[mode])||0)>=level)return 0;wallet.completedRounds[mode]=level;roundAward=roundBonus(mode,level);roundMissionAward=missionRound(mode);earn(roundAward+roundMissionAward);return roundAward;}
function rareBonus(t){return t.rare?(mode==='beard'?6:12):0}
function syncTutorial(){
 tutorialActive=ordinary&&level===1&&!wallet.tutorialSeen[mode]&&!targets.some(t=>t.done);
 const panel=$('#tutorialPanel');if(!panel)return;panel.hidden=!tutorialActive;if(!tutorialActive)return;
 $('#tutorialTitle').textContent='첫 플레이';
 $('#tutorialCopy').textContent=activeItem()&&mode!=='ear'?gameInstruction():mode==='skin'?'피지를 꾹 누르고 좌우로 움직여 짜세요.':mode==='ear'?'귀를 터치해 들어간 뒤 가상 귀지를 잡고 당기세요.':'수염을 톡 눌러 잡고 천천히 당기세요.';
}
function finishTutorial(){if(!tutorialActive){$('#tutorialPanel').hidden=true;return;}tutorialActive=false;wallet.tutorialSeen[mode]=true;const p=$('#tutorialPanel');if(p)p.hidden=true;walletSave()}

function earn(points){if(!ordinary)return;wallet.points=clamp(wallet.points+Math.max(0,Math.floor(points)),0,9999999);walletSave()}
function pointsFor(t,mm=specimenMM(t,t.length)){const m=Number.isFinite(mm)?Math.max(.1,mm):.1;return mode==='beard'?1+Math.floor(m*.65):mode==='ear'?2+Math.ceil(m*1.25):2+Math.ceil(m*1.4)}
const SHORT_NAMES={beard_gold_flat:'골드 플랫',beard_gold_round:'골드 라운드',beard_gold_slant:'골드 사선',beard_gold_point:'골드 정밀',ear_steel_narrow:'미니 스푼',ear_steel_wide:'스틸 와이드',ear_steel_curve:'곡면 스푼',ear_steel_rings:'트리플 링',ear_steel_spring:'스프링 귀이개',ear_steel_helix:'더블 나선',ear_forceps:'가위형 집게',skin_aqua:'아쿠아 흡입기',skin_onyx_round:'오닉스 원형 링',skin_onyx_oval:'오닉스 타원 링',skin_onyx_micro:'미세 정밀 팁',skin_onyx_fine:'슬림 정밀 팁',skin_onyx_hook:'오닉스 곡선 훅',skin_onyx_tweezer:'오닉스 핀셋',skin_basic_loop:'기본 압출 링',skin_basic_tweezer:'기본 핀셋',skin_tweezer:'정밀 핀셋',skin_vacuum:'전동 흡입기',skin_brush:'실리콘 브러시',skin_pack:'코팩',skin_curved:'곡선 핀셋',ear_basic_spoon:'기본 귀이개',ear_basic_tweezer:'기본 핀셋',ear_tweezer:'귀지 핀셋',ear_vacuum:'전동 흡입기',ear_gel:'젤 귀이개',ear_spiral:'나선 귀이개',ear_curved:'곡선 핀셋',beard_basic_tweezer:'기본 핀셋',beard_basic_wax:'기본 왁스',beard_tweezer:'정밀 핀셋',beard_wax:'와이드 왁스'};
const handChoice={slot:HAND,id:'hand',name:'맨손',hint:'직접 잡고 제거',art:'hand'};
function choiceOf(item){
 const slot=gearSlot(item),hint=item.mode==='skin'?slot===0?'누르고 밀어서 압출':slot===1?'블랙헤드':skinExtra.find(v=>v.slot===slot)?.hint:item.mode==='ear'?slot===0?'부드러운 귀지':slot===1?'단단한 귀지':slot===2?'가상 잔털':earExtra.find(v=>v.slot===slot)?.hint:slot===0?'붙이고 떼기':slot===1?'한 가닥':'설탕 페이스트';
 return {...item,slot,hint,art:item.skinArt,index:item.atlas??GEAR.indexOf(item)};
}
function equipmentChoices(group=groupNow()){return [handChoice,...modeGear().filter(v=>groupsFor(v).includes(group)).map(choiceOf)]}
function selectEquipment(choice,g=groupNow()){
 if(!choice||!equipmentChoices(g).some(v=>v.id===choice.id))return false;
 const id=choice.id;if(id==='skin_pack'&&!isNose()){hint('코팩은 코 라운드에서만 사용할 수 있어요');return false}
 loadout()[g]=id==='hand'?null:id;wallet.activeGroup[mode]=g;
 if(id!=='hand'){wallet.lastGear[mode]=id;if(choice.tool!==undefined)wallet.equipped[mode+'_'+choice.tool]=id}
 closeSkinPicker();renderTools();walletSave();if(tutorialActive)syncTutorial();hint(gameInstruction());return true;
}
function closeSkinPicker(){const panel=$('#skinPicker');if(panel)panel.hidden=true}
function openSkinPicker(group=groupNow()){
 if(grab||held||rupture||rollAnim||hairGrab)return;
 const dialog=$('#skinPicker'),list=$('#skinChoices'),current=groupItem(mode,group,false)?.id||'hand';list.replaceChildren();
 $('#skinPickerTitle').textContent=GROUPS[mode][group]+' 장비 선택';
 for(const item of equipmentChoices(group)){
  const b=document.createElement('button');b.type='button';b.className='skin-choice';b.dataset.equipmentId=item.id;b.dataset.equipmentGroup=String(group);const icon=document.createElement('span');icon.className='tool-art'+(item.id==='beard_sugar'?' sugar-art':'');if(item.art){icon.style.backgroundImage='url('+skinIcon(item.art)+')';icon.style.backgroundSize='cover';icon.style.backgroundPosition='center'}else{icon.style.setProperty('--gear-pos',(item.index%3*50)+'% '+(Math.floor(item.index/3)*50)+'%')}
  const label=document.createElement('span');label.textContent=item.name;const state=document.createElement('small');const unavailable=item.id==='skin_pack'&&!isNose();state.textContent=unavailable?'코 라운드 전용':(current===item.id?'장착 중 · ':'')+(mode==='skin'?(item.id==='hand'||groupsFor(item).length===2?'공용 · ':GROUPS[mode][group]+' 전용 · '):'')+item.hint+(item.id!=='hand'&&ordinary?' · +'+toolBonus(item)+'P/개':'');b.disabled=unavailable;label.append(state);b.append(icon,label);b.onclick=()=>selectEquipment(item,group);list.append(b)
 }
 dialog.hidden=false;
}
function renderTools(){
 const root=$('#tools'),group=groupNow(),current=activeItem();
 selected=current?gearSlot(current):HAND;if(mode!=='beard'||selected!==2)sugarPatch=sugarGesture=null;if(mode!=='skin'||selected!==4)packPatch=null;wallet.activeGear[mode]=current?.id||null;
 if(mode==='ear')Canal.setLight(Math.max(lightTier(),current?.id==='ear_led'?1:0));
 root.classList.remove('three','skin-scroll','hand-only');root.classList.add('skin-loadout');
 root.innerHTML=[0,1].map(i=>{const saved=groupItem(mode,i,false),item=groupItem(mode,i),t=item?choiceOf(item):handChoice,active=group===i;
 return '<div class="loadout-card'+(active?' current':'')+'"><button type="button" class="tool '+(active?'active':'')+(t.id!=='hand'?' upgraded':'')+'" data-tool="'+t.slot+'" data-loadout-group="'+i+'" data-gear-choice="'+t.id+'" aria-pressed="'+active+'" aria-label="'+GROUPS[mode][i]+' '+t.name+'"><span class="tool-art'+(t.id==='beard_sugar'?' sugar-art':'')+'" aria-hidden="true" style="'+(t.art?'background-image:url('+skinIcon(t.art)+');background-size:cover;background-position:center;filter:none':'--gear-pos:'+(t.index%3*50)+'% '+(Math.floor(t.index/3)*50)+'%')+'"></span><span class="tool-copy"><small>'+GROUPS[mode][i]+'</small><span>'+(SHORT_NAMES[t.id]||t.name)+'</span><small>'+(saved&&!item?'코팩: 코 전용':!ordinary?'포인트 없음':item?'+'+toolBonus(item)+'P / 개':'기본 보상')+'</small></span></button><button type="button" class="tool-change" data-change-group="'+i+'" aria-label="'+GROUPS[mode][i]+' 장비 변경">변경</button></div>'}).join('');
 document.querySelectorAll('[data-gear-choice]').forEach(v=>{let timer=0,fired=false,origin=null;const idx=Number(v.dataset.loadoutGroup),stop=()=>{clearTimeout(timer);timer=0;origin=null};
  v.addEventListener('pointerdown',e=>{if(e.button!==0)return;stop();fired=false;origin={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{fired=true;openSkinPicker(idx);buzz(12)},450)});
  v.addEventListener('pointermove',e=>{if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>12)stop()});for(const name of ['pointerup','pointercancel','pointerleave'])v.addEventListener(name,stop);
  v.addEventListener('contextmenu',e=>{e.preventDefault();stop();fired=true;openSkinPicker(idx)});
  v.onclick=()=>{if(fired){fired=false;return}if(grab||held||rupture||rollAnim||hairGrab)return;equipGroup(idx);hint(gameInstruction())};
 });
 document.querySelectorAll('[data-change-group]').forEach(v=>v.onclick=()=>openSkinPicker(Number(v.dataset.changeGroup)));
}
function applyGear(id,group=null){
 if(sandbox&&!owned(id))return false;const item=GEAR.find(i=>i.id===id);if(!item||group!==null&&!groupsFor(item).includes(group))return false;
 if(!owned(id)){if(item.requires&&!owned(item.requires)||wallet.points<item.price)return false;wallet.points-=item.price;wallet.owned.push(id)}
 if(gearSlot(item)!==undefined){
  const m=item.mode,allowed=groupsFor(item),g=group!==null?group:allowed.includes(groupNow(m))?groupNow(m):allowed[0],slots=loadout(m);
  // Shared equipment can be equipped to the other category via its own picker.
  slots[g]=id;if(group===null)for(const other of allowed)if(!slots[other])slots[other]=id;wallet.loadout[m]=slots;wallet.activeGroup[m]=g;wallet.lastGear[m]=id;
  if(item.tool!==undefined)wallet.equipped[m+'_'+item.tool]=id;
 }
 if(mode==='ear'&&isPlaying)Canal.setLight(lightTier());if(isPlaying){renderTools();if(tutorialActive)syncTutorial();hint(gameInstruction())}walletSave();return true;
}
// ---- premium equipment storefront ----
const SHOP_CATEGORIES={all:'모든 장비',skin:'피지 장비',ear:'귀지 장비',beard:'수염 장비',owned:'내 장비'};
const SHOP_TYPES={skin:'피지',ear:'귀지',beard:'수염'};
let shopFilter=mode;
const shopText=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
const legacyGearIcons={};
function gearIcon(item){if(item.skinArt)return skinIcon(item.skinArt);if(item.id==='beard_sugar')return null;if(legacyGearIcons[item.id])return legacyGearIcons[item.id];const img=document.createElement('canvas');img.width=img.height=160;const ctx=img.getContext('2d'),bg=ctx.createRadialGradient(78,67,4,80,80,114);bg.addColorStop(0,'#edf2e9');bg.addColorStop(1,'#a7bdb5');ctx.fillStyle=bg;ctx.fillRect(0,0,160,160);ctx.shadowColor='#36574a45';ctx.shadowBlur=3;ctx.shadowOffsetY=2;const slot=gearSlot(item),premium=!item.basic,metal=ctx.createLinearGradient(50,20,110,130);metal.addColorStop(0,premium?'#b9d9d3':'#a4b4b7');metal.addColorStop(.5,'#ffffff');metal.addColorStop(1,premium?'#619c94':'#61767b');ctx.lineCap='round';ctx.strokeStyle=metal;ctx.fillStyle=metal;
 if(slot===undefined){ctx.lineWidth=premium?14:9;ctx.beginPath();ctx.moveTo(65,125);ctx.lineTo(91,56);ctx.stroke();const beam=ctx.createRadialGradient(95,41,2,95,41,item.id.includes('2')?48:32);beam.addColorStop(0,'#fff7b7');beam.addColorStop(1,'#fff7b700');ctx.fillStyle=beam;ctx.fillRect(36,0,124,100);ctx.fillStyle='#fff6bd';ctx.beginPath();ctx.arc(94,43,item.id.includes('2')?17:12,0,TAU);ctx.fill()}
 else if(item.mode==='beard'&&slot===0){ctx.save();ctx.translate(80,80);ctx.rotate(-.22);ctx.fillStyle='#f5dfb9';ctx.fillRect(premium?-51:-34,-54,premium?102:68,108);ctx.fillStyle='#dba96c';ctx.fillRect(premium?-43:-27,-42,premium?86:54,78);ctx.restore()}
 else if(slot===0){ctx.lineWidth=premium?11:7;ctx.beginPath();ctx.moveTo(73,139);ctx.lineTo(91,55);ctx.stroke();ctx.lineWidth=premium?5:3;ctx.beginPath();ctx.ellipse(94,40,item.mode==='ear'?10:15,item.mode==='ear'?18:13,.2,0,TAU);item.mode==='ear'?ctx.fill():ctx.stroke()}
 else if(slot===2){Art.tool(ctx,'tweezers',78,24,-.17,.44,.5,false);ctx.fillStyle='#ddb66a';ctx.fillRect(65,78,12,40)}
 else{ctx.lineWidth=premium?9:6;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(80+side*2,138);ctx.quadraticCurveTo(80+side*(premium?20:13),70,80+side*(item.mode==='ear'?4:7),23);ctx.stroke()}if(item.mode==='beard'){ctx.fillStyle='#e0bb78';ctx.fillRect(74,98,12,28)}}
 return legacyGearIcons[item.id]=img.toDataURL('image/png')}
function shopArt(item){const a=shopText('div','gear-art'+(item.id==='beard_sugar'?' sugar-art':'')),icon=gearIcon(item);if(icon){a.style.backgroundImage='url('+icon+')';a.style.backgroundSize='cover';a.style.backgroundPosition='center'}a.setAttribute('role','img');a.setAttribute('aria-label',item.name+' 장비 일러스트');return a}
function gearStatus(item,group=null){
 const have=owned(item.id),equip=have&&gearSlot(item)!==undefined&&(group===null?loadout(item.mode).includes(item.id):loadout(item.mode)[group]===item.id);
 const blocked=!!item.requires&&!owned(item.requires),missing=have?0:Math.max(0,item.price-wallet.points);
 return {have,equip,blocked,missing,available:!have&&!blocked&&missing===0};
}
function shopAction(item,s,featured=false,group=null){
 const btn=shopText('button','shop-action'+(s.have?' is-owned':''));
 btn.type='button';btn.dataset.gearId=item.id;if(group!==null)btn.dataset.shopGroup=String(group);
 const packUnavailable=item.id==='skin_pack'&&mode==='skin'&&!isNose();
 btn.textContent=s.have?(packUnavailable?'코 라운드 전용':gearSlot(item)===undefined?'해금 완료':s.equip?'장착 중':'장착'):s.blocked?'선행 장비 필요':s.missing>0?(featured?'포인트 모으기':'포인트 부족'):'구매하기';
 btn.disabled=s.have?(packUnavailable||gearSlot(item)===undefined||s.equip):s.blocked||s.missing>0;
 btn.setAttribute('aria-label',item.name+' '+btn.textContent);
 btn.onclick=()=>{if(applyGear(item.id,group)){const msg=$('#shopMessage');msg.textContent=s.have?'장비 설정을 변경했어요.':item.name+' 획득 완료!'+(packUnavailable?' 코 라운드에서 사용할 수 있어요.':'');renderShop();window.clearTimeout(shopMessageTimer);shopMessageTimer=window.setTimeout(()=>{msg.textContent=''},3200)}};
 return btn;
}
let shopMessageTimer=0;
function renderShopFeature(items){
 const box=$('#shopFeature');box.replaceChildren();
 // Recommend the next attainable upgrade in the visible category, keeping dependencies honest.
 const item=items.filter(g=>!owned(g.id)&&(!g.requires||owned(g.requires))).sort((a,b)=>a.price-b.price)[0];
 if(!item||shopFilter==='owned'){box.hidden=true;return}
 box.hidden=false;const s=gearStatus(item),copy=shopText('div','shop-feature-copy');
 copy.append(shopText('span','shop-feature-label','다음 추천 장비'),shopText('h3','',item.name),shopText('p','',item.desc+(gearSlot(item)!==undefined?' · 제거당 +'+toolBonus(item)+'P':'')));
 const price=shopText('div','shop-feature-price',String(item.price));price.append(shopText('small','','P'));
 copy.append(price);
 if(s.missing>0){const prog=shopText('div','shop-feature-progress'),bar=shopText('i');bar.style.width=Math.min(100,Math.round(wallet.points/item.price*100))+'%';prog.append(bar);copy.append(prog,shopText('span','shop-feature-meta',s.missing+'P 더 모으면 획득'))}
 else copy.append(shopAction(item,s,true));
 box.append(copy,shopArt(item));
}
function gearRole(item){const slot=gearSlot(item);if(slot===undefined)return '탐색';if(item.mode==='skin')return slot===2||slot===5?'속도 · 연속 흡입':slot===4?'범위 · 코 전용':slot===3?'범위 · 문지르기':slot===0?'밀착 압출':'정밀 그립';if(item.mode==='ear')return slot===3?'속도 · 부드러운 귀지':slot===4?'점착 · 부드러운 귀지':slot===5?'나선 · 회전':slot===0?'넓은 접촉':'정밀 그립';return slot===2?'자유 도포 · 넓은 범위':slot===0?(item.id==='beard_wax'?'넓은 범위':'부분 정리'):'정밀 · 한 가닥'}
function shopCard(item,group=null){
 const s=gearStatus(item,group),card=shopText('article','shop-card'+(s.have?' has-item':''));
 card.dataset.gear=item.id;if(group!==null)card.dataset.shopGroup=String(group);
 const art=shopArt(item),shared=groupsFor(item).length===2,label=s.equip?'장착 중':s.have?'보유 중':shared?'공용 장비':item.requires?'업그레이드':'';if(label)art.append(shopText('span','gear-tag'+(s.have?' owned':''),label));
 const role=gearRole(item);const info=shopText('div','shop-info'),name=shopText('strong','',item.name),desc=shopText('small','',role+' · '+item.desc+(gearSlot(item)!==undefined?' · 제거당 +'+toolBonus(item)+'P · 저항 '+Math.round((1-toolEase(item))*100)+'% 감소':''));
 const priceLine=shopText('div','shop-price-line');const price=shopText('span','shop-price',s.have?(openTest?'무료':'보유'):String(item.price));if(!s.have)price.append(shopText('span','',' P'));
 const req=GEAR.find(g=>g.id===item.requires);
 const state=shopText('span','shop-state'+(s.available?' ready':''),s.equip?'장착 중':s.have?(openTest?'무료 해금':'구매 완료'):s.blocked?(req?req.name+' 필요':'선행 장비 필요'):s.missing>0?s.missing+'P 부족':'구매 가능');
 priceLine.append(price,state);info.append(name,desc,priceLine,shopAction(item,s,false,group));if(gearSlot(item)!==undefined&&!sandbox){const tryBtn=shopText('a','try-gear','직접 체험');tryBtn.href='?mode='+item.mode+'&activity=trial&gear='+encodeURIComponent(item.id);tryBtn.setAttribute('aria-label',item.name+' 무료 체험');tryBtn.onclick=()=>saveStage();info.append(tryBtn)}
 card.append(art,info);return card
}
function shopColumns(items,m){
 return [0,1].map(g=>items.filter(item=>item.mode===m&&groupsFor(item).includes(g)).sort((a,b)=>a.price-b.price))
}
function renderShop(){
 walletSave();
 const list=$('#shopList'),items=GEAR.filter(item=>shopFilter==='all'||(shopFilter==='owned'?owned(item.id):item.mode===shopFilter)),grouped=!!GROUPS[shopFilter];
 $('#shopOwnedCount').textContent=items.filter(g=>owned(g.id)).length+' / '+items.length;
 $('#shopCategory').textContent=SHOP_CATEGORIES[shopFilter];$('#shopCount').textContent=items.length+'종';
 document.querySelectorAll('[data-shop-filter]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.shopFilter===shopFilter)));
 if(grouped){$('#shopFeature').hidden=true;$('#shopFeature').replaceChildren()}else renderShopFeature(items);
 list.replaceChildren();list.classList.toggle('shop-grouped',grouped);
 if(!items.length){list.append(shopText('div','shop-empty','아직 보유한 장비가 없어요. 플레이하면서 포인트를 모아 첫 장비를 획득해 보세요!'));return}
 if(!grouped){for(const item of items)list.append(shopCard(item));return}
 const columns=shopColumns(items,shopFilter);
 for(let g=0;g<2;g++){
  const section=shopText('section','shop-group');section.dataset.shopColumn=String(g);
  const heading=shopText('header','shop-group-head'),title=shopText('h3','',GROUPS[shopFilter][g]),n=shopText('small','',columns[g].length+'종');
  heading.append(title,n);section.append(heading);
  const cards=shopText('div','shop-group-cards');for(const item of columns[g])cards.append(shopCard(item,g));section.append(cards);list.append(section)
 }
 const utility=items.filter(item=>!groupsFor(item).length);
 if(utility.length){const section=shopText('section','shop-utility');const heading=shopText('header','shop-group-head');heading.append(shopText('h3','','공용 조명'),shopText('small','',utility.length+'종'));section.append(heading);const cards=shopText('div','shop-group-cards');for(const item of utility.sort((a,b)=>a.price-b.price))cards.append(shopCard(item));section.append(cards);list.append(section)}
}
function openShop(){if(sandbox)return;
 if(!isPlaying)return;letGo();if(held)drop();if(grab||hairGrab||rupture||rollAnim)return;closeSkinPicker();
 shopFilter=mode;$('#shopMessage').textContent='';renderShop();
 $('#shopView').hidden=false;$('#shopView').scrollTop=0;$('#closeShop').focus({preventScroll:true});
}
document.querySelectorAll('[data-shop-filter]').forEach(btn=>btn.onclick=()=>{shopFilter=btn.dataset.shopFilter;renderShop()});
$('#gameShop').onclick=openShop;
$('#closeShop').onclick=()=>{$('#shopView').hidden=true;window.clearTimeout(shopMessageTimer);$('#gameShop').focus()};
$('#gameMission').onclick=$('#menuMission').onclick=openMissions;
$('#closeMission').onclick=closeMissions;
$('#missionView').onclick=e=>{if(e.target===$('#missionView'))closeMissions()};
$('#missionDaily').onclick=()=>{missionTab='daily';walletSave()};
$('#missionWeekly').onclick=()=>{missionTab='weekly';walletSave()};
document.querySelectorAll('[data-mission-mode]').forEach(btn=>btn.onclick=()=>{missionMode=btn.dataset.missionMode;walletSave()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)walletSave()});
if(typeof setInterval==='function')setInterval(()=>{if(wallet.daily.day!==localDay()||wallet.weekly.week!==localWeek())walletSave()},30000);
walletSave();

// ---- preference controls; specimen length remains the score input, not a collection ----
function specimenMM(t,length){return Math.max(.1,Math.round((mode!=='ear'||t.canal?length/30:Math.max(1,(t.size||.15)*100)*length/900)*10)/10)}
function syncPreferences(){
 $('#soundToggle').setAttribute('aria-checked',String(preferences.sound));
 $('#vibrationToggle').setAttribute('aria-checked',String(preferences.vibration));
 document.querySelectorAll('[data-visual]').forEach(v=>v.setAttribute('aria-pressed',String(v.dataset.visual===preferences.visual)));
 document.documentElement.classList.toggle('toon-mode',toon());
 $('#volumeLevel').value=preferences.volume;$('#volumeValue').textContent=preferences.volume+'%';$('#vibrationLevel').value=preferences.vibrationStrength;$('#vibrationValue').textContent=preferences.vibrationStrength+'%';$('#autoZoomToggle').setAttribute('aria-checked',String(preferences.autoZoom));$('#leftHandToggle').setAttribute('aria-checked',String(preferences.leftHand));$('#easyToggle').setAttribute('aria-checked',String(preferences.easy));$('#brightnessLevel').value=preferences.brightness;$('#brightnessValue').textContent=preferences.brightness+'%';document.documentElement.style.setProperty('--game-brightness',preferences.brightness/100);document.documentElement.dataset.theme=preferences.theme;
}
function openSettings(){$('#gameHelp').hidden=!isPlaying;if(isPlaying){cancelInput();saveStage();strain(0)}$('#settingsView').hidden=false;syncPreferences();$('#closeSettings').focus()}
$('#menuSettings').onclick=$('#gameSettings').onclick=openSettings;
function closeSettings(){$('#settingsView').hidden=true;$(isPlaying?'#gameSettings':'#menuSettings').focus()}
$('#volumeLevel').oninput=e=>{preferences.volume=clamp(Number(e.target.value),0,100);savePreferences();syncPreferences();strain(0)};
$('#volumeLevel').onchange=()=>sound('grip',.5);
$('#vibrationLevel').oninput=e=>{preferences.vibrationStrength=clamp(Number(e.target.value),0,100);savePreferences();syncPreferences()};
$('#vibrationLevel').onchange=()=>buzz(28);
$('#autoZoomToggle').onclick=()=>{preferences.autoZoom=!preferences.autoZoom;savePreferences();syncPreferences()};
$('#gameHelp').onclick=()=>{if(!isPlaying)return;closeSettings();$('#tutorialPanel').hidden=false;$('#tutorialTitle').textContent='조작 방법';$('#tutorialCopy').textContent=gameInstruction();};

$('#closeSettings').onclick=$('#doneSettings').onclick=closeSettings;
$('#soundToggle').onclick=()=>{preferences.sound=!preferences.sound;muted=!preferences.sound;savePreferences();syncPreferences();if(muted)strain(0);else sound('grip')};
$('#vibrationToggle').onclick=()=>{preferences.vibration=!preferences.vibration;savePreferences();syncPreferences();if(preferences.vibration)buzz(18);else stopBuzz()};
document.querySelectorAll('[data-visual]').forEach(v=>v.onclick=()=>{if(isPlaying)saveStage();preferences.visual=v.dataset.visual==='toon'?'toon':'real';savePreferences();syncPreferences();if(isPlaying)resume();});
syncPreferences();
if(!isPlaying){
 const thumb=$('.toon-thumb');
 thumb.style.backgroundImage='url("'+Art.toonCharacter('NOSE · MACRO').toDataURL('image/webp',.85)+'")';
 document.querySelectorAll('.mode-card img').forEach(img=>{
  const src=img.getAttribute('src'),name=src.split('/').pop().replace('.webp','');
  function preview(){if(!toon()){img.src=src+'?v=20261230-15';return}const key=name.startsWith('nose')?'NOSE · TIP':name==='ear'?'LEFT EAR':name;img.src=Art.toonCharacter(key).toDataURL('image/webp',.85)}
  document.querySelectorAll('[data-visual]').forEach(v=>v.addEventListener('click',preview));preview();
 });
}
// Legacy local records are no longer read or written; do not erase existing player data.
window.closeAppOverlay=()=>{if(!$('#missionView').hidden){closeMissions();return true}if(!$('#skinPicker').hidden){closeSkinPicker();return true}if(!$('#shopView').hidden){$('#closeShop').onclick();return true}if(!$('#settingsView').hidden){closeSettings();return true}return false};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&window.closeAppOverlay())e.preventDefault()});

// ---- frame ----
function drawWax(t){ // earwax that peels off with sticky threads
 const q=toScreen(t.x,t.y),size=t.r*cam.s*2.55,on=grab?.t===t,p=t.p;
 if(!on){shaded(t,q.x,q.y,size,t.angle+(t.rolls?1.5:0));return}
 const root=on?rootAt():q,out=on?tipAt():{x:q.x+Math.cos(t.dir)*p*t.length*.35,y:q.y+Math.sin(t.dir)*p*t.length*.35},r=t.r*cam.s,rand=rng(t.seed+5);
 g.save();g.globalAlpha=(1-p)*.55;sprite(g,capOf(t),root.x,root.y,size*.82,t.angle+.4);g.restore();
 for(let i=0;i<(t.type||t.rolls?0:4);i++){
  const a=rand()*TAU,d=r*(.2+rand()*.6),snap=.3+rand()*.68,bx=root.x+Math.cos(a)*d,by=root.y+Math.sin(a)*d,tx=out.x+Math.cos(a)*d*.7,ty=out.y+Math.sin(a)*d*.7;if(p>snap||p<.02)continue;
  const thin=(1-p/snap),w=(1.2+thin*r*.3),mx=(bx+tx)/2,my=(by+ty)/2+3;g.lineCap='round';
  g.strokeStyle=t.type?'#6d3d18cc':'#a8631ccc';g.lineWidth=w+1;g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(mx,my,tx,ty);g.stroke();
  g.strokeStyle=t.type?'#b57b3ecc':'#f0b04acc';g.lineWidth=w*.5;g.beginPath();g.moveTo(bx-w*.15,by-w*.15);g.quadraticCurveTo(mx-w*.15,my-w*.15,tx-w*.15,ty-w*.15);g.stroke();
 }
 if(t.form==='flake'&&p>.18){g.save();for(let i=0;i<4;i++){const v=clamp((p-.18-i*.13)*2.2,0,1);if(!v)continue;const a=rand()*TAU,d=(r*.25+r*.7*v);g.globalAlpha=(1-v)*.85;sprite(g,capOf(t),root.x+Math.cos(a)*d,root.y+Math.sin(a)*d+v*v*13,Math.max(3,r*.56*(1-v*.3)),a+v*2)}g.restore()}
 const lift=3+p*7;g.fillStyle='rgba(50,18,8,.10)';for(const k of [1,.85,.65]){g.beginPath();g.ellipse(out.x+lift*.7,out.y+lift,size*.42*k,size*.34*k,t.angle,0,TAU);g.fill()}
 sprite(g,capOf(t),out.x,out.y,size*(1+.04*p),t.angle+(on?Math.sin(p*4)*.32+grab.loose*.3:0));
}
function dive(){phase='dive';diveAge=0;sound('grip');wake();hint('라이트를 켜고 들어갑니다…')}
function enter(){
 phase='canal';diveAge=0;fitSkin();const next=targets.filter(t=>!t.done).reduce((m,t)=>Math.min(m,t.z),1e9);Canal.z=clamp(next-Canal.NEAR-1.1,0,Canal.end);
 cam=home();camTo=null;earCursor={x:W/2,y:H*.65};earPointer=null;lamp={x:W/2,y:H/2};rest.angle=null;blocked=0;idleFrom=performance.now();sound('tick',.6);hint(earInstruction());
 if(toon())skin.photo(Art.toonCharacter('LEFT EAR',customer));else photo('nose').then(im=>{if(phase==='canal')skin.photo(customer&&Art.customerPhoto?Art.customerPhoto(im,'CANAL',customer):im)}).catch(()=>{});
}
function travel(dt,now){ // move along the canal and place every piece of wax on screen
 if(explore){
  explore.age+=dt;const next=targets.filter(t=>!t.done).reduce((m,t)=>Math.min(m,t.z),1e9),stop=Math.min(next,Canal.end+.6)-Canal.NEAR,room=stop-Canal.z;
  if(explore.age>.18&&room>0){Canal.z+=Math.min(room,dt*.68*clamp((explore.age-.18)*2.5,0,1)*clamp(room*2.2,.18,1));strain(.1);blocked=0;hint('귓속으로 들어가는 중…')}
  else if(room<=.02){strain(0);blocked+=dt;const t=targets.find(t=>!t.done&&t.z===next);hint(t&&t.found?earInstruction():handMode()?'근처에 귀지가 있어요. 손끝을 움직여 보세요':'근처에 귀지가 있어요. 장비를 움직여 보세요')}
 }
 Canal.view(W,H,grab||held||hairGrab||rollAnim?0:dt);
 const aim=hairGrab?hairGrab.at:grab?{x:grab.t.x,y:grab.t.y}:held?{x:held.t.x,y:held.t.y}:earCursor||{x:W/2,y:H*.5},k=1-Math.exp(-dt*(explore||grab?11:3));
 lamp.x+=(aim.x-lamp.x)*k;lamp.y+=(aim.y-lamp.y)*k;
 for(const t of targets){
  if(t===held?.t)continue;const q=Canal.project(t.pos);t.near=q.k;if(q.k<.3){t.seen=0;continue}
  if(grab?.t!==t){t.r=Canal.uniforms().focal*t.size*mix(.76,1,growth(level))/q.k;const d=t.rolls?clamp(t.r*.85,8,35):0;t.x=q.x+(t.seed%2?1:-1)*d*.65;t.y=q.y+d}
  t.seen=Canal.seen(t.pos);const l=Canal.lit(t.pos,lamp);t.light=grab?.t===t?1:l.light;
  if(!t.done&&!t.found&&t.seen>.6&&l.spot>.55&&q.k<3.6){t.found=true;t.glint=now;sound('found')}
 }
 if(explore&&earCursor)tryEarContact(earCursor,earCursor);
}
function shaded(t,x,y,size,angle){ // the same sprite, darkened by how little lamp light reaches it
 let s=t.dark;if(!s){s=t.dark=Art.make(132,132);const k=s.getContext('2d');k.drawImage(capOf(t),0,0);k.globalCompositeOperation='source-in';k.fillStyle='#1c0705';k.fillRect(0,0,132,132)}
 const f=g.createRadialGradient(x+size*.06,y+size*.1,size*.15,x+size*.06,y+size*.1,size*.62);f.addColorStop(0,'rgba(20,4,2,.55)');f.addColorStop(1,'rgba(20,4,2,0)');g.fillStyle=f;g.beginPath();g.arc(x+size*.06,y+size*.1,size*.62,0,TAU);g.fill();
 const show=t.seen*(toon()?(.78+.22*clamp(t.light*4,0,1)):(.62+.38*clamp(t.light*4,0,1)));g.globalAlpha=show;sprite(g,capOf(t),x,y,size,angle);g.globalAlpha=show*clamp(1-t.light,0,toon()?.48:.95);sprite(g,s,x,y,size,angle);g.globalAlpha=1;
}
function drawLamp(tip,angle,on){ // the light clipped to the tool, with its beam
 const back=96,x=tip.x-Math.sin(angle)*back,y=tip.y+Math.cos(angle)*back;
 g.save();g.translate(x,y);g.rotate(angle);g.globalCompositeOperation='lighter';
 let f=g.createLinearGradient(0,-14,0,-back-30);f.addColorStop(0,'rgba(255,236,196,'+.26*on+')');f.addColorStop(1,'rgba(255,236,196,0)');g.fillStyle=f;g.beginPath();g.moveTo(-6,-14);g.lineTo(-52,-back-30);g.lineTo(52,-back-30);g.lineTo(6,-14);g.fill();
 g.globalCompositeOperation='source-over';
 if(toon()){g.fillStyle='#485b68';g.strokeStyle='#2d374e';g.lineWidth=3;g.beginPath();g.roundRect?g.roundRect(-12,-10,24,35,6):g.rect(-12,-10,24,35);g.fill();g.stroke();g.fillStyle='#9cc5c8';g.fillRect(-8,3,16,5);g.fillStyle='#fff0bb';g.beginPath();g.ellipse(0,-9,9,5,0,0,TAU);g.fill();g.restore();return;}
 f=g.createLinearGradient(-13,0,13,0);[[0,'#15191a'],[.3,'#6c7678'],[.42,'#aeb8b9'],[.6,'#3b4345'],[1,'#0d1011']].forEach(s=>f.addColorStop(...s));
 g.fillStyle=f;g.beginPath();g.roundRect?g.roundRect(-11,-8,22,34,5):g.rect(-11,-8,22,34);g.fill();g.fillStyle='#0b0e0f';g.fillRect(-13,6,26,4);g.fillRect(-13,15,26,4);
 g.fillStyle='#fffdf2';g.beginPath();g.ellipse(0,-8,9,4,0,0,TAU);g.fill();
 g.globalCompositeOperation='lighter';f=g.createRadialGradient(0,-10,1,0,-10,38);f.addColorStop(0,'rgba(255,246,220,'+.95*on+')');f.addColorStop(.25,'rgba(255,232,186,'+.38*on+')');f.addColorStop(1,'rgba(255,220,160,0)');g.fillStyle=f;g.beginPath();g.arc(0,-10,38,0,TAU);g.fill();g.restore();
}
// Narrow flexible strands for the beard and unlocked virtual ear hairs.
function drawHairLine(ctx,pts,width,bulb=false){
 if(!pts||pts.length<2)return;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';const paint=(ox,oy,w,color)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x+ox,p.y+oy):ctx.moveTo(p.x+ox,p.y+oy));ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()};
 if(toon()){width=Math.max(2,width*1.25);paint(0,0,width+2.5,'#fff2d5');paint(0,0,width+1,'#292b35');paint(-width*.10,-width*.11,width*.36,'#817e90');}
 else{paint(1.2,1.5,width+1,'#24180f55');paint(0,0,width,'#28201e');paint(-width*.14,-width*.18,width*.34,'#7a6a60');}if(bulb){const q=pts.at(-1);const prev=pts.at(-2),a=Math.atan2(q.y-prev.y,q.x-prev.x);ctx.fillStyle=toon()?'#ffe1b5':'#b5a28e';ctx.beginPath();ctx.ellipse(q.x,q.y,width*1.5,width*.62,a,0,TAU);ctx.fill();if(toon()){ctx.strokeStyle='#a47761';ctx.lineWidth=1;ctx.stroke()}ctx.fillStyle=toon()?'#5c3d4e':'#31261f';ctx.beginPath();ctx.ellipse(q.x,q.y,width*.65,width*.43,a,0,TAU);ctx.fill()}ctx.restore();
}
function drawBeardTarget(t){
 const q=toScreen(t.x,t.y),r=t.r*cam.s,angle=t.angle+.4,L=clamp(t.length*.32*cam.s,toon()?12:6,32);
 const bend=t.form==='curly'?L*.27:t.form==='coarse'?L*.10:L*.035;const pts=Array.from({length:9},(_,i)=>{const u=i/8,offset=Math.sin(u*Math.PI)*(t.seed%2?1:-1)*bend;return{x:q.x+Math.cos(angle)*L*(1-u)-Math.sin(angle)*offset,y:q.y+Math.sin(angle)*L*(1-u)+Math.cos(angle)*offset}});
 if(toon()){g.save();g.fillStyle='#fff0d9';g.strokeStyle='#47837a';g.lineWidth=1.7;g.beginPath();g.arc(q.x,q.y,Math.max(4.5,r*.7),0,TAU);g.fill();g.stroke();g.restore()}else{g.fillStyle='#3a1f1b6b';g.beginPath();g.ellipse(q.x,q.y,r*.48,r*.33,angle,0,TAU);g.fill()}drawHairLine(g,pts,clamp(r*(t.form==='coarse'?.29:t.form==='fine'?.14:.20),.8,3.2));
}
function drawStrip(root,tip,batch,progress,removed=false,shape=null){
 const x=mix(root.x,tip.x,progress*.76),y=mix(root.y,tip.y,progress*.76),w=shape?.w||104,h=shape?.h||58,rot=0;
 g.save();g.translate(x,y);g.rotate(rot);g.shadowColor='#38271f55';g.shadowBlur=9;g.shadowOffsetY=4;const f=g.createLinearGradient(0,-h/2,0,h/2);f.addColorStop(0,'#fff5db');f.addColorStop(1,'#c9a881');g.fillStyle=f;g.beginPath();g.roundRect?g.roundRect(-w/2,-h/2,w,h,5):g.rect(-w/2,-h/2,w,h);g.fill();g.shadowBlur=0;g.shadowOffsetY=0;if(toon()){g.strokeStyle='#a47566';g.lineWidth=2;g.stroke();}
 const rng0=rng((batch?.length||0)*91+1);for(let i=0;i<18;i++){const a=-w/2+3+rng0()*(w-6),b=-h/2+3+rng0()*(h-6);g.strokeStyle='#b996633c';g.lineWidth=.6;g.beginPath();g.moveTo(a,b);g.lineTo(a+3,b+.3);g.stroke()}
 if(!removed&&progress>.05){const fold=w*progress*.65;g.fillStyle='#f5e6cb';g.beginPath();g.moveTo(w/2,-h/2);g.quadraticCurveTo(w/2-fold*.68,-h/2-12,w/2-fold,-h/2+4);g.lineTo(w/2-fold,h/2-4);g.quadraticCurveTo(w/2-fold*.68,h/2+8,w/2,h/2);g.fill();g.strokeStyle='#a88b685c';g.lineWidth=1;g.beginPath();g.moveTo(w/2-fold,-h/2+4);g.lineTo(w/2-fold,h/2-4);g.stroke()}
 if(removed)for(let i=0;i<1+(batch?.length||0);i++){const a=(rng0()-.5)*(w-20),b=(rng0()-.5)*(h-18);drawHairLine(g,[{x:a-8,y:b-7},{x:a-2,y:b-2},{x:a+6,y:b+7}],1.5,true)}g.restore();
}
function drawSugarPatch(patch,offset={x:0,y:0},removed=false,hairs=[]){
 if(!patch)return;const radius=patch.radius*cam.s;g.save();g.translate(offset.x,offset.y);g.lineCap='round';g.lineJoin='round';
 function strokes(width,style){g.lineWidth=width;g.strokeStyle=style;for(const st of patch.strokes){if(!st.length)continue;g.beginPath();const a=toScreen(st[0].x,st[0].y);g.moveTo(a.x,a.y);if(st.length===1)g.lineTo(a.x+.01,a.y);else for(const p of st.slice(1)){const q=toScreen(p.x,p.y);g.lineTo(q.x,q.y)}g.stroke()}}
 const f=g.createLinearGradient(0,0,W,H);f.addColorStop(0,'#ffdc8dcc');f.addColorStop(.35,'#e7a443de');f.addColorStop(.72,'#c98026e8');f.addColorStop(1,'#f6c66fec');
 g.shadowColor='#7e3e2770';g.shadowBlur=5;g.shadowOffsetY=2;strokes(radius*2+2,'#b16a2e88');g.shadowBlur=0;g.shadowOffsetY=0;strokes(radius*2,f);
 g.translate(-radius*.17,-radius*.27);strokes(radius*.42,'#fff0ba68');g.translate(radius*.17,radius*.27);
 if(removed)for(const t of hairs){const q=toScreen(t.x,t.y),L=clamp(t.length*.24,8,24);drawHairLine(g,[{x:q.x-L*.3,y:q.y-L*.4},{x:q.x,y:q.y},{x:q.x+L*.3,y:q.y+L*.55}],Math.max(1.1,t.r*cam.s*.21),true)}
 g.restore();
}
function drawHairGrab(dt){
 const h=hairGrab,p=Canal.hairScreen(h.index);if(!p){hairGrab=null;return}h.age+=dt;const q=p.map(v=>toScreen(v.x,v.y)),start=q[3],dx=h.at.x-h.from.x,dy=h.at.y-h.from.y,d=Math.hypot(dx,dy),tip={x:start.x+dx*.7,y:start.y+dy*.7};drawHairLine(g,[tip,q[2],q[1],q[0]],1.8,false);drawTool(tip,h.at,h,1,dt);
 if(d>=48*toolEase()&&h.age>.15){if(Canal.removeHair(h.index)){rewardTransaction=true;const reward=ordinary?toolReward(1)+missionRemoval(1):0;earn(reward);saveStage();sound('tick');buzz(12);hint('가상 귓털 제거'+(ordinary?' +'+reward+'P':''));if(toon())comicPop={x:(tip.x-W/2)/cam.s+cam.x,y:(tip.y-H/2)/cam.s+cam.y,at:performance.now(),reward,seed:h.index}}hairGrab=null;if(earPointer?.id===h.id)beginEarExplore(earPointer.at,earPointer.id,earPointer.offset);strain(0)}
}
function cutFace(q,r,angle){
 g.save();g.translate(q.x,q.y);g.rotate(angle);const f=g.createRadialGradient(-r*.12,-r*.12,1,0,0,r*.72);f.addColorStop(0,'#f8efd8');f.addColorStop(.7,'#d8bf95');f.addColorStop(1,'#a77c56');g.fillStyle=f;g.beginPath();g.ellipse(0,0,r*.43,r*.23,0,0,TAU);g.fill();g.restore();
}
function drawRupture(dt){
 const z=rupture;z.age+=dt;const u=clamp(z.age/.72,0,1),kick=24*(1-Math.exp(-u*12)),fall=22*u*u,dx=Math.cos(z.dir)*kick,dy=Math.sin(z.dir)*kick;
 const h=z.head.map((p,i)=>({x:p.x+dx+Math.sin(i/z.head.length*Math.PI)*u*5,y:p.y+dy+fall*(i/z.head.length)})),root=toScreen(z.t.x,z.t.y),shrink=Math.exp(-u*12),tail=z.tail.map((p,i)=>({x:mix(root.x,p.x,shrink),y:mix(root.y,p.y,shrink)}));
 g.save();if(u<.45){drawStrand(g,z.old,tail,z.r,z.shown-z.cut,.5,true,0,z.cut);if(shrink>.18)cutFace(tail[0],z.r*.8,z.dir+Math.PI/2)}else sprite(g,capOf(z.t),root.x,root.y,z.r*.94,z.t.angle);
 const alpha=1-clamp((u-.72)/.28,0,1);g.globalAlpha=alpha;drawStrand(g,z.old,h,z.r,z.cut,.9,false);sprite(g,capOf(z.old),h[0].x,h[0].y,z.r*(z.old.type?1.65:1.28),z.old.angle);cutFace(h.at(-1),z.r*.85,z.dir+Math.PI/2);drawTool(h[0],z.from,z,1,dt);g.restore();
 if(u>=1){rupture=null;returnCamera();dirty=true}
}
function drawRoll(dt){
 const a=rollAnim;a.age+=dt;const u=clamp(a.age/.82,0,1),end=toScreen(a.t.x,a.t.y),e=1-(1-u)**2,bounce=Math.abs(Math.sin(u*Math.PI*3))*(1-u)*23,x=mix(a.from.x,end.x,e),y=mix(a.from.y,end.y,e)-bounce,sz=a.r*2.55;
 g.save();g.fillStyle='#26140d55';g.beginPath();g.ellipse(x+4,y+bounce+sz*.27,sz*.38,sz*.12,0,0,TAU);g.fill();sprite(g,capOf(a.t),x,y,sz,a.angle+u*TAU*1.3);g.restore();
 const hit=Math.floor(u*3);if(hit>a.lastBounce){a.lastBounce=hit;if(hit>0){sound('roll',.55);buzz(5)}}
 if(u>=1){rollAnim=null;returnCamera();dirty=true}
}
function drawTarget(t){
 if(t.done||grab?.t===t||rupture?.t===t||rollAnim?.t===t)return;
 if(grab?.batch?.includes(t)){if(mode==='skin'&&selected===4&&grab.packCenter){const box=grab.packCenter,q=toScreen(t.x,t.y),reverse=grab.at.x-grab.peelFrom.x<-6,along=clamp((q.x-box.x+box.w/2)/box.w,0,1),front=reverse?along:1-along;if(grab.action>front)return}
 if(mode==='beard'&&selected===0&&grab.stripShape){const b=grab.stripShape,q=toScreen(t.x,t.y),front=clamp((q.x-b.x+b.w/2)/b.w,0,1);if(grab.t.p>1-front)return}}

 if(mode==='beard'){drawBeardTarget(t);return}
 if(phase==='canal'){
  if(t.near<.3||t.near>7||t.seen<=0)return;const q=toScreen(t.x,t.y),r=t.r*cam.s;
  if(t.p>.05&&!isStrand(t))drawWax(t);else shaded(t,q.x,q.y,r*(t.canal?2.3:2.55),t.angle);
  const a=(performance.now()-t.glint)/700;if(a<1){g.strokeStyle='rgba(255,244,205,'+(1-a)+')';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,r*(1+a*.9),0,TAU);g.stroke()}
  if(t.p<=.12||!isStrand(t))return;
 }
 if(!isStrand(t))return drawWax(t);
 const q=toScreen(t.x,t.y),r=t.r*cam.s;
 if(t.p>.06){const L=Math.max(2,t.p*t.length*clamp(cam.s*t.r/25,.08,1.3)),pts=[];let a=t.dir+Math.PI,x=q.x+Math.cos(t.dir)*L*.8,y=q.y+Math.sin(t.dir)*L*.8;for(let i=0;i<=8;i++)pts.push({x:mix(x,q.x,i/8)+Math.sin(i/8*Math.PI)*L*.16*Math.sin(a),y:mix(y,q.y,i/8)-Math.sin(i/8*Math.PI)*L*.16*Math.cos(a)});drawStrand(g,t,pts,r,t.p,.4,true);sprite(g,capOf(t),pts[0].x,pts[0].y,r*(t.type?1.6:1.35),t.angle);return}
 if(toon()&&mode==='skin'){
  const z=Math.max(5,r);g.save();g.translate(q.x,q.y);g.fillStyle=t.type?'#fff0d5':'#fff6cf';g.beginPath();g.arc(0,0,z*1.05,0,TAU);g.fill();g.strokeStyle=t.type?'#47766d':'#bc795c';g.lineWidth=Math.max(1.5,z*.14);g.stroke();g.restore();
 }
 sprite(g,capOf(t),q.x,q.y,Math.max(toon()&&mode==='skin'?11:0,r*(t.canal?1.9:t.type?1.9:1.5)),t.angle);
}
// Original canvas equipment art, shared by the shop and live play.
const skinIcons={};
// High-resolution cached fingertip artwork. The grip animation only repositions the sprites.
const fingerCache={};
function fingerArt(thumb,cartoon){
 const key=(thumb?'thumb':'index')+(cartoon?'toon':'real');
 if(fingerCache[key])return fingerCache[key];
 const img=document.createElement('canvas');img.width=162;img.height=396;
 const k=img.getContext('2d');k.scale(3,3);k.translate(27,13);
 const w=thumb?15.8:13.6,end=thumb?92:111,neck=thumb?47:57;
 const contour=()=>{
  k.beginPath();k.moveTo(-w*.80,3);
  k.bezierCurveTo(-w*.94,-7,-w*.48,-11,0,-11);
  k.bezierCurveTo(w*.62,-11,w*.99,-5,w*.94,7);
  k.bezierCurveTo(w*.92,20,w*.69,28,w*.78,36);
  k.bezierCurveTo(w*1.02,neck-2,w*.98,neck+12,w*.85,neck+19);
  k.bezierCurveTo(w*.8,end-18,w*1.18,end-12,w*1.36,end-7);
  k.quadraticCurveTo(w*.93,end+5,-w*.95,end+5);
  k.bezierCurveTo(-w*1.35,end+3,-w*1.36,end-12,-w*.87,end-25);
  k.bezierCurveTo(-w*.76,neck+8,-w*.98,neck-7,-w*.89,40);
  k.bezierCurveTo(-w*.69,26,-w*.93,18,-w*.80,3);k.closePath()
 };
 k.save();k.shadowColor=cartoon?'#70433560':'#3f22194c';k.shadowBlur=cartoon?3:5;k.shadowOffsetX=1.5;k.shadowOffsetY=2.8;
 contour();
 const base=k.createLinearGradient(-w,0,w,0);
 const stops=cartoon?[[0,'#d69276'],[.24,'#f2bb99'],[.5,'#ffdbba'],[.77,'#f2bc99'],[1,'#ce8a72']]:[[0,'#a96d55'],[.13,'#c78b6e'],[.36,'#e8b494'],[.52,'#f7d0ae'],[.72,'#e4b18e'],[.91,'#c58a6d'],[1,'#a86c55']];
 for(const [v,c] of stops)base.addColorStop(v,c);k.fillStyle=base;k.fill();k.restore();
 k.save();contour();k.clip();
 // Rounded fingertip volume and knuckle shadow.
 const tip=k.createRadialGradient(-3,5,1,0,10,w*1.35);tip.addColorStop(0,cartoon?'#ffe1c180':'#ffe1bd9c');tip.addColorStop(.65,'#efad9340');tip.addColorStop(1,'#ac665124');k.fillStyle=tip;k.fillRect(-w-4,-12,w*2+8,40);
 const vertical=k.createLinearGradient(0,31,0,end);vertical.addColorStop(0,'#9c5e3d00');vertical.addColorStop(.27,cartoon?'#b5766233':'#9b543f3d');vertical.addColorStop(.50,'#ffebc55c');vertical.addColorStop(.73,'#a8664933');vertical.addColorStop(1,'#7d413c61');k.fillStyle=vertical;k.fillRect(-w*1.5,31,w*3,end);
 // Natural creases in the distal and proximal finger joints.
 const joints=thumb?[39,69]:[43,75];
 for(let j=0;j<joints.length;j++){const yy=joints[j];k.lineCap='round';k.strokeStyle=cartoon?'#ad735c75':'#98583a88';k.lineWidth=cartoon?1.05:.7;k.beginPath();k.moveTo(-w*.65,yy+2);k.bezierCurveTo(-w*.27,yy-1,w*.16,yy-2,w*.71,yy+2);k.stroke();k.strokeStyle='#fff0ca71';k.lineWidth=.9;k.beginPath();k.moveTo(-w*.52,yy+4);k.quadraticCurveTo(0,yy+1,w*.54,yy+4);k.stroke();
  if(!cartoon){k.strokeStyle='#9d60422f';k.lineWidth=.55;k.beginPath();k.moveTo(-w*.58,yy+7);k.quadraticCurveTo(0,yy+4,w*.55,yy+6);k.stroke()}
 }
 if(!cartoon){
  const rand=rng(thumb?7813:3211);
  for(let i=0;i<430;i++){const x=(rand()-.5)*w*2.4,y=-4+rand()*(end+6),r=.13+rand()*.39;k.fillStyle=rand()>.54?'#8d533521':'#fff4dc32';k.beginPath();k.ellipse(x,y,r,r*.64,0,0,TAU);k.fill()}
 }
 // Short rounded, translucent natural nail; cuticle and free edge follow finger shape.
 const nw=thumb?10.2:8.8,nh=thumb?23:26;
 const nail=()=>{k.beginPath();k.moveTo(-nw*.88,2);k.bezierCurveTo(-nw*.92,-5,nw*.80,-6,nw*.96,2);k.bezierCurveTo(nw,9,nw*.93,nh-3,nw*.73,nh);k.quadraticCurveTo(0,nh+5,-nw*.76,nh);k.bezierCurveTo(-nw*.98,nh-7,-nw*.99,8,-nw*.88,2);k.closePath()};
 nail();k.fillStyle='#955b4b66';k.save();k.translate(.45,1.7);nail();k.fill();k.restore();
 nail();const ng=k.createLinearGradient(-nw,0,nw,nh);ng.addColorStop(0,'#e5a79c');ng.addColorStop(.28,cartoon?'#ffe4d9':'#f6c5bb');ng.addColorStop(.63,'#efb6ad');ng.addColorStop(1,'#d99588');k.fillStyle=ng;k.fill();k.strokeStyle=cartoon?'#bb8379':'#a76e626e';k.lineWidth=cartoon?.95:.65;k.stroke();
 k.save();nail();k.clip();
 const cap=k.createLinearGradient(0,-4,0,9);cap.addColorStop(0,'#fff9e9e8');cap.addColorStop(.55,'#fff1df9c');cap.addColorStop(1,'#fce8d700');k.fillStyle=cap;k.fillRect(-nw,-5,nw*2,14);
 k.fillStyle=cartoon?'#fff1df7d':'#ffedd877';k.beginPath();k.ellipse(0,nh-1,nw*.54,4,0,0,TAU);k.fill();
 k.strokeStyle='#fff9e6a0';k.lineWidth=cartoon?1.8:1.35;k.beginPath();k.moveTo(-nw*.53,5);k.quadraticCurveTo(-nw*.74,11,-nw*.6,17);k.stroke();k.restore();
 // Subtle cuticle rim and reflected skin highlight.
 k.strokeStyle=cartoon?'#a9756460':'#a1645475';k.lineWidth=.8;k.beginPath();k.moveTo(-nw*.77,nh-.2);k.quadraticCurveTo(0,nh+5,nw*.74,nh-.2);k.stroke();
 k.restore();contour();k.strokeStyle=cartoon?'#a26658':'#8f564547';k.lineWidth=cartoon?1.25:.65;k.stroke();
 return fingerCache[key]=img
}
// A transparent, clipped path connects the nozzle mouth to the collection chamber.
// All specimen coordinates are local to the device, so the contents rotate with it.
function vacuumContents(ctx,type,suction){
 const ear=type==='ear-vacuum',p=clamp(suction?.p||0,0,1),t=suction?.t;
 ctx.save();ctx.beginPath();
 if(ear){ctx.moveTo(-4,-9);ctx.lineTo(4,-9);ctx.lineTo(4,21);ctx.lineTo(8,30);ctx.lineTo(8,49);ctx.lineTo(-8,49);ctx.lineTo(-8,30);ctx.lineTo(-4,21)}
 else{ctx.moveTo(-8,-9);ctx.lineTo(8,-9);ctx.lineTo(15,22);ctx.lineTo(12,26);ctx.lineTo(12,48);ctx.lineTo(-12,48);ctx.lineTo(-12,26);ctx.lineTo(-15,22)}
 ctx.closePath();ctx.clip();
 const glass=ctx.createLinearGradient(-14,0,14,0);glass.addColorStop(0,'#adcfd177');glass.addColorStop(.45,'#304e50d9');glass.addColorStop(.75,'#496c6fc9');glass.addColorStop(1,'#d6eeed99');
 ctx.fillStyle=glass;ctx.fillRect(-17,-10,34,61);
 if(t){
  // First the plug stretches out of the pore, then its tail passes the mouth.
  // At p=1 the whole piece is inside the reservoir, not attached to the tip.
  const head=mix(-7,41,Math.pow(p,.84)),tail=mix(-9,31,clamp((p-.28)/.72,0,1)),w=ear?6.8:Math.min(13,8.5+t.length*.020),side=t.seed%2?1:-1;
  if(!ear&&head-tail>1){const points=Array.from({length:9},(_,i)=>{const u=i/8;return{x:side*Math.sin(u*Math.PI)*Math.min(2.8,(head-tail)*.13),y:mix(head,tail,u)}});drawStrand(ctx,t,points,w,p,.05,false,0);}
  sprite(ctx,capOf(t),side*Math.sin(p*Math.PI)*1.2,head,w*(ear?1.05:1.12),t.angle+p*.7);
 }
 ctx.restore();
 // Inner reflections are drawn over the material, preserving a glass enclosure.
 ctx.save();ctx.strokeStyle='#f0ffffb0';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(ear?-3:-6,-5);ctx.lineTo(ear?-3:-11,18);ctx.stroke();
 ctx.strokeStyle='#dff8f5a0';ctx.beginPath();ctx.roundRect?.(ear?-9:-13,ear?28:24,ear?18:26,ear?23:26,5);ctx.stroke();ctx.restore();
}
function skinDevice(ctx,type,x,y,angle=0,scale=1,grip=1,suction=null){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);ctx.lineJoin='round';ctx.lineCap='round';
 const rounded=(x,y,w,h,r)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)};
 const metal=ctx.createLinearGradient(-16,0,16,0);metal.addColorStop(0,'#657b84');metal.addColorStop(.29,'#f3fbfa');metal.addColorStop(.53,'#a2b7be');metal.addColorStop(.78,'#edf5f6');metal.addColorStop(1,'#596d75');
 if(type==='hand'){
  // Draw separate thumb/index sprites with asymmetric joints, rather than two identical capsules.
  const close=clamp(grip,0,1);
  for(const side of [-1,1]){
   const thumb=side===1,asset=fingerArt(thumb,toon());
   ctx.save();ctx.translate(side*((thumb?17:15)+17*(1-close)),thumb?2:0);
   ctx.rotate(-side*(thumb?.66:.45)+(thumb?.07:0)*(1-close));
   ctx.drawImage(asset,-27,-13,54,132);ctx.restore();
  }
 }else if(type==='ear-vacuum'){
  const blue=ctx.createLinearGradient(-19,0,19,0);blue.addColorStop(0,'#235a9a');blue.addColorStop(.48,'#87c4f2');blue.addColorStop(1,'#347cb9');
  ctx.fillStyle='#e5f4f3';rounded(-5,-8,10,38,5);ctx.fill();ctx.strokeStyle='#95b9c6';ctx.stroke();ctx.fillStyle=blue;rounded(-15,24,30,86,13);ctx.fill();ctx.fillStyle='#f4fbf9';rounded(-13,54,26,53,11);ctx.fill();ctx.fillStyle='#347ab4';rounded(-7,64,14,12,5);ctx.fill();ctx.fillStyle='#274b54';rounded(-9,28,18,23,6);ctx.fill();vacuumContents(ctx,type,suction);ctx.strokeStyle='#d9f1f1';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,-8,5,2.2,0,0,TAU);ctx.stroke();
 }else if(type==='ear-gel'){
  const gel=ctx.createLinearGradient(-10,0,10,0);gel.addColorStop(0,'#9ecbcbbb');gel.addColorStop(.5,'#f3ffffef');gel.addColorStop(1,'#a2d9dbac');
  ctx.fillStyle='#279aa9';rounded(-3,22,6,89,3);ctx.fill();ctx.fillStyle='#e9f8f7';rounded(-5,79,10,45,4);ctx.fill();ctx.fillStyle=gel;rounded(-8,-8,16,36,8);ctx.fill();ctx.strokeStyle='#c7f0ee';ctx.lineWidth=1.4;ctx.stroke();for(let i=0;i<3;i++){ctx.strokeStyle='#f8ffff9c';ctx.beginPath();ctx.moveTo(-5,4+i*7);ctx.lineTo(5,4+i*7);ctx.stroke()}
 }else if(type.startsWith('gold-')){
  const gold=ctx.createLinearGradient(-15,0,15,0);gold.addColorStop(0,'#8d5b19');gold.addColorStop(.28,'#fbe5a4');gold.addColorStop(.51,'#c38b2d');gold.addColorStop(.7,'#ffdc78');gold.addColorStop(1,'#9e6517');
  const close=clamp(grip,0,1),gap=1.8+7*(1-close),pointed=type==='gold-point',slanted=type==='gold-slant',round=type==='gold-round';
  for(const side of [-1,1]){
   ctx.save();ctx.scale(side,1);ctx.beginPath();ctx.moveTo(4,126);
   ctx.bezierCurveTo(14,119,16,59,gap+(pointed?2:7),7);
   if(pointed){ctx.lineTo(gap,-10)}else if(round){ctx.quadraticCurveTo(gap+6,-11,gap,-6)}else{ctx.lineTo(gap+6,slanted?-5:-10);ctx.lineTo(gap,slanted?-11:-10)}
   ctx.bezierCurveTo(gap+1,38,3,92,4,126);ctx.closePath();
   // Teardrop grip cutouts retain the gold outline, like a lightweight precision tool.
   for(let i=0;i<3;i++){const y=45+i*24;ctx.moveTo(7,y-7);ctx.quadraticCurveTo(12,y+3,10,y+7);ctx.quadraticCurveTo(4,y+9,7,y-7);ctx.closePath()}
   ctx.fillStyle=gold;ctx.fill('evenodd');ctx.strokeStyle='#9a6b2e';ctx.lineWidth=.9;ctx.stroke();ctx.restore()
  }
 }else if(type.startsWith('steel-')){
  ctx.strokeStyle='#5f737d';ctx.fillStyle=metal;ctx.lineWidth=1.2;
  if(type==='steel-forceps'){
   const open=clamp(1-grip,0,1),gap=2+open*7;
   for(const side of [-1,1]){
    ctx.strokeStyle='#52636e';ctx.lineWidth=6.5;ctx.beginPath();ctx.moveTo(side*gap,-8);ctx.lineTo(side*3,17);ctx.lineTo(side*3,67);ctx.lineTo(side*(21+open*7),104);ctx.stroke();
    ctx.strokeStyle=metal;ctx.lineWidth=4.4;ctx.stroke();
    ctx.beginPath();ctx.ellipse(side*(23+open*7),119,12,16,side*.25,0,TAU);ctx.strokeStyle='#516471';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=metal;ctx.lineWidth=4;ctx.stroke()
   }ctx.fillStyle='#72848f';ctx.beginPath();ctx.arc(0,68,3.8,0,TAU);ctx.fill();ctx.fillStyle='#e6edf0';ctx.beginPath();ctx.arc(0,67.6,1.8,0,TAU);ctx.fill()
  }else{
   rounded(-4,14,8,114,4);ctx.fill();ctx.stroke();
   for(let i=0;i<11;i++){ctx.strokeStyle='#63778077';ctx.beginPath();ctx.moveTo(-3,48+i*5);ctx.lineTo(3,51+i*5);ctx.stroke()}
   if(['steel-narrow','steel-wide','steel-curve'].includes(type)){
    const wide=type==='steel-wide',curve=type==='steel-curve',rx=wide?12:curve?8:5,ry=wide?15:curve?16:12;
    ctx.save();ctx.translate(curve?3:0,4);ctx.rotate(curve?-.35:0);ctx.fillStyle=metal;ctx.strokeStyle='#5f737d';ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,TAU);ctx.fill();ctx.stroke();
    const cup=ctx.createRadialGradient(-rx*.3,-ry*.35,1,0,0,ry);cup.addColorStop(0,'#f2f9f9');cup.addColorStop(.6,'#718995');cup.addColorStop(1,'#afc1c7');ctx.fillStyle=cup;ctx.beginPath();ctx.ellipse(0,0,rx*.71,ry*.74,0,0,TAU);ctx.fill();ctx.restore()
   }else{
    const rings=type==='steel-rings',spring=type==='steel-spring',n=rings?3:spring?8:5;
    const twist=grip*TAU;for(let i=0;i<n;i++){const y=-9+i*(rings?10:spring?4:6),rx=rings?9:spring?7:10,offset=rings?0:Math.sin(twist+i*.85)*2;ctx.beginPath();ctx.ellipse(offset,y,rx,2.7,rings?0:.19,0,TAU);ctx.strokeStyle='#5a717e';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle=metal;ctx.lineWidth=2.6;ctx.stroke();if(type==='steel-helix'){ctx.beginPath();ctx.ellipse(-offset,y+2,rx*.73,2.1,-.22,0,TAU);ctx.stroke()}}
   }
  }
 }else if(type==='ear-spiral'||type==='ear-led'||type==='ear-curved'){
  const gold=ctx.createLinearGradient(-12,0,12,0);gold.addColorStop(0,'#8e5849');gold.addColorStop(.35,'#f2c9ae');gold.addColorStop(.63,'#b78067');gold.addColorStop(1,'#f4d6c1');
  ctx.fillStyle=gold;ctx.strokeStyle='#9e6e59';ctx.lineWidth=1;
  if(type==='ear-curved'){for(const side of [-1,1]){ctx.strokeStyle='#8e5b4b';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(side*6,126);ctx.bezierCurveTo(side*16,78,side*9,12,side*3,-4);ctx.quadraticCurveTo(side*2,-8,side*(2+4*(1-grip)),-12);ctx.stroke();ctx.strokeStyle=gold;ctx.lineWidth=3.6;ctx.stroke()}}
  else{rounded(-5,18,10,108,5);ctx.fill();ctx.stroke();if(type==='ear-led'){ctx.fillStyle='#e9f8fa';rounded(-5,-10,10,28,5);ctx.fill();ctx.fillStyle='#bdeaff';ctx.beginPath();ctx.ellipse(0,-5,4,6,0,0,TAU);ctx.fill();ctx.fillStyle=gold;rounded(-4,42,8,65,3);ctx.fill()}
   else{ctx.lineWidth=4;ctx.strokeStyle=gold;for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse(Math.sin(grip*TAU+i*.75)*1.5,-8+i*5,8,3,.18,0,TAU);ctx.stroke()}ctx.lineWidth=1;ctx.strokeStyle='#f8dcc8';for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(-3,48+i*7);ctx.lineTo(3,54+i*7);ctx.stroke()}}}
 }else if(type==='aqua-vacuum'){
  const pearl=ctx.createLinearGradient(-24,0,26,0);pearl.addColorStop(0,'#9eafb7');pearl.addColorStop(.38,'#fffefa');pearl.addColorStop(.82,'#ecf2f5');pearl.addColorStop(1,'#a5b5bf');
  const rose=ctx.createLinearGradient(-23,0,24,0);rose.addColorStop(0,'#80635b');rose.addColorStop(.25,'#ecd3c7');rose.addColorStop(.55,'#bf9180');rose.addColorStop(.8,'#f3ded5');rose.addColorStop(1,'#9a776e');
  const blue=ctx.createLinearGradient(-24,0,24,0);blue.addColorStop(0,'#397fa8');blue.addColorStop(.25,'#a7e9ff');blue.addColorStop(.62,'#67bce5');blue.addColorStop(1,'#356f9c');
  ctx.fillStyle=pearl;rounded(-21,13,43,86,18);ctx.fill();ctx.strokeStyle='#a9bbc3';ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle=rose;rounded(-22,73,44,15,4);ctx.fill();ctx.fillStyle=blue;rounded(-22,88,44,58,12);ctx.fill();ctx.strokeStyle='#b5e9ff';ctx.stroke();
  ctx.save();rounded(-20,90,40,54,10);ctx.clip();ctx.fillStyle='#bcecff70';ctx.fillRect(-20,98,40,47);
  ctx.strokeStyle='#d9f7ffb0';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-20,99);ctx.quadraticCurveTo(-8,95,2,99);ctx.quadraticCurveTo(12,103,20,98);ctx.stroke();
  for(let i=0;i<8;i++){const y=140-((i*11+(suction?.age||0)*27)%39),x=Math.sin(i*2.4)*13;ctx.beginPath();ctx.arc(x,y,1.2+i%3,0,TAU);ctx.stroke()}ctx.restore();
  ctx.fillStyle=rose;rounded(-13,9,26,16,7);ctx.fill();
  ctx.fillStyle='#b7e7f1b8';ctx.strokeStyle='#e5faff';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(-9,-9);ctx.lineTo(9,-9);ctx.lineTo(13,13);ctx.lineTo(-13,13);ctx.closePath();ctx.fill();ctx.stroke();
  // Visible fluid channel carries the entire plug to the blue reservoir.
  ctx.fillStyle='#285b7199';rounded(-6,13,12,91,5);ctx.fill();
  ctx.strokeStyle='#b4e7f7';ctx.lineWidth=1;ctx.stroke();
  if(suction?.t){const t=suction.t,p=clamp(suction.p,0,1),head=mix(-7,126,Math.pow(p,.85)),tail=mix(-9,111,clamp((p-.20)/.8,0,1)),w=Math.min(9,5.5+t.length*.015);
   ctx.save();ctx.beginPath();ctx.moveTo(-9,-10);ctx.lineTo(9,-10);ctx.lineTo(6,16);ctx.lineTo(6,90);ctx.lineTo(19,94);ctx.lineTo(19,143);ctx.lineTo(-19,143);ctx.lineTo(-19,94);ctx.lineTo(-6,90);ctx.lineTo(-6,16);ctx.closePath();ctx.clip();
   if(head-tail>1){const pts=Array.from({length:10},(_,i)=>({x:Math.sin(i*.7)*1.3,y:mix(head,tail,i/9)}));drawStrand(ctx,t,pts,w,p,.05,false,0)}sprite(ctx,capOf(t),0,head,w,t.angle+p);ctx.restore()
  }
  ctx.fillStyle='#293b46';rounded(9,34,9,30,4);ctx.fill();for(let i=0;i<3;i++){ctx.fillStyle=suction?.active?'#8ceaff':'#c5d9e0';ctx.fillRect(12,39+i*6,3,2)}
  ctx.strokeStyle='#f0ffff';ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,-9,9,3.5,0,0,TAU);ctx.stroke();ctx.strokeStyle='#effaff9c';ctx.beginPath();ctx.moveTo(-17,94);ctx.lineTo(-17,134);ctx.stroke()
 }else if(type.startsWith('onyx-')){
  const dark=ctx.createLinearGradient(-11,0,11,0);dark.addColorStop(0,'#151c24');dark.addColorStop(.28,'#81929d');dark.addColorStop(.48,'#353f49');dark.addColorStop(.72,'#596875');dark.addColorStop(1,'#101820');
  const edge='#a7b5bd';
  if(type==='onyx-tweezer'){for(const side of [-1,1]){ctx.strokeStyle=edge;ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(side*5,124);ctx.bezierCurveTo(side*13,86,side*14,39,side*(1.5+5*(1-grip)),-9);ctx.stroke();ctx.strokeStyle=dark;ctx.lineWidth=6;ctx.stroke()}}
  else{ctx.fillStyle=dark;rounded(-5,20,10,108,4);ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=.7;ctx.stroke();
   for(let i=0;i<12;i++){ctx.strokeStyle='#9baab64d';ctx.beginPath();ctx.moveTo(-4,44+i*5);ctx.lineTo(4,48+i*5);ctx.stroke()}
   ctx.strokeStyle=dark;ctx.lineWidth=4;
   if(type==='onyx-round'||type==='onyx-oval'){const ry=type==='onyx-oval'?19:9;ctx.beginPath();ctx.ellipse(0,10-ry,9,ry,0,0,TAU);ctx.stroke();ctx.strokeStyle=edge;ctx.lineWidth=.9;ctx.stroke();ctx.strokeStyle=dark;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(0,24);ctx.stroke()}
   else if(type==='onyx-hook'){ctx.beginPath();ctx.moveTo(0,24);ctx.lineTo(0,0);ctx.quadraticCurveTo(12,-7,4,-12);ctx.stroke();ctx.strokeStyle=edge;ctx.lineWidth=.8;ctx.stroke()}
   else{const slender=type==='onyx-fine';ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(-3.5,24);ctx.lineTo(-1.9,slender?-2:5);ctx.quadraticCurveTo(0,-12,1.9,slender?-2:5);ctx.lineTo(3.5,24);ctx.closePath();ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=.7;ctx.stroke()}
  }
 }else if(type==='vacuum'){
  const body=ctx.createLinearGradient(-18,0,18,0);body.addColorStop(0,'#a6b9ba');body.addColorStop(.4,'#fffdf7');body.addColorStop(1,'#d7e5e5');
  ctx.fillStyle='#b8e5e5ad';ctx.strokeStyle='#dff8f5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9,-9);ctx.lineTo(9,-9);ctx.lineTo(17,22);ctx.lineTo(-17,22);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#365957';ctx.beginPath();ctx.ellipse(0,-9,9,4,0,0,TAU);ctx.fill();
  ctx.fillStyle=body;rounded(-18,21,36,115,16);ctx.fill();ctx.strokeStyle='#a0b7b9';ctx.stroke();
  ctx.fillStyle='#365957';rounded(-13,24,26,26,5);ctx.fill();vacuumContents(ctx,type,suction);ctx.strokeStyle='#e4f9f8';ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,-9,9,3.2,0,0,TAU);ctx.stroke();ctx.fillStyle='#557f78';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,60+i*9,2,0,TAU);ctx.fill()}ctx.fillStyle='#b3c9c8';ctx.beginPath();ctx.arc(0,89,8,0,TAU);ctx.fill();ctx.strokeStyle='#f3f9f4';ctx.stroke()
 }else if(type==='brush'){
  const pink=ctx.createLinearGradient(-18,0,18,0);pink.addColorStop(0,'#db709e');pink.addColorStop(.5,'#ffc3d8');pink.addColorStop(1,'#e886b1');ctx.fillStyle=pink;rounded(-19,-18,38,110,18);ctx.fill();ctx.strokeStyle='#f7a8c5';ctx.lineWidth=2;ctx.stroke();
  for(let yy=-8;yy<43;yy+=7)for(let xx=-11;xx<=11;xx+=7){ctx.beginPath();ctx.fillStyle='#b95783';ctx.ellipse(xx,yy,2.4,3,0,0,TAU);ctx.fill();ctx.fillStyle='#ffe0ea';ctx.beginPath();ctx.arc(xx-.7,yy-.8,1,0,TAU);ctx.fill()}
 }else if(type==='cup'){
  ctx.fillStyle=metal;rounded(-5,20,10,115,5);ctx.fill();ctx.strokeStyle='#637981';ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.ellipse(0,4,15,19,0,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='#273b3c';ctx.beginPath();ctx.ellipse(0,3,8,10,0,0,TAU);ctx.fill();ctx.strokeStyle='#f2f9f7';ctx.stroke()
 }else if(type==='curved'){
  for(const side of [-1,1]){ctx.strokeStyle='#5b7078';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(side*7,128);ctx.bezierCurveTo(side*17,81,side*13,24,side*3,4);ctx.quadraticCurveTo(side*2,-9,side*(1+5*(1-grip)),-12);ctx.stroke();ctx.strokeStyle=metal;ctx.lineWidth=4;ctx.stroke()}
 }
 ctx.restore();
}
function paintPack(ctx,x,y,w,h,progress=0,removed=false,count=0,dir=1){
 ctx.save();ctx.translate(x,y);ctx.scale(dir,1);const peeling=progress>0&&!removed,edge=w*(.5-progress*.88);if(peeling){ctx.save();ctx.beginPath();ctx.rect(-w/2-9,-h,edge+w/2+9,h*2);ctx.clip()}ctx.shadowColor='#251a174f';ctx.shadowBlur=8;ctx.shadowOffsetY=3;
 const cloth=ctx.createLinearGradient(0,-h/2,0,h/2);cloth.addColorStop(0,'#fdf9eb');cloth.addColorStop(1,'#d5c8b1');ctx.fillStyle=cloth;ctx.strokeStyle='#aa9c83';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-w/2,-h*.32);ctx.quadraticCurveTo(-w*.22,-h*.55,0,-h*.26);ctx.quadraticCurveTo(w*.22,-h*.55,w/2,-h*.32);ctx.lineTo(w*.45,h*.43);ctx.quadraticCurveTo(w*.18,h*.65,0,h*.24);ctx.quadraticCurveTo(-w*.18,h*.65,-w*.45,h*.43);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 const rand=rng(781);ctx.fillStyle='#a0947a44';for(let i=0;i<85;i++){const a=(rand()-.5)*w*.74,b=(rand()-.5)*h*.45;ctx.fillRect(a,b,1.4,1)}
 if(peeling){ctx.restore();const lift=Math.min(w*.48,w*progress*.75),ridge=edge+lift;const paper=ctx.createLinearGradient(edge,0,ridge,0);paper.addColorStop(0,'#b8a58e');paper.addColorStop(.27,'#faf2dc');paper.addColorStop(1,'#ded1b5');ctx.fillStyle=paper;ctx.strokeStyle='#aa9c83';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(edge,-h*.31);ctx.quadraticCurveTo(edge+lift*.52,-h*.64,ridge,-h*.48);ctx.lineTo(ridge,h*.13);ctx.quadraticCurveTo(edge+lift*.38,h*.58,edge,h*.40);ctx.closePath();ctx.fill();ctx.stroke();for(let i=0;i<Math.ceil(count*progress);i++){const a=edge+lift*(.2+rand()*.6),b=(rand()-.5)*h*.36;ctx.strokeStyle='#9b673e';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(a,b+3);ctx.lineTo(a+1,b-4);ctx.stroke();ctx.fillStyle='#453329';ctx.beginPath();ctx.arc(a+1,b-4,1.6,0,TAU);ctx.fill()}}
 if(removed){for(let i=0;i<count;i++){const a=(rand()-.5)*w*.65,b=(rand()-.5)*h*.4;ctx.strokeStyle='#a66c36';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a,b+4);ctx.lineTo(a+2,b-5);ctx.stroke();ctx.fillStyle='#3f3027';ctx.beginPath();ctx.arc(a+2,b-6,2.4,0,TAU);ctx.fill()}}
 ctx.restore();
}
function skinIcon(type){
 const cacheKey=type==='hand'?type+':'+(toon()?'toon':'real'):type;if(skinIcons[cacheKey])return skinIcons[cacheKey];const img=document.createElement('canvas');img.width=160;img.height=160;const ctx=img.getContext('2d'),bg=ctx.createRadialGradient(78,67,4,80,80,114);bg.addColorStop(0,'#edf2e9');bg.addColorStop(1,'#a7bdb5');ctx.fillStyle=bg;ctx.fillRect(0,0,160,160);ctx.shadowColor='#36574a45';ctx.shadowBlur=3;ctx.shadowOffsetY=2;if(type==='pack')paintPack(ctx,80,80,122,66,0);else if(type==='hand')skinDevice(ctx,type,76,27,0,.84,.78);else skinDevice(ctx,type,65,24,-.25,.86,.3);return skinIcons[cacheKey]=img.toDataURL('image/png')
}
function skinVacuumScale(root){return clamp((root.y-5)/151,1.15,1.38)}
function drawVacuum(type,mouth,angle,scale,t,p,age=0,active=false){
 // Align the physical nozzle opening (local y=-9) exactly to the pore.
 if(active){g.save();g.strokeStyle=type==='vacuum'?'#d8fff0a8':'#c7f9ffad';g.lineWidth=1.6;const r=9+3*Math.sin(age*9);g.beginPath();g.ellipse(mouth.x,mouth.y,r,r*.56,angle,0,TAU);g.stroke();g.restore()}
 skinDevice(g,type,mouth.x-9*Math.sin(angle)*scale,mouth.y+9*Math.cos(angle)*scale,angle,scale,1,{t,p,age,active});
}
function drawSkinAction(k){
 const root=toScreen(k.t.x,k.t.y),type=skinExtra.find(v=>v.slot===selected).art;
 if(type==='pack'){const base=k.packCenter;paintPack(g,base.x,base.y,base.w,base.h,k.action,false,1+k.batch.length,(k.at.x-k.peelFrom.x)<-6?-1:1);return}
 if(type==='vacuum'||type==='aqua-vacuum'){k.angle=Math.PI;drawVacuum(type,root,k.angle,skinVacuumScale(root),k.t,k.t.p,k.age,true);return}
 const r=k.t.r*cam.s,offset=type==='brush'?{x:k.ringX||0,y:k.ringY||0}:{x:0,y:0};
 if(k.t.p>.02){const len=Math.min(30,k.t.p*k.t.length);drawStrand(g,k.t,[{x:root.x,y:root.y-len},{x:root.x+3,y:root.y-len*.45},{x:root.x,y:root.y}],r,k.t.p,.8,true);sprite(g,capOf(k.t),root.x,root.y-len,Math.max(7,r),0)}
 skinDevice(g,type,root.x+offset.x,root.y+offset.y,.24,.95,1);
}
function drawEarAction(k,dt){
 const t=k.t,root=rootAt(),type=gearActive()?.skinArt||earExtra.find(v=>v.slot===selected).art,tip=tipAt(),r=t.r*cam.s;
 const at=type==='ear-vacuum'?root:type==='ear-gel'&&k.attached?tip:root;
 let want=Math.atan2(k.at.y-at.y,k.at.x-at.x)-Math.PI/2;if(k.angle===null)k.angle=want;else k.angle+=Math.atan2(Math.sin(want-k.angle),Math.cos(want-k.angle))*(1-Math.exp(-dt*12));
 if(type==='ear-vacuum'){drawVacuum(type,root,k.angle,1,t,t.p,k.age,true);drawLamp(at,k.angle,1);return}
 drawWax(t);skinDevice(g,type,at.x,at.y,k.angle,1,selected===5?(k.spin||0)/TAU:1);drawLamp(at,k.angle,1)
}
const toolName=()=>selected?'tweezers':mode==='ear'?'spoon':'loop';
function drawTool(tip,hand,o,grip,dt){
 let want=Math.atan2(hand.y-tip.y,hand.x-tip.x)-Math.PI/2;if(o.angle===null)o.angle=want;else o.angle+=Math.atan2(Math.sin(want-o.angle),Math.cos(want-o.angle))*(1-Math.exp(-dt*12));
 if(handMode()){skinDevice(g,'hand',tip.x,tip.y,o.angle,.85,grip);if(phase==='canal')drawLamp(tip,o.angle,1);return}
 const custom=gearActive()?.skinArt||(earSpecial()?earExtra.find(v=>v.slot===selected)?.art:null);if(custom){skinDevice(g,custom,tip.x,tip.y,o.angle,1,grip);if(phase==='canal')drawLamp(tip,o.angle,1);return}Art.tool(g,toolName(),tip.x,tip.y,o.angle,toolName()==='tweezers'?1.05:1.3,grip,toon());if(gearActive()){g.save();g.translate(tip.x,tip.y);g.rotate(o.angle);g.fillStyle='#d3b777cc';g.fillRect(-6,155,12,38);g.restore()}if(phase==='canal')drawLamp(tip,o.angle,1);
}
function ringGeometry(r,pressure,cup=false,style=''){
 const radius=clamp(r*(cup?1.03:.88),4,28),metal=clamp(radius*(cup?.25:.19),1.25,4.2);
 return {rx:radius,ry:radius*mix(style==='onyx-oval'?1.48:1.04,style==='onyx-oval'?1.12:.76,pressure),metal};
}
function drawContactRing(ctx,q,r,angle,pressure=0,cup=false,style=''){
 const {rx,ry,metal}=ringGeometry(r,pressure,cup,style),dark=style?.startsWith('onyx-');
 ctx.save();ctx.translate(q.x,q.y);ctx.rotate(angle);ctx.lineCap='round';ctx.lineJoin='round';
 // Tight local contact shadow and compressed skin around the opening.
 if(pressure>0){
  const contact=ctx.createRadialGradient(0,0,Math.max(1,rx-metal*1.35),0,0,rx+metal*3);
  contact.addColorStop(0,'#9b4c3810');contact.addColorStop(.48,'rgba(129,62,42,'+(.24*pressure)+')');contact.addColorStop(.72,'rgba(221,143,116,'+(.32*pressure)+')');contact.addColorStop(1,'#a4583d00');
  ctx.save();ctx.scale(1,ry/rx);ctx.fillStyle=contact;ctx.beginPath();ctx.arc(0,0,rx+metal*3,0,TAU);ctx.fill();ctx.restore()
 }
 const steel=ctx.createLinearGradient(-rx,-ry,rx,ry);steel.addColorStop(0,dark?'#84949f':'#f5fcfb');steel.addColorStop(.28,dark?'#313b44':'#b9cdd0');steel.addColorStop(.55,dark?'#101820':'#596b70');steel.addColorStop(.79,dark?'#7f929d':'#e9f2ef');steel.addColorStop(1,dark?'#24313c':'#a0b4b7');
 const shaft=ctx.createLinearGradient(-7,0,7,0);shaft.addColorStop(0,dark?'#101820':'#647a7c');shaft.addColorStop(.27,dark?'#9daab2':'#eef6f3');shaft.addColorStop(.62,dark?'#424e59':'#a8bec0');shaft.addColorStop(1,dark?'#151e25':'#53696b');
 const neck=ry+metal*.6;
 ctx.strokeStyle='rgba(52,27,20,'+mix(.12,.38,pressure)+')';ctx.lineWidth=metal*1.5+2;ctx.beginPath();ctx.ellipse(0,1,rx+metal*.3,ry+metal*.3,0,0,TAU);ctx.stroke();
 ctx.strokeStyle=shaft;ctx.lineWidth=clamp(rx*.32,4,8);ctx.beginPath();ctx.moveTo(0,neck);ctx.lineTo(0,neck+109);ctx.stroke();
 ctx.lineWidth=clamp(rx*.48,8,13);ctx.beginPath();ctx.moveTo(0,neck+71);ctx.lineTo(0,neck+168);ctx.stroke();
 if(cup){ctx.strokeStyle='#809598';ctx.lineWidth=metal*2;ctx.beginPath();ctx.ellipse(0,0,rx+metal*.22,ry+metal*.22,0,0,TAU);ctx.stroke()}
 ctx.strokeStyle=toon()?'#344b49':'#526467';ctx.lineWidth=metal+1.4;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,TAU);ctx.stroke();
 ctx.strokeStyle=steel;ctx.lineWidth=metal;ctx.stroke();
 ctx.strokeStyle='#ffffffbd';ctx.lineWidth=Math.max(.65,metal*.30);ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,Math.PI*.88,Math.PI*1.65);ctx.stroke();
 ctx.restore();
}
function drawGrab(dt){
 const k=grab,t=k.t,tip=tipAt(),root=rootAt(),r=t.r*cam.s,close=clamp(k.age/.16,0,1);if(skinSpecial()){drawSkinAction(k);return}if(earSpecial()){drawEarAction(k,dt);return}
 if(mode==='skin'&&handMode()){
  if(t.p*t.length>3)drawStrand(g,t,linePoints(),r,t.p,1,true,k.strain);
  sprite(g,capOf(t),tip.x,tip.y,r*(t.type?1.7:1.45),t.angle);
  const shift=(k.ringX||0)*.3,grip=clamp(.3+k.age*.5+t.p*.5,0,1);
  skinDevice(g,'hand',root.x+shift,root.y+5,0,.9,grip);return
 }
 if(mode==='beard'){if(selected===0||selected===2){const peel={x:root.x+k.dx*.84,y:root.y+k.dy*.84};const shape=k.stripShape||stripGeometry(t),center={x:shape.x,y:shape.y};drawStrip(center,{x:center.x+k.dx*.84,y:center.y+k.dy*.84},k.batch,t.p,false,shape);return}drawHairLine(g,linePoints(),clamp(r*.16,1.4,3.5),false);drawTool(tip,k.at,k,close,dt);return}
 if(pressing()&&!handMode()){
  const anchor=ringAt(k),want=Math.atan2(k.at.y-anchor.y,k.at.x-anchor.x)-Math.PI/2;
  if(k.angle===null)k.angle=0;if(Math.hypot(k.at.x-anchor.x,k.at.y-anchor.y)>14)k.angle+=Math.atan2(Math.sin(want-k.angle),Math.cos(want-k.angle))*(1-Math.exp(-dt*9));
  drawContactRing(g,anchor,r,k.angle,clamp(k.age/.24,0,1),gearActive()?.id==='skin_cup',gearActive()?.skinArt);
  if(t.p*t.length>2)drawStrand(g,t,linePoints(),r,t.p,.65,true,k.strain);
  sprite(g,capOf(t),tip.x,tip.y,Math.max(4,r*1.35),t.angle);return
 }
 if(toon()&&mode==='skin'){
  const f=clamp(k.age*6,0,1),w=Math.sin(k.age*12)*.12;
  g.save();g.translate(root.x,root.y);g.rotate(t.dir+Math.PI/2);g.strokeStyle='#b86d6c';g.lineWidth=2;g.globalAlpha=f*.8;
  for(const sign of [-1,1]){g.beginPath();g.ellipse(sign*r*.2,0,r*(1.2+w),r*.84,0,sign===1?-.72:Math.PI-.72,sign===1?.72:Math.PI+.72);g.stroke()}
  if(t.p>.1&&t.p<.95){g.strokeStyle='#fff6d8';g.lineWidth=3;for(const sign of [-1,1]){g.beginPath();g.moveTo(sign*r*1.46,-r*.6);g.lineTo(sign*r*(1.85+w),-r*.92);g.stroke()}}
  g.restore();
 }
 const anchor=pressing()?ringAt(k):tip;
 // A brief, unobtrusive motion hint only when the exposed plug is waiting for a sweep.
 if(pressing()&&t.p>=PRESS_CAP-1e-6&&k.age-(k.lastSweepAt??0)>.28){
  const a=.48+.30*Math.sin(k.age*5),d=Math.max(25,r*1.55)+7*Math.sin(k.age*4);
  g.save();g.globalAlpha=a;g.lineCap='round';g.lineJoin='round';g.strokeStyle=toon()?'#905563':'#f8e6bd';g.lineWidth=2.6;
  for(const sign of [-1,1]){const x=root.x+sign*d,y=root.y;g.beginPath();g.moveTo(x-sign*7,y-5);g.lineTo(x,y);g.lineTo(x-sign*7,y+5);g.stroke()}
  g.restore();
 }
 const tool=()=>drawTool({x:mix(anchor.x+18,anchor.x,close),y:mix(anchor.y+26,anchor.y,close)},k.at,k,close,dt),spoon=toolName()==='spoon';
 if(spoon)tool(); // the scoop slides under the wax
 if(!isStrand(t))drawWax(t);
 else{
  if(t.p*t.length>5){drawStrand(g,t,linePoints(),r,t.p,1,true,k.strain);const f=g.createRadialGradient(root.x,root.y,1,root.x,root.y,r*.95);f.addColorStop(0,'rgba(58,20,12,.62)');f.addColorStop(.6,'rgba(58,20,12,.28)');f.addColorStop(1,'rgba(58,20,12,0)');g.fillStyle=f;g.beginPath();g.arc(root.x,root.y,r,0,TAU);g.fill()}
  sprite(g,capOf(t),tip.x,tip.y,r*(t.canal?1.9:t.type?2:mix(1.75,1.55,Math.min(1,t.p*4))),t.angle);
 }
 if(!spoon)tool();
}
function drawHeld(dt){
 const h=held,t=h.t;h.age+=dt;if(h.released)h.releaseAge+=dt;const x=h.tip.x+(h.at.x-h.from.x),y=h.tip.y+(h.at.y-h.from.y),r=t.r*h.s,spoon=toolName()==='spoon';h.shift={x:x-h.tip.x,y:y-h.tip.y};
 if(h.skinArt==='vacuum'||h.skinArt==='aqua-vacuum'||h.earArt==='ear-vacuum'){
  const type=h.skinArt||h.earArt, u=clamp((h.age-(h.earArt?.38:.48))/(h.earArt?.67:.60),0,1),dir=h.root.x<W/2?-1:1;
  // Pause briefly to show the collected material through the window before
  // the whole device leaves. No detached specimen is ever drawn outside.
  const q=h.earArt?{x:h.root.x+(h.at.x-h.from.x)+dir*u*u*(W+100),y:h.root.y+(h.at.y-h.from.y)+u*u*36}:{x:h.root.x,y:h.root.y-u*u*(h.root.y+35)};
  drawVacuum(type,q,h.angle??.24,type==='ear-vacuum'?1:skinVacuumScale(h.root),t,1,h.age);if(u>=1)drop();return
 }
 if(spoon)drawTool({x,y},h.at,h,1,dt);
 if(h.earArt||h.hand){
  const u=clamp(h.age/.85,0,1),dx=h.at.x-h.from.x,dy=h.at.y-h.from.y,exit=h.root.x<W/2?-1:1,q={x:h.tip.x+dx+exit*u*u*(W+100),y:h.tip.y+dy+u*u*30};
  if(h.hand&&mode==='skin'){const pts=h.pts.map(v=>({x:v.x+q.x-h.tip.x,y:v.y+q.y-h.tip.y}));drawStrand(g,t,pts,r,1,.95);sprite(g,capOf(t),q.x,q.y,r*1.3,t.angle)}
  else if(h.hand&&mode==='beard'){const len=clamp(t.length*.52,13,84);drawHairLine(g,[{x:q.x,y:q.y},{x:q.x+len*.25,y:q.y+len*.38},{x:q.x+len*.5,y:q.y+len*.9}],Math.max(1.5,r*.14),true)}
  else sprite(g,capOf(t),q.x,q.y-Math.sin(u*Math.PI)*11,Math.max(8,r*2.1),t.angle+(mode==='ear'?u*TAU*.85:0));
  skinDevice(g,h.earArt||'hand',q.x,q.y,h.angle??0,.92,1);
  if(u>=1)drop();return
 }
 if(h.skinArt){const pack=h.skinArt==='pack',u=clamp((h.age-(pack?.40:0))/(pack?.82:.8),0,1),dx=h.at.x-h.from.x,dy=h.at.y-h.from.y,q={x:(h.packCenter?.x??h.root.x)+(pack?0:dx)+u*u*(W+90),y:(h.packCenter?.y??h.root.y)+(pack?-25:dy)-u*65};
  if(h.skinArt==='pack')paintPack(g,q.x,q.y,h.packCenter.w,h.packCenter.h,0,true,1+h.batch.length);
  else{skinDevice(g,h.skinArt,q.x,q.y,.24,.95,1);sprite(g,capOf(t),q.x,q.y-12,Math.max(8,r*1.35),0)}
  if(u>=1)drop();return}
 if(h.ring){
  const q=h.root,base=h.ringBase,p=h.pts,u=clamp(h.age/.17,0,1),ease=1-(1-u)**3;
  const dragX=h.at.x-h.from.x,dragY=h.at.y-h.from.y,release=clamp((h.releaseAge||0)/.65,0,1);
  // Carry the whole extracted piece with the ring; after letting go, remove it by moving
  // the tool out of the view instead of dissolving the visible strand over the pore.
  const exitDir=base.x<W/2?-1:1,exitX=exitDir*(W+140)*release*release,exitY=H*.24*release*release;
  const ring={x:base.x+dragX+exitX,y:base.y+dragY+exitY};
  const sx=(base.x-q.x)*ease+dragX+exitX,sy=(base.y-q.y)*ease+dragY+exitY;
  const pts=p.map((v,i)=>{const z=i/(p.length-1),curl=Math.sin(z*Math.PI)*Math.min(t.length*.17,14)*ease;
   return{x:v.x+sx+curl,y:v.y+sy+Math.sin(z*Math.PI)*Math.min(t.length*.10,9)*ease}});
  drawContactRing(g,ring,r,h.angle??0,0,h.ringCup,h.ringStyle);
  drawStrand(g,t,pts,r,1,.95);sprite(g,capOf(t),pts[0].x,pts[0].y,r*1.30,t.angle);
  if(h.released&&release>=1)drop();return
 }
 if(h.strip){const u=clamp(h.age/(h.sugar?.85:.63),0,1),travel=12+u*u*(H+100);if(h.sugarPatch){drawSugarPatch(h.sugarPatch,{x:25*u,y:-travel},true,[t,...h.batch])}else{const q={x:(h.stripShape?.x??x)+25*u,y:(h.stripShape?.y??y)-travel};drawStrip(q,q,h.batch,1,true,h.stripShape)}if(u>=1)drop();return}
 if(isStrand(t)){
  const p=h.pts,st=Math.min(dt,.03);p[0].x=x;p[0].y=y;for(let i=1;i<p.length;i++){const q=p[i],vx=(q.x-q.ox)*.955,vy=(q.y-q.oy)*.955;q.ox=q.x;q.oy=q.y;q.x+=vx;q.y+=vy+1150*st*st}
  for(let n=0;n<9;n++)for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],d=Math.hypot(b.x-a.x,b.y-a.y)||1,f=(d-h.seg)/d*(i===1?1:.5);b.x-=(b.x-a.x)*f;b.y-=(b.y-a.y)*f;if(i>1){a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f}
   if(i>1){const o=p[i-2],X=b.x-o.x,Y=b.y-o.y,e=Math.hypot(X,Y)||1,k=(e-h.seg*1.93)/e*.5;if(k<0){b.x-=X*k;b.y-=Y*k}}} // stiff enough not to crumple
 
  if(mode==='beard')drawHairLine(g,p,clamp(r*.15,1.4,3.8),true);else{drawStrand(g,t,p,r,1,1.6);sprite(g,capOf(t),x,y,r*(t.canal?1.9:t.type?1.65:1.28),t.angle);}
 }else{h.spin+=(-h.swing*90-h.spin*5)*dt;h.swing+=h.spin*dt;sprite(g,capOf(t),x,y,r*2.55*1.22,t.angle+h.swing*.5)}
 if(!spoon)drawTool({x,y},h.at,h,1,dt);if(h.age>(mode==='ear'?.55:1.3)||h.releaseAge>.45)drop();
}
function drawRare(t,now){
 if(!t.rare||t.done||grab?.t===t||phase==='canal'&&(t.seen<.5||t.near>3.5))return;
 const q=toScreen(t.x,t.y),r=Math.max(14,t.r*cam.s*1.35),pulse=.5+.5*Math.sin(now/250);
 g.save();g.strokeStyle='rgba(255,220,128,'+(.45+pulse*.45)+')';g.lineWidth=2;g.setLineDash([5,4]);g.beginPath();g.arc(q.x,q.y,r+4+pulse*4,0,TAU);g.stroke();g.setLineDash([]);g.font='700 13px system-ui';g.textAlign='center';g.fillStyle='#fff1a6';g.fillText('★',q.x,q.y-r-6);g.restore();
}
function drawCleanFlash(now){
 if(!cleanFlash)return;const a=(now-cleanFlash.at)/650;if(a>=1){cleanFlash=null;return}
 const q=toScreen(cleanFlash.x,cleanFlash.y);g.save();g.globalAlpha=(1-a)*.88;g.strokeStyle='#f3e5c3';g.lineWidth=1.8;g.beginPath();g.arc(q.x,q.y,9+26*a,0,TAU);g.stroke();g.textAlign='center';g.font='700 15px system-ui';g.fillStyle='#fff0d3';g.shadowColor='#52382b';g.shadowBlur=5;g.fillText(ordinary?'+'+cleanFlash.reward+'P':'쏙!',clamp(q.x,32,W-32),Math.max(22,q.y-17-22*a));g.restore()
}
function drawTutorialCue(now){
 if(!tutorialActive||grab||held||sugarGesture||sugarPatch||viewDrag||pinchLatch||explore||phase==='dive'||!$('#modal').hidden||!$('#shopView').hidden||now-idleFrom<500)return;
 let q;if(phase==='outer')q=toScreen(...scene.hole);else{const t=targets.find(t=>!t.done&&(phase!=='canal'||t.seen>.6&&t.near>1.7&&t.near<3.4));if(!t)return;q=toScreen(t.x,t.y)}
 const f=(now%2100)/2100,hold=f<.45,shift=phase==='outer'?0:hold?0:mode==='skin'?Math.sin((f-.45)/.55*Math.PI*2)*31:(f-.45)/.55*42;
 const tx=clamp(q.x+(mode==='skin'?shift:shift*.35),12,W-12),ty=clamp(q.y+(mode==='skin'?0:shift),12,H-12);
 g.save();g.globalAlpha=.72;g.strokeStyle='#fff8d7';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,15+5*Math.sin(f*TAU),0,TAU);g.stroke();g.fillStyle='#fff8d7';g.beginPath();g.arc(tx,ty,7,0,TAU);g.fill();
 if(phase!=='outer'&&!hold){g.beginPath();g.moveTo(q.x,q.y);g.lineTo(tx,ty);g.stroke()}g.restore()
}
function drawComicPop(now){
 if(!comicPop)return;const a=(now-comicPop.at)/850;if(a>=1){comicPop=null;return}
 const q=toScreen(comicPop.x,comicPop.y),e=1-Math.pow(1-clamp(a,0,1),3),fade=1-clamp((a-.55)/.45,0,1);
 g.save();g.globalAlpha=fade;g.lineCap='round';g.lineJoin='round';
 // Burst rays with an elastic expanding ring, then small four-point sparkles.
 if(a<.46){g.strokeStyle='#fff4bc';g.lineWidth=3*(1-a);g.beginPath();g.arc(q.x,q.y,10+e*35,0,TAU);g.stroke()}
 for(let i=0;i<8;i++){const ang=i*TAU/8+comicPop.seed%11*.11,dist=14+e*(39+(i%3)*8),x=q.x+Math.cos(ang)*dist,y=q.y+Math.sin(ang)*dist+13*a*a,r=(i%2?3.5:6)*(1-a*.5);g.beginPath();for(let j=0;j<8;j++){const z=j*Math.PI/4,R=j%2?r*.28:r;g.lineTo(x+Math.cos(z)*R,y+Math.sin(z)*R)}g.closePath();g.fillStyle=i%2?'#ffb9a0':'#fff5bf';g.fill();g.strokeStyle='#af7650';g.lineWidth=1.3;g.stroke()}
 const tx=clamp(q.x,47,W-47),ty=clamp(q.y-25-e*41,35,H-28),bounce=1+.18*Math.sin(Math.min(a*4,1)*Math.PI);
 g.translate(tx,ty);g.scale(bounce,bounce);g.font='900 25px system-ui, sans-serif';g.textAlign='center';g.lineWidth=5;g.strokeStyle='#85505d';g.strokeText('쏙!',0,0);g.fillStyle='#fff4bc';g.fillText('쏙!',0,0);g.font='800 13px system-ui, sans-serif';g.lineWidth=3;g.strokeText(ordinary?'+'+comicPop.reward+'P':'완료',0,17);g.fillStyle='#fff';g.fillText(ordinary?'+'+comicPop.reward+'P':'완료',0,17);g.restore();
}
function drawCarePores(now){
 if(mode!=='skin')return;
 for(const t of targets){
  if(!t.done||t.cared)continue;
  const q=toScreen(t.x,t.y),p=clamp(t.careP||0,0,1),r=Math.max(3,t.r*cam.s*.56)*(1-p*.90),size=Math.max(8,Math.min(24,t.r*cam.s*1.25));
  g.save();g.fillStyle='rgba(86,37,33,'+(.56*(1-p))+')';g.beginPath();g.ellipse(q.x,q.y,r,r*.8,0,0,TAU);g.fill();
  if(p>0){
   const spread=clamp(p/.50,0,1),alpha=1-clamp((p-.46)/.54,0,1),radius=size*(.55+.7*spread);
   g.globalAlpha=alpha;const cream=g.createRadialGradient(q.x-radius*.22,q.y-radius*.25,1,q.x,q.y,radius);
   cream.addColorStop(0,'#fffef6');cream.addColorStop(.54,'#fff7e2');cream.addColorStop(.77,'#f3ebd5e8');cream.addColorStop(1,'#fff3de00');
   g.fillStyle=cream;g.beginPath();g.ellipse(q.x,q.y,radius,radius*(.76+.13*spread),-.28,0,TAU);g.fill();
   g.lineCap='round';g.strokeStyle='#fffef0';g.lineWidth=Math.max(2,radius*.22)*(1-.55*spread);g.beginPath();g.arc(q.x,q.y,radius*.46,-2.3,-2.3+TAU*spread*.85);g.stroke();
   if(p<.40){g.fillStyle='#fffef9';g.beginPath();g.ellipse(q.x-radius*.22,q.y-radius*.25,radius*.36,radius*.21,-.45,0,TAU);g.fill()}
  }g.restore();
 }
 if(careFlash){const u=(now-careFlash.at)/600;if(u>=1){careFlash=null;return}const q=toScreen(careFlash.x,careFlash.y);g.save();g.globalAlpha=1-u;g.strokeStyle='#b5ffdf';g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,6+u*18,0,TAU);g.stroke();g.fillStyle='#eafff4';g.font='700 13px system-ui';g.textAlign='center';g.fillText('케어 완료',q.x,q.y-12-u*18);g.restore()}
}
function heal(t,now){return mode==='skin'?1-(t.careP||0):clamp(1-(now-t.doneAt)/6000,0,1)}
function draw(now){
 if(arrivalUntil&&now>=arrivalUntil)hideArrival();
 const dt=Math.min((now-last)/1000||.016,.04);last=now;if(pendingPhoto&&now-pendingPhoto.at>=95)commitPhotoTouch();careStep(dt);
 if(camTo){const k=1-Math.exp(-dt*13);cam.x+=(camTo.x-cam.x)*k;cam.y+=(camTo.y-cam.y)*k;cam.s*=Math.pow(camTo.s/cam.s,k);if(Math.abs(cam.s/camTo.s-1)<.002&&Math.hypot(cam.x-camTo.x,cam.y-camTo.y)*cam.s<.4){cam={...camTo};camTo=null}dirty=true;}
 if(phase==='canal')travel(dt,now);
 if(phase==='dive'){diveAge+=dt;const u=clamp(diveAge/.85,0,1),v=home(),e=u*u*u,s=v.s*Math.pow(6.5,e),k=1-Math.pow(1-u,3);cam={s,x:mix(v.x,scene.hole[0],k),y:mix(v.y,scene.hole[1],k)};dirty=true;if(u>=1)enter()}
 if(grab)pull(dt);
 let bend={at:{x:0,y:0},pull:{x:0,y:0},reach:60,press:0};
 if(grab){const {t,tent}=grab;bend={at:pressing()?{x:t.x+(grab.ringX||0)/cam.s,y:t.y+(grab.ringY||0)/cam.s}:t,pull:{x:Math.cos(t.dir)*tent,y:Math.sin(t.dir)*tent},reach:pressing()&&!handMode()?Math.max(t.r*2.65,18/cam.s):Math.max(t.r*2.1,58/cam.s),press:mode==='skin'?clamp(grab.age*5,0,1)*(1-t.p*.6)*(pressing()&&!handMode()?1.32:.9):.25};dirty=true}
 else if(recoil){recoil.age+=dt;const w=Math.exp(-recoil.age*8)*Math.cos(recoil.age*42);bend={at:recoil,pull:{x:recoil.dx*w,y:recoil.dy*w},reach:Math.max(recoil.reach,50/cam.s),press:0};if(recoil.age>.8)recoil=null;dirty=true}
 if(!dirty&&targets.some(t=>t.done&&now-t.doneAt<6100))dirty=true;
 if(phase==='canal'){
  skin.cave({toon:toon(),w:W,h:H,dpr:skinCanvas.width/W,cam,scale:cam.s,lamp,...bend,...Canal.uniforms()});dirty=false;
  // Draw the canal more coarsely if this phone can't keep up.
  slow=clamp(slow+(dt>.03?1:-1),0,45);if(slow>=45&&quality>.5){quality*=.78;slow=0;fitSkin()}
 }
 if(dirty){
  const ear=mode==='ear';skin.draw({toon:toon(),w:W,h:H,dpr,cam,scale:cam.s,size:photoSize(),flip:scene.flip,ear,...bend,pores:ear||mode==='beard'?[]:targets.map(t=>[t.x,t.y,t.canal||t.cared?0:t.r,t.done?3+heal(t,now):t.broken?0:t.type])});dirty=false;
 }
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 if(phase==='canal'){Canal.drawHairs(g,lamp,toScreen,hairGrab?.index??-1);for(let i=targets.length;i--;)drawTarget(targets[i])}
 else if(phase==='photo'){for(const t of targets)drawTarget(t);const left=targets.filter(t=>!t.done);if(left.length<=2&&left.length&&!grab&&!held&&!rupture&&!rollAnim&&now-idleFrom>2200){for(const t of left){const q=toScreen(t.x,t.y),r=Math.max(9,t.r*cam.s*1.8),u=(now%1800)/1800;g.strokeStyle='rgba(240,221,163,'+(Math.sin(u*Math.PI)*.38)+')';g.lineWidth=1.3;g.beginPath();g.arc(q.x,q.y,r+u*6,0,TAU);g.stroke()}}}
 else if(phase==='outer'){const q=toScreen(...scene.hole),u=now%1500/1500;for(const k of [u,(u+.5)%1]){g.strokeStyle='rgba(255,246,214,'+.95*(1-k)+')';g.lineWidth=2.5;g.beginPath();g.arc(q.x,q.y,15+k*24,0,TAU);g.stroke()}}
 if(phase==='canal'){
  Canal.drawDust(g,toScreen(lamp.x,lamp.y),W*.36,dt,!!explore);
  if(!grab&&!held&&!hairGrab&&!rollAnim){const tip=earCursor||{x:W/2,y:H*.65},handle={x:tip.x+(tip.x<W/2?22:-22),y:tip.y+105};drawTool(tip,handle,rest,.35,dt);if(explore){g.save();g.strokeStyle='#fff4dc';g.lineWidth=1.8;g.beginPath();g.arc(tip.x,tip.y,9,0,TAU);g.stroke();g.restore()}}
 }
 drawCarePores(now);if(packPatch&&!grab&&!held&&mode==='skin'&&selected===4){const b=packGeometry();paintPack(g,b.x,b.y,b.w,b.h)}if(sugarPatch){const k=sugarGesture,offset=k?.kind==='peel'?{x:(k.at.x-k.from.x)*.32,y:(k.at.y-k.from.y)*.32}:{x:0,y:0};drawSugarPatch(sugarPatch,offset)}if(grab)drawGrab(dt);if(held)drawHeld(dt);if(rupture)drawRupture(dt);if(rollAnim)drawRoll(dt);if(hairGrab)drawHairGrab(dt);if(comicPop)drawComicPop(now);if(cleanFlash)drawCleanFlash(now);for(const t of targets)drawRare(t,now);drawTutorialCue(now);
 if(toon()&&(grab||comicPop)){const focus=grab?rootAt():toScreen(comicPop.x,comicPop.y),side=focus.x<W/2?W-38:38;Art.toonReaction(g,side,38,grab?grab.age:(now-comicPop.at)/1000,!!comicPop&&!grab,mode);}
 const veil=phase==='dive'?clamp((diveAge-.42)/.40,0,1):phase==='canal'?1-clamp((diveAge+=dt)/.7,0,1):0;if(veil>0){g.fillStyle='rgba(8,3,2,'+veil+')';g.fillRect(0,0,W,H)}
 if(doneAt&&now>=doneAt&&!grab&&!held&&!rollAnim&&!rupture&&!hairGrab&&!pinchLatch){doneAt=0;$('#result').textContent=(mode==='ear'?'고막 앞까지 귀지 ':'')+total+'개를 깨끗하게 뽑았어요.'+(best?' 가장 큰 건 '+best.toFixed(1)+'mm였어요.':'')+(mode==='skin'?' · 모공 케어 '+targets.filter(t=>t.cared).length+'/'+total:'');$('#roundBonus').textContent=(roundAward?'스테이지 완료 보상 +'+roundAward+'P':'스테이지 완료')+(roundMissionAward?' · 미션 +'+roundMissionAward+'P':'');const ready=GEAR.some(v=>v.mode===mode&&!owned(v.id)&&(!v.requires||owned(v.requires))&&v.price<=wallet.points);$('#resultShop').hidden=!ready||!ordinary;$('#roundBonus').textContent=ordinary?$('#roundBonus').textContent:activity==='customer'?(roundAward?'오늘의 고객 완료 · +'+roundAward+'P':'이미 관리 완료 · 보상 지급됨'):activity==='trial'?'장비 체험 완료 · 포인트 변동 없음':'힐링 완료 · 포인트 변동 없음';$('#next').textContent=activity==='customer'?'오늘의 고객으로 돌아가기':activity==='trial'?'다시 체험하기':'다음 스테이지';saveStage();$('#modal').hidden=false}
 requestAnimationFrame(draw);
}
$('#skinPickerClose').onclick=closeSkinPicker;$('#skinPicker').onclick=e=>{if(e.target===$('#skinPicker'))closeSkinPicker()};
document.querySelectorAll('[data-mode]').forEach(v=>v.onclick=()=>{saveStage();mode=v.dataset.mode;try{history.replaceState(null,'','?mode='+mode)}catch{}resume()});
$('#next').onclick=()=>{if(activity==='customer'){location.href='./#customers';return}reset(activity==='trial'?requestedLevel:level+1);saveStage()};$('#tutorialDismiss').onclick=finishTutorial;$('#resultShop').onclick=openShop;
// --- salon, offline records and comparison ---
function customerDay(){if(wallet.salon.day!==sessionDay||!wallet.salon.entries||typeof wallet.salon.entries!=='object')wallet.salon={day:sessionDay,entries:{}};return wallet.salon}
function customerEntry(m=mode){const day=customerDay();return day.entries[m]??=( {paid:false,stage:null} )}
function customerLevel(m){const key=Number(sessionDay.replaceAll('-','')),offset=['skin','ear','beard'].indexOf(m);return 1+((key+offset*3)%8)}
function customerReward(m){return 35+customerLevel(m)*4}
function recordFor(m=mode){if(!wallet.records[m]||typeof wallet.records[m]!=='object')wallet.records[m]={removed:0,longest:0,combo:0,batch:0,care:0};return wallet.records[m]}
function recordRemoval(list,n){const rec=recordFor();combo+=n;rec.removed=(Number(rec.removed)||0)+n;rec.combo=Math.max(Number(rec.combo)||0,combo);rec.batch=Math.max(Number(rec.batch)||0,n)}
function renderSalon(){
 const host=$('#customerList');host.replaceChildren();const day=customerDay(),names=['피부 관리','귀 청소','수염 정리'],pics=['nose-front','ear','beard-sparse'];let count=0;
 ['skin','ear','beard'].forEach((m,i)=>{const e=customerEntry(m),l=customerLevel(m),a=shopText('a','salon-card');a.href='?mode='+m+'&activity=customer';if(e.paid){count++;a.classList.add('salon-done');a.removeAttribute?.('href');a.setAttribute('aria-disabled','true')}const im=document.createElement('img');im.src='art/'+pics[i]+'.webp';im.alt='';const copy=shopText('div','salon-copy');const guest=Art.customerProfile?.(m,l);copy.append(shopText('strong','',names[i]),shopText('small','',profileText(guest)||names[i]),shopText('small','',m==='skin'?scenes.skin[(l-1)%8].region+' · 제거 및 케어':m==='ear'?'가상 귀지 정리':'가상 수염 정리'),shopText('span','salon-reward',e.paid?'✓ 관리 완료':(e.stage?'이어서 관리 · ':'')+'+'+customerReward(m)+'P'));const avatar=guest&&Number.isInteger(guest.avatar)?shopText('div','customer-avatar'):im;if(avatar!==im){avatar.style.backgroundPosition=avatarPosition(guest);avatar.setAttribute('role','img');avatar.setAttribute('aria-label',guest.name+' 고객')}a.append(avatar,copy);host.append(a)});
 $('#customerProgress').textContent=count+' / 3명 완료 · '+day.day;
 const recHost=$('#recordList');recHost.replaceChildren();['skin','ear','beard'].forEach(m=>{const v=recordFor(m),row=shopText('article','record-card');row.append(shopText('h3','',configs[m].title),shopText('p','','누적 제거 '+(v.removed||0)+'개 · 최고 연속 '+(v.combo||0)+'개'),shopText('p','','가장 긴 길이 '+(Number(v.longest)||0).toFixed(1)+'mm · 동시 제거 '+(v.batch||0)+'개'));if(m==='skin')row.append(shopText('p','','최고 케어율 '+(v.care||0)+'%'));recHost.append(row)});
 renderCosmetics();
}
const cosmetics=[{id:'ocean',name:'오션 테마',price:120},{id:'rose',name:'로즈 테마',price:150},{id:'soft',name:'소프트 ASMR',price:100}];
function renderCosmetics(){const host=$('#cosmeticList');host.replaceChildren();for(const item of cosmetics){const own=wallet.cosmetics.includes(item.id),active=item.id==='soft'?preferences.soundStyle==='soft':preferences.theme===item.id,b=shopText('button','cosmetic-item',item.name+' · '+(active?'사용 중':own?'적용':item.price+'P'));b.disabled=sandbox||!own&&wallet.points<item.price;b.onclick=()=>{if(sandbox)return;if(!wallet.cosmetics.includes(item.id)){if(wallet.points<item.price)return;wallet.points-=item.price;wallet.cosmetics.push(item.id)}if(item.id==='soft')preferences.soundStyle='soft';else preferences.theme=item.id;savePreferences();walletSave();syncPreferences();renderCosmetics()};host.append(b)}}
function openSalon(tab='customers'){renderSalon();$('#salonView').hidden=false;document.querySelectorAll('[data-salon-pane]').forEach(v=>v.hidden=v.dataset.salonPane!==tab);document.querySelectorAll('[data-salon-tab]').forEach(v=>v.setAttribute('aria-pressed',String(v.dataset.salonTab===tab)));$('#closeSalon').focus()}
function closeSalon(){$('#salonView').hidden=true}
function renderComparison(){
 const before=$('#compareBefore'),after=$('#compareAfter');if(!before||!after)return;
 const photos=mode!=='ear'&&comparisonPhoto,source=photos?scene.view:null,w=420,h=400;
 function paint(canvas,afterState){canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.fillStyle='#243b32';ctx.fillRect(0,0,w,h);
 if(photos){const [sx,sy,sw,sh]=source,scale=Math.min(w/sw,h/sh),ox=(w-sw*scale)/2,oy=(h-sh*scale)/2;ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);if(scene.flip){ctx.translate(sw,0);ctx.scale(-1,1);ctx.drawImage(comparisonPhoto,photoSize()[0]-sx-sw,sy,sw,sh,0,0,sw,sh)}else ctx.drawImage(comparisonPhoto,sx,sy,sw,sh,0,0,sw,sh);ctx.restore();roundInitial.forEach((t,i)=>{const cur=targets[i]||t,x=ox+(t.x-sx)*scale,y=oy+(t.y-sy)*scale;if(afterState&&cur.done){if(mode==='skin'&&!cur.cared){ctx.fillStyle='#865542aa';ctx.beginPath();ctx.arc(x,y,Math.max(1,t.r*scale*.22),0,TAU);ctx.fill()}return}const r=Math.max(mode==='beard'?1:3,t.r*scale);if(mode==='beard'){const a=t.angle+.4,L=clamp(t.length*.38*scale,6,19);ctx.strokeStyle='#382b27';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a)*L*.4-2,y+Math.sin(a)*L*.5,x+Math.cos(a)*L,y+Math.sin(a)*L);ctx.stroke()}else{ctx.drawImage(capOf(t),x-r,y-r,r*2,r*2)}})}
 else{ctx.fillStyle='#b97d64';ctx.fillRect(25,35,w-50,h-70);ctx.fillStyle='#6d463b';ctx.fillRect(46,60,w-92,h-120);const rows=Math.max(1,Math.ceil(roundInitial.length/5));roundInitial.forEach((t,i)=>{const x=75+(i%5)*67,y=85+Math.floor(i/5)*230/Math.max(1,rows-1);if(afterState&&targets[i]?.done)return;ctx.drawImage(capOf(t),x-17,y-18,35,35)})}}
 paint(before,false);paint(after,true);$('#compareTitle').textContent=mode==='ear'?'귓속 제거 비교 (배치도)':'제거 전후 비교 (같은 부위)';$('#compareStats').textContent=targets.filter(t=>t.done).length+' / '+total+'개 제거'+(mode==='skin'?' · 케어 '+Math.round(targets.filter(t=>t.cared).length/Math.max(1,total)*100)+'%':'');$('#compareSlider').value=50;setCompare(50);comparisonReady=true;
}
function setCompare(v){$('#compareAfter').style.clipPath='inset(0 '+(100-v)+'% 0 0)';$('#compareLine').style.left=v+'%'}
$('#compareBtn').onclick=()=>{renderComparison();$('#compareView').hidden=false};$('#compareSlider').oninput=e=>setCompare(Number(e.target.value));$('#closeCompare').onclick=()=>{$('#compareView').hidden=true};
$('#openCustomers').onclick=()=>openSalon('customers');$('#openRelax').onclick=()=>openSalon('relax');$('#openRecords').onclick=()=>openSalon('records');$('#closeSalon').onclick=closeSalon;
document.querySelectorAll('[data-salon-tab]').forEach(b=>b.onclick=()=>openSalon(b.dataset.salonTab));
$('#leftHandToggle').onclick=()=>{preferences.leftHand=!preferences.leftHand;savePreferences();syncPreferences()};$('#easyToggle').onclick=()=>{preferences.easy=!preferences.easy;savePreferences();syncPreferences()};$('#brightnessLevel').oninput=e=>{preferences.brightness=clamp(Number(e.target.value),75,125);savePreferences();syncPreferences()};$('#resetStyle').onclick=()=>{preferences.theme='forest';preferences.soundStyle='natural';savePreferences();syncPreferences();renderCosmetics()};
const oldCloseOverlay=window.closeAppOverlay;window.closeAppOverlay=()=>{if(!$('#compareView').hidden){$('#compareView').hidden=true;return true}if(!$('#salonView').hidden){closeSalon();return true}return oldCloseOverlay()};
if(isPlaying){
 if(!ordinary){$('#sessionLabel').hidden=false;$('#sessionLabel').textContent=activity==='customer'?'오늘의 고객 · '+customerReward(mode)+'P':activity==='trial'?'장비 체험 · 무보상':'자유 힐링 · 무보상';$('#gameMission').hidden=true;if(sandbox)$('#gameShop').hidden=true;document.documentElement.classList.toggle('relax-mode',sandbox)}
 resize();resume();requestAnimationFrame(draw)
}else{renderSalon();if(location.hash==='#customers')openSalon('customers')}
// Show a real loading screen only while initial photo assets are being prepared.
const bootAssets=toon()?[]:isPlaying?[scene.src]:['nose','ear','beard-sparse'];Promise.allSettled(bootAssets.map(photo)).finally(()=>{$('#boot').hidden=true});if(typeof setTimeout==='function')setTimeout(()=>{$('#boot').hidden=true},5000);






