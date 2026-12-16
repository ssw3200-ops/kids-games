import * as T from './three.module.min.js';
const $=id=>document.getElementById(id),stage=$('stage');
const keys=['청축','적축','갈축','저소음축','크리미축','마블축'].map((name,id)=>({id,name}));
let ac,sound=true,vib=true,total=0;
try{total=Number(localStorage.getItem('keycapTotal'))||0}catch(e){}
function count(){$('count').textContent=total.toLocaleString('ko-KR')+'회 타건'}
function completed(){window.KidsRank?.activity('keycap');total++;try{localStorage.setItem('keycapTotal',String(total))}catch(e){}count()}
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
    const indices = geometry.index.array, material = mesh.material;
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
          pixels[offset]=22+glow*23;
          pixels[offset+1]=28+glow*26;
          pixels[offset+2]=30+glow*28;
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
const keyBaseMat = new T.MeshStandardMaterial({ color: 0x232a31, metalness: .52, roughness: .34 });
const keyPlateMat = new T.MeshStandardMaterial({ color: 0x595f64, metalness: .59, roughness: .38 });
const lowerSwitchMat = new T.MeshStandardMaterial({ color: 0x455052, metalness: .1, roughness: .41 });
const upperSwitchMat = new T.MeshPhysicalMaterial({ color: 0xc5ced0, roughness: .26, clearcoat: .4 });
const keyStemMat = new T.MeshStandardMaterial({ color: 0xa0beb7, roughness: .31 });
const ledMaterial = new T.MeshStandardMaterial({ color: 0x64827c, emissive: 0xcafbf0, emissiveIntensity: 0 });
const ledGeometry = roundedBox(.725, .026, .725, .005);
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
  ['루비', '#9b2437'], ['코발트', '#325cae'], ['민트', '#479e90'],
  ['크림', '#d8c6a2'], ['그래파이트', '#383d49'], ['앰버', '#d39931']
];
const capsByKey = [];
const keyCanvas = renderer.domElement;
const pressedKeys = new Map();
const ray = new T.Raycaster();
const aim = new T.Vector2();
const facing = new T.Vector3();
const origin = new T.Vector3(0, .35, 0);
const orbit = { azimuth: .46, elevation: .64 };
const keyConfig = { count: 1, paint: 0, led: 'none', finish: 'matte', depth: 'standard', sound: 0 };
const keyDepth = { short: .10, standard: .173, deep: .216 };
const ledColors = { none: 0, ice: 0x9cedff, lime: 0xb4ff65, amber: 0xffab30, purple: 0xbd81ff };
const finishes = {
  matte: { roughness: .39, clearcoat: .20, opacity: 1 },
  satin: { roughness: .26, clearcoat: .50, opacity: 1 },
  frost: { roughness: .20, clearcoat: .57, opacity: .62 }
};
let baseGeometry = [];
let grab = null;
let keyWidth = 1, keyLength = 1, keyFrame = 0;
let keyFrameDirty = true;
try {
  const saved = JSON.parse(localStorage.getItem('wakppuKeycap'));
  if (saved) {
    for (const [key, max, min] of [['count',16,1], ['paint',5,0], ['sound',keys.length-1,0]]) {
      if (Number.isInteger(saved[key]) && saved[key] >= min && saved[key] <= max) keyConfig[key] = saved[key];
    }
    for (const [key, values] of [['led',ledColors], ['finish',finishes], ['depth',keyDepth]]) {
      if (Object.hasOwn(values,saved[key])) keyConfig[key] = saved[key];
    }
  }
} catch (error) {}

