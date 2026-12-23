'use strict';
const $=id=>document.getElementById(id);
const N=800;
const canv=$('boardCanvas'),ctx=canv.getContext('2d');
let world=0,n=2,picture=null,generation=0,placed=new Set(),order=[],selected=null,drag=null,hinted=null,hintActive=false,modalMode=null,completeTimer=null,phase="ready",phaseTimer=null,peekTimer=null,peekActive=false,rotations=new Map();
let sound=true,stars=0,audio,finished=new Set(),galleryFilter="all";
try{stars=Math.max(0,Number(localStorage.getItem('mongle-puzzle-stars'))||0);sound=localStorage.getItem('mongle-puzzle-sound')!=='off';finished=new Set(JSON.parse(localStorage.getItem('mongle-puzzle-finished')||'[]'))}catch{}
$('starCount').textContent=stars;$('sound').textContent=sound?'🔊':'🔇';
const images=new Map();function getImage(id){if(!images.has(id)){const im=new Image();im.src=WORLDS[id].file;images.set(id,im)}return images.get(id)}
function store(){try{localStorage.setItem('mongle-puzzle-stars',String(stars));localStorage.setItem('mongle-puzzle-sound',sound?'on':'off');localStorage.setItem('mongle-puzzle-finished',JSON.stringify([...finished]))}catch{}}
// One unfinished puzzle is kept, so it can be continued after the page is closed.
const PLAY_KEY='mongle-puzzle-playing';
function saveGame(){try{localStorage.setItem(PLAY_KEY,JSON.stringify({file:WORLDS[world].file,n,order,placed:[...placed],rotations:[...rotations]}))}catch{}}
function clearGame(){try{localStorage.removeItem(PLAY_KEY)}catch{}}
function loadGame(){
 try{
  const s=JSON.parse(localStorage.getItem(PLAY_KEY)||'null');if(!s||![2,3,4,6].includes(s.n))return null;
  const w=WORLDS.findIndex(x=>x.file===s.file),total=s.n*s.n,valid=i=>Number.isInteger(i)&&i>=0&&i<total;
  if(w<0||s.order.length!==total||new Set(s.order).size!==total||!s.order.every(valid)||!s.placed.every(valid)||s.placed.length>=total)return null;
  return {world:w,n:s.n,order:s.order,placed:s.placed,rotations:s.rotations.filter(([i,r])=>valid(i)&&[0,1,2,3].includes(r))};
 }catch{return null}
}
function tone(type='ok'){
 if(!sound)return;
 try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});let notes=type==='win'?[523,659,784,1046]:type==='ok'?[570,800]:[280,220];
 notes.forEach((freq,i)=>{let t=audio.currentTime+i*(type==='win'?.105:.08),o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.19);});}catch{}
}
function scramble(count){const a=Array.from({length:count},(_,i)=>i);for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}if(a.every((v,i)=>v===i))[a[0],a[1]]=[a[1],a[0]];return a}
// Each shared edge uses the same deterministic tab direction, so adjacent shapes fit exactly.
function edgeSign(row,col,axis){return ((row*7+col*13+axis*3+world)%2)?1:-1}
function edge(c,x1,y1,x2,y2,tab){
 const dx=x2-x1,dy=y2-y1;
 const p=(t,normal=0)=>[x1+dx*t+dy*normal,y1+dy*t-dx*normal];
 const line=(t,k=0)=>c.lineTo(...p(t,k));
 const curve=(a,b,d)=>c.bezierCurveTo(...p(...a),...p(...b),...p(...d));
 if(!tab){line(1);return}
 line(.32);curve([.42,0],[.41,tab*.055],[.38,tab*.10]);curve([.30,tab*.28],[.70,tab*.28],[.62,tab*.10]);curve([.59,tab*.055],[.58,0],[.68,0]);line(1)
}
function shape(c,id){
 let row=Math.floor(id/n),col=id%n,s=N/n,x=col*s,y=row*s;
 c.beginPath();c.moveTo(x,y);
 edge(c,x,y,x+s,y,row? -edgeSign(row-1,col,0):0);
 edge(c,x+s,y,x+s,y+s,col<n-1?edgeSign(row,col,1):0);
 edge(c,x+s,y+s,x,y+s,row<n-1?edgeSign(row,col,0):0);
 edge(c,x,y+s,x,y,col?-edgeSign(row,col-1,1):0);c.closePath();
}
function drawPiece(c,id,stroke=true){
 if(!picture||!picture.complete||!picture.naturalWidth)return;
 c.save();shape(c,id);c.clip();c.drawImage(picture,0,0,N,N);c.restore();
 if(stroke){shape(c,id);c.strokeStyle='rgba(255,255,255,.93)';c.lineWidth=2.6;c.stroke();shape(c,id);c.strokeStyle='rgba(30,68,80,.27)';c.lineWidth=1.2;c.stroke();}
}
function paint(){
 ctx.clearRect(0,0,N,N);ctx.fillStyle='#fcf9f0';ctx.fillRect(0,0,N,N);
 // Only preview phases show the full picture; gameplay has a truly empty board.
 if((phase!=='playing'||peekActive)&&picture?.complete&&picture.naturalWidth){
  ctx.drawImage(picture,0,0,N,N);
  if(phase==='ready'){for(let i=0;i<n*n;i++){shape(ctx,i);ctx.lineWidth=2.8;ctx.strokeStyle='rgba(45,31,22,.58)';ctx.stroke();}}
  return;
 }
 if(hinted!==null&&!placed.has(hinted)){shape(ctx,hinted);ctx.fillStyle='#ffdd83';ctx.fill();ctx.strokeStyle='#e9ab39';ctx.lineWidth=5;ctx.stroke();}
 for(const id of placed)drawPiece(ctx,id);
 if(placed.size===n*n&&picture?.naturalWidth)ctx.drawImage(picture,0,0,N,N);
}
function pieceCanvas(id){
 const size=240,c=document.createElement('canvas');c.width=c.height=size;let s=N/n,margin=s*.29,scale=size/(s+margin*2),cx=c.getContext('2d');cx.translate(size/2,size/2);cx.rotate((rotations.get(id)||0)*Math.PI/2);cx.translate(-size/2,-size/2);cx.scale(scale,scale);cx.translate(-id%n*s+margin,-Math.floor(id/n)*s+margin);drawPiece(cx,id,true);return c;
}
function update(){
 $('count').textContent=placed.size+' / '+n*n;$('progress').style.width=placed.size/(n*n)*100+'%';$('remaining').textContent=(n*n-placed.size)+'개 남았어요';
 $('board').classList.toggle('selected',selected!==null);$('board').classList.toggle('hint',hinted!==null);
 for(const el of $('tray').children){const id=Number(el.dataset.id);el.classList.toggle('chosen',selected===id);el.classList.toggle('done',placed.has(id));el.disabled=placed.has(id)||phase!=='playing';el.setAttribute('aria-pressed',selected===id?'true':'false')}
 $('rotate').hidden=n!==6;$('rotate').disabled=phase!=='playing'||selected===null||placed.has(selected);
 $('hint').disabled=phase!=='playing'||placed.size===n*n;
 $('peek').disabled=phase!=='playing';
 $('preview').disabled=phase!=='playing';
 document.body.classList.toggle('playing',phase==='playing');
 $('readyLayer').hidden=phase==='playing';
 $('startGame').hidden=phase!=='ready';$('startGame').disabled=!(picture?.complete&&picture.naturalWidth);
 $('countdown').hidden=phase!=='countdown';
 paint();
}
function renderTray(){
 const tray=$('tray');tray.textContent='';tray.dataset.n=n;tray.style.setProperty('--tray-cols',n);tray.style.setProperty('--mobile-cols',n===2?4:n);
 order.forEach(id=>{
  const b=document.createElement('button');b.className='piece';b.dataset.id=id;b.setAttribute('aria-label','퍼즐 조각 '+(id+1));b.append(pieceCanvas(id));
  b.addEventListener('pointerdown',e=>startDrag(e,id,b));
  b.addEventListener('click',e=>{if(e.detail===0){choose(id)}});
  tray.append(b)
 });update();
}
function renderWorlds(){
 const worlds=$('worlds');worlds.replaceChildren();
 const suggestions=world<4?[0,1,2,3]:[world,...WORLDS.map((w,i)=>({w,i})).filter(x=>x.w.group===WORLDS[world].group&&x.i!==world).map(x=>x.i).slice(0,3)];
 suggestions.forEach(i=>{const w=WORLDS[i],b=document.createElement('button');b.className='world'+(i===world?' active':'');b.setAttribute('aria-pressed',i===world?'true':'false');const img=document.createElement('img');img.src=w.file;img.alt='';const t=document.createElement('div');t.innerHTML='<div class="world-name">'+w.name+'</div><span class="world-detail">'+w.desc+'</span>';const check=document.createElement('span');check.className='world-check';check.textContent='✓';b.append(img,t,check);b.addEventListener('click',()=>{if(i!==world){world=i;start()}});worlds.append(b)})
 $('worldCount').textContent=WORLDS.length;
}
function galleryItems(){return WORLDS.map((w,i)=>({w,i})).filter(({w})=>galleryFilter==='all'||w.group===galleryFilter)}
function renderGallery(){
 $('galleryProgress').textContent=WORLDS.length+'장 중 '+finished.size+'장 완성!';
 const filters=$('galleryFilters');filters.replaceChildren();
 const all=[{id:'all',name:'전체',icon:'🧩'},...GROUPS];
 all.forEach(g=>{const b=document.createElement('button');b.className='gallery-filter'+(galleryFilter===g.id?' active':'');b.setAttribute('aria-pressed',galleryFilter===g.id?'true':'false');b.textContent=g.icon+' '+g.name;b.onclick=()=>{galleryFilter=g.id;renderGallery();document.querySelector('.gallery-body').scrollTop=0};filters.append(b)});
 const grid=$('galleryGrid');grid.replaceChildren();
 galleryItems().forEach(({w,i})=>{const b=document.createElement('button');b.className='gallery-item'+(i===world?' active':'');b.setAttribute('aria-label',w.name+(finished.has(w.file)?' 완성됨':''));const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.src=w.file;img.alt='';const title=document.createElement('span');title.className='gallery-item-title';title.textContent=w.name;b.append(img,title);if(finished.has(w.file)){const st=document.createElement('span');st.className='gallery-star';st.textContent='⭐';b.append(st)}b.onclick=()=>{world=i;closeGallery();start();window.scrollTo({top:0,behavior:'instant'})};grid.append(b)});
}
function openGallery(){galleryFilter='all';renderGallery();$('galleryOverlay').hidden=false;document.querySelector('.gallery-body').scrollTop=0;document.body.style.overflow='hidden';$('galleryClose').focus()}
function closeGallery(){$('galleryOverlay').hidden=true;document.body.style.overflow='';$('galleryOpen').focus({preventScroll:true})}
$('galleryOpen').addEventListener('click',openGallery);
$('galleryClose').addEventListener('click',closeGallery);
$('galleryOverlay').addEventListener('click',e=>{if(e.target===$('galleryOverlay'))closeGallery()});
$('randomWorld').addEventListener('click',()=>{let a=galleryItems().filter(({i})=>i!==world);if(!a.length)a=galleryItems();world=a[Math.floor(Math.random()*a.length)].i;closeGallery();start();window.scrollTo({top:0,behavior:'instant'})});
function setFeedback(text){$('feedback').textContent=text}
const themeNames={adventure:['🦖','모험'],magic:['👑','마법'],vehicles:['🚗','탈것'],pets:['🐰','동물'],sweets:['🍰','간식'],nature:['🌈','자연']};
function applyTheme(){const group=WORLDS[world].group;document.body.dataset.theme=group;$('themeIcon').textContent=themeNames[group]?.[0]||'🧩';}
function start(fresh=false){
 clearTimeout(phaseTimer);clearTimeout(peekTimer);peekActive=false;phase='ready';rotations.clear();
 clearTimeout(completeTimer);endDrag();generation++;const serial=generation;placed.clear();selected=null;hinted=null;hintActive=false;$('hint').classList.remove('active');closeModal();order=scramble(n*n);if(n===6){order.forEach(id=>rotations.set(id,Math.floor(Math.random()*4)));rotations.set(order[0],1)}
 const saved=fresh?null:loadGame(),resumed=saved&&saved.world===world&&saved.n===n&&saved.placed.length>0;
 if(resumed){order=saved.order;placed=new Set(saved.placed);rotations=new Map(saved.rotations)}
 $('boardTitle').innerHTML=WORLDS[world].name+'<small id="boardSubtitle">조각을 하나씩 맞춰요!</small>';
 $('refImage').src=WORLDS[world].file;
 document.querySelectorAll('.level').forEach(b=>{b.classList.toggle('active',+b.dataset.n===n);b.setAttribute('aria-pressed',+b.dataset.n===n?'true':'false')});
 applyTheme();renderWorlds();picture=getImage(world);setFeedback(resumed?'맞추던 퍼즐이 있어요! 시작하기를 누르면 이어서 해요.':'난이도를 고르고 시작하기를 눌러요!');
 if(picture.complete&&picture.naturalWidth)renderTray();
 else{$('tray').replaceChildren();paint();picture.addEventListener('load',()=>{if(serial===generation)renderTray()},{once:true});picture.addEventListener('error',()=>{if(serial===generation)setFeedback('그림을 불러오지 못했어요. 다시 시도해 주세요.')},{once:true});}
 update();
}
function beginGame(){
 if(phase!=='ready'||!picture?.naturalWidth)return;
 phase='countdown';let seconds=3,serial=generation;$('countdown').textContent=seconds;setFeedback('그림을 잘 기억해요!');tone('ok');update();
 const tick=()=>{if(generation!==serial||phase!=='countdown')return;seconds--;if(seconds>0){$('countdown').textContent=seconds;phaseTimer=setTimeout(tick,1000)}else{phase='playing';saveGame();setFeedback(n===6?'조각을 선택하고 방향을 돌려서 맞춰요!':'조각을 끌어서 맞는 자리에 놓아 보세요!');tone('ok');update();}};
 phaseTimer=setTimeout(tick,1000)
}
$('startGame').addEventListener('click',beginGame);
function rotateSelected(){
 if(n!==6||phase!=='playing'||selected===null||placed.has(selected))return;
 rotations.set(selected,((rotations.get(selected)||0)+1)%4);
 let b=Array.from($('tray').children).find(el=>Number(el.dataset.id)===selected);
 if(b)b.replaceChildren(pieceCanvas(selected));saveGame();tone('ok');setFeedback('조각을 오른쪽으로 돌렸어요!');update();
}
$('rotate').addEventListener('click',rotateSelected);
function choose(id){
 if(phase!=='playing'||placed.has(id)||placed.size===n*n)return;
 selected=selected===id?null:id;hinted=hintActive?selected:null;update();
 setFeedback(selected!==null?'좋아요! 그림판에서 맞는 자리를 눌러 봐요.':'조각을 골라 보세요.')
}
function cellAt(x,y){
 let r=$('board').getBoundingClientRect();if(x<r.left||y<r.top||x>=r.right||y>=r.bottom)return -1;
 return Math.min(n-1,Math.floor((y-r.top)/r.height*n))*n+Math.min(n-1,Math.floor((x-r.left)/r.width*n))
}
function tryPlace(id,cell){
 if(phase!=='playing'||id==null||placed.has(id)||cell<0||peekActive)return false;
 if(cell!==id){tone('wrong');setFeedback('괜찮아요! 다른 자리에 놓아 보세요.');const b=$('board');b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');return false}
 if((rotations.get(id)||0)!==0){tone('wrong');selected=id;setFeedback('자리는 맞아요! ↻ 회전 버튼으로 방향을 맞춰 봐요.');update();return false}
 placed.add(id);if(placed.size===n*n)clearGame();else saveGame();selected=null;hinted=null;if(hintActive)$('hint').classList.remove('active');hintActive=false;
 tone('ok');setFeedback(['잘했어요! ✨','멋져요! 딱 맞았어요!','와, 정답이에요!','좋아요! 하나 더!'][placed.size%4]);update();
 if(placed.size===n*n){stars+=n-1;finished.add(WORLDS[world].file);$('starCount').textContent=stars;store();setFeedback('완성! 정말 멋진 그림이에요! 🎉');tone('win');completeTimer=setTimeout(win,450)}return true
}
function startDrag(e,id,b){
 if(phase!=='playing'||peekActive||drag||placed.has(id)||e.button!==0)return;e.preventDefault();drag={id,b,sx:e.clientX,sy:e.clientY,pointer:e.pointerId,active:false,ghost:null};b.setPointerCapture(e.pointerId);
}
function moveDrag(e){
 if(!drag||e.pointerId!==drag.pointer)return;
 const {id,b,sx,sy}=drag;
 if(!drag.active&&Math.hypot(e.clientX-sx,e.clientY-sy)>6){
  drag.active=true;selected=id;hinted=hintActive?id:null;update();b.classList.add('dragging');
  const ghost=pieceCanvas(id);ghost.className='ghost';let r=$('board').getBoundingClientRect(),size=r.width/n*1.58;ghost.style.width=size+'px';ghost.style.height=size+'px';document.body.append(ghost);drag.ghost=ghost;
 }
 if(drag.active){e.preventDefault();drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';}
}
function endDrag(){if(!drag)return;drag.ghost?.remove();drag.b.classList.remove('dragging');drag=null}
window.addEventListener('pointermove',moveDrag,{passive:false});
window.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.pointer)return;const d=drag;endDrag();if(d.active){const cell=cellAt(e.clientX,e.clientY);if(cell>=0)tryPlace(d.id,cell);else setFeedback('그림판 위에 조각을 놓아 보세요!');update()}else choose(d.id)});
window.addEventListener('pointercancel',()=>endDrag());
$('board').addEventListener('pointerdown',e=>{if(!drag&&selected!==null){e.preventDefault();tryPlace(selected,cellAt(e.clientX,e.clientY))}});
function showPeek(){
 if(phase!=='playing'||placed.size===n*n)return;
 clearTimeout(peekTimer);peekActive=true;paint();setFeedback('그림을 3초 동안 잘 기억해요!');
 const serial=generation;peekTimer=setTimeout(()=>{if(serial===generation&&phase==='playing'){peekActive=false;update();setFeedback(hinted!==null?'노란색 자리에 선택한 조각을 놓아 보세요!':'그림을 떠올리며 맞춰 보세요!')}},3000);
}
$('hint').addEventListener('click',()=>{if(phase!=='playing'||placed.size===n*n)return;hintActive=true;$('hint').classList.add('active');if(selected===null)selected=order.find(i=>!placed.has(i));hinted=selected;update();showPeek()});
function showModal(mode){modalMode=mode;$('overlay').hidden=false;$('modalImage').src=WORLDS[world].file;$('modalStars').hidden=mode!=='win';$('modalTitle').textContent=mode==='win'?'우와! 퍼즐 완성!':WORLDS[world].name;$('modalText').textContent=mode==='win'?'별 '+(n-1)+'개를 모았어요!':'그림을 잘 기억해 봐요.';$('modalAlt').hidden=mode!=='win';$('modalMain').textContent=mode==='win'?'다음 그림':'퍼즐 맞추기';$('modalMain').focus()}
function closeModal(){$('overlay').hidden=true;modalMode=null}
function win(){showModal('win');$('modalStars').textContent='⭐ '.repeat(n-1).trim();if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;let emojis=['⭐','🎉','✨','💛','💙','🌸'];for(let i=0;i<32;i++){let x=document.createElement('span');x.className='confetti';x.textContent=emojis[i%emojis.length];x.style.left=Math.random()*100+'vw';x.style.animationDelay=Math.random()*.7+'s';x.style.setProperty('--dx',(Math.random()-.5)*200+'px');document.body.append(x);setTimeout(()=>x.remove(),3400)}}
$('modalMain').addEventListener('click',()=>{if(modalMode==='win'){world=(world+1)%WORLDS.length;start()}else closeModal()});$('modalAlt').addEventListener('click',()=>start(true));
$('peek').addEventListener('click',showPeek);$('preview').addEventListener('click',showPeek);$('refImage').addEventListener('click',showPeek);
$('overlay').addEventListener('click',e=>{if(e.target===$('overlay')&&modalMode==='preview')closeModal()});
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r')rotateSelected();if(e.key==='Escape'){if(!$('galleryOverlay').hidden)closeGallery();else if(modalMode==='preview')closeModal()}});
$('reset').addEventListener('click',()=>{clearGame();start(true)});
$('sound').addEventListener('click',()=>{sound=!sound;$('sound').textContent=sound?'🔊':'🔇';$('sound').setAttribute('aria-pressed',sound?'true':'false');store();if(sound)tone()});
document.querySelectorAll('.level').forEach(b=>b.addEventListener('click',()=>{if(n!==+b.dataset.n){n=+b.dataset.n;start()}}));
{const saved=loadGame();if(saved){world=saved.world;n=saved.n}}
start();
