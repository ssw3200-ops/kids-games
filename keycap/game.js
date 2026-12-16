import * as T from './three.module.min.js';
const $=id=>document.getElementById(id),stage=$('stage');
const keys=['청축','적축','갈축','저소음축','크리미축','마블축'].map((name,id)=>({id,name}));
let ac,sound=true,vib=true,total=0;
try{total=Number(localStorage.getItem('keycapTotal'))||0}catch(e){}
function count(){$('count').textContent=total.toLocaleString('ko-KR')+'회 타건'}
function completed(){total++;try{localStorage.setItem('keycapTotal',String(total))}catch(e){}count()}
function buzz(p){if(vib&&navigator.vibrate)navigator.vibrate(p)}
function toggle(id,value){$(id).classList.toggle('on',value);$(id).setAttribute('aria-pressed',String(value))}
$('sound').onclick=()=>{sound=!sound;toggle('sound',sound)};
$('vib').onclick=()=>{vib=!vib;toggle('vib',vib)};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();else alert('이 브라우저는 전체화면을 지원하지 않아요.')}catch(e){}};
toggle('sound',sound);toggle('vib',vib);count();
// Project the same key meshes through Canvas when a GPU context is unavailable.
function createKeySoftwareRenderer() {
  const domElement = document.createElement('canvas');
  const surface = domElement.getContext('2d');
  let width = 1, height = 1, frame, pixels, depth, backdrop, scale = 1;
  const point = new T.Vector3(), normal = new T.Vector3(), halfway = new T.Vector3();
  const normalMatrix = new T.Matrix3();
  const light = new T.Vector3(-.38, .81, .42).normalize();
  const edgeLight = new T.Vector3(.62, .42, -.67).normalize();
  const color = new T.Color(), emission = new T.Color();
  const linear = new Float32Array(256).map((_,i)=>T.ColorManagement.toWorkingColorSpace(new T.Color().setRGB(i/255,i/255,i/255,T.SRGBColorSpace),T.LinearSRGBColorSpace).r);
  const srgb = new Uint8ClampedArray(1025).map((_,i)=>255*T.ColorManagement.fromWorkingColorSpace(new T.Color().setRGB(i/1024,i/1024,i/1024),T.SRGBColorSpace).r);
  const channel = value => srgb[Math.max(0,Math.min(1024,(value*1024+.5)|0))];

  function drawMesh(mesh, camera) {
    const geometry = mesh.geometry;
    const coords = geometry.attributes.position, normals = geometry.attributes.normal;
    const indices = geometry.index?.array || Array.from({length:coords.count},(_,i)=>i), material = mesh.material;
    const vertices = new Float32Array(coords.count*6);
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    emission.setRGB(0,0,0);
    if (material.emissiveIntensity) emission.copy(material.emissive).multiplyScalar(material.emissiveIntensity);
    for (let i=0; i<coords.count; i++) {
      point.fromBufferAttribute(coords,i).applyMatrix4(mesh.matrixWorld).project(camera);
      normal.fromBufferAttribute(normals,i).applyNormalMatrix(normalMatrix);
      const diffuse = .26 + .89*Math.max(0,normal.dot(light)) + .31*Math.max(0,normal.dot(edgeLight));
      const sheen = Math.pow(Math.max(0,normal.dot(halfway)), 12 + (1-material.roughness)*35) * (.055 + (material.clearcoat || .1)*.09);
      color.copy(material.color).multiplyScalar(diffuse).addScalar(sheen).add(emission);
      vertices.set([(point.x+1)*width*.5,(1-point.y)*height*.5,point.z,color.r,color.g,color.b],i*6);
    }
    const alpha = material.opacity;
    for (let i=0; i<indices.length; i+=3) {
      const a=indices[i]*6, b=indices[i+1]*6, c=indices[i+2]*6;
      const ax=vertices[a], ay=vertices[a+1], bx=vertices[b], by=vertices[b+1], cx=vertices[c], cy=vertices[c+1];
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if (area >= -.009) continue;
      const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))), maxX=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
      const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))), maxY=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
      const stepU=(by-cy)/area, stepV=(cy-ay)/area;
      for (let y=minY; y<=maxY; y++) {
        let u=((bx-minX-.5)*(cy-y-.5)-(by-y-.5)*(cx-minX-.5))/area;
        let v=((cx-minX-.5)*(ay-y-.5)-(cy-y-.5)*(ax-minX-.5))/area;
        for (let x=minX; x<=maxX; x++, u+=stepU, v+=stepV) {
          const w=1-u-v;
          if (u < -.00001 || v < -.00001 || w < -.00001) continue;
          const index=y*width+x, z=u*vertices[a+2]+v*vertices[b+2]+w*vertices[c+2];
          if (z >= depth[index]) continue;
          depth[index]=z;
          const offset=index*4;
          for (let rgb=0; rgb<3; rgb++) {
            let shade=u*vertices[a+3+rgb]+v*vertices[b+3+rgb]+w*vertices[c+3+rgb];
            if (alpha < 1) shade=shade*alpha+linear[backdrop[offset+rgb]]*(1-alpha);
            pixels[offset+rgb]=channel(shade);
          }
          pixels[offset+3]=255;
        }
      }
    }
  }

  return {
    domElement,
    setPixelRatio(value) { scale = Math.min(value,1.2); },
    setClearColor() {},
    setSize(w,h) {
      const ratio = Math.min(scale, 660 / Math.max(w,h));
      width=domElement.width=Math.max(1,Math.round(w*ratio));
      height=domElement.height=Math.max(1,Math.round(h*ratio));
      frame=surface.createImageData(width,height);
      pixels=frame.data;
      depth=new Float32Array(width*height);
      backdrop=new Uint8ClampedArray(width*height*4);
    },
    render(scene,camera) {
      if (!frame) return;
      depth.fill(Infinity);
      halfway.copy(camera.position).normalize().add(light).normalize();
      for (let y=0;y<height;y++) {
        for (let x=0;x<width;x++) {
          const offset=(y*width+x)*4;
          const glow=Math.max(0,1-((x/width-.43)**2+(y/height-.35)**2)*2.9);
          pixels[offset]=218+glow*35;
          pixels[offset+1]=232+glow*21;
          pixels[offset+2]=245+glow*10;
          pixels[offset+3]=255;
        }
      }
      scene.updateMatrixWorld(true);
      const translucent=[];
      keyBoard.traverseVisible(mesh=>{
        if (!mesh.isMesh) return;
        if (mesh.material.transparent) translucent.push(mesh);
        else drawMesh(mesh,camera);
      });
      if (translucent.length) {
        backdrop.set(pixels);
        translucent.forEach(mesh=>drawMesh(mesh,camera));
      }
      surface.putImageData(frame,0,0);
    }
  };
}
const gpuCanvas = document.createElement('canvas');
let renderer, softwareKeys = false;
try {
  const context = gpuCanvas.getContext('webgl2', { alpha:true, antialias:true });
  if (context) renderer = new T.WebGLRenderer({ canvas:gpuCanvas, context, alpha:true, antialias:true });
} catch (error) {}
if (!renderer) {
  softwareKeys = true;
  renderer = createKeySoftwareRenderer();
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:auto';stage.append(renderer.domElement);
// The switch housings stay fixed while the cap and stem travel together.
const keyScene = new T.Scene();
const keyCamera = new T.OrthographicCamera(-3, 3, 3, -3, .1, 50);
const keyBoard = new T.Group();
keyScene.add(keyBoard, new T.HemisphereLight(0xeaf2ff, 0x74665e, 1.78));
for (const [x, y, z, color, intensity] of [
  [-3, 7, 4, 0xfff3e6, 3.05], [5, 3, -4, 0xb4ceff, 2.65], [-5, 2, -2, 0xc2f6d9, .75]
]) {
  const light = new T.DirectionalLight(color, intensity);
  light.position.set(x, y, z);
  keyScene.add(light);
}

function roundedLoft(rings) {
  const positions = [], faces = [];
  const segments = softwareKeys ? 4 : 9;
  const perimeter = segments * 4;
  for (const [height, width, depth, radius] of rings) {
    for (let corner = 0; corner < 4; corner++) {
      const centerAngle = (corner + .5) * Math.PI / 2;
      const cx = Math.sign(Math.cos(centerAngle)) * (width / 2 - radius);
      const cz = Math.sign(Math.sin(centerAngle)) * (depth / 2 - radius);
      for (let sample = 0; sample < segments; sample++) {
        const angle = (corner + sample / (segments - 1)) * Math.PI / 2;
        positions.push(cx + Math.cos(angle) * radius, height, cz + Math.sin(angle) * radius);
      }
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let side = 0; side < perimeter; side++) {
      const a = ring * perimeter + side;
      const b = ring * perimeter + (side + 1) % perimeter;
      faces.push(a, a + perimeter, b, b, a + perimeter, b + perimeter);
    }
  }
  const low = positions.length / 3;
  const high = low + 1;
  positions.push(0, rings[0][0], 0, 0, rings.at(-1)[0], 0);
  const last = (rings.length - 1) * perimeter;
  for (let i = 0; i < perimeter; i++) {
    const next = (i + 1) % perimeter;
    faces.push(i, next, low, last + i, high, last + next);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function roundedBox(width, height, depth, bevel) {
  const half = height / 2;
  return roundedLoft([
    [-half, width - bevel * 2, depth - bevel * 2, bevel],
    [-half + bevel * .29, width - bevel * .54, depth - bevel * .54, bevel * 1.4],
    [-half + bevel * .93, width, depth, bevel * 1.65],
    [half - bevel * .93, width, depth, bevel * 1.65],
    [half - bevel * .29, width - bevel * .54, depth - bevel * .54, bevel * 1.4],
    [half, width - bevel * 2, depth - bevel * 2, bevel],
    [half, width - bevel * 2.7, depth - bevel * 2.7, bevel * .76]
  ]);
}

const keyCapGeometry = roundedLoft([
  [0, .956, .958, .061], [.018, .998, 1.00, .073], [.057, .995, .997, .074],
  [.335, .855, .889, .064], [.382, .819, .853, .066], [.411, .773, .810, .062],
  [.417, .700, .736, .058], [.402, .539, .582, .053], [.391, .280, .306, .037],
  [.388, .077, .081, .021]
]);
const lowerSwitch = roundedBox(.79, .105, .79, .022);
const upperSwitch = roundedBox(.66, .145, .66, .030);
const keyStem = roundedBox(.245, .23, .245, .023);
const keyBaseMat = new T.MeshStandardMaterial({ color: 0x91a5b8, metalness: .52, roughness: .34 });
const keyPlateMat = new T.MeshStandardMaterial({ color: 0xd6e0eb, metalness: .59, roughness: .38 });
const lowerSwitchMat = new T.MeshStandardMaterial({ color: 0x899bad, metalness: .1, roughness: .41 });
const upperSwitchMat = new T.MeshPhysicalMaterial({ color: 0xc5ced0, roughness: .26, clearcoat: .4 });
const keyStemMat = new T.MeshStandardMaterial({ color: 0xa5c2b7, roughness: .31 });
const ledMaterial = new T.MeshStandardMaterial({ color: 0x64827c, emissive: 0xcafbf0, emissiveIntensity: 0 });
const ledGeometry = roundedBox(.86, .036, .86, .014);
const selectionGeo=roundedBox(1.02,.037,1.02,.024);
const selectionMat=new T.MeshStandardMaterial({color:0x39b6a1,emissive:0x126759,emissiveIntensity:.65,roughness:.45});
const paintMaterial = new T.MeshPhysicalMaterial({ color: 0x9b2437, roughness: .34, clearcoat: .21, clearcoatRoughness: .36 });

const aura = document.createElement('canvas');
aura.width = aura.height = 128;
const auraContext = aura.getContext('2d');
const auraGradient = auraContext.createRadialGradient(64, 64, 3, 64, 64, 62);
auraGradient.addColorStop(0, 'rgba(0,0,0,.82)');
auraGradient.addColorStop(.55, 'rgba(0,0,0,.38)');
auraGradient.addColorStop(1, 'rgba(0,0,0,0)');
auraContext.fillStyle = auraGradient;
auraContext.fillRect(0, 0, 128, 128);
const contactShadow = new T.Mesh(new T.PlaneGeometry(1,1),
  new T.MeshBasicMaterial({ map: new T.CanvasTexture(aura), transparent: true, depthWrite: false }));
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.set(.10, -.077, .20);
keyScene.add(contactShadow);

const shades = [
 ['루비','#e66b79'],['코발트','#669ce7'],['민트','#7cccb7'],['크림','#f5d9ac'],
 ['그래파이트','#78849b'],['앰버','#db9c4f'],['초록','#89ce71'],['핑크','#f6a9cc'],
 ['라벤더','#b8a4ec'],['레몬','#ffd85e'],['아이보리','#fff4de'],['하늘','#a9dbf3']
];
const models = [
 ['classic','기본 키캡',0],['cat','냥이',10],['bear','곰돌이',5],['frog','개구리',6],
 ['paw','고양이 발',7],['donut','딸기 도넛',7],['flower','꽃송이',8],['star','별사탕',9],
 ['duck','오리',9],['berry','딸기',0],['sushi','연어 초밥',10],['cloud','구름',11]
];
const quantityOptions=[1,2,4,8,9,12,16];
const capsByKey = [];
const keyCanvas = renderer.domElement;
const pressedKeys = new Map();
const ray = new T.Raycaster();
const aim = new T.Vector2();
const facing = new T.Vector3();
const origin = new T.Vector3(0, .46, 0);
const orbit = { azimuth: .46, elevation: .72 };
const keyConfig = { count: 1, paint: 0, led: 'none', finish: 'matte', depth: 'standard', sound: 0, speed:'normal', items:[] };
const keyDepth = { short: .10, standard: .173, deep: .216 };
const ledColors = { none: 0, ice: 0x28b9ff, lime: 0x53ec39, amber: 0xffae32, purple: 0xa150ff, rainbow: 0xffffff };
const finishes = {
 matte: { roughness: .42, clearcoat: .18, opacity: 1 },
 satin: { roughness: .25, clearcoat: .5, opacity: 1 },
 frost: { roughness: .23, clearcoat: .52, opacity: .68 }
};
let baseGeometry = [], grab = null, keyWidth = 1, keyLength = 1, keyFrame = 0, keyFrameDirty = true;
let editing=false,selectedKey=0,autoRunning=false,autoNext=0,autoRelease=0,autoLast=-1;
try {
 const saved=JSON.parse(localStorage.getItem('wakppuKeycap'));
 if(saved){
  if(Number.isInteger(saved.count))keyConfig.count=quantityOptions.reduce((a,b)=>Math.abs(b-saved.count)<Math.abs(a-saved.count)?b:a,1);
  if(Number.isInteger(saved.paint)&&saved.paint>=0&&saved.paint<shades.length)keyConfig.paint=saved.paint;
  if(Number.isInteger(saved.sound)&&saved.sound>=0&&saved.sound<keys.length)keyConfig.sound=saved.sound;
  for(const [k,values] of [['led',ledColors],['finish',finishes],['depth',keyDepth],['speed',{slow:1,normal:1,fast:1}]])if(Object.hasOwn(values,saved[k]))keyConfig[k]=saved[k];
  if(Array.isArray(saved.items))keyConfig.items=saved.items.slice(0,16);
 }
}catch(e){}
keyConfig.items=Array.from({length:16},(_,i)=>{
 const it=keyConfig.items[i]||{};
 return {model:models.some(m=>m[0]===it.model)?it.model:'classic',paint:Number.isInteger(it.paint)&&shades[it.paint]?it.paint:keyConfig.paint,finish:Object.hasOwn(finishes,it.finish)?it.finish:keyConfig.finish};
});
// Manual-tap streaks and a lightweight overlay. Never affects ranking score.
const comboCanvas=$('key-effects'), comboCtx=comboCanvas.getContext('2d');
const comboChip=$('combo-chip'),comboNumber=$('combo-count'),comboBestNumber=$('combo-best'),comboTimer=$('combo-timer');
const comboWindow=1000;
let combo=0,comboBest=0,lastComboTap=-Infinity,fxWidth=0,fxHeight=0,fxDirty=false;
let particles=[],bursts=[],floatLabels=[],milestone=null,comboPop=null;
const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
const fxColors=['#ff806f','#ffc154','#35cbb3','#82a8ff','#b892f9','#f57bb0'];
try{comboBest=Math.max(0,Math.floor(Number(localStorage.getItem('keycapBestCombo'))||0))}catch(e){}
comboBestNumber.textContent=String(comboBest);
function resizeCombo(w,h){
 if(!comboCtx)return;const ratio=Math.min(window.devicePixelRatio||1,2);fxWidth=w;fxHeight=h;comboCanvas.width=Math.max(1,Math.round(w*ratio));comboCanvas.height=Math.max(1,Math.round(h*ratio));comboCtx.setTransform(ratio,0,0,ratio,0,0);fxDirty=true;
}
function comboTier(n){return n>=50?3:n>=25?2:n>=10?1:0}
function clearCombo(clearEffects=false){
 combo=0;lastComboTap=-Infinity;comboNumber.textContent='0';comboChip.setAttribute('data-tier','0');comboTimer.style.transform='scaleX(0)';
 if(clearEffects){particles=[];bursts=[];floatLabels=[];milestone=null;fxDirty=true}
}
function keyEffectPosition(index,pointer){
 const box=stage.getBoundingClientRect();
 if(pointer){return {x:T.MathUtils.clamp(pointer.clientX-box.left,8,box.width-8),y:T.MathUtils.clamp(pointer.clientY-box.top,8,box.height-8)}}
 const point=capsByKey[index].assembly.getWorldPosition(new T.Vector3());point.y+=.30;point.project(keyCamera);
 return {x:(point.x*.5+.5)*box.width,y:(.5-point.y*.5)*box.height};
}
function recordCombo(index,pointer,now=performance.now()){
 combo=now-lastComboTap<=comboWindow?combo+1:1;
 window.KidsRank?.best?.('keycap-combo',combo);
 lastComboTap=now;comboNumber.textContent=String(combo);comboChip.setAttribute('data-tier',String(comboTier(combo)));
 comboTimer.style.transform='scaleX(1)';
 if(combo>comboBest){comboBest=combo;comboBestNumber.textContent=String(comboBest);try{localStorage.setItem('keycapBestCombo',String(comboBest))}catch(e){}}
 if(!reducedMotion&&comboChip.animate){comboPop?.cancel();comboPop=comboChip.animate([{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:210,easing:'cubic-bezier(.15,.8,.3,1)'})}
 if(!comboCtx)return;
 const {x,y}=keyEffectPosition(index,pointer),color=fxColors[(combo-1)%fxColors.length];
 const special=combo===10||combo===25||combo===50||combo%100===0;
 bursts.push({x,y,t:now,color,special});if(bursts.length>12)bursts.shift();
 // Keep one label per nearby tap so rapid hits stay readable.
 floatLabels=floatLabels.filter(f=>Math.hypot(f.x-x,f.y-tweenSafeY(y))>48);
 floatLabels.push({x,y:tweenSafeY(y),t:now,color,text:combo===1?'+1':'×'+combo});if(floatLabels.length>7)floatLabels.shift();
 if(special){const message=combo>=100?'환상적이야!':combo>=50?'대단해!':combo>=25?'멋져!':'좋아!';milestone={n:combo,message,t:now};}
 if(!reducedMotion){
  const amount=special?32:combo>=10?15:10;
  for(let i=0;i<amount;i++){
   const a=Math.random()*Math.PI*2,s=(special?110:65)+Math.random()*(special?130:100);
   particles.push({x,y,t:now,vx:Math.cos(a)*s,vy:Math.sin(a)*s-42,duration:450+Math.random()*260,size:3+Math.random()*4,color:fxColors[Math.floor(Math.random()*fxColors.length)],rotation:Math.random()*Math.PI,star:i%3===0});
  }
  if(particles.length>210)particles.splice(0,particles.length-210);
 }
 fxDirty=true;
}
function tweenSafeY(y){return Math.max(93,y-17)}
function starPath(ctx,x,y,r,rotation){ctx.beginPath();for(let i=0;i<8;i++){const a=rotation+Math.PI*i/4,rad=i%2?r*.38:r;const px=x+Math.cos(a)*rad,py=y+Math.sin(a)*rad;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()}
function renderCombo(now){
 if(combo){const left=Math.max(0,1-(now-lastComboTap)/comboWindow);comboTimer.style.transform='scaleX('+left+')';if(!left)clearCombo()}
 if(!comboCtx||!fxWidth||!fxHeight)return;
 const hasFX=particles.length||bursts.length||floatLabels.length||milestone;
 if(!hasFX&&!fxDirty)return;
 const c=comboCtx;c.clearRect(0,0,fxWidth,fxHeight);fxDirty=Boolean(hasFX);
 bursts=bursts.filter(b=>now-b.t<420);
 for(const b of bursts){
  const p=T.MathUtils.clamp((now-b.t)/420,0,1),radius=10+(b.special?68:40)*p;
  c.globalAlpha=(1-p)*.85;c.strokeStyle=b.color;c.lineWidth=2.6*(1-p)+.6;c.beginPath();c.arc(b.x,b.y,radius,0,Math.PI*2);c.stroke();
  c.globalAlpha=(1-p)*.30;c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.arc(b.x,b.y,Math.max(3,radius*.72),0,Math.PI*2);c.stroke();
 }
 particles=particles.filter(p=>now-p.t<p.duration);
 for(const p of particles){const t=(now-p.t)/1000,progress=t*1000/p.duration,x=p.x+p.vx*t,y=p.y+p.vy*t+98*t*t;
  c.globalAlpha=Math.max(0,1-progress);c.fillStyle=p.color;
  if(p.star){starPath(c,x,y,p.size*(1-progress*.35),p.rotation+t*3);c.fill()}
  else{c.beginPath();c.arc(x,y,p.size*.57,0,Math.PI*2);c.fill()}
 }
 floatLabels=floatLabels.filter(f=>now-f.t<560);
 for(const f of floatLabels){const p=T.MathUtils.clamp((now-f.t)/560,0,1);c.globalAlpha=Math.min(1,(1-p)*2.4);c.font='900 '+(f.text==='+1'?23:26)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=5;c.strokeStyle='rgba(255,255,255,.96)';c.fillStyle=f.color;const y=f.y-38*p;c.strokeText(f.text,f.x,y);c.fillText(f.text,f.x,y)}
 if(milestone){
  const p=(now-milestone.t)/1150;
  if(p>=1)milestone=null;
  else{const x=fxWidth/2,y=Math.max(92,fxHeight*.20)-(reducedMotion?0:p*15),size=Math.min(fxWidth*.11,44);c.globalAlpha=Math.min(1,(1-p)*3);c.textAlign='center';c.textBaseline='middle';c.font='900 '+size+'px system-ui';c.lineJoin='round';c.lineWidth=7;c.strokeStyle='white';c.fillStyle=fxColors[comboTier(milestone.n)+2];c.strokeText(milestone.n+' COMBO!',x,y);c.fillText(milestone.n+' COMBO!',x,y);c.font='800 15px system-ui';c.lineWidth=4;c.strokeText(milestone.message,x,y+size*.75);c.fillText(milestone.message,x,y+size*.75)}
 }
 c.globalAlpha=1;
}

function addKeyMesh(parent, geometry, material, y) {const mesh=new T.Mesh(geometry,material);mesh.position.y=y;parent.add(mesh);return mesh}
const matPool=new Map();
function detailMat(color){if(!matPool.has(color))matPool.set(color,new T.MeshPhysicalMaterial({color,roughness:.40,clearcoat:.28}));return matPool.get(color)}
const sphereGeo=new T.SphereGeometry(1,softwareKeys?12:24,softwareKeys?8:16);
const coneGeo=new T.ConeGeometry(1,1,3),torusGeo=new T.TorusGeometry(.29,.115,softwareKeys?8:14,softwareKeys?20:40);
const lowCap=roundedLoft([[0,.945,.945,.075],[.035,.995,.995,.09],[.13,.98,.98,.09],[.22,.87,.87,.12],[.25,.79,.79,.12]]);
const shortCap=roundedLoft([[0,.945,.945,.075],[.025,.995,.995,.08],[.10,.985,.985,.09],[.15,.88,.88,.11],[.18,.79,.79,.12]]);
const sushiTop=roundedBox(.80,.19,.69,.08);
const starGeo=(()=>{
 const positions=[],faces=[],n=10,rings=[[.0,.76],[.05,.95],[.17,1],[.23,.90],[.27,.72]];
 for(const [y,s] of rings)for(let j=0;j<n;j++){const a=Math.PI*2*j/n-Math.PI/2,r=(j%2?.25:.46)*s;positions.push(Math.cos(a)*r,y,Math.sin(a)*r)}
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;faces.push(a,a+n,b,b,a+n,b+n)}
 const low=positions.length/3,high=low+1,last=(rings.length-1)*n;positions.push(0,0,0,0,.27,0);
 for(let j=0;j<n;j++){const next=(j+1)%n;faces.push(j,next,low,last+j,high,last+next)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(faces);g.computeVertexNormals();return g;
})();
function shapeMesh(group,geo,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);group.add(m);return m;
}
function ell(group,material,x,y,z,sx,sy,sz){return shapeMesh(group,sphereGeo,material,x,y,z,sx,sy,sz)}
function makeCap(key,index){
 const it=keyConfig.items[index], model=it.model;
 // The surface finish belongs only to the mechanical keycap base.
 // Sculpted toppings and characters keep their own opaque materials.
 const paint=key.paint;paint.color.set(shades[it.paint][1]);Object.assign(paint,{roughness:.40,clearcoat:.28,opacity:1,transparent:false,depthWrite:true});paint.needsUpdate=true;
 const base=key.basePaint;const baseColors={donut:0xe8b775,flower:0xfff5e5,star:0xf8e9bc,duck:0xfff5e5,berry:0xfff5e5,cloud:0xfff5e5};
 base.color.set(baseColors[model]??shades[it.paint][1]);Object.assign(base,finishes[it.finish]);base.transparent=base.opacity<1;base.depthWrite=!base.transparent;base.needsUpdate=true;
 const g=key.modelGroup;g.clear();
 const add=(geo,material,y)=>addKeyMesh(g,geo,material,y), d=color=>detailMat(color), E=(material,x,y,z,sx,sy,sz)=>ell(g,material,x,y,z,sx,sy,sz);
 const white=d(0xfff5e5),dark=d(0x35404d),pink=d(0xff91ad),orange=d(0xff9b46),leaf=d(0x5abc6a);
 const face=(y,z,span=.16)=>{for(const side of [-1,1]){E(dark,side*span,y,z,.038,.05,.026);E(white,side*span-.010,y+.019,z+.021,.012,.013,.008)}};
 if(model==='classic'){add(keyCapGeometry,base,0)}
 else if(['cat','bear','frog'].includes(model)){
  add(shortCap,base,0);E(paint,0,.35,0,.415,.255,.397);
  if(model==='cat'){
   for(const side of [-1,1]){shapeMesh(g,coneGeo,paint,side*.245,.59,-.045,.17,.32,.16,0,-Math.PI/2,side*-.24);shapeMesh(g,coneGeo,pink,side*.245,.60,.046,.10,.20,.06,0,-Math.PI/2,side*-.24)}
   face(.43,.344);E(pink,0,.365,.395,.046,.028,.022);
   for(const side of [-1,1]){E(pink,side*.245,.355,.302,.055,.022,.024);for(let j=0;j<2;j++)shapeMesh(g,sphereGeo,dark,side*.271,.39-j*.046,.302,.072,.009,.008,0,0,side*(j?-.14:.14))}
  } else if(model==='bear'){
   for(const side of [-1,1]){E(paint,side*.30,.54,-.05,.15,.145,.13);E(d(0xf4c699),side*.30,.56,.052,.09,.09,.036)}
   face(.42,.35);E(white,0,.325,.37,.145,.091,.066);E(dark,0,.361,.427,.049,.031,.024);E(dark,0,.303,.425,.02,.032,.012);
  } else {
   for(const side of [-1,1]){E(paint,side*.215,.56,.04,.158,.16,.145);E(white,side*.215,.60,.137,.097,.102,.075);E(dark,side*.215,.60,.198,.045,.055,.022);E(pink,side*.24,.37,.32,.063,.027,.023)}
   E(dark,0,.347,.397,.091,.02,.024);
  }
 } else if(model==='paw'){
  add(lowCap,base,0);E(pink,0,.30,.13,.224,.102,.185);
  for(let j=0;j<4;j++){const x=(j-1.5)*.18,z=-.22+Math.abs(j-1.5)*.065;E(pink,x,.28,z,.086,.095,.097)}
 } else if(model==='donut'){
  add(shortCap,base,0);shapeMesh(g,torusGeo,d(0xd99c57),0,.32,0,1,1,1,Math.PI/2);
  shapeMesh(g,torusGeo,paint,0,.39,0,.96,.96,.82,Math.PI/2);
  for(let i=0;i<14;i++){let a=i*2*Math.PI/14;shapeMesh(g,sphereGeo,d([0xffd64e,0x77d6d1,0xfef9e7,0xb7a3ed][i%4]),Math.cos(a)*.293,.474,Math.sin(a)*.293,.038,.012,.015,0,-a,0)}
 } else if(model==='flower'){
  add(shortCap,base,0);
  for(let j=0;j<6;j++){let a=j*Math.PI/3;shapeMesh(g,sphereGeo,paint,Math.cos(a)*.23,.34,Math.sin(a)*.23,.21,.14,.15,0,-a,0)}
  E(d(0xffd45b),0,.39,0,.18,.16,.18);for(const side of [-1,1])E(dark,side*.058,.48,.09,.017,.023,.014);
 } else if(model==='star'){
  add(shortCap,base,0);add(starGeo,paint,.17);
  for(const side of [-1,1])E(dark,side*.078,.433,.017,.026,.010,.037);
  E(pink,0,.432,.089,.037,.009,.021);
 } else if(model==='duck'){
  add(shortCap,base,0);E(paint,0,.33,-.06,.36,.22,.37);
  E(paint,0,.54,.13,.24,.25,.23);E(orange,0,.47,.331,.125,.065,.13);
  face(.58,.307,.106);E(paint,-.31,.4,-.27,.12,.105,.14);
 } else if(model==='berry'){
  add(shortCap,base,0);E(paint,0,.38,0,.36,.29,.36);
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){let a=i*Math.PI/4+j*.32,b=.26+j*.25,r=.34*Math.sin(b+1.0);E(d(0xffe2a0),r*Math.cos(a),.29+j*.12,r*Math.sin(a),.025,.033,.022)}
  for(let j=0;j<5;j++){let a=j*Math.PI*2/5;shapeMesh(g,sphereGeo,leaf,Math.cos(a)*.13,.65,Math.sin(a)*.13,.19,.035,.075,0,-a,0)}E(leaf,0,.70,0,.035,.09,.035);
 } else if(model==='sushi'){
  add(shortCap,base,0);for(let i=0;i<5;i++)E(paint,(i-2)*.13,.22,.25,.095,.095,.105);
  add(sushiTop,d(0xff966f),.32);
  for(let i=0;i<4;i++)shapeMesh(g,sphereGeo,white,(i-1.5)*.17,.415,0,.025,.014,.28,0,.36,0);
 } else if(model==='cloud'){
  add(shortCap,base,0);for(const [x,y,z,r] of [[-.24,.33,.02,.22],[.22,.34,.02,.24],[0,.42,-.06,.28],[0,.29,.20,.25]])E(paint,x,y,z,r,r*.80,r);
  face(.34,.375,.13);E(pink,0,.27,.404,.038,.025,.013);
 }
 g.traverse(o=>{if(o.isMesh)o.userData.keyIndex=index});key.cap=g;keyFrameDirty=true;
}

function fitKeyCamera() {
  keyFrameDirty = true;
  const width = stage.clientWidth, height = stage.clientHeight;
  if (!width || !height) return;
  const flat = 10 * Math.cos(orbit.elevation);
  keyCamera.position.set(flat * Math.sin(orbit.azimuth), 10 * Math.sin(orbit.elevation) + .46, flat * Math.cos(orbit.azimuth));
  keyCamera.lookAt(origin);
  keyCamera.updateMatrixWorld();
  let radiusX = 0, radiusY = 0;
  for (const x of [-keyWidth / 2, keyWidth / 2]) {
    for (const y of [0, 1.58]) {
      for (const z of [-keyLength / 2, keyLength / 2]) {
        facing.set(x,y,z).applyMatrix4(keyCamera.matrixWorldInverse);
        radiusX = Math.max(radiusX, Math.abs(facing.x));
        radiusY = Math.max(radiusY, Math.abs(facing.y));
      }
    }
  }
  const aspect = width / height;
  const halfHeight = Math.max(1.07, radiusY * 1.23, radiusX * 1.18 / aspect);
  keyCamera.top = halfHeight;
  keyCamera.bottom = -halfHeight;
  keyCamera.left = -halfHeight * aspect;
  keyCamera.right = halfHeight * aspect;
  keyCamera.updateProjectionMatrix();
}

function makeKeyBoard(){
 for(const key of capsByKey){key.paint.dispose();key.basePaint.dispose();key.led.material.dispose()}
 keyBoard.clear();capsByKey.length=0;pressedKeys.clear();baseGeometry.forEach(g=>g.dispose());
 const quantity=keyConfig.count,columns=quantity===4?2:quantity===9?3:Math.min(quantity,4),rows=Math.ceil(quantity/columns),pitch=1.085;
 keyWidth=columns*pitch+.15;keyLength=rows*pitch+.15;
 baseGeometry=[roundedBox(keyWidth,.274,keyLength,.065),roundedBox(keyWidth-.071,.085,keyLength-.071,.027)];
 addKeyMesh(keyBoard,baseGeometry[0],keyBaseMat,.066);addKeyMesh(keyBoard,baseGeometry[1],keyPlateMat,.223);
 contactShadow.scale.set(keyWidth*1.68,keyLength*1.65,1);
 for(let i=0;i<quantity;i++){
  const seat=new T.Group();seat.position.set((i%columns-(columns-1)/2)*pitch,0,(Math.floor(i/columns)-(rows-1)/2)*pitch);keyBoard.add(seat);
  addKeyMesh(seat,lowerSwitch,lowerSwitchMat,.300);addKeyMesh(seat,upperSwitch,upperSwitchMat,.413);
  const led=addKeyMesh(seat,ledGeometry,ledMaterial.clone(),.36);led.visible=false;
  const selection=addKeyMesh(seat,selectionGeo,selectionMat,.275);selection.visible=false;
  const assembly=new T.Group();assembly.position.y=.623;seat.add(assembly);addKeyMesh(assembly,keyStem,keyStemMat,-.103);
  const modelGroup=new T.Group();assembly.add(modelGroup);
  const key={cap:modelGroup,modelGroup,assembly,led,selection,paint:paintMaterial.clone(),basePaint:paintMaterial.clone(),travel:0,velocity:0,flash:0,glow:0,swapStarted:0,swapPending:false};
  capsByKey.push(key);makeCap(key,i);
 }
 fitKeyCamera();
}
const switchSounds = [
  { pitch: 3200, duration: .069, gain: .20, body: 430 },
  { pitch: 1240, duration: .087, gain: .17, body: 230 },
  { pitch: 2160, duration: .079, gain: .19, body: 345 },
  { pitch: 920, duration: .059, gain: .078, body: 205 },
  { pitch: 1030, duration: .108, gain: .21, body: 173 },
  { pitch: 2630, duration: .105, gain: .20, body: 310 }
];
let switchNoise = null;
function switchSound(index, releasing = false) {
  if (!sound) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (!switchNoise) {
      switchNoise = ac.createBuffer(1, Math.ceil(ac.sampleRate * .38), ac.sampleRate);
      const samples = switchNoise.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i] = Math.random() * 2 - 1;
    }
    const now = ac.currentTime;
    const preset = switchSounds[keyConfig.sound];
    const duration = releasing ? preset.duration * .63 : preset.duration;
    const gain = ac.createGain(), filter = ac.createBiquadFilter(), click = ac.createBufferSource();
    filter.type = 'bandpass';
    filter.frequency.value = preset.pitch * (releasing ? 1.22 : .92 + (index % 4) * .048);
    filter.Q.value = .86;
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(preset.gain * (releasing ? .43 : 1), now + .0016);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    click.buffer = switchNoise;
    const stereo = ac.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = T.MathUtils.clamp(capsByKey[index].assembly.parent.position.x / 3.8, -.60, .60);
      gain.connect(stereo).connect(ac.destination);
    } else gain.connect(ac.destination);
    click.connect(filter).connect(gain);
    click.start(now, Math.random() * .23, duration);
    click.onended = () => { click.disconnect(); filter.disconnect(); gain.disconnect(); stereo?.disconnect(); };
    if (!releasing) {
      const body = ac.createOscillator(), bodyGain = ac.createGain();
      body.frequency.setValueAtTime(preset.body, now);
      body.frequency.exponentialRampToValueAtTime(preset.body * .56, now + .04);
      bodyGain.gain.setValueAtTime(.0001, now);
      bodyGain.gain.exponentialRampToValueAtTime(preset.gain * .28, now + .003);
      bodyGain.gain.exponentialRampToValueAtTime(.0001, now + .047);
      body.connect(bodyGain).connect(ac.destination);
      body.start(now);
      body.stop(now + .049);
      body.onended = () => { body.disconnect(); bodyGain.disconnect(); };
    }
  } catch (error) {}
}

