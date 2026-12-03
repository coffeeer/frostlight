import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { ChristmasTree } from './tree.js';
import { SnowSystem } from './snow.js';
import { Sky, HORIZON } from './sky.js';
import { Truck } from './truck.js';
import { settings, saveSetting } from './settings.js';
import { QualityManager, guessLevel } from './quality.js';
import { SnowmanManager, GiftManager } from './props.js';
import { Particles3D } from './particles.js';
import { MagicCursor } from './cursor.js';
import { AudioEngine } from './audio.js';
import { ICONS } from './icons.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = HORIZON.clone();
scene.fog = new THREE.FogExp2(HORIZON, 0.022);
const sky = new Sky(scene);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
const camBase = new THREE.Vector3(0, 5.2, 19);
const camLook = new THREE.Vector3(0, 4.3, 0);

scene.add(new THREE.HemisphereLight(0x3a5a9a, 0x06101f, 0.7));
const moon = new THREE.DirectionalLight(0xaec4ff, 0.75);
moon.position.set(-9, 16, 8);
moon.castShadow = true;
moon.shadow.camera.left = -16;
moon.shadow.camera.right = 16;
moon.shadow.camera.top = 16;
moon.shadow.camera.bottom = -16;
moon.shadow.camera.far = 50;
moon.shadow.bias = -0.0005;
moon.shadow.normalBias = 0.03;
scene.add(moon);
const rim = new THREE.DirectionalLight(0x5fd8c0, 0.3);
rim.position.set(10, 6, -10);
scene.add(rim);

function isSmallScreen() {
  return Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
}

const quality = new QualityManager(settings.quality >= 0 ? settings.quality : guessLevel(renderer), (_, level) => {
  saveSetting('quality', level);
  applyShadows();
  layout();
});

function applyShadows() {
  const size = Math.min(quality.current.shadow, isSmallScreen() ? 1024 : 2048);
  moon.castShadow = size > 0;
  if (size > 0 && moon.shadow.mapSize.x !== size) {
    moon.shadow.mapSize.setScalar(size);
    moon.shadow.map?.dispose();
    moon.shadow.map = null;
  }
}
applyShadows();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0, 0.86);
bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.8, 0.55, 0.3, 0.12];
// UnrealBloom's blur uses sigma = radius and truncates at the radius, so the
// kernel edge still has ~60% weight and bright points bloom into squares.
// Re-derive the coefficients with a tighter sigma → round, soft glows.
[3, 5, 7, 9, 11].forEach((r, i) => {
  const m = bloom.separableBlurMaterials[i];
  if (!m?.uniforms.gaussianCoefficients) return;
  const sigma = r / 2.6;
  m.uniforms.gaussianCoefficients.value = Array.from({ length: r }, (_, k) => Math.exp((-0.5 * k * k) / (sigma * sigma)));
});
composer.addPass(bloom);
composer.addPass(new OutputPass());

const audio = new AudioEngine();
const sparkles = new Particles3D(scene, { max: 4000, additive: true });
const puffs = new Particles3D(scene, { max: 2500, additive: false });

const tree = new ChristmasTree();
scene.add(tree.group);

const snow = new SnowSystem(scene);
tree.groundAt = (x, z) => snow.getHeight(x, z);
tree.onLand = (p, strength) => {
  sparkles.emit({ position: p, count: Math.round(40 * strength), speed: 3 * strength, colors: ['#ffffff', '#cfe8ff', '#8cc4ff'], size: 0.22, life: 0.9 });
  puffs.emit({ position: p, count: Math.round(10 * strength), speed: 1.4, colors: ['#ffffff', '#dfeaff'], size: 0.3, life: 0.7, gravity: -3 });
  if (audio.ctx?.state === 'running') audio.sparkle();
};
const truck = new Truck(scene, snow, { puffs, sparkles, audio });
const snowmen = new SnowmanManager(scene, snow, sparkles, audio);
const gifts = new GiftManager(scene, snow, sparkles, audio);

[
  [1.6, 1.2],
  [-1.4, 1.5],
  [0.3, 2.1],
  [-2.1, -0.6],
  [2.2, -0.9],
  [0.9, -2.0],
].forEach(([x, z]) => gifts.place(x, z));

