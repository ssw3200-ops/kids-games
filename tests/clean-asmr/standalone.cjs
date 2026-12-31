const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve('clean-asmr');
const server=http.createServer((req,res)=>{let p=path.join(root,new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';if(!fs.existsSync(p)){res.writeHead(404);return res.end()}res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.webp':'image/webp'})[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/',b=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const p=await b.newPage({viewport:{width:432,height:768},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));fs.mkdirSync('standalone-ui',{recursive:true});
 const modes=['skin','ear','beard'],counts={skin:16,ear:19,beard:9};
 const go=async(m='',beta=false)=>{await p.goto(url+(m?'?mode='+m:''));await p.locator('#boot').waitFor({state:'hidden'});if(!beta)await p.evaluate(()=>{openTest=false;if(isPlaying){renderTools();walletSave()}});};
 const ev=(fn,arg)=>p.evaluate(fn,arg);
 await go('',true);assert(await p.locator('.test-note').isVisible());assert.equal(await ev(()=>GEAR.filter(item=>owned(item.id)).length),44);
 for(const m of modes){await go(m,true);const free=await ev(()=>{const before=wallet.points,stored=wallet.owned.length;const list=GEAR.filter(g=>g.mode===mode);return {n:list.length,all:list.every(g=>applyGear(g.id)),points:wallet.points===before,records:wallet.owned.length===stored}});assert(free.all&&free.points&&free.records&&free.n===counts[m],JSON.stringify(free))}
 // Reset the beta's temporary equipment selection before checking normal purchase logic.
 await ev(()=>{wallet.loadout={};wallet.activeGroup={};wallet.lastGear={};wallet.activeGear={};wallet.equipped={};walletSave()});
 await go();assert.match(await p.locator('.menu-brand h1').innerText(),/쏙싹/);
 assert.equal(await p.locator('#menuShop').count(),0);assert.equal(await p.locator('a[href="../"]').count(),0);
 assert(await p.locator('#dailyProgress').isVisible());await p.screenshot({path:'standalone-ui/home.png'});
 await p.locator('#menuSettings').click();await p.locator('#soundToggle').click();await p.locator('#vibrationToggle').click();
 assert.equal(await p.locator('#soundToggle').getAttribute('aria-checked'),'false');
 assert.equal(await p.locator('#vibrationToggle').getAttribute('aria-checked'),'false');
 await go();await p.locator('#menuSettings').click();assert.equal(await p.locator('#soundToggle').getAttribute('aria-checked'),'false');
 assert(await ev(()=>{let calls=0;window.NativeHaptics={vibrate(){calls++},cancel(){}};buzz(22);return wake()===null&&calls===0}));
 await p.screenshot({path:'standalone-ui/settings.png'});assert(await ev(()=>window.closeAppOverlay()));
 // 3 portrait and 3 landscape viewports x 3 modes. All touch targets and visible stage.
 for(const size of [{width:320,height:568},{width:390,height:844},{width:432,height:768},{width:568,height:320},{width:667,height:375},{width:844,height:390}]){
  await p.setViewportSize(size);
  for(const m of modes){
   await go(m);
   const box=await ev(()=>{const rect=s=>{const a=document.querySelector(s).getBoundingClientRect();return {x:a.x,y:a.y,w:a.width,h:a.height,r:a.right,b:a.bottom}};return {home:rect('.home-control'),shop:rect('#gameShop'),mission:rect('#gameMission'),score:rect('.game-score'),stage:rect('.stage'),width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,tools:document.querySelectorAll('[data-tool]').length}});
   assert(box.home.w>=48&&box.home.h>=48,JSON.stringify(box));assert(box.shop.h>=48);assert(box.home.r<=box.score.x+1,JSON.stringify(box));assert(box.mission.w>=44&&box.mission.h>=44);if(size.width>size.height){assert(box.score.b<=box.shop.y+1&&box.mission.r<=box.shop.x+1,JSON.stringify(box))}else{assert(box.score.r<=box.mission.x+1&&box.mission.r<=box.shop.x+1,JSON.stringify(box))}assert(box.scroll<=box.width+1);
   if(size.width>size.height){assert(box.stage.w>=size.width*.60&&box.stage.h>=size.height*.90,JSON.stringify(box))}else{assert(box.stage.w>=size.width-16&&box.stage.h>=size.height*.69,JSON.stringify(box))}
   assert.equal(await ev(()=>selected),9);assert.equal(box.tools,2);assert.equal(await p.locator(".game-score #level").innerText(),"01");
   assert(await p.locator('#tutorialPanel').isVisible());
   await p.locator('#gameShop').click();const split=await ev(()=>{const cols=[...document.querySelectorAll('[data-shop-column]')],cards=[...document.querySelectorAll('#shopList .shop-card')];return {unique:new Set(cards.map(c=>c.dataset.gear)).size,columns:cols.map((c,i)=>({x:c.getBoundingClientRect().x,right:c.getBoundingClientRect().right,title:c.querySelector('h3').textContent,compatible:[...c.querySelectorAll('.shop-card')].every(v=>groupsFor(GEAR.find(g=>g.id===v.dataset.gear)).includes(i))})),overflow:document.querySelector('#shopList').scrollWidth>document.querySelector('#shopList').clientWidth+1}});assert.equal(split.unique,counts[m]);assert.equal(split.columns.length,2);assert(split.columns.every(c=>c.compatible)&&split.columns[0].right<=split.columns[1].x+1&&!split.overflow,JSON.stringify(split));assert.deepEqual(split.columns.map(c=>c.title),await ev(()=>GROUPS[mode]));assert.equal(await p.locator('[data-shop-filter]').count(),0);
   assert(await ev(()=>shopFilter===mode));await p.locator('#closeShop').click();await p.locator('#gameMission').click();assert(await p.locator('#missionView').isVisible());assert(await p.locator('#missionCard3').isVisible());assert.equal(await p.locator('[data-mission-mode="'+m+'"]').getAttribute('aria-pressed'),'true');await p.locator('#missionWeekly').click();assert.match(await p.locator('#missionTitle1').innerText(),/180개|200개|350가닥/);await p.locator('#missionDaily').click();assert.match(await p.locator('#missionTitle1').innerText(),/30개|35개|60가닥/);await p.locator('[data-mission-mode="common"]').click();assert(!await p.locator('#missionCard3').isVisible());await p.locator('#closeMission').click();
   if(size.width===432||size.width===844)await p.screenshot({path:'standalone-ui/'+m+'-'+size.width+'.png'});
   await p.locator('.home-control').click();await p.locator('#menu').waitFor({state:'visible'});
  }
 }
 await p.setViewportSize({width:390,height:844});
 // First-stage economy: each basic tool is affordable by round one, award paid once.
 for(const m of modes){await go(m);const result=await ev(()=>{reset(1);const affordable=roundBonus(mode,1)>=Math.min(...GEAR.filter(x=>x.mode===mode&&x.basic).map(x=>x.price)),before=wallet.points;targets.forEach(t=>t.done=true);update();const award=wallet.points-before;update();return {affordable,award,expected:roundBonus(mode,1)+roundMissionAward,once:wallet.points-before===award}});assert(result.affordable&&result.once&&result.award===result.expected,JSON.stringify(result))}
 // Fresh wallet, daily payout and round milestone deterministic.
 await go('skin');const daily=await ev(()=>{wallet.daily={day:localDay(),count:0,paid:false};const a=dailyBonus(9),b=dailyBonus(1),c=dailyBonus(4);reset(5);const first=targets.find(t=>t.rare)?.seed;reset(5);return {a,b,c,paid:wallet.daily.paid,count:wallet.daily.count,rare:targets.filter(t=>t.rare).length,stable:first===targets.find(t=>t.rare)?.seed,bonus:rareBonus(targets.find(t=>t.rare))}});assert.deepEqual(daily,{a:0,b:20,c:0,paid:true,count:10,rare:1,stable:true,bonus:12});
 // Daily and weekly missions share removal/round counts; awards are automatic and one-time.
 const missions=await ev(()=>{wallet.daily={day:'',count:0,paid:false};wallet.weekly={week:'',count:0,paid:false};wallet.points=0;const a=missionRemoval(9),b=missionRemoval(1),c=missionRemoval(90),d=missionRemoval(1);let rounds=0;for(let i=0;i<11;i++)rounds+=missionRound();earn(a+b+c+d+rounds);return {a,b,c,d,rounds,points:wallet.points,completed:[missionCompleted('daily'),missionCompleted('weekly')],monday:localWeek(new Date(2027,0,3)),nextMonday:localWeek(new Date(2027,0,4))}});
 assert.deepEqual(missions,{a:0,b:20,c:150,d:0,rounds:225,points:395,completed:[2,2],monday:'2026-12-28',nextMonday:'2027-01-04'});
 await go('skin');await p.locator('#gameMission').click();await p.locator('[data-mission-mode=common]').click();assert.equal(await p.locator('#missionSummary').innerText(),'2 / 2 완료');await p.locator('#missionWeekly').click();assert.equal(await p.locator('#missionSummary').innerText(),'2 / 2 완료');await p.locator('#closeMission').click();
 const resets=await ev(()=>{wallet.daily.day='1999-01-01';refreshDaily();const daily=missionCompleted('daily'),weekly=missionCompleted('weekly');wallet.weekly.week='1999-01-01';refreshWeekly();return {daily,weekly,resetWeekly:missionCompleted('weekly'),points:wallet.points}});assert.deepEqual(resets,{daily:0,weekly:2,resetWeekly:0,points:395});
 // Category missions progress only in their game; old common rewards remain paid once.
 const genres=await ev(()=>{wallet.daily={day:localDay(),count:10,paid:true,rounds:3,roundPaid:true};wallet.weekly={week:localWeek(),count:100,paid:true,rounds:10,roundPaid:true};const a=missionRemoval(35,15,'skin'),b=missionRemoval(35,15,'skin');let c=0;for(let i=0;i<4;i++)c+=missionRound('skin');const d=missionRemoval(30,12,'ear');const out={a,b,c,d,skin:missionCompleted('daily','skin'),ear:missionCompleted('daily','ear'),beard:missionCompleted('daily','beard'),total:missionTotal('daily'),all:allMissionCompleted('daily'),weeklySkin:missionState('weekly','skin').count};walletSave();return out});
 assert.deepEqual(genres,{a:85,b:0,c:60,d:85,skin:3,ear:2,beard:0,total:11,all:7,weeklySkin:70});
 await go('skin');assert(await ev(()=>missionCompleted('daily','skin')===3&&missionCompleted('daily','ear')===2&&missionCompleted('daily','beard')===0));await p.locator('#gameMission').click();assert.equal(await p.locator('#missionSummary').innerText(),'3 / 3 완료');await p.locator('[data-mission-mode="ear"]').click();assert.equal(await p.locator('#missionSummary').innerText(),'2 / 3 완료');await p.locator('#closeMission').click();
 // Shared gear purchase in one column stays unequipped in the other, and can be equipped free.
 await ev(()=>{wallet.points=2000;wallet.owned=[];wallet.loadout={};wallet.activeGroup={};wallet.activeGear={};wallet.lastGear={};wallet.equipped={};renderTools()});await p.locator('#gameShop').click();
 await p.locator('[data-shop-column="1"] [data-gear-id="skin_aqua"]').click();
 assert(await ev(()=>wallet.points===1150&&loadout()[0]===null&&loadout()[1]==='skin_aqua'));
 assert.equal(await p.locator('[data-shop-column="0"] [data-gear-id="skin_aqua"]').innerText(),'장착');
 await p.locator('[data-shop-column="0"] [data-gear-id="skin_aqua"]').click();
 assert(await ev(()=>wallet.points===1150&&loadout()[0]==='skin_aqua'&&loadout()[1]==='skin_aqua'));await p.locator('#closeShop').click();
 const ring=await ev(()=>{const small=ringGeometry(5,1),large=ringGeometry(20,1);return {small:small.rx,large:large.rx,flatter:small.ry<small.rx}});assert(ring.large>ring.small&&ring.flatter);
 // Independent compatible loadouts and monotonic upgrade rewards.
 const loadouts=await ev(()=>{wallet.points=10000;wallet.owned=[];wallet.loadout={};wallet.equipped={};wallet.lastGear={};wallet.activeGear={};reset(1);applyGear('skin_basic_loop');applyGear('skin_curved');const both=loadout().slice();equipGroup(0);const lo=toolReward(4),ease=toolEase();equipGroup(1);const hi=toolReward(4),easy=toolEase();const before=wallet.points;applyGear('skin_curved');return {both,lo,hi,ease,easy,once:wallet.points===before,groups:equipmentChoices(0).map(x=>x.id)}});
 assert.deepEqual(loadouts.both,['skin_basic_loop','skin_curved']);assert(loadouts.hi>loadouts.lo&&loadouts.lo>4&&loadouts.easy<loadouts.ease&&loadouts.ease<1&&loadouts.once);assert(!loadouts.groups.includes('skin_curved'));await ev(()=>{wallet.loadout.skin=[null,null];wallet.points=0;wallet.owned=[];wallet.activeGear={};wallet.lastGear={};wallet.equipped={};walletSave()});
 // New kit assets are distinct, shop prices are charged only once, and shared suction fits both groups.
 const kits=await ev(()=>{const items=GEAR.filter(v=>v.id==='skin_aqua'||v.id.startsWith('skin_onyx')||v.id.startsWith('ear_steel')||v.id==='ear_forceps'||v.id.startsWith('beard_gold'));const unique=new Set(items.map(v=>skinIcon(v.skinArt))).size;wallet.points=10000;wallet.loadout.skin=[null,null];const before=wallet.points;applyGear('skin_aqua');const both=loadout().slice(),after=wallet.points;applyGear('skin_aqua');const saved=wallet.points===after;const aqua=GEAR.find(v=>v.id==='skin_aqua'),vacuum=GEAR.find(v=>v.id==='skin_vacuum');const compatible=items.every(v=>groupsFor(v).length>0);wallet.owned=[];wallet.loadout={};wallet.activeGear={};wallet.lastGear={};wallet.equipped={};wallet.points=0;walletSave();return {count:items.length,unique,delta:before-after,both,saved,compatible,upgrade:toolEase(aqua)<toolEase(vacuum)&&toolBonus(aqua)>toolBonus(vacuum)}});
 assert.deepEqual(kits,{count:18,unique:18,delta:850,both:['skin_aqua','skin_aqua'],saved:true,compatible:true,upgrade:true});
 // Real Chromium touch: held pressure exposes only part of the plug, sweeping finishes it.
 await go('skin');const finger=await ev(()=>{wallet.loadout.skin=[null,null];reset(1);const i=targets.findIndex(v=>v.type===0),t=targets[i],q=toScreen(t.x,t.y),box=c.getBoundingClientRect();return {i,x:box.left+q.x,y:box.top+q.y,dir:q.x<W/2?1:-1,before:wallet.points}});
 const touch=await p.context().newCDPSession(p);await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:finger.x,y:finger.y}]});
 await p.waitForFunction(({i})=>grab?.t===targets[i]&&targets[i].p===.32,finger,{timeout:30000});
 assert(await ev(({i,before})=>!targets[i].done&&wallet.points===before,finger));
 for(let i=1;i<=25;i++){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:finger.x+finger.dir*i*4,y:finger.y}]});await p.waitForTimeout(170);if(await ev(({i})=>targets[i].done,finger))break}
 assert(await ev(({i,before})=>targets[i].done&&wallet.points>before,finger));await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForFunction(()=>!held,null,{timeout:12000});await touch.detach();assert(await ev(()=>wallet.tutorialSeen.skin===true));
 // Purchases, dependencies, equip, picker, reload, and per-mode shop inventory.
 await go('beard');await ev(()=>{wallet.points=2000;wallet.owned=[];wallet.activeGear={};wallet.lastGear={};wallet.loadout={};wallet.activeGroup={};renderTools()});
 const buy=await ev(()=>{const before=wallet.points,blocked=!applyGear('beard_sugar'),wax=applyGear('beard_wax'),sugar=applyGear('beard_sugar'),after=wallet.points;applyGear('beard_sugar');return {blocked,wax,sugar,after,delta:before-after,once:wallet.points===after,selected}});
 assert.deepEqual(buy,{blocked:true,wax:true,sugar:true,after:900,delta:1100,once:true,selected:2});
 await p.locator('[data-change-group="1"]').click();assert(await p.locator('#skinPicker').isVisible());assert.equal(await p.locator('#skinChoices button').count(),3);await p.locator('#skinPickerClose').click();
 await go('beard');assert.equal(await ev(()=>selected),2);assert(await p.locator('[data-gear-choice="beard_sugar"]').isVisible());
 // Complete actual gestures (deterministic frame steps for mechanics, not physical phone input).
 const sim=async(m,id,stage,which='any')=>{await go(m);return ev(({id,stage,which})=>{
  wallet.points=10000;wallet.loadout[mode]=[null,null];reset(stage);if(id!=='hand')applyGear(id);else{wallet.loadout[mode]=[null,null];renderTools()}if(mode==='ear'){enter();diveAge=1;travel(.016,performance.now())}
  const candidates=targets.filter(t=>!t.done&&(mode!=='ear'||t.seen>.4&&t.z>Canal.z+.5&&t.z<Canal.z+3.4));
  const t=which==='soft'?candidates.find(t=>!t.type||t.form==='flake'):which==='black'?candidates.find(t=>t.type):which==='sebum'?candidates.find(t=>!t.type):candidates[0];if(!t)return {started:false};
  const q=toScreen(t.x,t.y),box=c.getBoundingClientRect(),before=wallet.points;start({clientX:box.left+q.x,clientY:box.top+q.y,pointerId:41,preventDefault(){}});
  if(!grab)return {started:false};
  for(let i=0;i<260&&grab;i++){if(id==='skin_pack'){if(grab.attached)grab.at={x:grab.peelFrom.x+110,y:grab.peelFrom.y}}
   else if(id==='ear_gel'){if(grab.attached)grab.at={x:grab.peelFrom.x+110,y:grab.peelFrom.y}}
   else if((id==='ear_spiral'||['ear_steel_rings','ear_steel_spring','ear_steel_helix'].includes(id)))grab.at={x:grab.from.x+35*Math.cos(i*.15),y:grab.from.y+35*Math.sin(i*.15)};
   else if(id==='ear_vacuum'||(id==='skin_vacuum'||id==='skin_aqua')){}
   else if(mode==='skin'&&(id==='hand'||id==='skin_basic_loop'||id==='skin_onyx_round'||id==='skin_onyx_oval'||id==='skin_brush')){if(i>30)grab.at={x:grab.from.x+Math.sin(i*.2)*76,y:grab.from.y}}
   else if(mode==='skin'||id.startsWith('beard_gold'))grab.at={x:grab.from.x+Math.min(220,i*3),y:grab.from.y-Math.min(65,i)};else grab.at={x:grab.from.x+90,y:grab.from.y-30};
   pull(.04);if(grab&&(id.startsWith('beard_gold')||id.startsWith('skin_onyx')||id.startsWith('ear_steel')||id==='ear_forceps'||id==='skin_vacuum'||id==='skin_aqua'||id==='ear_vacuum'))drawGrab(.04)
  }
  const out={started:true,done:t.done,paid:wallet.points>before,held:!!held,combo:targets.filter(x=>x.done).length};if(held&&((id==='skin_vacuum'||id==='skin_aqua')||id==='ear_vacuum')){const paid=wallet.points;for(let i=0;i<9&&held;i++)drawHeld(.04);const visible=!!held;for(let i=0;i<31&&held;i++)drawHeld(.04);out.vacuumCleared=visible&&!held&&wallet.points===paid}if(held)drop();return out
 },{id,stage,which})};
 for(const [m,id,stage,type] of [['skin','hand',1,'black'],['skin','skin_basic_loop',1,'sebum'],['skin','skin_aqua',1,'black'],['skin','skin_aqua',1,'sebum'],['skin','skin_onyx_round',1,'sebum'],['skin','skin_onyx_oval',1,'sebum'],['skin','skin_onyx_micro',1,'black'],['skin','skin_onyx_fine',1,'black'],['skin','skin_onyx_hook',1,'black'],['skin','skin_onyx_tweezer',1,'black'],['skin','skin_vacuum',1,'any'],['skin','skin_pack',5,'black'],['ear','hand',1,'any'],['ear','ear_vacuum',1,'soft'],['ear','ear_gel',1,'soft'],['ear','ear_steel_narrow',1,'soft'],['ear','ear_steel_wide',1,'soft'],['ear','ear_steel_curve',1,'soft'],['ear','ear_steel_rings',1,'any'],['ear','ear_steel_spring',1,'any'],['ear','ear_steel_helix',1,'any'],['ear','ear_forceps',1,'black'],['ear','ear_spiral',1,'any'],['beard','beard_gold_flat',1,'any'],['beard','beard_gold_round',1,'any'],['beard','beard_gold_slant',1,'any'],['beard','beard_gold_point',1,'any'],['beard','hand',1,'any'],['beard','beard_basic_wax',3,'any']]){
  const result=await sim(m,id,stage,type);assert(result.started&&result.done&&result.paid&&result.held,JSON.stringify({m,id,result}));if((id==='skin_vacuum'||id==='skin_aqua')||id==='ear_vacuum')assert(result.vacuumCleared,JSON.stringify({m,id,result}))
 }
 // Verify separately: continuous painted coverage, a single peel, real wide footprint, and camera-only drag.
 await go('beard');const sugar=await ev(()=>{
  wallet.points=10000;reset(8);applyGear('beard_wax');applyGear('beard_sugar');
  const box=c.getBoundingClientRect(),event=(q)=>({clientX:box.left+q.x,clientY:box.top+q.y,pointerId:73,preventDefault(){}});
  const a=toScreen(targets[0].x,targets[0].y),b=toScreen(targets[1].x,targets[1].y),before=wallet.points;
  start(event(a));move(event(b));letGo(event(b));const covered=sugarCovered().length,paintOnly=targets.every(t=>!t.done)&&wallet.points===before&&sugarPatch.ready;
  drawSugarPatch(sugarPatch);start(event(a));move(event({x:a.x+70,y:a.y}));const removed=targets.filter(t=>t.done).length,paid=wallet.points>before;
  if(held)drawHeld(.04);const after=wallet.points;letGo(event(a));if(held)drop();
  return {covered,paintOnly,removed,paid,once:wallet.points===after,cleared:!sugarPatch};
 });assert(sugar.covered>=2&&sugar.paintOnly&&sugar.removed===sugar.covered&&sugar.paid&&sugar.once&&sugar.cleared,JSON.stringify(sugar));
 const strips=await ev(()=>{reset(15);applyGear('beard_basic_wax');const t=targets[0],a=stripGeometry(t),n=stripTargets(a,t).length;applyGear('beard_wax');const b=stripGeometry(t),m=stripTargets(b,t).length;return {area:b.w*b.h/(a.w*a.h),n,m,wide:b.wide}});
 assert(strips.area>=3&&strips.wide&&strips.m>=strips.n,JSON.stringify(strips));
 for(const m of ['skin','beard']){await go(m);const nav=await ev(()=>{
  reset(3);const base=cam.s,box=c.getBoundingClientRect(),ev=(id,x,y,type='pointerdown')=>({clientX:box.left+x,clientY:box.top+y,pointerId:id,pointerType:'touch',type,preventDefault(){}});
  const before=wallet.points;pointerDown(ev(71,W*.42,H*.5));pointerDown(ev(72,W*.58,H*.5));pointerMove(ev(71,W*.14,H*.5,'pointermove'));pointerMove(ev(72,W*.86,H*.5,'pointermove'));const zoom=cam.s>base*1.5,old={...cam};
  pointerMove(ev(71,W*.14,H*.4,'pointermove'));pointerMove(ev(72,W*.86,H*.4,'pointermove'));const moved=Math.hypot(cam.x-old.x,cam.y-old.y)>1,scale=Math.abs(cam.s-old.s)<.001;
  pointerMove(ev(71,W*.42,H*.5,'pointermove'));pointerMove(ev(72,W*.58,H*.5,'pointermove'));const shrunk=cam.s<old.s*.8;pointerEnd(ev(71,W*.42,H*.5,'pointerup'));pointerEnd(ev(72,W*.58,H*.5,'pointerup'));
  return {zoom,moved,scale,shrunk,clear:!pinchLatch&&!grab,paid:wallet.points!==before,done:targets.some(t=>t.done)};
 });assert(nav.zoom&&nav.moved&&nav.scale&&nav.shrunk&&nav.clear&&!nav.paid&&!nav.done,JSON.stringify(nav))}
 await go('skin');const care=await ev(()=>{wallet.loadout.skin=[null,null];reset(1);const t=targets[0];t.done=true;t.p=1;update();const before=wallet.points;careStep(.20);const cream=t.careP>0&&!t.cared;for(let i=0;i<30;i++)careStep(.04);const complete=t.cared,paid=wallet.points===before+2;for(let i=0;i<30;i++)careStep(.04);const once=wallet.points===before+2;return {cream,complete,paid,once,button:!document.querySelector('#careFinish')}});assert(Object.values(care).every(Boolean),JSON.stringify(care));
 await go('skin');const pack=await ev(()=>{wallet.points=10000;reset(1);applyGear('skin_pack');const t=targets.find(v=>v.type===1),q=toScreen(t.x,t.y),b=c.getBoundingClientRect(),event=(x,y)=>({clientX:b.left+x,clientY:b.top+y,pointerId:85,preventDefault(){}}),before=wallet.points;start(event(q.x,q.y));letGo(event(q.x,q.y));const attached=!!packPatch&&wallet.points===before&&!t.done,shape=packGeometry();start(event(shape.x,shape.y));const batch=grab?.batch.length+1;move(event(shape.x+125,shape.y));pull(.04);const done=targets.filter(v=>v.done).length===batch,paid=wallet.points>before;if(held)drop();const beforeCare=wallet.points;for(let i=0;i<30;i++)careStep(.04);const auto=targets.filter(v=>v.cared).length===batch&&wallet.points===beforeCare+2*batch;return {attached,done,paid,auto,clear:!packPatch,whole:camTo?.s===home().s}});assert(pack.attached&&pack.done&&pack.paid&&pack.auto&&pack.clear&&pack.whole,JSON.stringify(pack));
 await go('skin');const speed=await ev(()=>{wallet.points=10000;const times={};for(const id of ['skin_vacuum','skin_aqua']){reset(17);applyGear(id);const t=targets[0],q=toScreen(t.x,t.y),box=c.getBoundingClientRect();start({clientX:box.left+q.x,clientY:box.top+q.y,pointerId:80,preventDefault(){}});let n=0;while(grab&&n<85){pull(.02);n++}times[id]=t.done?n*.02:99;if(held)drop()}return times});
 assert(speed.skin_aqua<speed.skin_vacuum&&speed.skin_vacuum>=.85&&speed.skin_vacuum<=1.4,JSON.stringify(speed));
 await ev(()=>{wallet.points=10000;applyGear('skin_basic_loop');applyGear('skin_basic_tweezer');applyGear('skin_vacuum')});
 for(const [g,yes,no] of [[0,'skin_basic_loop','skin_basic_tweezer'],[1,'skin_basic_tweezer','skin_basic_loop']]){await p.locator('[data-change-group="'+g+'"]').click();assert(await p.locator('#skinChoices [data-equipment-id="'+yes+'"]').isVisible());assert.equal(await p.locator('#skinChoices [data-equipment-id="'+no+'"]').count(),0);assert(await p.locator('#skinChoices [data-equipment-id="skin_vacuum"]').isVisible());await p.locator('#skinPickerClose').click()}
 // A single pointer must explore, contact, extract, and resume without a second tap.
 await go('ear');const oneTouch=await ev(()=>{
  wallet.points=10000;wallet.loadout.ear=[null,null];reset(1);enter();diveAge=1;travel(.016,performance.now());
  const t=targets.find(t=>t.seen>.4&&t.near<3.2&&t.x>15&&t.x<W-15&&t.y>15&&t.y<H-15),q=toScreen(t.x,t.y);
  const blank=[{x:W*.5,y:H*.9},{x:W*.1,y:H*.5},{x:W*.9,y:H*.5},{x:W*.5,y:H*.1}].find(p=>!earContact(p)),box=c.getBoundingClientRect(),e=p=>({clientX:box.left+p.x,clientY:box.top+p.y,pointerId:91,preventDefault(){}});
  const before=wallet.points;start(e(blank));const exploring=!!explore&&!grab;move(e(q));const attached=!!grab&&grab.t===t,stable=cam.s===1&&!camTo;
  for(let i=0;i<100&&grab;i++){move(e({x:q.x+85,y:q.y+55}));pull(.04)}const success=t.done&&wallet.points>before;
  for(let i=0;i<25&&held;i++)drawHeld(.04);const continuous=!!explore;letGo(e(q));return{exploring,attached,stable,success,continuous,released:!explore&&!earPointer};
 });assert(Object.values(oneTouch).every(Boolean),JSON.stringify(oneTouch));
 // Skin region variety, stable target counts, and a guaranteed nose blackhead cluster.
 await go('skin',true);const skinScenes=await ev(()=>{const data=[];for(const visual of ['real','toon']){preferences.visual=visual;for(let lv=1;lv<=40;lv++){reset(lv);data.push({visual,lv,region:scene.region,total,blackheads:targets.filter(t=>t.type===1).length,nose:isNose()})}}return data});assert.equal(new Set(skinScenes.map(x=>x.region)).size,8);assert(skinScenes.every(x=>x.total===Math.min(8+x.lv*2,24)&&(!x.nose||x.blackheads>=5)));
 await ev(()=>{preferences.visual='real';reset(1);savePreferences()});
 // Visual modes, stage data growth and no impossible target coordinates.
 await go();await p.locator('[data-visual="toon"]').click();await go();assert.equal(await p.locator('[data-visual="toon"]').getAttribute('aria-pressed'),'true');
 for(const m of ['skin','beard']){await go(m);const unsafe=await ev(()=>{let n=0;for(let lv=1;lv<=40;lv++){reset(lv);const [pw,ph]=photoSize();for(const t of targets)if(!Art.toonSafeSpot(characterKey(scene),scene.flip?pw-t.x:t.x,t.y,pw,ph,Math.max(15,t.r+12)))n++}return n});assert.equal(unsafe,0);assert(await p.locator('#toonLegend').isVisible())}
 for(const m of modes){await go(m);const data=await ev(()=>{reset(1);const short=targets.reduce((a,b)=>a+b.length,0)/targets.length;reset(17);const long=targets.reduce((a,b)=>a+b.length,0)/targets.length;return {short,long,art:Art.toonCharacter(characterKey(scene)).width}});assert(data.long>data.short&&data.art>0,JSON.stringify(data));await p.screenshot({path:'standalone-ui/toon-'+m+'.png'})}
 // Changing art style must preserve identity, partial progress, care and points.
 await go('skin');const preserved=await ev(()=>{preferences.visual='real';reset(3);targets[0].done=true;targets[0].p=1;targets[0].cared=true;targets[0].careP=1;targets[1].p=.42;targets[1].broken=1;const before=wallet.points,signature=()=>JSON.stringify(targets.map(t=>[t.seed,t.type,t.length,t.form,t.done,t.cared,t.p,t.broken])),sig=signature(),coords=JSON.stringify(targets.map(t=>[t.x,t.y]));saveStage();preferences.visual='toon';resume();const stable=signature()===sig&&wallet.points===before;preferences.visual='real';resume();return {stable,back:signature()===sig&&JSON.stringify(targets.map(t=>[t.x,t.y]))===coords,points:wallet.points===before}});assert(Object.values(preserved).every(Boolean),JSON.stringify(preserved));
 await p.locator('#gameSettings').click();assert(await p.locator('#settingsView').isVisible());assert.equal(await p.locator('.privacy-link').getAttribute('href'),'privacy.html');await p.locator('#volumeLevel').fill('45');assert.equal(await ev(()=>preferences.volume),45);await p.locator('#doneSettings').click();
 const safeSave=await ev(()=>{reset(3);wallet.points=100;walletSave();const t=targets[0];t.done=true;t.p=1;rewardTransaction=true;earn(4);saveStage();const stage=JSON.parse(localStorage.getItem(saveKey())),w=JSON.parse(localStorage.getItem(WALLET_KEY));return stage.done.includes(0)&&w.points===104&&!localStorage.getItem(TX_KEY)});assert(safeSave);
 await go('ear');const earHint=await ev(()=>{wallet.loadout.ear=[null,null];reset(1);enter();return $('#hint').textContent});assert(earHint.includes('손끝')&&!earHint.includes('귀이개'));
 // New salon activities, isolated free play and once-only daily reward.
 await go();await p.locator('#openCustomers').click();assert.equal(await p.locator('#customerList .salon-card').count(),3);await p.locator('#closeSalon').click();await p.locator('#openRelax').click();assert.equal(await p.locator('.relax-choices a').count(),6);await p.locator('#closeSalon').click();
 const regular=await ev(()=>({wallet:localStorage.getItem(WALLET_KEY),skin:localStorage.getItem('seailab.cleanAsmr.skin')}));
 const session=async(q)=>{await p.goto(url+q);await p.locator('#boot').waitFor({state:'hidden'});};
 await session('?mode=skin&activity=relax');assert(await ev(()=>owned('skin_aqua')));await ev(()=>{applyGear('skin_aqua');targets.forEach(t=>{t.done=t.cared=true;t.p=t.careP=1});update();earn(100);saveStage()});assert.equal(await ev(()=>localStorage.getItem(WALLET_KEY)),regular.wallet);assert.equal(await ev(()=>localStorage.getItem('seailab.cleanAsmr.skin')),regular.skin);
 await session('?mode=beard&activity=trial&gear=beard_gold_point');assert.equal(await ev(()=>activeItem().id),'beard_gold_point');assert.equal(await ev(()=>total),6);await ev(()=>{targets.forEach(t=>{t.done=true;t.p=1});update();saveStage()});assert.equal(await ev(()=>localStorage.getItem(WALLET_KEY)),regular.wallet);
 await session('?mode=skin&activity=customer');const points=await ev(()=>wallet.points),bonus=await ev(()=>customerReward(mode));await ev(()=>{targets[0].done=true;targets[0].p=1;saveStage()});await session('?mode=skin&activity=customer');assert(await ev(()=>targets[0].done));await ev(()=>{targets.forEach(t=>{t.done=true;t.p=1});update();saveStage()});assert.equal(await ev(()=>wallet.points),points);assert(await ev(()=>carePhase));await ev(()=>{for(let i=0;i<30;i++)careStep(.04)});assert.equal(await ev(()=>wallet.points),points+bonus);await session('?mode=skin&activity=customer');assert(await ev(()=>customerEntry().paid));assert.equal(await ev(()=>wallet.points),points+bonus);assert.equal(await ev(()=>localStorage.getItem('seailab.cleanAsmr.skin')),regular.skin);
 await go('skin');const special=await ev(()=>{reset(10);const ten=targets.filter(t=>t.rare).length;reset(20);const twenty=targets.filter(t=>t.rare).length;renderComparison();setCompare(72);return {ten,twenty,width:$('#compareAfter').width,clip:$('#compareAfter').style.clipPath}});assert.equal(special.ten,3);assert.equal(special.twenty,5);assert.equal(special.width,420);assert.match(special.clip,/28%/);
 await p.locator('#gameSettings').click();await p.locator('#easyToggle').click();assert.equal(await p.locator('#easyToggle').getAttribute('aria-checked'),'true');await p.locator('#leftHandToggle').click();assert.equal(await p.locator('#leftHandToggle').getAttribute('aria-checked'),'true');await p.locator('#doneSettings').click();
 await go();await p.locator('#openRecords').click();assert.equal(await p.locator('#recordList .record-card').count(),3);await p.locator('#closeSalon').click();
 assert.deepEqual(errs,[]);console.log('PASS: 18 responsive layouts, tutorial, 44 gear mode shops, touch squeeze, first-stage economy, daily/rare, purchases/restore and gestures.');
 await b.close();server.close()
})().catch(e=>{console.error(e);server.close();process.exit(1)});