function updateKeyOptions(){
 keyFrameDirty=true;
 $('keycap-quantity').value=String(keyConfig.count);$('keycap-switch').value=String(keyConfig.sound);
 $('keycap-led').value=keyConfig.led;$('auto-speed').value=keyConfig.speed;$('keycap-depth').value=keyConfig.depth;
 const it=keyConfig.items[selectedKey];$('keycap-target').value=String(selectedKey);
 $('selected-label').textContent=(selectedKey+1)+'번 키 · '+models.find(m=>m[0]===it.model)[1];
 $('keycap-finish').value=it.finish;
 Array.from($('keycap-swatches').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===it.paint)));
 Array.from($('keycap-models').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(models[i][0]===it.model)));
 capsByKey.forEach((key,i)=>{key.selection.visible=editing&&i===selectedKey;if(keyConfig.led==='none'){key.flash=0;key.led.visible=false}});
}
function saveKeyOptions(){updateKeyOptions();try{localStorage.setItem('wakppuKeycap',JSON.stringify(keyConfig))}catch(e){}}
function populateTargets(){
 const select=$('keycap-target');select.replaceChildren();
 for(let i=0;i<keyConfig.count;i++)select.add(new Option((i+1)+'번 키',i));
 selectedKey=Math.min(selectedKey,keyConfig.count-1);
}
function selectKey(index){selectedKey=T.MathUtils.clamp(index,0,keyConfig.count-1);updateKeyOptions()}
function replaceCap(model){
 const it=keyConfig.items[selectedKey], key=capsByKey[selectedKey];
 if(it.model===model)return;
 it.model=model;it.paint=models.find(m=>m[0]===model)[2];key.swapStarted=performance.now();key.swapPending=true;
 saveKeyOptions();
}
for(const [i,[id,label]] of models.entries()){
 const button=document.createElement('button');button.type='button';button.className='model';button.setAttribute('aria-label',label);
 const thumb=document.createElement('i');thumb.style.backgroundPosition=(i%4*100/3)+'% '+Math.floor(i/4)*50+'%';thumb.setAttribute('aria-hidden','true');button.append(thumb,document.createTextNode(label));
 button.onclick=()=>replaceCap(id);$('keycap-models').append(button);
}
for(const [i,[label,color]] of shades.entries()){
 const button=document.createElement('button');button.type='button';button.className='swatch';button.style.setProperty('--sample',color);button.setAttribute('aria-label',label);button.title=label;
 button.onclick=()=>{keyConfig.items[selectedKey].paint=i;makeCap(capsByKey[selectedKey],selectedKey);saveKeyOptions()};$('keycap-swatches').append(button);
}
for(const key of keys)$('keycap-switch').add(new Option(key.name,key.id));
$('keycap-switch').onchange=e=>{keyConfig.sound=Number(e.target.value);saveKeyOptions();switchSound(0)};
$('keycap-led').onchange=e=>{keyConfig.led=e.target.value;saveKeyOptions()};
$('keycap-finish').onchange=e=>{keyConfig.items[selectedKey].finish=e.target.value;makeCap(capsByKey[selectedKey],selectedKey);saveKeyOptions()};
$('keycap-depth').onchange=e=>{keyConfig.depth=e.target.value;saveKeyOptions()};
$('auto-speed').onchange=e=>{keyConfig.speed=e.target.value;saveKeyOptions()};
$('keycap-target').onchange=e=>selectKey(Number(e.target.value));
$('keycap-quantity').onchange=e=>{
 const n=Number(e.target.value);if(!quantityOptions.includes(n)||n===keyConfig.count)return;
 stopAuto();clearCombo(true);keyConfig.count=n;populateTargets();makeKeyBoard();saveKeyOptions();
};
function setEditing(value){
 editing=value;if(editing){stopAuto();clearCombo(true)}pressedKeys.clear();grab=null;
 $('keycap-settings').hidden=!editing;$('app').classList.toggle('editing',editing);
 $('keycap-more').classList.toggle('on',editing);$('keycap-more').setAttribute('aria-expanded',String(editing));
 $('keycap-more').textContent=editing?'교체 완료':'키캡 교체';
 $('hint').textContent=editing?'바꾸고 싶은 키를 누르고, 아래에서 새 키캡을 골라주세요':'키를 눌러 타건 · 빈 공간을 드래그해서 시점 이동';
 updateKeyOptions();requestAnimationFrame(()=>fitKeyCamera());
}
$('keycap-more').onclick=()=>setEditing(!editing);
function resetWorkshop(){
 stopAuto();clearCombo(true);
 if(editing)setEditing(false);
 Object.assign(keyConfig,{count:1,paint:0,led:'none',finish:'matte',depth:'standard',sound:0,speed:'normal',
 items:Array.from({length:16},()=>({model:'classic',paint:0,finish:'matte'}))});
 selectedKey=0;orbit.azimuth=.46;orbit.elevation=.72;pressedKeys.clear();grab=null;
 populateTargets();makeKeyBoard();saveKeyOptions();
}
$('reset').onclick=()=>{
 if(window.confirm('키캡 구성과 설정을 처음 상태로 되돌릴까요? 타건 횟수는 유지됩니다.'))resetWorkshop();
};
function stopAuto(){
 if(!autoRunning)return;
 autoRunning=false;releaseKey('auto');autoNext=0;autoRelease=0;
 $('auto').setAttribute('aria-pressed','false');$('auto').classList.remove('on');$('auto').textContent='▶ 자동 ASMR';
}
function startAuto(){
 if(editing)setEditing(false);autoRunning=true;autoLast=-1;autoRelease=0;autoNext=performance.now();
 $('auto').setAttribute('aria-pressed','true');$('auto').classList.add('on');$('auto').textContent='Ⅱ 자동 멈춤';
 // Run the first click from the user's gesture to unlock mobile audio.
 processAuto(performance.now());
}
$('auto').onclick=()=>autoRunning?stopAuto():startAuto();
function processAuto(now){
 if(!autoRunning)return;
 if(autoRelease&&now>=autoRelease){releaseKey('auto');autoRelease=0}
 if(now<autoNext||pressedKeys.has('auto'))return;
 const candidates=capsByKey.map((_,i)=>i).filter(i=>!Array.from(pressedKeys.values()).includes(i));
 if(!candidates.length){autoNext=now+100;return}
 let index=keyConfig.count===1?0:(Math.random()<.65?(autoLast+1)%keyConfig.count:candidates[Math.floor(Math.random()*candidates.length)]);
 if(!candidates.includes(index))index=candidates[0];
 autoLast=index;holdKey('auto',index);autoRelease=now+60+Math.random()*45;
 const interval={slow:620,normal:320,fast:155}[keyConfig.speed];autoNext=now+interval*(.76+Math.random()*.50);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAuto();clearCombo(true);pressedKeys.clear();grab=null}});