const chunkGeo = new THREE.IcosahedronGeometry(0.16, 1);
const chunkMat = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.9, emissive: 0x1a2230 });
const chunks = [];
function launchChunks(from, vol) {
  const n = Math.max(3, Math.round((vol / truck.capacity) * 30));
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(chunkGeo, chunkMat);
    m.scale.setScalar(0.6 + Math.random() * 0.9);
    m.position.copy(from);
    scene.add(m);
    chunks.push({
      m,
      t: -i * 0.035,
      from: from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.3, (Math.random() - 0.5) * 0.5)),
      vol: vol / n,
      dur: 0.55 + Math.random() * 0.15,
    });
  }
}
function updateChunks(dt) {
  const bed = truck.bedWorld();
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    c.t += dt;
    if (c.t < 0) continue;
    const k = Math.min(1, c.t / c.dur);
    const p = c.m.position;
    p.lerpVectors(c.from, bed, k);
    p.y += Math.sin(k * Math.PI) * 2.2;
    c.m.rotation.x += dt * 6;
    c.m.rotation.y += dt * 4;
    if (k >= 1) {
      scene.remove(c.m);
      chunks.splice(i, 1);
      truck.addLoad(c.vol);
      if (Math.random() < 0.3) puffs.emit({ position: bed, count: 3, speed: 1, colors: ['#ffffff', '#dfeaff'], size: 0.25, life: 0.6, gravity: -3 });
    }
  }
}

const cursor = new MagicCursor();
const $ = (id) => document.getElementById(id);
const toastEl = $('toast');

document.querySelectorAll('.tool').forEach((b) => (b.innerHTML = ICONS[b.dataset.tool]));
$('snowIco').innerHTML = ICONS.snowflake;
$('lightIco').innerHTML = ICONS.tree;
$('lightsBtn').innerHTML = ICONS.sparkles;
$('hintBtn').innerHTML = ICONS.help;

const TOUCH = matchMedia('(hover: none)').matches;
const HINTS = TOUCH
  ? {
      wand: 'Chạm & kéo trên cây để <b>thắp sáng</b> và <b>xoay</b> · Chạm lên trời để <b>rắc phép</b>',
      shovel: 'Kéo trên tuyết hoặc người tuyết để <b>xúc</b> · Chạm vào <b>xe</b> để đổ tuyết',
      snowman: 'Chạm lên mặt đất để <b>nặn người tuyết</b>',
      gift: 'Chạm lên mặt đất để <b>thả quà</b>',
    }
  : {
      wand: 'Lướt chuột qua cây để <b>thắp sáng</b> · Kéo trên cây để <b>xoay</b> · Bấm để <b>rắc phép</b>',
      shovel: 'Giữ & kéo trên tuyết hoặc người tuyết để <b>xúc</b> · Bấm vào <b>xe</b> để đổ tuyết',
      snowman: 'Bấm lên mặt đất để <b>nặn người tuyết</b>',
      gift: 'Bấm lên mặt đất để <b>thả quà</b> từ trên trời',
    };
const hintEl = $('hint');
const hintBtn = $('hintBtn');
function showHint(t) {
  hintEl.innerHTML = HINTS[t];
  hintEl.classList.remove('swap');
  void hintEl.offsetWidth;
  hintEl.classList.add('swap');
}
function setHints(on) {
  saveSetting('hints', on);
  hintEl.classList.toggle('is-hidden', !on);
  document.body.classList.toggle('hints-on', on);
  hintBtn.classList.toggle('is-on', on);
  hintBtn.setAttribute('aria-pressed', on);
  hintBtn.dataset.tip = on ? 'Ẩn hướng dẫn' : 'Hiện hướng dẫn';
}
hintEl.innerHTML = HINTS.wand;
setHints(settings.hints);
hintBtn.addEventListener('click', (e) => {
  setHints(!settings.hints);
  toast(settings.hints ? 'Đã bật hướng dẫn' : 'Đã tắt hướng dẫn', 1400);
  cursor.burst(e.clientX, e.clientY, 18, ['#fff6cf', '#ffd54a', '#ffffff']);
});

