(() => {
'use strict';
const games=[{"id":"gem","title":"우봉고","unit":"개"},{"id":"snake","title":"뱀과 사다리","unit":"승"},{"id":"same-picture","title":"똑같은 그림 찾기","unit":"점"},{"id":"animal-match","title":"동물 친구 짝 맞추기","unit":"점"},{"id":"suika-normal","title":"수박 만들기 · 보통","unit":"점"},{"id":"suika-easy","title":"수박 만들기 · 쉬움","unit":"점"},{"id":"suika-hard","title":"수박 만들기 · 어려움","unit":"점"},{"id":"suika","title":"수박 만들기","unit":"점"},{"id":"worm","title":"젤리웜","unit":"길이"},{"id":"aquarium","title":"바다 한 조각","unit":"종"},{"id":"keycap-combo","title":"키캡 ASMR · 최고 콤보","unit":" 콤보"},{"id":"wax","title":"왁뿌볼 · 부순 개수","unit":"개"}];
const visibleGames=games.filter(g=>!g.id.startsWith('suika-'));
const origin='https://ssw3200-ops.github.io';
const styleNames=['별빛토끼','초코곰','구름고양이','행복한펭귄','달빛여우','반짝다람쥐','무지개고래','씩씩한사자'];
const config={url:'https://axzrmvscefigrttrbier.supabase.co',key:"sb_publishable_QgkrAlGD28hITkI7-untfw_z8o1JiIW"};
const optedKey='kids-ranking-opt-in-v1';
const readOpt=()=>{try{return localStorage.getItem(optedKey)==='1'}catch{return false}};
const setOpt=v=>{try{v?localStorage.setItem(optedKey,'1'):localStorage.removeItem(optedKey)}catch{}};
let clientPromise, currentNickname=null, identityPromise;
const sessions=new Map();
const askedKey='kids-ranking-offered-v2';
let consentPromise=null, nicknameDialogActive=false;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const autoStyle=()=>1+Math.floor(Math.random()*styleNames.length);
function offered(){try{return localStorage.getItem(askedKey)==='1'}catch{return false}}
function markOffered(){try{localStorage.setItem(askedKey,'1')}catch{}}
function allowRanking(){
 if(readOpt())return Promise.resolve(true);
 if(consentPromise)return consentPromise;
 if(offered())return Promise.resolve(false);
 markOffered();
 if(!confirm('보호자와 함께 확인해 주세요. 게임 점수와 별명을 공개 랭킹에 기록할까요? 상위 3위 안에 들면 별명을 직접 정할 수 있어요. 실명이나 연락처는 사용하지 마세요. 취소하면 랭킹 없이 게임을 즐길 수 있어요.'))return Promise.resolve(false);
 consentPromise=join(autoStyle()).then(()=>{window.dispatchEvent(new Event('kids-ranking-joined'));return true}).catch(()=>false).finally(()=>consentPromise=null);
 return consentPromise;
}
async function client(){
 if(!config.url||!config.key)throw Error('온라인 랭킹 준비 중');
 if(!clientPromise)clientPromise=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm').then(m=>m.createClient(config.url,config.key,{auth:{storageKey:'kids-ranking-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})).catch(e=>{clientPromise=null;throw e});
 return clientPromise;
}
async function rpc(name,args={}){const c=await client();const {data,error}=await c.rpc(name,args);if(error)throw error;return data}
async function identity(){
 if(!readOpt())return null;
 if(currentNickname)return currentNickname;
 if(!identityPromise)identityPromise=(async()=>{const c=await client();let {data,error}=await c.auth.getSession();if(error)throw error;if(!data.session)return null;currentNickname=await rpc('rank_profile');return currentNickname})().finally(()=>identityPromise=null);
 return identityPromise;
}
async function join(i){const c=await client();let {data,error}=await c.auth.getSession();if(error)throw error;if(!data.session){let result=await c.auth.signInAnonymously();if(result.error)throw result.error}currentNickname=await rpc('rank_profile',{p_style:i});setOpt(true);return currentNickname}
async function leave(){await rpc('rank_leave');currentNickname=null;setOpt(false);markOffered();sessions.clear();const c=await client();await c.auth.signOut()}
function begin(id){
 if(!games.some(g=>g.id===id))return;
 const ready=Promise.resolve(readOpt());
 const state={score:0,last:0,busy:false,started:Date.now(),day:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}),run:null};
 state.promise=ready.then(ok=>ok?identity():null).then(n=>n?rpc('rank_start',{p_game:id}):null).then(run=>{state.run=run;state.runReadyAt=Date.now();return run}).catch(()=>null);
 sessions.set(id,state);
}
async function send(id,score,continuous=false){
 const state=sessions.get(id);
 if(!state||!Number.isSafeInteger(score)||score<0||(!continuous&&state.finished))return false;
 if(continuous){state.score=Math.max(state.score,score);if(state.busy||Date.now()-state.last<11000)return false;score=state.score}
 else {if(state.busy)return false;state.finished=true}
 state.busy=true;
 try{
  const run=await state.promise;
  if(!run||!readOpt()||(continuous&&sessions.get(id)!==state))return false;
  // Sessions are created asynchronously. Give short rounds the server's required minimum duration.
  const wait=1100-(Date.now()-state.runReadyAt);
  if(wait>0)await delay(wait);
  if(!readOpt()||(continuous&&sessions.get(id)!==state))return false;
  let ok;
  for(let attempt=0;attempt<2;attempt++){
   try{ok=await rpc('rank_submit',{p_run:run,p_score:score});break}
   catch(error){if(attempt||!(error instanceof TypeError||!error?.code||String(error.code).startsWith('5')))throw error;await delay(650)}
  }
  if(ok){state.last=Date.now();return true}
  return false;
 }catch{return false}finally{state.busy=false}
}
function activity(id,amount=1){
 if(!games.some(g=>g.id===id)||(!readOpt()&&offered()&&!consentPromise))return;
 if(!sessions.has(id)||Date.now()-sessions.get(id).started>11*3600000||sessions.get(id).day!==new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}))begin(id);
 const state=sessions.get(id);if(!state)return;state.score+=amount;state.lastAction=Date.now();
 if(!state.timer){state.timer=setTimeout(async()=>{state.timer=null;let ok=await send(id,state.score,true);if(!ok&&sessions.get(id)===state&&readOpt()&&state.retries!==2){state.retries=(state.retries||0)+1;state.timer=setTimeout(()=>{state.timer=null;send(id,state.score,true)},2500)}else if(ok){state.retries=0}},Math.max(2500,11500-(Date.now()-state.last)))}
}
// Highest uninterrupted combo, not accumulated taps. Reuse one run with rate-limited updates.
function best(id,score){
 if(id!=='keycap-combo'||(!readOpt()&&offered()&&!consentPromise)||!Number.isSafeInteger(score)||score<=0)return;
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
 let state=sessions.get(id);
 if(!state||Date.now()-state.started>11*3600000||state.day!==day){begin(id);state=sessions.get(id)}
 if(!state)return;
 state.lastAction=Date.now();
 if(score>state.score){state.score=score;state.bestRetries=0}
 const schedule=(delay)=>{
  if(state.bestTimer||state.bestSending||(!readOpt()&&!consentPromise)||sessions.get(id)!==state||state.score<=(state.bestSent||0))return;
  state.bestTimer=setTimeout(async()=>{
   state.bestTimer=null;
   if((!readOpt()&&!consentPromise)||sessions.get(id)!==state)return;
   state.bestSending=true;const candidate=state.score;
   const ok=await send(id,candidate,true);
   state.bestSending=false;
   if(ok){state.bestSent=candidate;state.bestRetries=0}
   else state.bestRetries=(state.bestRetries||0)+1;
   if(state.score>(state.bestSent||0)&&state.bestRetries<3)schedule(ok?11500:3500);
  },Math.max(delay,11500-(Date.now()-state.last)));
 };
 schedule(2500);
}
// Show the nickname editor from a finished game, without opening the leaderboard.
// A new completed round can qualify again. Endless games prompt once per play session
// after input settles, so the modal never interrupts each tap or catch.
const roundActivity=new Set(['gem','snake']);
const pendingNames=[];
let nameQueueTimer=null;
function pumpRankNames(){
 clearTimeout(nameQueueTimer);nameQueueTimer=null;
 if(!readOpt()){pendingNames.length=0;return}
 if(!pendingNames.length)return;
 if(nicknameDialogActive||document.getElementById('kr-dialog')){nameQueueTimer=setTimeout(pumpRankNames,300);return}
 const entry=pendingNames.shift();
 if(sessions.get(entry.id)!==entry.state){pumpRankNames();return}
 showRankName(entry.game,entry.period,entry.record);
}
function queueRankName(id,state,score,continuous){
 const once=continuous&&!roundActivity.has(id);
 if(score<=0||(once&&state.namePrompted))return;
 clearTimeout(state.nameTimer);
 const check=async(attempt=0)=>{
  if(!readOpt()||(once&&state.namePrompted)||sessions.get(id)!==state)return;
  if(continuous&&!roundActivity.has(id)&&Date.now()-(state.lastAction||0)<3000){
   state.nameTimer=setTimeout(()=>check(attempt),Math.max(150,3050-(Date.now()-state.lastAction)));return
  }
  if(state.nameChecking){state.nameTimer=setTimeout(()=>check(attempt),300);return}
  state.nameChecking=true;
  let failed=false;
  try{
   const game=id.startsWith('suika-')?'suika':id;
   const periods=id==='wax'?['week']:['week','day','all'];
   const rows=await Promise.allSettled(periods.map(p_period=>rpc('rank_board',{p_game:game,p_period})));
   if(!readOpt()||sessions.get(id)!==state)return;
   if(once&&Date.now()-(state.lastAction||0)<3000){state.nameTimer=setTimeout(()=>check(attempt),Math.max(150,3050-(Date.now()-state.lastAction)));return}
   failed=rows.some(x=>x.status==='rejected');
   // Preserve the existing weekly-first policy (wax always uses weekly standings).
   for(let i=0;i<rows.length;i++){
    const result=rows[i];
    if(result.status!=='fulfilled')continue;
    const me=result.value?.find(x=>x.is_me);
    const rank=Number(me?.rank),savedScore=Number(me?.score);
    if(!Number.isInteger(rank)||rank<1||rank>3||!(savedScore>0))continue;
    // For high-score games, qualify only if this round matches the actual board record.
    if(!continuous&&savedScore!==score)continue;
    if(once)state.namePrompted=true;
    if(continuous){
     const signature=periods[i]+':'+rank+':'+savedScore;
     if(state.lastNameSignature===signature)return;
     state.lastNameSignature=signature;
    }
    pendingNames.push({id,game,period:periods[i],record:me,state,continuous});
    pumpRankNames();return;
   }
  }catch{failed=true}
  finally{state.nameChecking=false}
  if(failed&&attempt<2&&readOpt())state.nameTimer=setTimeout(()=>check(attempt+1),700*(attempt+1));
 };
 state.nameTimer=setTimeout(()=>check(),continuous&&!roundActivity.has(id)?Math.max(0,3050-(Date.now()-(state.lastAction||0))):0);
}
function showRankName(id,period,record){
 installStyle();nicknameDialogActive=true;
 const game=games.find(g=>g.id===id), label={week:'이번 주',day:'오늘',all:'전체'}[period];
 const d=el('dialog',null,{id:'kr-dialog','aria-label':'랭킹 진입 축하'});
 const heading=el('h2','🏆 '+label+' '+record.rank+'위 달성!');
 const msg=el('p',(game?.title||'게임')+' · '+Number(record.score).toLocaleString('ko-KR')+(game?.unit||''));
 const current=el('p','현재 저장된 별명: '+String(record.nickname||currentNickname||'자동 별명'));
 const input=el('input',null,{type:'text',maxlength:'12',placeholder:'새 닉네임 (선택)','aria-label':'랭킹 닉네임',autocomplete:'off'});
 input.style.cssText='width:100%;padding:12px;border:1px solid #b8cec3;border-radius:10px;font:inherit;color:#213c34;background:white';
 const help=el('p','2~12자 한글·영문·숫자·밑줄로 별명을 정해요. 실명과 연락처는 쓰지 마세요. 빈칸으로 저장하면 현재 별명이 유지돼요. 별명은 모든 게임에 함께 적용돼요.');
 const status=el('p','',{'aria-live':'polite'}), actions=el('div',null,{class:'kr-controls'}), save=el('button','저장',{class:'kr-button',type:'button'}), auto=el('button','현재 별명으로 저장',{class:'kr-secondary',type:'button'});
 const close=()=>{d.close();window.dispatchEvent(new Event('kids-ranking-joined'))};
 auto.onclick=close;
 save.onclick=async()=>{
  const n=input.value.trim();
  if(!n){close();return}
  if(!/^[가-힣A-Za-z0-9_]{2,12}$/.test(n)||!/[가-힣A-Za-z]/.test(n)||/[0-9]{6,}/.test(n)){status.textContent='형식에 맞는 별명을 입력해 주세요.';return}
  save.disabled=auto.disabled=true;
  try{currentNickname=await rpc('rank_set_nickname',{p_game:id,p_period:period,p_nickname:n});close()}
  catch(e){status.textContent=e?.code==='23505'?'이미 사용 중인 별명이에요. 다른 별명을 골라 주세요.':'별명을 저장하지 못했어요. 자동 별명으로 남기거나 다시 시도해 주세요.';save.disabled=auto.disabled=false}
 };
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();save.click()}});
 actions.append(save,auto);d.append(heading,msg,current,input,help,status,actions);document.body.append(d);
 d.addEventListener('cancel',e=>{e.preventDefault();if(!save.disabled)close()});
 d.addEventListener('close',()=>{nicknameDialogActive=false;d.remove();pumpRankNames()},{once:true});d.showModal();
}
const el=(tag,txt,attrs={})=>{const e=document.createElement(tag);if(txt!==null)e.textContent=txt;for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e};
function installStyle(){if(document.getElementById('kr-style'))return;const s=el('style',`
.kr-launch,.kr-button{font:700 14px system-ui,sans-serif;border:0;background:#17644e;color:white;border-radius:12px;padding:11px 14px;min-height:44px;cursor:pointer;line-height:1.3}
.kr-launch{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
#kr-dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;max-width:calc(100vw - 24px);width:430px;max-height:85dvh;border:1px solid #e0e9e4;border-radius:22px;padding:18px;color:#213c34;background:#fff;font:14px/1.5 system-ui,sans-serif;overflow:auto;z-index:2147483647;box-shadow:0 12px 55px #162b3670}
#kr-dialog::backdrop{background:#15251e99}#kr-dialog *{box-sizing:border-box}#kr-dialog button,#kr-dialog select{font:inherit;min-height:44px}#kr-dialog select{width:100%;border:1px solid #b8cec3;padding:8px;border-radius:10px;background:white;color:#213c34}#kr-dialog .kr-header{display:flex;align-items:center;justify-content:space-between;gap:10px}#kr-dialog h2{margin:0;font-size:21px;color:#213c34}#kr-dialog p{margin:8px 0;color:#435850}#kr-dialog .kr-close{color:#213c34;background:#edf3ef;border:0;border-radius:10px;padding:0 14px}#kr-dialog .kr-tabs{display:flex;gap:5px;margin:12px 0}#kr-dialog .kr-tabs button{flex:1;background:#eff4f1;border:0;border-radius:9px;color:#213c34}#kr-dialog .kr-tabs button[aria-pressed=true]{background:#17644e;color:white;font-weight:700}#kr-dialog .kr-row{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 8px;border-bottom:1px solid #e8efeb}#kr-dialog .kr-row span{overflow-wrap:anywhere}#kr-dialog .kr-me{background:#e6f6ed;border-radius:9px}#kr-dialog .kr-profile{background:#f2f7f4;border-radius:12px;padding:12px;margin:12px 0}#kr-dialog .kr-secondary{background:white;border:1px solid #b8cec3;border-radius:10px;color:#213c34;padding:8px 12px}#kr-dialog .kr-controls{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
`,{id:'kr-style'});document.head.append(s)}
function open(id,profileOnly=false){if(!/^\/kids-games\/(?:index\.html)?$/.test(location.pathname))return;
 if(id&&id.startsWith('suika-'))id='suika';
 if(id&&!games.some(g=>g.id===id))return;
 if(nicknameDialogActive)return;installStyle();document.getElementById('kr-dialog')?.remove();const dialog=el('dialog',null,{id:'kr-dialog','aria-label':'온라인 랭킹'});
 let game=games.find(g=>g.id===id)||games.find(g=>g.id==='suika'),period='week',generation=0;
 const head=el('div',null,{class:'kr-header'}),close=el('button','닫기',{class:'kr-close',type:'button'});close.onclick=()=>dialog.close();head.append(el('h2',profileOnly?'🏆 랭킹 참여 · 내 정보':'🏆 온라인 랭킹'),close);
 const profile=el('div',null,{class:'kr-profile'}),select=el('select',null,{'aria-label':'게임 선택'});visibleGames.forEach(g=>select.append(el('option',({"gem":"💎","snake":"🐍","same-picture":"🔍","animal-match":"🐶","suika":"🍉","suika-normal":"🍉","suika-easy":"🍉","suika-hard":"🍉","worm":"🐛","aquarium":"🐠","keycap-combo":"⌨️","wax":"🟢"}[g.id]||'🎮')+' '+g.title,{value:g.id})));select.value=game.id;
 const tabs=el('div',null,{class:'kr-tabs'}),rows=el('div',null,{'aria-live':'polite'}),note=el('p','한국 시간 기준 · 경기 최고 기록 / 활동 누적 기록 · 실제 참여자만 표시');
 async function refresh(){if(profileOnly)return;const seq=++generation;rows.replaceChildren(el('p','불러오는 중…'));for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.period===period));try{let data=await rpc('rank_board',{p_game:game.id,p_period:period});if(seq!==generation)return;rows.replaceChildren();if(!data.length)rows.append(el('p','아직 기록이 없어요. 첫 기록에 도전해 보세요!'));for(const d of data){const line=el('div',null,{class:'kr-row'+(d.is_me?' kr-me':'')});line.append(el('b',d.rank+'위'),el('span',d.nickname+(d.is_me?' (나)':'')),el('b',Number(d.score).toLocaleString('ko-KR')+game.unit));rows.append(line)}}catch{if(seq===generation)rows.replaceChildren(el('p','랭킹을 불러오지 못했어요. 잠시 후 다시 열어 주세요.'))}}
 for(const [value,label] of [['day','오늘'],['week','이번 주'],['all','전체']]){const b=el('button',label,{type:'button','data-period':value});b.onclick=()=>{period=value;refresh()};tabs.append(b)}
 async function showProfile(){profile.replaceChildren(el('p','닉네임 확인 중…'));let n=null;try{n=await identity()}catch{}profile.replaceChildren();if(n){profile.append(el('b',n),el('p','이 브라우저의 게임 기록이 공개 랭킹에 표시됩니다.'));const stop=el('button','참여 종료 및 기록 삭제',{class:'kr-secondary',type:'button'});stop.onclick=async()=>{if(!confirm('공개 랭킹의 내 기록을 모두 삭제할까요?'))return;stop.disabled=true;try{await leave();showProfile();refresh();window.dispatchEvent(new Event('kids-ranking-joined'))}catch{stop.disabled=false;profile.append(el('p','삭제하지 못했어요. 다시 시도해 주세요.'))}};profile.append(stop);return}
 profile.append(el('b','보호자와 함께 참여하기'),el('p','가입 없이 별명으로 참여할 수 있어요. 별명과 게임 기록만 공개되며 카메라 영상이나 이름은 전송하지 않습니다. 이 브라우저의 저장 데이터를 지우면 기록에 다시 접근할 수 없어요.'));
 const joinBtn=el('button','이해했어요 · 랭킹 참여',{class:'kr-button',type:'button'}),error=el('p','');joinBtn.onclick=async()=>{joinBtn.disabled=true;try{markOffered();await join(autoStyle());showProfile();refresh();window.dispatchEvent(new Event('kids-ranking-joined'))}catch{error.textContent='참여할 수 없어요. 연결 상태를 확인해 주세요.';joinBtn.disabled=false}};const controls=el('div',null,{class:'kr-controls'});controls.append(joinBtn);profile.append(el('p','별명은 자동으로 정해지며, 상위 3위에 들면 직접 정할 수 있어요.'),controls,error)}
 select.onchange=()=>{game=games.find(g=>g.id===select.value);refresh()};dialog.append(head,profile,...(profileOnly?[]:[select,tabs,rows,note]));document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');showProfile();refresh();
}
function button(target,id){if(!/^\/kids-games\/(?:index\.html)?$/.test(location.pathname))return;if(id&&!games.some(g=>g.id===id))return;const parent=typeof target==='string'?document.querySelector(target):target;if(!parent||parent.querySelector('.kr-launch'))return;installStyle();const b=el('button',id?'🏆 랭킹':'🏆 온라인 랭킹',{class:'kr-launch',type:'button','aria-label':'온라인 랭킹'});b.onclick=e=>{e.stopPropagation();open(id)};parent.append(b);return b}
window.KidsRank={begin,send,activity,best,open,button,games};
})();