function keyAt(event) {
  const box = keyCanvas.getBoundingClientRect();
  aim.set((event.clientX-box.left)/box.width * 2 - 1, -(event.clientY-box.top)/box.height * 2 + 1);
  keyScene.updateMatrixWorld(true);ray.setFromCamera(aim,keyCamera);
  const hit = ray.intersectObjects(capsByKey.map(key=>key.cap), true)[0];
  return hit?.object.userData.keyIndex;
}

function holdKey(source, index, pointer) {
  if (!capsByKey[index] || pressedKeys.has(source) || editing) return;
  const alreadyHeld = Array.from(pressedKeys.values()).includes(index);
  pressedKeys.set(source,index);
  if (alreadyHeld) return;
  capsByKey[index].travel = keyDepth[keyConfig.depth] * .60;
  switchSound(index);
  const key=capsByKey[index];key.flash=1;key.glow=keyConfig.led==='rainbow'?new T.Color().setHSL(Math.random(),.9,.56).getHex():ledColors[keyConfig.led];keyFrameDirty=true;
  if(source!=='auto'){buzz(9);recordCombo(index,pointer);completed()}
}
function releaseKey(source) {
  const index = pressedKeys.get(source);
  pressedKeys.delete(source);
  if (index !== undefined && !Array.from(pressedKeys.values()).includes(index)) switchSound(index,true);
}