let toastTimer;
function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

let tool = 'wand';
function setTool(t) {
  if (t === tool) return;
  tool = t;
  document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === t));
  cursor.setTool(t);
  audio.chime();
  showHint(t);
  truck.wantHidden = t !== 'shovel';
  if (t === 'shovel') {
    truck.show();
    $('trips').classList.add('show');
  } else {
    truck.hide();
    $('trips').classList.toggle('show', truck.trips > 0);
  }
  if (lastGround)
    sparkles.emit({
      position: lastGround.clone().add(new THREE.Vector3(0, 0.3, 0)),
      count: 40,
      speed: 3,
      colors: ['#ffe7a8', '#ffffff', '#cfe6ff'],
      size: 0.25,
      life: 1,
      intensity: 2,
    });
}
document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));

addEventListener('keydown', (e) => {
  const map = { 1: 'wand', 2: 'shovel', 3: 'snowman', 4: 'gift' };
  if (map[e.key]) setTool(map[e.key]);
  if (e.key === 'm' || e.key === 'M') toggleMusic();
  if (e.key === 'h' || e.key === 'H') hintBtn.click();
});

function makeSlider(el, { value, onChange, format, step = 0.05 }) {
  const label = el.parentElement.querySelector('.vval');
  let v = value;
  let dragging = false;
  const set = (nv) => {
    v = Math.max(0, Math.min(1, nv));
    el.style.setProperty('--v', v.toFixed(4));
    el.setAttribute('aria-valuenow', Math.round(v * 100));
    label.textContent = format(v);
    onChange(v);
  };
  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    return r.width > r.height ? (e.clientX - r.left) / r.width : 1 - (e.clientY - r.top) / r.height;
  };
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    el.classList.add('dragging');
    el.setPointerCapture(e.pointerId);
    set(fromEvent(e));
    e.stopPropagation();
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    set(fromEvent(e));
    if (Math.random() < 0.3) cursor.trail(e.clientX, e.clientY, ['#ffffff', '#cfe6ff', '#ffe7a8']);
  });
  const end = () => {
    dragging = false;
    el.classList.remove('dragging');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(v + step);
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(v - step);
  });
  set(value);
  return { set };
}

makeSlider($('snowSlider'), {
  value: Math.max(0, Math.min(1, settings.snow)),
  format: (v) => Math.round(v * 100) + '%',
  onChange: (v) => {
    snow.setIntensity(v);
    saveSetting('snow', v);
  },
});

const MIN_LIGHTS = 150;
const fmtCount = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n));
const lightsFromV = (v) => Math.round(MIN_LIGHTS + v * v * (tree.maxLights - MIN_LIGHTS));
makeSlider($('lightSlider'), {
  value: Math.sqrt((Math.max(MIN_LIGHTS, Math.min(settings.lights, tree.maxLights)) - MIN_LIGHTS) / (tree.maxLights - MIN_LIGHTS)),
  format: (v) => fmtCount(lightsFromV(v)),
  onChange: (v) => {
    const n = lightsFromV(v);
    tree.setLightCount(n);
    saveSetting('lights', n);
  },
});

const LIGHT_MODES = [
  ['twinkle', 'Đèn: Lấp lánh'],
  ['wave', 'Đèn: Gợn sóng'],
  ['steady', 'Đèn: Sáng đều'],
  ['off', 'Đèn: Tắt (lướt chuột để thắp)'],
];
let lightIdx = Math.max(
  0,
  LIGHT_MODES.findIndex((m) => m[0] === settings.lightMode),
);
function applyLightMode() {
  tree.lightMode = LIGHT_MODES[lightIdx][0];
  $('lightsBtn').dataset.tip = LIGHT_MODES[lightIdx][1];
  saveSetting('lightMode', LIGHT_MODES[lightIdx][0]);
}
applyLightMode();
$('lightsBtn').addEventListener('click', (e) => {
  lightIdx = (lightIdx + 1) % LIGHT_MODES.length;
  applyLightMode();
  toast(LIGHT_MODES[lightIdx][1], 1500);
  audio.sparkle();
  cursor.burst(e.clientX, e.clientY, 24, ['#fff6cf', '#ffd54a', '#ff2a3d', '#3dff7a']);
});

