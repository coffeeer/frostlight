import * as THREE from 'three';
import { $, toast } from '../ui/dom.js';
import { GOLD_BURST } from '../fx/palette.js';

const SHOVEL_CAP = 0.9;
const TOOL_KEYS = { 1: 'wand', 2: 'shovel', 3: 'snowman', 4: 'gift' };
const FIREWORK_PALETTES = [
  ['#ffd54a', '#fff6cf', '#ffffff'],
  ['#ff2a3d', '#ff9aa6', '#ffffff'],
  ['#3dff7a', '#b8ffd0', '#ffffff'],
  ['#9fd0ff', '#ffffff', '#e8f4ff'],
];

const _v = new THREE.Vector3();
const _up = (y) => new THREE.Vector3(0, y, 0);

/**
 * Tools, pointer and keyboard input: hovering and spinning the tree, wand
 * magic, shovelling snow into the truck, building snowmen and dropping gifts.
 */
export function createInteraction({ canvas, camera, world, fx, ui }) {
  const { tree, snow, truck, snowmen, gifts, chunks } = world;
  const { sparkles, puffs, audio, cursor } = fx;
  const { hints, player } = ui;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2(0, 0);
  const state = {
    tool: 'wand',
    pointerIn: false,
    pointerDown: false,
    lastGround: null,
    hoverTreeLocal: null,
    overTruck: false,
    dragSpin: null,
    mouseSpeed: 0,
    lastPX: 0,
    lastPY: 0,
    shovelLoad: 0,
    scoopSfxT: 0,
    fullWarned: false,
    hoverEmitT: 0,
  };

  function setTool(t) {
    if (t === state.tool) return;
    state.tool = t;
    document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === t));
    cursor.setTool(t);
    audio.chime();
    hints.show(t);
    truck.wantHidden = t !== 'shovel';
    if (t === 'shovel') {
      truck.show();
      $('trips').classList.add('show');
    } else {
      truck.hide();
      $('trips').classList.toggle('show', truck.trips > 0);
    }
    if (state.lastGround)
      sparkles.emit({
        position: state.lastGround.clone().add(_up(0.3)),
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
    if (TOOL_KEYS[e.key]) setTool(TOOL_KEYS[e.key]);
    if (e.key === 'm' || e.key === 'M') player.toggleMusic();
    if (e.key === 'h' || e.key === 'H') hints.toggle();
  });

  truck.on('full', () => {
    toast('Xe đầy tuyết rồi! Đang chở đi đổ…', 2600);
    audio.honk();
  });
  truck.on('emptied', (n) => {
    $('trips').innerHTML = `Đã chở <b>${n}</b> chuyến tuyết`;
    $('trips').classList.add('show');
  });
  truck.on('arrived', () => {
    if (truck.trips > 0 && state.tool === 'shovel') toast('Xe đã quay lại, tiếp tục xúc nào!', 1800);
  });

  function updateRay(e) {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function probe() {
    raycaster.setFromCamera(ndc, camera);
    const th = raycaster.intersectObject(tree.hitMesh, false)[0];
    state.hoverTreeLocal = th ? tree.group.worldToLocal(th.point.clone()) : null;
    state.lastGround = snow.groundPoint(raycaster.ray, new THREE.Vector3());
    state.overTruck = !!truck.hit(raycaster);
    return th;
  }

  function firework(p) {
    const pal = FIREWORK_PALETTES[(Math.random() * FIREWORK_PALETTES.length) | 0];
    sparkles.emit({ position: p, count: 140, speed: 6, colors: pal, size: 0.3, life: 1.6, gravity: -2.2, drag: 1.8, intensity: 2.6 });
    sparkles.emit({ position: p, count: 30, speed: 1.2, colors: ['#ffffff'], size: 0.45, life: 0.6, gravity: 0, intensity: 3 });
    audio.sparkle();
  }

  function tryDump(e) {
    if (state.shovelLoad < 0.01) return;
    if (!truck.ready) {
      toast(truck.state === 'arriving' ? 'Đợi xe đỗ lại đã nhé…' : 'Xe đang đi đổ tuyết, chờ chút nhé!', 1600);
      return;
    }
    const hit = truck.hit(raycaster);
    const from = hit ? hit.point.clone().add(_up(1.4)) : truck.bedWorld().add(_up(1.5));
    chunks.launch(from, state.shovelLoad);
    truck.gnome.react('dump', 0.4);
    state.shovelLoad = 0;
    state.fullWarned = false;
    cursor.setLoad(0);
    cursor.play('dump');
    cursor.burst(e.clientX, e.clientY, 26, ['#ffffff', '#cfe6ff', '#9fd0ff']);
    audio.dump();
  }

  function wandDown(e, th) {
    const sm = snowmen.hit(raycaster);
    const gf = !sm && !th ? gifts.hit(raycaster) : null;
    cursor.play('zap');
    if (th) {
      state.dragSpin = { moved: 0 };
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
        position: gf.g.position.clone().add(_up(0.6)),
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
    cursor.burst(e.clientX, e.clientY, 18, GOLD_BURST);
  }

  function groundTarget() {
    return state.lastGround && snow.inBounds(state.lastGround.x, state.lastGround.z) ? state.lastGround : null;
  }

  canvas.addEventListener('pointermove', (e) => {
    state.pointerIn = true;
    const dx = e.clientX - state.lastPX;
    const dy = e.clientY - state.lastPY;
    state.mouseSpeed = Math.min(30, Math.hypot(dx, dy) * 0.4);
    state.lastPX = e.clientX;
    state.lastPY = e.clientY;
    updateRay(e);
    probe();

    if (state.dragSpin) {
      tree.addSpin(dx * 0.012);
      state.dragSpin.moved += Math.abs(dx);
    }
    if (state.pointerDown && state.tool === 'shovel' && state.overTruck) tryDump(e);
  });
  canvas.addEventListener('pointerleave', () => {
    state.pointerIn = false;
    state.hoverTreeLocal = null;
  });

  canvas.addEventListener('pointerdown', (e) => {
    audio.ensure();
    canvas.setPointerCapture(e.pointerId);
    state.pointerDown = true;
    state.lastPX = e.clientX;
    state.lastPY = e.clientY;
    updateRay(e);
    const th = probe();
    const { tool } = state;

    if (state.overTruck && (tool === 'wand' || (tool === 'shovel' && state.shovelLoad < 0.01))) {
      truck.gnome.poke();
      cursor.burst(e.clientX, e.clientY, 14, GOLD_BURST);
      if (tool === 'wand') return;
    }

    if (tool === 'wand') {
      wandDown(e, th);
    } else if (tool === 'shovel') {
      if (state.overTruck) tryDump(e);
    } else if (tool === 'snowman') {
      const g = groundTarget();
      if (g) {
        snowmen.build(g, camera);
        cursor.burst(e.clientX, e.clientY, 36, ['#ffffff', '#cfe6ff', '#ff8a2a']);
        cursor.ringPulse();
      }
    } else if (tool === 'gift') {
      const g = groundTarget();
      if (g) {
        gifts.drop(g);
        audio.sparkle();
        cursor.burst(e.clientX, e.clientY, 36, ['#ffd54a', '#d8344a', '#3fb27f', '#ffffff']);
        cursor.ringPulse();
      }
    }
  });
  const endPointer = () => {
    state.pointerDown = false;
    state.dragSpin = null;
    cursor.setScooping(false);
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  function updateHover(dt) {
    state.mouseSpeed *= Math.pow(0.02, dt);
    if (state.pointerIn && state.hoverTreeLocal) {
      raycaster.setFromCamera(ndc, camera);
      const th = raycaster.intersectObject(tree.hitMesh, false)[0];
      state.hoverTreeLocal = th ? tree.group.worldToLocal(th.point.clone()) : null;
      state.hoverEmitT += dt * (2 + state.mouseSpeed * 2);
      if (th && state.hoverEmitT > 1) {
        state.hoverEmitT = 0;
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
    tree.setHover(state.hoverTreeLocal, state.mouseSpeed);
  }

  function updateShovel(dt) {
    if (state.tool === 'shovel' && state.pointerDown && !state.overTruck && state.lastGround) {
      raycaster.setFromCamera(ndc, camera);
      const gp = snow.groundPoint(raycaster.ray, _v);
      if (gp && snow.inBounds(gp.x, gp.z)) {
        const room = SHOVEL_CAP - state.shovelLoad;
        if (room > 0.001) {
          const sm = snowmen.near(gp.x, gp.z, 0.7);
          const got = sm ? snowmen.scoop(sm, Math.min(room, 2 * dt)) : snow.dig(gp.x, gp.z, 0.95, 4.2 * dt, room);
          if (sm?.dying && truck.group.visible) truck.gnome.react('snowman', 0.8);
          state.shovelLoad += got;
          cursor.setLoad(state.shovelLoad / SHOVEL_CAP);
          cursor.setScooping(got > 0.0005);
          if (got > 0.0005) {
            puffs.emit({
              position: gp.clone().add(_up(0.1)),
              count: 2,
              speed: 1.6,
              dir: _up(1.6),
              colors: ['#ffffff', '#e6efff'],
              size: 0.22,
              life: 0.7,
              gravity: -6,
              drag: 0.6,
            });
            state.scoopSfxT -= dt;
            if (state.scoopSfxT <= 0) {
              audio.scoop();
              state.scoopSfxT = 0.22;
            }
          }
        } else {
          cursor.setScooping(false);
          if (!state.fullWarned) {
            state.fullWarned = true;
            toast('Xẻng đầy rồi! Bấm vào xe để đổ tuyết', 2000);
          }
        }
      }
    }
    truck.setHighlight(state.tool === 'shovel' && state.shovelLoad > 0.01);
  }

  return {
    ndc,
    get pointerIn() {
      return state.pointerIn;
    },
    /** Where the gnome should look: the ground under the pointer, if any. */
    lookTarget() {
      return state.pointerIn && state.lastGround ? state.lastGround : null;
    },
    update(dt) {
      updateHover(dt);
      updateShovel(dt);
    },
  };
}
