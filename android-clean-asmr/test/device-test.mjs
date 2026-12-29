// Installs the previous release, plays it with real touches, updates to the new build and checks nothing is lost.
// Usage: node device-test.mjs old.apk new.apk outDir   (needs one running emulator with a userdebug image, Node 22+)
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
const [,,OLD,NEW,OUT]=process.argv,PKG='kr.seailab.ssokasmr',PORT=9333;mkdirSync(OUT,{recursive:true});
const adb=(...a)=>execFileSync('adb',a,{maxBuffer:1<<28}).toString().trim(),sh=c=>adb('shell',c),wait=ms=>new Promise(r=>setTimeout(r,ms));
const log=[];const ok=(name,pass,note='')=>{const s=(pass?'PASS ':'FAIL ')+name+(note!==''?'  ['+note+']':'');log.push(s);console.log(s)};
const shot=n=>writeFileSync(`${OUT}/${n}.png`,execFileSync('adb',['exec-out','screencap','-p'],{maxBuffer:1<<28}));
const pid=()=>{try{return sh('pidof '+PKG)}catch{return''}},front=()=>sh('dumpsys activity activities').split('\n').find(l=>/(topResumedActivity|mResumedActivity|ResumedActivity)[=:]/.test(l))||'',ours=()=>front().includes(PKG+'/');
let ws=null,id=0,calls=new Map();
async function until(f,ms=20000){const end=Date.now()+ms;for(;;){try{const v=await f();if(v)return v}catch{}if(Date.now()>end)return null;await wait(250)}}
async function attach(){
 ws?.close();ws=null;
 const page=await until(async()=>{const p=pid();if(!p)return null;adb('forward','tcp:'+PORT,'localabstract:webview_devtools_remote_'+p);return(await(await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t=>t.type==='page'&&t.url.includes('appassets'))},60000);
 if(!page)throw Error('no page to attach to');
 ws=new WebSocket(page.webSocketDebuggerUrl);ws.onmessage=e=>{const m=JSON.parse(e.data);calls.get(m.id)?.(m);calls.delete(m.id)};await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
}
const cdp=(method,params={})=>new Promise((r,j)=>{const n=++id;calls.set(n,r);ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(calls.delete(n))j(Error(method+' timed out'))},20000)});
async function js(x){const m=await cdp('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(m.result?.exceptionDetails)throw Error(m.result.exceptionDetails.exception?.description||'js error');return m.result?.result?.value}
const ready=()=>until(()=>js(`document.readyState==='complete'&&(!document.querySelector('#boot')||document.querySelector('#boot').hidden)`),40000);
async function launch(){sh(`am start -W -n ${PKG}/.MainActivity`);await attach();await ready();await wait(600)}
const save=()=>js(`JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('seailab')).sort())`);
let map;async function calibrate(){ // where the page sits on the screen
 const [w,h]=sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);await js(`window.__p=null;addEventListener('pointerdown',e=>{window.__p=[e.clientX,e.clientY,devicePixelRatio]},{once:true,capture:true});addEventListener('click',e=>{e.preventDefault();e.stopPropagation()},{once:true,capture:true})`);
 sh(`input tap ${w>>1} ${h>>1}`);const p=await until(()=>js('window.__p'));if(!p)throw Error('touch did not reach the page');map=(x,y)=>[Math.round(w/2+(x-p[0])*p[2]),Math.round(h/2+(y-p[1])*p[2])];await wait(400);return p}
async function tap(sel){const r=await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'center'});const r=e.getClientRects()[0];return[r.x+r.width/2,r.y+r.height/2]})()`);await wait(300);sh('input tap '+map(...r).join(' '))}
const back=async()=>{sh('input keyevent KEYCODE_BACK');await wait(1500)};
async function pull(i,ms=7000){
 const q=await js(`(()=>{const t=targets[${i}];if(!t||t.done)return null;document.querySelector('[data-tool="'+t.type+'"]').click();const s=toScreen(t.x,t.y),r=c.getBoundingClientRect();return[s.x+r.x,s.y+r.y,innerWidth,innerHeight]})()`);if(!q)return;
 const [a,b]=map(q[0],q[1]),[x,y]=map(q[0]<q[2]/2?q[2]-6:6,q[1]<q[3]/2?q[3]-30:60);sh(`input swipe ${a} ${b} ${x} ${y} ${ms}`);await wait(1700);
}
const state=()=>js(`JSON.stringify({mode,level,done:targets.filter(t=>t.done).length,total,points:wallet.points,records:records.length})`);

try{
 sh('settings put global window_animation_scale 0');sh('svc power stayon true');sh('input keyevent KEYCODE_WAKEUP');sh('wm dismiss-keyguard');
 // ---- previous release
 adb('install',OLD);await launch();const px=await calibrate();ok('1.0.0 installs and starts',ours(),'WebView '+(await js('navigator.userAgent')).match(/Chrome\/([\d.]+)/)?.[1]+' dpr '+px[2]);
 await tap('.mode-card.beard');await until(()=>js('isPlaying'));await ready();await wait(800);for(let i=0;i<9;i++){await pull(i);if(i>3&&await js(`targets.filter(t=>t.done).length>2`))break}
 const played=JSON.parse(await state());ok('real touches pull targets out in 1.0.0',played.done>0,JSON.stringify(played));shot('01-v100-play');
 await js(`earn(300);applyGear('skin_loop');applyGear('ear_lamp1');applyGear('ear_hair')`);const data=await save(),st=await state();await wait(1500);
 ok('vibration reached the system',new RegExp(PKG.replaceAll('.','\\.')).test(sh('dumpsys vibrator_manager 2>/dev/null || dumpsys vibrator')));
 sh('input keyevent KEYCODE_HOME');await wait(4000);sh('am force-stop '+PKG);
 // ---- update
 adb('install','-r',NEW);const info=sh('dumpsys package '+PKG);ok('update installed over the old version',/versionCode=2\b/.test(info)&&/versionName=1\.0\.1/.test(info));ok('no internet permission',!info.includes('android.permission.INTERNET'));
 await launch();ok('update keeps saved data byte for byte',await save()===data,data.length+' chars');ok('app name on the menu',(await js(`document.querySelector('.menu-brand h1').textContent`))==='쏙싹 ASMR');shot('02-v101-menu');
 await calibrate();await tap('.mode-card.beard');await until(()=>js('isPlaying'));await ready();await wait(500);ok('update keeps stage, points and collection',await state()===st,st);
 // ---- force stop soon after a removal
 for(let i=9;i>5;i--)await pull(i);const now=await save();await wait(3000);sh('am force-stop '+PKG);await launch();ok('force stop 3s after play keeps data',await save()===now);
 // ---- back button
 await calibrate();await tap('.mode-card');await until(()=>js(`isPlaying&&mode==='skin'`));await ready();await wait(800);for(let i=0;i<10;i++){await pull(i);if(await js('targets.some(t=>t.done)'))break}
 ok('gentle pull removes sebum even at a low frame rate',await js('targets.some(t=>t.done)'),await state()+' '+await js(`'~'+Math.round(1/Math.max(frameTime,.001))+' fps'`));shot('02b-skin');await back();await ready();await tap('#menuShop');await until(()=>js(`!document.querySelector('#shopView').hidden`));shot('03-shop');await back();ok('back closes the shop, app stays',ours()&&await js(`document.querySelector('#shopView').hidden`));
 await tap('.mode-card.ear');await until(()=>js(`isPlaying&&mode==='ear'`));await ready();await wait(800);await tap('#collection');await until(()=>js(`!document.querySelector('#collectionView').hidden`));await back();ok('back closes the collection, stays in play',ours()&&await js(`isPlaying&&document.querySelector('#collectionView').hidden`));
 await tap('#scene');ok('ear canal opens',!!await until(()=>js(`phase==='canal'`),45000));await wait(2000);shot('04-ear');await back();await ready();ok('back from play returns to the menu',ours()&&await js(`!document.querySelector('#menu').hidden`));
 // ---- policy page, support link
 await tap('.menu-foot a');await until(()=>js(`location.pathname.endsWith('privacy.html')`));await wait(500);ok('policy opens inside the app',(await js(`document.querySelector('h1').textContent`)).includes('개인정보처리방침'));shot('05-privacy');
 await tap('a[href*="issues/new"]');const left=await until(()=>!ours(),8000);shot('05b-support');const browser=!/No activity found/.test(sh("cmd package resolve-activity -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'https://github.com/'"));ok('support link leaves the app, never loads inside it',await js(`location.host`)==='appassets.androidplatform.net'&&(!!left||!browser),left?'opened '+front().trim().slice(0,110):'no browser took it');
 sh('am force-stop com.android.chrome');sh(`am start -W -n ${PKG}/.MainActivity`);await wait(1500);await attach();
 if(await js(`location.pathname.endsWith('privacy.html')`)){await back();await ready()}ok('back from the policy returns to the menu',ours()&&await js(`!!document.querySelector('#menu')`));
 // ---- share sheet
 await tap('#menuCollection');await wait(600);await js(`document.querySelector('[data-filter="skin"]').click()`);const can=await js(`!document.querySelector('#shareBest').disabled`);await tap('#shareBest');const sheet=await until(()=>!ours(),10000);await wait(1200);shot('06-share');await back();await until(ours,6000);ok('share sheet opens, cancel returns to the game',can&&!!sheet&&ours());await back();
 // ---- offline, rotation, renderer loss
 sh('cmd connectivity airplane-mode enable');sh('am force-stop '+PKG);await launch();await calibrate();await tap('.mode-card.beard');await until(()=>js(`isPlaying&&mode==='beard'`));await ready();ok('airplane mode: starts and plays',await js('total>0'));
 sh('settings put system accelerometer_rotation 0');sh('settings put system user_rotation 1');await wait(3000);ok('landscape keeps the play screen',await js(`isPlaying&&mode==='beard'&&innerWidth>innerHeight`));shot('07-landscape');sh('settings put system user_rotation 0');await wait(2500);
 const p0=pid(),kept=await save();ws.send(JSON.stringify({id:++id,method:'Page.crash'}));await wait(4000);await attach();await ready();ok('lost web renderer: app restarts its screen, data kept',pid()===p0&&ours()&&await save()===kept);
 await js(`document.querySelector('#menu').hidden`)&&await back();await back();ok('back on the menu closes the app',!ours());
 // ---- reboot
 await wait(5000);adb('reboot');await wait(8000);execFileSync('adb',['wait-for-device'],{timeout:240000});await until(()=>sh('getprop sys.boot_completed')==='1',240000);await wait(15000);sh('input keyevent KEYCODE_WAKEUP');sh('wm dismiss-keyguard');await launch();ok('reboot keeps data',await save()===kept);shot('08-after-reboot');
}catch(e){ok('test run finished',false,e.stack);try{shot('99-error')}catch{}}
let crash='';try{crash=adb('logcat','-d','-b','crash')}catch{}writeFileSync(OUT+'/crash.txt',crash);ok('no app crash in the log',!crash.includes('Process: '+PKG));
writeFileSync(OUT+'/result.txt',log.join('\n')+'\n');process.exit(log.some(l=>l.startsWith('FAIL'))?1:0);