const player = $('player');
const deck = $('deck');
const disc = $('disc');
const songName = $('songName');
$('nextBtn').innerHTML = ICONS.next;

function fitTitle() {
  const box = songName.parentElement;
  const shift = box.clientWidth - songName.offsetWidth;
  box.classList.toggle('scroll', shift < 0);
  box.style.setProperty('--shift', `${shift}px`);
  box.style.setProperty('--dur', `${Math.max(6, -shift / 14)}s`);
}
function syncPlayer() {
  const want = settings.music;
  player.classList.toggle('is-playing', audio.audible);
  deck.setAttribute('aria-pressed', want);
  deck.setAttribute('aria-label', want ? 'Dừng nhạc' : 'Phát nhạc');
  $('playerTag').textContent = audio.audible ? 'Đang phát' : want ? 'Chạm để nghe' : 'Bấm đĩa để phát';
}
audio.onSong = (name, i) => {
  songName.textContent = name;
  saveSetting('song', i);
  fitTitle();
};

let needleTimer;
function setMusic(on) {
  saveSetting('music', on);
  clearTimeout(needleTimer);
  if (on) {
    audio.whenUnlocked(() => {
      if (!settings.music) return;
      player.classList.add('arm-on');
      clearTimeout(needleTimer);
      needleTimer = setTimeout(() => {
        if (!settings.music) return;
        audio.play();
        syncPlayer();
      }, 720);
      syncPlayer();
    });
  } else {
    audio.pause();
    player.classList.remove('arm-on');
  }
  syncPlayer();
}
function toggleMusic() {
  setMusic(!(settings.music && player.classList.contains('arm-on')));
}
deck.addEventListener('click', (e) => {
  toggleMusic();
  cursor.burst(e.clientX, e.clientY, 20, ['#fff6cf', '#ffd54a', '#ffffff']);
});
$('nextBtn').addEventListener('click', (e) => {
  audio.nextSong();
  cursor.burst(e.clientX, e.clientY, 20, ['#fff6cf', '#ffd54a', '#ffffff']);
});

let discAngle = 0;
let discSpeed = 0;
function updateDisc(dt) {
  const target = settings.music && audio.unlocked ? 200 : 0;
  discSpeed += (target - discSpeed) * Math.min(1, dt * (target > discSpeed ? 2.5 : 1.4));
  if (discSpeed < 0.5 && target === 0) discSpeed = 0;
  discAngle = (discAngle + discSpeed * dt) % 360;
  disc.style.transform = `rotate(${discAngle.toFixed(2)}deg)`;
}

audio.setSong(settings.song);
songName.textContent = audio.songName;
fitTitle();
setMusic(settings.music);
addEventListener('resize', fitTitle);

const bubble = $('bubble');
truck.on('full', () => {
  toast('Xe đầy tuyết rồi! Đang chở đi đổ…', 2600);
  audio.honk();
});
truck.on('emptied', (n) => {
  $('trips').innerHTML = `Đã chở <b>${n}</b> chuyến tuyết`;
  $('trips').classList.add('show');
});
truck.on('arrived', () => {
  if (truck.trips > 0 && tool === 'shovel') toast('Xe đã quay lại, tiếp tục xúc nào!', 1800);
});

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2(0, 0);
const parallax = new THREE.Vector2(0, 0);
let pointerIn = false;
let pointerDown = false;
let lastGround = null;
let hoverTreeLocal = null;
let overTruck = false;
let dragSpin = null;
let mouseSpeed = 0;
let lastPX = 0;
let lastPY = 0;
let shovelLoad = 0;
const SHOVEL_CAP = 0.9;
let scoopSfxT = 0;
let fullWarned = false;

function updateRay(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}

