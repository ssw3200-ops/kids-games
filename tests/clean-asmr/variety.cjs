const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const KEY='seailab.cleanAsmr.',store=new Map([[KEY+'settings.v1',JSON.stringify({visual:'toon',sound:false,vibration:false})]]);
function launch(search='?mode=skin',native=false){
 const make=(w,h)=>{const c=createCanvas(w,h),get=c.getContext.bind(c);c.getContext=(kind,...args)=>kind==='webgl'?null:get(kind,...args);c.addEventListener=()=>{};c.removeEventListener=()=>{};c.setPointerCapture=()=>{};c.getBoundingClientRect=()=>({left:0,top:0,width:390,height:630});c.style={};return c};
 const els=new Map();const el=()=>({hidden:true,textContent:'',style:{setProperty(){}},dataset:{},children:[],replaceChildren(){this.children=[]},append(...a){this.children.push(...a)},setAttribute(){},removeAttribute(){},focus(){},classList:{toggle(){},add(){},remove(){}}});
 const doc={querySelector(s){if(s==='.stage')return {getBoundingClientRect:()=>({width:390,height:630}),clientWidth:390,clientHeight:630};if(!els.has(s))els.set(s,['#scene','#skin','#compareBefore','#compareAfter'].includes(s)?make(390,630):el());return els.get(s)},querySelectorAll(){return []},addEventListener(){},createElement(n){return n==='canvas'?make(100,100):el()},documentElement:el()};
 let now=0;const context=vm.createContext({console,document:doc,window:{devicePixelRatio:1,addEventListener(){},clearTimeout(){},setTimeout(){},...(native?{NativeHaptics:{releaseChannel:()=> 'production'}}:{})},location:{search},URLSearchParams,ResizeObserver:class{observe(){}},navigator:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},Image:class{},performance:{now:()=>now},requestAnimationFrame(){},setTimeout(){}});const run=s=>vm.runInContext(s,context);
 for(const f of ['art.js','canal.js','game.js'])run(fs.readFileSync('clean-asmr/'+f,'utf8'));return {run,doc,frame(){now+=16;run('draw('+now+')')}};
}
// A seeded campaign stays stable for save/reload and offers different play geometry.
for (const mode of ['skin','ear','beard']) {
 const {run}=launch('?mode='+mode,true);
 const result=JSON.parse(run(`JSON.stringify((()=>{const patterns=new Set(),customers=new Set(),data=[];preferences.visual='real';
 for(let l=1;l<=28;l++){reset(l);patterns.add(roundPattern[1]);if(customer)customers.add(customer.id);const first=JSON.stringify(targets.map(t=>[t.seed,t.x,t.y,t.z,t.phi,t.length,t.type,t.form]));const count=total;reset(l);if(first!==JSON.stringify(targets.map(t=>[t.seed,t.x,t.y,t.z,t.phi,t.length,t.type,t.form])))throw Error('non-deterministic stage '+l);
 data.push({l,count,profile:customer?.id,pattern:roundPattern[1],regions:scene.name});}
 return {patterns:patterns.size,customers:customers.size,data}})())`));
 assert.equal(result.patterns,7,mode);assert(result.customers>=4,mode+' customer variety');assert(result.data.every(v=>v.count>=5),mode+' minimum targets');
 assert(result.data.every((v,i)=>i===0||v.profile!==result.data[i-1].profile),mode+' repeated consecutive customers');
 console.log(mode,'patterns',result.patterns,'profiles',result.customers,'rounds',result.data.length);
 run("preferences.visual='toon';reset(2);targets[0].done=true;targets[0].p=1;targets[1].p=.35;saveStage()");const a=JSON.parse(store.get(KEY+mode));const old=launch('?mode='+mode,true);assert(old.run('targets[0].done'));assert.equal(old.run('targets[1].p'),.35);assert.equal(old.run('stageData().layoutVersion'),2);
 // Existing schema-2 stage is preserved, including its original layout and partial extraction.
 run("reset(3,null,true);targets[0].done=true;targets[0].p=1;targets[1].p=.4;saveStage()");const prev=JSON.parse(store.get(KEY+mode));prev.schema=2;delete prev.layoutVersion;store.set(KEY+mode,JSON.stringify(prev));const migrated=launch('?mode='+mode,true);assert(migrated.run('legacyRound'));assert(migrated.run('targets[0].done'));assert.equal(migrated.run('targets[1].p'),.4);assert.equal(migrated.run('stageData().layoutVersion'),1);migrated.run('reset(4)');assert.equal(migrated.run('legacyRound'),false);
}
console.log('PASS round variety, deterministic layouts, reload and legacy migration')
