import * as THREE from 'three';

import { createStage } from './core/stage.js';
import { createLayout, isSmallScreen } from './core/layout.js';
import { QualityManager, guessLevel } from './core/quality.js';
import { settings, saveSetting } from './core/settings.js';
import { AudioEngine } from './audio/audio.js';
import { Particles3D } from './fx/particles.js';
import { MagicCursor } from './fx/cursor.js';
import { ICE_SPARKLE, SNOW_PUFF } from './fx/palette.js';
import { Sky, HORIZON } from './world/sky.js';
import { SnowSystem } from './world/snow.js';
import { ChristmasTree } from './world/tree/tree.js';
import { Truck } from './world/truck/truck.js';
import { SnowmanManager, GiftManager } from './world/props.js';
import { SnowChunks } from './world/chunks.js';
import { createInteraction } from './input/interaction.js';
import { $ } from './ui/dom.js';
import { ICONS } from './ui/icons.js';
import { createHints } from './ui/hints.js';
import { setupControls } from './ui/controls.js';
import { createPlayer } from './ui/player.js';
import { createBubble } from './ui/bubble.js';

const GIFT_SPOTS = [
  [1.6, 1.2],
  [-1.4, 1.5],
  [0.3, 2.1],
  [-2.1, -0.6],
  [2.2, -0.9],
  [0.9, -2.0],
];

const stage = createStage($('app'), HORIZON);
const { renderer, scene, camera, composer, bloom } = stage;
const camBase = new THREE.Vector3(0, 5.2, 19);
const camLook = new THREE.Vector3(0, 4.3, 0);

const quality = new QualityManager(settings.quality >= 0 ? settings.quality : guessLevel(renderer), (_, level) => {
  saveSetting('quality', level);
  applyShadows();
  layout();
});
function applyShadows() {
  stage.setShadowSize(Math.min(quality.current.shadow, isSmallScreen() ? 1024 : 2048));
}
applyShadows();

const audio = new AudioEngine();
const sparkles = new Particles3D(scene, { max: 4000, additive: true });
const puffs = new Particles3D(scene, { max: 2500, additive: false });
const cursor = new MagicCursor();

const sky = new Sky(scene);
const tree = new ChristmasTree();
scene.add(tree.group);
const snow = new SnowSystem(scene);
tree.groundAt = (x, z) => snow.getHeight(x, z);
tree.onLand = (p, strength) => {
  sparkles.emit({ position: p, count: Math.round(40 * strength), speed: 3 * strength, colors: ICE_SPARKLE, size: 0.22, life: 0.9 });
  puffs.emit({ position: p, count: Math.round(10 * strength), speed: 1.4, colors: SNOW_PUFF, size: 0.3, life: 0.7, gravity: -3 });
  if (audio.ctx?.state === 'running') audio.sparkle();
};
const truck = new Truck(scene, snow, { puffs, sparkles, audio });
const snowmen = new SnowmanManager(scene, snow, sparkles, audio);
const gifts = new GiftManager(scene, snow, sparkles, audio);
GIFT_SPOTS.forEach(([x, z]) => gifts.place(x, z));
const chunks = new SnowChunks(scene, truck, puffs);

document.querySelectorAll('.tool').forEach((b) => (b.innerHTML = ICONS[b.dataset.tool]));
$('snowIco').innerHTML = ICONS.snowflake;
$('lightIco').innerHTML = ICONS.tree;
$('lightsBtn').innerHTML = ICONS.sparkles;
$('hintBtn').innerHTML = ICONS.help;

const hints = createHints(cursor);
setupControls({ snow, tree, audio, cursor });
const player = createPlayer({ audio, cursor });
const updateBubble = createBubble();
const input = createInteraction({
  canvas: renderer.domElement,
  camera,
  world: { tree, snow, truck, snowmen, gifts, chunks },
  fx: { sparkles, puffs, audio, cursor },
  ui: { hints, player },
});

const layout = createLayout({
  stage,
  quality,
  camBase,
  camLook,
  dock: $('dock'),
  snow,
  truck,
  scalables: [snow, sparkles, puffs, tree],
});
layout();
addEventListener('resize', layout);
setTimeout(layout, 1700);

const clock = new THREE.Clock();
const parallax = new THREE.Vector2(0, 0);

function loop() {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  quality.sample(rawDt);
  const t = clock.elapsedTime;

  if (input.pointerIn) parallax.lerp(input.ndc, Math.min(1, dt * 2));
  else parallax.multiplyScalar(1 - Math.min(1, dt));
  camera.position.set(camBase.x + parallax.x * 1.4, camBase.y + parallax.y * 0.7, camBase.z);
  camera.lookAt(camLook);

  input.update(dt);
  tree.update(dt, t, Math.min(rawDt, 0.25));
  snow.update(dt, t);
  sky.update(t);
  truck.update(dt, t, { lookAt: input.lookTarget() });
  chunks.update(dt);
  snowmen.update(dt, t);
  gifts.update(dt, t);
  sparkles.update(dt);
  puffs.update(dt);

  composer.render();
  cursor.update(dt);
  player.update(dt);
  updateBubble(truck, camera);

  requestAnimationFrame(loop);
}
loop();

if (import.meta.env.DEV) window.__xmas = { sky, snow, truck, tree, snowmen, gifts, audio, bloom, sparkles, puffs, quality, renderer, composer };