function probe() {
  raycaster.setFromCamera(ndc, camera);
  const th = raycaster.intersectObject(tree.hitMesh, false)[0];
  hoverTreeLocal = th ? tree.group.worldToLocal(th.point.clone()) : null;
  const gp = snow.groundPoint(raycaster.ray, new THREE.Vector3());
  lastGround = gp;
  overTruck = !!truck.hit(raycaster);
  return th;
}

const canvas = renderer.domElement;
canvas.addEventListener('pointermove', (e) => {
  pointerIn = true;
  const dx = e.clientX - lastPX;
  const dy = e.clientY - lastPY;
  mouseSpeed = Math.min(30, Math.hypot(dx, dy) * 0.4);
  lastPX = e.clientX;
  lastPY = e.clientY;
  updateRay(e);
  probe();

  if (dragSpin) {
    tree.addSpin(dx * 0.012);
    dragSpin.moved += Math.abs(dx);
  }
  if (pointerDown && tool === 'shovel' && overTruck) tryDump(e);
});
canvas.addEventListener('pointerleave', () => {
  pointerIn = false;
  hoverTreeLocal = null;
});

canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  canvas.setPointerCapture(e.pointerId);
  pointerDown = true;
  lastPX = e.clientX;
  lastPY = e.clientY;
  updateRay(e);
  const th = probe();

  if (overTruck && (tool === 'wand' || (tool === 'shovel' && shovelLoad < 0.01))) {
    truck.gnome.poke();
    cursor.burst(e.clientX, e.clientY, 14, ['#fff6cf', '#ffd54a', '#ffffff']);
    if (tool === 'wand') return;
  }

  if (tool === 'wand') {
    const sm = snowmen.hit(raycaster);
    const gf = !sm && !th ? gifts.hit(raycaster) : null;
    cursor.play('zap');
    if (th) {
      dragSpin = { moved: 0 };
      tree.ripple(tree.group.worldToLocal(th.point.clone()));
      sparkles.emit({
        position: th.point,
        count: 70,
        speed: 4,
        colors: ['#ffe7a8', '#ffffff', '#ffd54a', '#ff6b7d', '#7dffb0'],
        size: 0.28,
        life: 1.2,
        gravity: -1.2,
        intensity: 2.4,
      });
      audio.sparkle();
    } else if (sm) {
      snowmen.hop(sm.snowman);
    } else if (gf) {
      gifts.jiggle(gf);
      sparkles.emit({
        position: gf.g.position.clone().add(new THREE.Vector3(0, 0.6, 0)),
        count: 40,
        speed: 3,
        colors: ['#ffe7a8', '#ffffff', '#ff6b7d'],
        size: 0.24,
        life: 1,
        intensity: 2,
      });
    } else {
      const p = raycaster.ray.at(14 + Math.random() * 4, new THREE.Vector3());
      if (p.y < 0.5) p.y = 0.5;
      firework(p);
    }
    cursor.burst(e.clientX, e.clientY, 18, ['#fff6cf', '#ffd54a', '#ffffff']);
  } else if (tool === 'shovel') {
    if (overTruck) tryDump(e);
  } else if (tool === 'snowman') {
    if (lastGround && snow.inBounds(lastGround.x, lastGround.z)) {
      snowmen.build(lastGround, camera);
      cursor.burst(e.clientX, e.clientY, 36, ['#ffffff', '#cfe6ff', '#ff8a2a']);
      cursor.ringPulse();
    }
  } else if (tool === 'gift') {
    if (lastGround && snow.inBounds(lastGround.x, lastGround.z)) {
      gifts.drop(lastGround);
      audio.sparkle();
      cursor.burst(e.clientX, e.clientY, 36, ['#ffd54a', '#d8344a', '#3fb27f', '#ffffff']);
      cursor.ringPulse();
    }
  }
});
const endPointer = () => {
  pointerDown = false;
  dragSpin = null;
  cursor.setScooping(false);
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

function firework(p) {
  const palettes = [
    ['#ffd54a', '#fff6cf', '#ffffff'],
    ['#ff2a3d', '#ff9aa6', '#ffffff'],
    ['#3dff7a', '#b8ffd0', '#ffffff'],
    ['#9fd0ff', '#ffffff', '#e8f4ff'],
  ];
  const pal = palettes[(Math.random() * palettes.length) | 0];
  sparkles.emit({ position: p, count: 140, speed: 6, colors: pal, size: 0.3, life: 1.6, gravity: -2.2, drag: 1.8, intensity: 2.6 });
  sparkles.emit({ position: p, count: 30, speed: 1.2, colors: ['#ffffff'], size: 0.45, life: 0.6, gravity: 0, intensity: 3 });
  audio.sparkle();
}

function tryDump(e) {
  if (shovelLoad < 0.01) return;
  if (!truck.ready) {
    toast(truck.state === 'arriving' ? 'Đợi xe đỗ lại đã nhé…' : 'Xe đang đi đổ tuyết, chờ chút nhé!', 1600);
    return;
  }
  const hit = truck.hit(raycaster);
  const from = hit ? hit.point.clone().add(new THREE.Vector3(0, 1.4, 0)) : truck.bedWorld().add(new THREE.Vector3(0, 1.5, 0));
  launchChunks(from, shovelLoad);
  truck.gnome.react('dump', 0.4);
  shovelLoad = 0;
  fullWarned = false;
  cursor.setLoad(0);
  cursor.play('dump');
  cursor.burst(e.clientX, e.clientY, 26, ['#ffffff', '#cfe6ff', '#9fd0ff']);
  audio.dump();
}

const dockEl = $('dock');
function layout() {
  const w = innerWidth;
  const h = innerHeight;
  const aspect = w / h;
  const small = isSmallScreen();
  const shortScreen = h <= 560;

  const q = quality.current;
  const pr0 = Math.min(devicePixelRatio || 1, small ? 1.5 : 2, q.pixelRatio);
  renderer.setPixelRatio(pr0);
  composer.setPixelRatio(pr0);
  snow.quality = q.snow * (small ? 0.7 : 1);

  camera.aspect = aspect;
  const dist = Math.max(19, 11.5 / aspect + 3) + (shortScreen ? 2 : 0);
  camBase.set(0, 5.2 + (dist - 19) * 0.12, dist);

  const dr = dockEl.getBoundingClientRect();
  if (shortScreen) {
    camera.setViewOffset(w, h, 0, Math.round(dr.height * 0.45), w, h);
  } else if (w < 1000) {
    camera.setViewOffset(w, h, Math.round((w - dr.left) * 0.5), 0, w, h);
  } else {
    camera.clearViewOffset();
  }
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  const pr = renderer.getPixelRatio();
  const scale = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  snow.setScale(scale);
  sparkles.setScale(scale);
  puffs.setScale(scale);
  tree.setScale(scale);

  camera.position.copy(camBase);
  camera.lookAt(camLook);
  camera.updateMatrixWorld();
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(aspect < 0.8 ? -0.2 : -0.6, shortScreen ? -0.45 : aspect < 0.8 ? -0.84 : -0.8), camera);
  truck.group.scale.setScalar(aspect < 0.8 ? 0.58 : 0.8);
  const t = -rc.ray.origin.y / rc.ray.direction.y;
  const p = rc.ray.at(t, new THREE.Vector3());
  p.z = Math.min(p.z, camBase.z - 8);
  p.x = Math.max(p.x, -16);
  const clear = 6.2;
  if (Math.hypot(p.x, p.z) < clear) p.x = -Math.sqrt(Math.max(0, clear * clear - p.z * p.z));
  p.y = 0;
  truck.setParking(p);
}
layout();
addEventListener('resize', layout);
setTimeout(layout, 1700);