function addKeyMesh(parent, geometry, material, y) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function fitKeyCamera() {
  keyFrameDirty = true;
  const width = stage.clientWidth, height = stage.clientHeight;
  if (!width || !height) return;
  const flat = 10 * Math.cos(orbit.elevation);
  keyCamera.position.set(flat * Math.sin(orbit.azimuth), 10 * Math.sin(orbit.elevation) + .35, flat * Math.cos(orbit.azimuth));
  keyCamera.lookAt(origin);
  keyCamera.updateMatrixWorld();
  let radiusX = 0, radiusY = 0;
  for (const x of [-keyWidth / 2, keyWidth / 2]) {
    for (const y of [0, 1.17]) {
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

function makeKeyBoard() {
  keyBoard.clear();
  capsByKey.length = 0;
  pressedKeys.clear();
  baseGeometry.forEach(geometry => geometry.dispose());
  const quantity = keyConfig.count;
  const columns = quantity === 9 ? 3 : Math.min(quantity, 4);
  const rows = Math.ceil(quantity / columns);
  const pitch = 1.085;
  keyWidth = columns * pitch + .15;
  keyLength = rows * pitch + .15;
  baseGeometry = [
    roundedBox(keyWidth, .274, keyLength, .065),
    roundedBox(keyWidth - .071, .085, keyLength - .071, .027)
  ];
  addKeyMesh(keyBoard, baseGeometry[0], keyBaseMat, .066);
  addKeyMesh(keyBoard, baseGeometry[1], keyPlateMat, .223);
  contactShadow.scale.set(keyWidth * 1.68, keyLength * 1.65, 1);
  for (let i = 0; i < quantity; i++) {
    const seat = new T.Group();
    seat.position.set((i % columns - (columns - 1) / 2) * pitch, 0, (Math.floor(i / columns) - (rows - 1) / 2) * pitch);
    keyBoard.add(seat);
    addKeyMesh(seat, lowerSwitch, lowerSwitchMat, .300);
    addKeyMesh(seat, upperSwitch, upperSwitchMat, .413);
    const led = addKeyMesh(seat, ledGeometry, ledMaterial, .373);
    const capAssembly = new T.Group();
    capAssembly.position.y = .623;
    seat.add(capAssembly);
    addKeyMesh(capAssembly, keyStem, keyStemMat, -.103);
    const cap = addKeyMesh(capAssembly, keyCapGeometry, paintMaterial, 0);
    cap.userData.keyIndex = i;
    capsByKey.push({ cap, assembly:capAssembly, led, travel:0, velocity:0 });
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

function updateKeyOptions() {
  keyFrameDirty = true;
  $('keycap-quantity').value = keyConfig.count;
  $('keycap-minus').disabled = keyConfig.count <= 1;
  $('keycap-plus').disabled = keyConfig.count >= 16;
  $('keycap-switch').value = keyConfig.sound;
  for (const option of ['led','finish','depth']) $('keycap-' + option).value = keyConfig[option];
  for (const [i, button] of Array.from($('keycap-swatches').children).entries()) {
    button.setAttribute('aria-pressed', String(i === keyConfig.paint));
  }
  paintMaterial.color.set(shades[keyConfig.paint][1]);
  Object.assign(paintMaterial, finishes[keyConfig.finish]);
  paintMaterial.transparent = paintMaterial.opacity < 1;
  paintMaterial.depthWrite = !paintMaterial.transparent;
  paintMaterial.needsUpdate = true;
  const glow = ledColors[keyConfig.led];
  ledMaterial.color.setHex(glow || 0x64827c);
  ledMaterial.emissive.setHex(glow);
  ledMaterial.emissiveIntensity = glow ? .93 : 0;
  for (const key of capsByKey) key.led.visible = Boolean(glow);
}

function saveKeyOptions(rebuild = false) {
  if (rebuild) makeKeyBoard();
  updateKeyOptions();
  try { localStorage.setItem('wakppuKeycap', JSON.stringify(keyConfig)); } catch (error) {}
}

for (const [i,[label,color]] of shades.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'keycap-swatch';
  button.style.setProperty('--sample',color);
  button.setAttribute('aria-label',label);
  button.title = label;
  button.onclick = () => { keyConfig.paint = i; saveKeyOptions(); };
  $('keycap-swatches').append(button);
}
for (const key of keys) $('keycap-switch').add(new Option(key.name, key.id));
$('keycap-switch').onchange = event => {
  keyConfig.sound = Number(event.target.value);
  saveKeyOptions();
  switchSound(0);
};
for (const key of ['led','finish','depth']) {
  $('keycap-' + key).onchange = event => { keyConfig[key] = event.target.value; saveKeyOptions(); };
}
for (const [button, change] of [['keycap-minus',-1],['keycap-plus',1]]) {
  $(button).onclick = () => {
    const quantity = T.MathUtils.clamp(keyConfig.count + change,1,16);
    if (keyConfig.count !== quantity) {
      keyConfig.count = quantity;
      saveKeyOptions(true);
    }
  };
}
$('keycap-more').onclick = event => {
  const panel = $('keycap-settings');
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded',String(!panel.hidden));
};

function keyAt(event) {
  const box = keyCanvas.getBoundingClientRect();
  aim.set((event.clientX-box.left)/box.width * 2 - 1, -(event.clientY-box.top)/box.height * 2 + 1);
  ray.setFromCamera(aim,keyCamera);
  const hit = ray.intersectObjects(capsByKey.map(key=>key.cap), false)[0];
  return hit?.object.userData.keyIndex;
}

function holdKey(source, index) {
  if (!capsByKey[index] || pressedKeys.has(source)) return;
  const alreadyHeld = Array.from(pressedKeys.values()).includes(index);
  pressedKeys.set(source,index);
  if (alreadyHeld) return;
  capsByKey[index].travel = keyDepth[keyConfig.depth] * .60;
  switchSound(index);
  buzz(9);
  completed();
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
  if (index !== undefined) holdKey(event.pointerId,index);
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
  holdKey(event.code,index);
});
window.addEventListener('keyup',event=>releaseKey(event.code));
window.addEventListener('blur',()=>{ pressedKeys.clear(); grab=null; });
keyCanvas.addEventListener('blur',()=>{
  for (const source of pressedKeys.keys()) if (typeof source === 'string') releaseKey(source);
});

makeKeyBoard();
updateKeyOptions();
keyCanvas.tabIndex=0;
keyCanvas.setAttribute('aria-label','3D 키캡. 스페이스로 첫 키를 누를 수 있습니다.');
function resize(){const width=stage.clientWidth,height=stage.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);fitKeyCamera();}
new ResizeObserver(resize).observe(stage);resize();$('status').hidden=true;
function renderKeyWorkshop(now) {
  const dt = Math.min(.028, (now - keyFrame) / 1000 || .016);
  keyFrame = now;
  const active = new Set(pressedKeys.values());
  let moving = false;
  for (const [index,key] of capsByKey.entries()) {
    const target = active.has(index) ? keyDepth[keyConfig.depth] : 0;
    moving ||= Math.abs(target-key.travel) > .0001 || Math.abs(key.velocity) > .002;
    key.velocity += ((target-key.travel)*520 - key.velocity*34)*dt;
    key.travel += key.velocity*dt;
    key.assembly.position.y = .623 - Math.max(-.018,key.travel);
  }
  if (!softwareKeys || moving || keyFrameDirty) renderer.render(keyScene,keyCamera);
  keyFrameDirty = false;
}
function loop(now){renderKeyWorkshop(now);requestAnimationFrame(loop)}requestAnimationFrame(loop);