keyCanvas.addEventListener('pointerdown',event=>{
  if (event.button !== 0) return;
  event.preventDefault();
  keyCanvas.focus({preventScroll:true});
  keyCanvas.setPointerCapture(event.pointerId);
  const index = keyAt(event);
  if (index !== undefined) {if(editing)selectKey(index);else holdKey(event.pointerId,index,event)}
  else if (!grab) grab = {id:event.pointerId, x:event.clientX, y:event.clientY};
});
keyCanvas.addEventListener('pointermove',event=>{
  if (grab?.id !== event.pointerId) return;
  orbit.azimuth = T.MathUtils.clamp(orbit.azimuth + (event.clientX-grab.x) * .009, -1.25, 1.25);
  orbit.elevation = T.MathUtils.clamp(orbit.elevation + (event.clientY-grab.y) * .006, .30, 1.11);
  grab.x=event.clientX;
  grab.y=event.clientY;
  fitKeyCamera();
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  keyCanvas.addEventListener(type,event=>{
    releaseKey(event.pointerId);
    if (grab?.id === event.pointerId) grab = null;
  });
}
keyCanvas.addEventListener('contextmenu',event=>{ event.preventDefault(); });
const keyCodes = ['Digit1','Digit2','Digit3','Digit4','KeyQ','KeyW','KeyE','KeyR','KeyA','KeyS','KeyD','KeyF','KeyZ','KeyX','KeyC','KeyV'];
keyCanvas.addEventListener('keydown',event=>{
  const index = event.code === 'Space' || event.code === 'Enter' ? 0 : keyCodes.indexOf(event.code);
  if (index < 0 || index >= keyConfig.count) return;
  event.preventDefault();
  if(editing)selectKey(index);else holdKey(event.code,index);
});
window.addEventListener('keyup',event=>releaseKey(event.code));
window.addEventListener('blur',()=>{ stopAuto();clearCombo(true);pressedKeys.clear(); grab=null; });
keyCanvas.addEventListener('blur',()=>{
  for (const source of pressedKeys.keys()) if (typeof source === 'string'&&source!=='auto') releaseKey(source);
});

populateTargets();makeKeyBoard();
updateKeyOptions();
keyCanvas.tabIndex=0;
keyCanvas.setAttribute('aria-label','3D 키캡. 스페이스로 첫 키를 누를 수 있습니다.');
function resize(){const width=stage.clientWidth,height=stage.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);resizeCombo(width,height);fitKeyCamera();}
new ResizeObserver(resize).observe(stage);resize();$('status').hidden=true;
function renderKeyWorkshop(now){
 processAuto(now);
 const dt=Math.min(.032,(now-keyFrame)/1000||.016);keyFrame=now;
 const active=new Set(pressedKeys.values());let moving=false;
 for(const [index,key] of capsByKey.entries()){
  const target=active.has(index)?keyDepth[keyConfig.depth]:0;
  moving ||= Math.abs(target-key.travel)>.0001||Math.abs(key.velocity)>.002;
  key.velocity+=((target-key.travel)*520-key.velocity*34)*dt;key.travel+=key.velocity*dt;
  let lift=0;
  if(key.swapStarted){
   const age=now-key.swapStarted;
   if(age<150)lift=.48*Math.sin(age/150*Math.PI/2);
   else {if(key.swapPending){makeCap(key,index);key.swapPending=false}lift=.48*Math.max(0,1-(age-150)/240)**1.6}
   if(age>=390){key.swapStarted=0;lift=0}moving=true;
  }
  key.assembly.position.y=.623-Math.max(-.018,key.travel)+lift;
  const prev=key.flash;key.flash=Math.max(active.has(index)?1:0,key.flash-dt*2.3);
  const glow=keyConfig.led!=='none'&&key.flash>.015&&key.glow;
  key.led.visible=!!glow;
  if(glow){key.led.material.color.setHex(key.glow);key.led.material.emissive.setHex(key.glow);key.led.material.emissiveIntensity=.25+key.flash*1.4;}
  if(prev!==key.flash||key.flash>0)moving=true;
 }
 if(moving||keyFrameDirty)renderer.render(keyScene,keyCamera);
 keyFrameDirty=false;
}
function loop(now){renderKeyWorkshop(now);renderCombo(now);requestAnimationFrame(loop)}requestAnimationFrame(loop);