const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();
let hoverEmitT = 0;

function loop() {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  quality.sample(rawDt);
  const t = clock.elapsedTime;

  if (pointerIn) parallax.lerp(ndc, Math.min(1, dt * 2));
  else parallax.multiplyScalar(1 - Math.min(1, dt));
  camera.position.set(camBase.x + parallax.x * 1.4, camBase.y + parallax.y * 0.7, camBase.z);
  camera.lookAt(camLook);

  mouseSpeed *= Math.pow(0.02, dt);
  if (pointerIn && hoverTreeLocal) {
    raycaster.setFromCamera(ndc, camera);
    const th = raycaster.intersectObject(tree.hitMesh, false)[0];
    hoverTreeLocal = th ? tree.group.worldToLocal(th.point.clone()) : null;
    hoverEmitT += dt * (2 + mouseSpeed * 2);
    if (th && hoverEmitT > 1) {
      hoverEmitT = 0;
      sparkles.emit({
        position: th.point,
        count: 3,
        speed: 0.8,
        colors: ['#ffe7a8', '#ffffff', '#ffd54a'],
        size: 0.18,
        life: 0.9,
        gravity: 0.3,
        intensity: 2.2,
      });
    }
  }
  tree.setHover(hoverTreeLocal, mouseSpeed);
  tree.update(dt, t);

  if (tool === 'shovel' && pointerDown && !overTruck && lastGround) {
    raycaster.setFromCamera(ndc, camera);
    const gp = snow.groundPoint(raycaster.ray, tmpV);
    if (gp && snow.inBounds(gp.x, gp.z)) {
      const room = SHOVEL_CAP - shovelLoad;
      if (room > 0.001) {
        const sm = snowmen.near(gp.x, gp.z, 0.7);
        const got = sm ? snowmen.scoop(sm, Math.min(room, 2 * dt)) : snow.dig(gp.x, gp.z, 0.95, 4.2 * dt, room);
        if (sm?.dying && truck.group.visible) truck.gnome.react('snowman', 0.8);
        shovelLoad += got;
        cursor.setLoad(shovelLoad / SHOVEL_CAP);
        cursor.setScooping(got > 0.0005);
        if (got > 0.0005) {
          puffs.emit({
            position: gp.clone().add(new THREE.Vector3(0, 0.1, 0)),
            count: 2,
            speed: 1.6,
            dir: new THREE.Vector3(0, 1.6, 0),
            colors: ['#ffffff', '#e6efff'],
            size: 0.22,
            life: 0.7,
            gravity: -6,
            drag: 0.6,
          });
          scoopSfxT -= dt;
          if (scoopSfxT <= 0) {
            audio.scoop();
            scoopSfxT = 0.22;
          }
        }
      } else {
        cursor.setScooping(false);
        if (!fullWarned) {
          fullWarned = true;
          toast('Xẻng đầy rồi! Bấm vào xe để đổ tuyết', 2000);
        }
      }
    }
  }
  truck.setHighlight(tool === 'shovel' && shovelLoad > 0.01);

  snow.update(dt, t);
  sky.update(t);
  truck.update(dt, t, { lookAt: pointerIn && lastGround ? lastGround : null });
  updateChunks(dt);
  snowmen.update(dt, t);
  gifts.update(dt, t);
  sparkles.update(dt);
  puffs.update(dt);

  composer.render();
  cursor.update(dt);
  updateDisc(dt);

  const gb = truck.gnome.bubble;
  if (gb && truck.group.visible) {
    if (bubble.dataset.text !== gb.text) {
      bubble.dataset.text = gb.text;
      bubble.textContent = gb.text;
      bubble.classList.remove('pop');
      void bubble.offsetWidth;
      bubble.classList.add('pop');
    }
    const p = truck.gnome.headWorld(tmpV).project(camera);
    const x = (p.x * 0.5 + 0.5) * innerWidth;
    const y = (-p.y * 0.5 + 0.5) * innerHeight;
    const bx = Math.max(8, Math.min(innerWidth - bubble.offsetWidth - 8, x - 18));
    bubble.style.transform = `translate(${bx}px, ${y - bubble.offsetHeight - 10}px)`;
    bubble.style.setProperty('--tail', `${Math.max(10, Math.min(bubble.offsetWidth - 20, x - bx - 6))}px`);
    bubble.classList.add('show');
  } else if (bubble.classList.contains('show')) {
    bubble.classList.remove('show');
    bubble.dataset.text = '';
  }

  requestAnimationFrame(loop);
}
loop();

if (import.meta.env.DEV) window.__xmas = { sky, snow, truck, tree, snowmen, gifts, audio, bloom, sparkles, puffs, quality, renderer, composer };
