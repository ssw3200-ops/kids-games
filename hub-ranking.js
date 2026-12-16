/* SeAiLab Game Hub · read-only leaderboard. Existing games remain independent. */
(() => {
  'use strict';
  const wrap = document.querySelector('main.wrap');
  const catalog = document.getElementById('games');
  if (!wrap || !catalog || document.getElementById('hub-ranking')) return;
  const API = 'https://axzrmvscefigrttrbier.supabase.co/rest/v1/rpc/rank_board';
  const PUBLIC_KEY = "sb_publishable_QgkrAlGD28hITkI7-untfw_z8o1JiIW";
  const css = document.createElement('style');
  css.textContent = `
    .hub-ranking{min-width:0;align-self:start;border:1px solid #fff;border-radius:24px;background:#fffdf7;box-shadow:0 4px 0 #5b60931c,0 10px 28px #415c8b16;overflow:hidden;margin:0 0 18px}
    .hub-ranking summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:11px;padding:16px 17px;background:linear-gradient(120deg,#fff2c6,#ffeadb 65%,#f5e7ff);color:#253450}
    .hub-ranking summary::-webkit-details-marker{display:none}
    .hub-ranking summary:focus-visible,.hub-ranking button:focus-visible,.hub-ranking select:focus-visible{outline:3px solid #7466c4;outline-offset:-3px}
    .hub-rank-trophy{display:grid;place-items:center;width:44px;height:44px;flex:none;border:1px solid #ffda87;border-radius:15px;background:#fff9e5;box-shadow:0 2px 0 #efd18e;font-size:26px}
    .hub-rank-title{flex:1;min-width:0;font-weight:900;font-size:19px;letter-spacing:-.045em}
    .hub-rank-title small{display:block;font-weight:600;font-size:11px;color:#6b6372;letter-spacing:0;margin-top:2px}
    .hub-rank-chevron{font-size:16px;color:#70677c;transition:transform .16s}
    .hub-ranking[open] .hub-rank-chevron{transform:rotate(180deg)}
    .hub-rank-content{padding:15px 15px 17px}
    .hub-rank-select{display:block;width:100%;min-height:44px;border:1px solid #e4dff4;border-radius:13px;background:#f9f7ff;color:#333c5e;padding:0 10px;font:inherit;font-weight:750;cursor:pointer}
    .hub-rank-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:10px 0;background:#f1eff7;padding:4px;border-radius:13px}
    .hub-rank-tabs button{border:0;background:transparent;border-radius:10px;min-height:39px;color:#62667e;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap}
    .hub-rank-tabs button[aria-pressed=true]{background:#fff;color:#594bb3;box-shadow:0 2px 5px #363b691c}
    .hub-rank-sub{display:flex;justify-content:space-between;align-items:center;gap:4px;margin:9px 1px;color:#69748c;font-size:12px;font-weight:650}
    .hub-rank-sub button{border:0;padding:8px 7px;background:none;color:#5c4ab0;font:inherit;cursor:pointer}
    .hub-rank-list{display:grid;gap:6px;list-style:none;padding:0;margin:0}
    .hub-rank-row{min-height:48px;display:grid;grid-template-columns:39px minmax(0,1fr) auto;align-items:center;gap:7px;padding:6px 9px;border-radius:12px;background:#f5f6fa;font-size:13px}
    .hub-rank-row.rank1{background:#fff0c8;border:1px solid #f8d786}
    .hub-rank-row.rank2{background:#edf1fb;border:1px solid #dce4f5}
    .hub-rank-row.rank3{background:#fff1e5;border:1px solid #f6dcc9}
    .hub-rank-number{text-align:center;font-weight:900;font-size:17px;color:#596582}
    .hub-rank-nick{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:760;color:#34415e}
    .hub-rank-score{font-weight:850;color:#253450;font-variant-numeric:tabular-nums;white-space:nowrap}
    .hub-rank-empty{display:grid;place-items:center;text-align:center;min-height:135px;padding:16px 7px;color:#667085;font-size:13px;line-height:1.55}
    .hub-rank-mine{margin:12px 0 0;padding:12px 10px;border-radius:13px;background:#f0eaff;color:#5b46a3;font-size:12px;line-height:1.5;overflow-wrap:anywhere}
    .hub-rank-mine strong{display:block;font-size:13px}
    .hub-rank-play{display:block;margin-top:12px;padding:12px 8px;border-radius:12px;background:#6c5dc9;color:#fff;text-decoration:none;font-size:13px;font-weight:800;text-align:center}
    .hub-rank-play:hover{background:#5748b6}
    @media(min-width:920px){
      main.wrap{max-width:1070px;display:grid;grid-template-columns:minmax(0,680px) minmax(270px,320px);gap:0 24px;align-items:start}
      main.wrap>header{grid-column:1/-1}
      main.wrap>.catalog{grid-column:1;grid-row:2}
      main.wrap>.support{grid-column:1;grid-row:3}
      .hub-ranking{grid-column:2;grid-row:2/span 2;position:sticky;top:18px;margin:0;max-height:calc(100vh - 36px);overflow-y:auto;scrollbar-width:thin}
    }
    @media(prefers-reduced-motion:reduce){.hub-rank-chevron{transition:none}}
  `;
  document.head.append(css);
  const details = document.createElement('details');
  details.id = 'hub-ranking';
  details.className = 'hub-ranking';
  details.innerHTML = '<summary><span class="hub-rank-trophy" aria-hidden="true">🏆</span><span class="hub-rank-title">게임 랭킹<small>친구들의 최고 기록</small></span><span class="hub-rank-chevron" aria-hidden="true">⌄</span></summary><div class="hub-rank-content"><select class="hub-rank-select" aria-label="랭킹 게임 선택"></select><div class="hub-rank-tabs" role="group" aria-label="랭킹 기간"><button type="button" data-period="day" aria-pressed="true">오늘</button><button type="button" data-period="week" aria-pressed="false">이번 주</button><button type="button" data-period="all" aria-pressed="false">전체</button></div><div class="hub-rank-sub"><span class="hub-rank-status" aria-live="polite">TOP 5 · 한국 시간</span><button type="button" class="hub-rank-refresh" aria-label="랭킹 새로고침">↻ 새로고침</button></div><ol class="hub-rank-list" aria-label="게임 순위" aria-live="polite"></ol><div class="hub-rank-mine"><strong>내 기록</strong><span>게임에서 기록을 만들어 보세요!</span></div><a class="hub-rank-play" target="_blank" rel="noopener noreferrer">이 게임 도전하기 →</a></div>';
  wrap.insertBefore(details,catalog);
  const select = details.querySelector('select');
  const list = details.querySelector('.hub-rank-list');
  const status = details.querySelector('.hub-rank-status');
  const mine = details.querySelector('.hub-rank-mine span');
  const play = details.querySelector('.hub-rank-play');
  const tabs = [...details.querySelectorAll('[data-period]')];
  const groups = [
    ['인기 게임',[["suika","🍉 수박 만들기"],["worm","🐛 젤리웜"],["aquarium","🐠 바다 한 조각 · 수집 기록"],["wax","왁뿌볼"],["keycap","키캡 ASMR"],["princess","공주님 꾸미기"],["gem","보석 탐험대"],["snake","뱀과 사다리"],["same-picture","똑같은 그림 찾기"],["animal-match","동물 친구 짝 맞추기"]]],
    ['쑥쑥 무브',[["move-0","방울 팡팡"],["move-1","좌우 퀴즈"],["move-2","과녁 맞추기"],["move-3","포즈 따라 하기"],["move-4","순서 기억하기"],["move-5","리듬 흔들기"]]],
    ['쑥쑥 무브 · 클래식',[["classic-0","과일 닌자"],["classic-1","두더지 잡기"],["classic-2","벽 피하기"],["classic-3","별 잡기"],["classic-4","동작 미션"],["classic-5","무궁화 놀이"],["classic-6","신호등 반응"],["classic-7","박수 챌린지"],["classic-8","수학놀이"],["classic-9","숫자 순서 터치"],["classic-10","수 세기"],["classic-11","다른 하나 찾기"],["classic-12","순서 기억"],["classic-13","짝 맞추기"],["classic-14","한글 낱말"],["classic-15","첫소리 찾기"],["classic-16","영어 단어"],["classic-17","알파벳 짝꿍"],["classic-18","색깔 찾기"],["classic-19","모양 찾기"]]]
  ];
  groups.forEach(([title,items])=>{
    const group=document.createElement('optgroup');group.label=title;
    items.forEach(([id,name])=>group.append(new Option(name,id)));select.append(group);
  });
  let period='day',request=0,controller;
  function gameUrl(game){
    if(game==='suika')return 'https://ssw3200-ops.github.io/suika-game/';
    if(game==='worm')return 'https://ssw3200-ops.github.io/worm-game/';
    const path={aquarium:'aquarium',wax:'wakppubol',keycap:'keycap',princess:'princess',gem:'gem-jungle',snake:'snake-ladders','same-picture':'same-picture','animal-match':'animal-match'}[game];if(path)return 'https://ssw3200-ops.github.io/kids-games/'+path+'/';
    return 'https://ssw3200-ops.github.io/ssuk-move/';
  }
  function token(){
    try {
      const session=JSON.parse(localStorage.getItem('kids-ranking-auth-v1')||'null');
      if(session?.access_token && (!session.expires_at || session.expires_at > Date.now()/1000+5)) return session.access_token;
    }catch{}
    return null;
  }
  async function query(game,range,signal,jwt){
    const headers={'Content-Type':'application/json',apikey:PUBLIC_KEY};
    if(jwt)headers.Authorization='Bearer '+jwt;
    const result=await fetch(API,{method:'POST',headers,body:JSON.stringify({p_game:game,p_period:range}),signal,cache:'no-store'});
    if(!result.ok)throw new Error('HTTP '+result.status);
    const rows=await result.json();
    if(!Array.isArray(rows))throw new Error('Invalid ranking response');
    return rows;
  }
  function empty(message){
    list.replaceChildren();const li=document.createElement('li');li.className='hub-rank-empty';li.textContent=message;list.append(li);
  }
  function row(record){
    const li=document.createElement('li');const rank=Number(record.rank);
    li.className='hub-rank-row'+(rank>=1&&rank<=3?' rank'+rank:'');
    const number=document.createElement('span');number.className='hub-rank-number';number.textContent=['','🥇','🥈','🥉'][rank]||rank+'위';number.setAttribute('aria-label',rank+'위');
    const nick=document.createElement('span');nick.className='hub-rank-nick';nick.textContent=String(record.nickname||'친구')+(record.is_me?' (나)':'');
    const score=document.createElement('span');score.className='hub-rank-score';score.textContent=Number(record.score).toLocaleString('ko-KR');
    li.append(number,nick,score);return li;
  }
  async function load(){
    if(!details.open)return;
    const id=++request,game=select.value,range=period;
    if(controller)controller.abort();
    controller=new AbortController();const signal=controller.signal;
    play.href=gameUrl(game);status.textContent='랭킹 불러오는 중…';empty('잠시만 기다려 주세요.');mine.textContent='기록 확인 중…';
    const timeout=setTimeout(()=>controller&&id===request&&controller.abort(),9000);
    try{
      const jwt=token();
      let rows;
      try{rows=await query(game,range,signal,jwt)}catch(e){if(!jwt||signal.aborted)throw e;rows=await query(game,range,signal,null)}
      if(id!==request)return;
      const entries=rows.filter(r=>Number.isFinite(Number(r.rank))&&Number.isFinite(Number(r.score))).sort((a,b)=>Number(a.rank)-Number(b.rank));
      if(!entries.length)empty('✨ 아직 등록된 기록이 없어요. 첫 번째 주인공이 되어 보세요!');
      else list.replaceChildren(...entries.slice(0,5).map(row));
      const me=entries.find(r=>r.is_me);
      mine.textContent=me?me.rank+'위 · '+Number(me.score).toLocaleString('ko-KR')+(window.KidsRank?.games.find(g=>g.id===game)?.unit||'점')+' · '+me.nickname:'아직 표시할 내 기록이 없어요.';
      status.textContent='TOP 5 · 한국 시간';
    }catch(e){
      if(id!==request)return;
      empty('랭킹을 불러오지 못했어요. 새로고침으로 다시 시도해 주세요.');
      status.textContent='연결 확인 필요';mine.textContent='지금은 확인할 수 없어요.';
    }finally{clearTimeout(timeout)}
  }
  select.addEventListener('change',load);
  tabs.forEach(tab=>tab.addEventListener('click',()=>{period=tab.dataset.period;tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));load()}));
  details.querySelector('.hub-rank-refresh').addEventListener('click',load);
  details.addEventListener('toggle',()=>{if(details.open)load();else{request++;controller?.abort()}});
  const wide=matchMedia('(min-width:920px)');
  details.open=wide.matches;
  wide.addEventListener?.('change',e=>{details.open=e.matches});
  window.addEventListener('kids-ranking-joined',()=>{if(details.open)load()});
  window.addEventListener('focus',()=>{if(details.open)load()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&details.open)load()});
  setInterval(()=>{if(!document.hidden&&details.open)load()},60000);
  if(details.open)load();
})();
