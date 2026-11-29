import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const elastic = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1);

function lumpySphere(r, seg = 28) {
  const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + Math.sin(v.x * 9.1 + v.y * 4.3) * 0.018 + Math.sin(v.z * 11.7 - v.y * 6.1) * 0.018;
    v.multiplyScalar(n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const SNOW_MATS = [0xf3f7ff, 0xeaf2ff, 0xfff8f0, 0xe6eefb].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, emissive: 0x141b28 }));
const COAL = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6 });
const CARROT = new THREE.MeshStandardMaterial({ color: 0xff7a1f, roughness: 0.6, emissive: 0x3a1400 });
const RED_NOSE = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.2, 0.2), toneMapped: false });
const WOOD = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.95 });
const HAT = new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.5, metalness: 0.2 });
const METAL = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.35, metalness: 0.9 });
const STRAW = new THREE.MeshStandardMaterial({ color: 0xc9a259, roughness: 0.9 });
const BLUSH = new THREE.MeshStandardMaterial({ color: 0xff8aa0, roughness: 0.8, transparent: true, opacity: 0.75 });
const FUR = new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 1, emissive: 0x1c1c1c });
const CLOTH_COLORS = [0xd8344a, 0x2e8b57, 0x3f6fd8, 0xe8a33a, 0x8e44ad, 0x16a3a3, 0xf06292];
const cloth = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xffffff) });

function stripedCloth(a, b) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect(i * 16, 0, 16, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xffffff) });
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class SnowmanManager {
  constructor(scene, snow, sparkles, sfx) {
    this.scene = scene;
    this.snow = snow;
    this.sparkles = sparkles;
    this.sfx = sfx;
    this.list = [];
    this.max = 12;
  }

  build(point, camera) {
    const p = point.clone();
    const rr = Math.hypot(p.x, p.z);
    if (rr < 3.9) {
      const k = 3.9 / Math.max(rr, 0.01);
      p.x *= k;
      p.z *= k;
    }
    for (let k = 0; k < 6; k++) {
      const near = this.list.find((s) => !s.dying && Math.hypot(s.g.position.x - p.x, s.g.position.z - p.z) < 1.4 * Math.max(1, s.sc));
      if (!near) break;
      const ang = Math.atan2(p.z - near.g.position.z, p.x - near.g.position.x) + (Math.random() - 0.5);
      p.x = near.g.position.x + Math.cos(ang) * 1.6 * Math.max(1, near.sc);
      p.z = near.g.position.z + Math.sin(ang) * 1.6 * Math.max(1, near.sc);
    }
    const took = this.snow.dig(p.x, p.z, 1.5, 0.35);

    const g = new THREE.Group();
    g.position.set(p.x, this.snow.getHeight(p.x, p.z) - 0.08, p.z);
    g.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z) + rand(-0.35, 0.35);
    const sc = Math.random() < 0.2 ? rand(0.5, 0.7) : Math.random() < 0.2 ? rand(1.25, 1.5) : rand(0.8, 1.15);
    g.scale.setScalar(sc);
    this.scene.add(g);

    const parts = [];
    let delay = 0;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const add = (mesh, pos, step = 0.06, parent = g) => {
      mesh.position.copy(pos);
      mesh.castShadow = true;
      mesh.userData.target = mesh.scale.clone();
      mesh.scale.setScalar(0.0001);
      parent.add(mesh);
      parts.push({ mesh, delay });
      delay += step;
      return mesh;
    };

    const snowMat = pick(SNOW_MATS);
    const balls = Math.random() < 0.25 ? 2 : 3;
    const chubby = rand(0.85, 1.2);
    const rB = rand(0.52, 0.68) * chubby;
    const radii = balls === 3 ? [rB, rB * rand(0.62, 0.8), 0] : [rB, 0];
    radii[balls - 1] = radii[balls - 2] * rand(0.58, 0.76);
    const ys = [];
    let y = rB * 0.88;
    radii.forEach((r, i) => {
      if (i > 0) y += radii[i - 1] * 0.8 + r * 0.82;
      ys.push(y);
      const m = add(new THREE.Mesh(lumpySphere(r), snowMat), V(rand(-0.02, 0.02), y, rand(-0.02, 0.02)), 0.32);
      m.userData.snowBall = true;
    });
    const hr = radii[balls - 1];
    const hy = ys[balls - 1];
    const bodyR = radii[balls - 2];
    const bodyY = ys[balls - 2];
    const head = V(0, hy, 0);
    const onHead = (dx, dy) => V(dx, dy, 1).normalize().multiplyScalar(hr).add(head);
    const onBody = (dx, dy, r = bodyR, cy = bodyY) =>
      V(dx, dy, 1)
        .normalize()
        .multiplyScalar(r)
        .add(V(0, cy, 0));

    const eyeStyle = pick(['coal', 'coal', 'big', 'glasses', 'sleepy']);
    const er = hr * (eyeStyle === 'big' ? 0.17 : 0.12);
    const eyeG = new THREE.SphereGeometry(er, 12, 10);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(eyeG, COAL);
      if (eyeStyle === 'sleepy') e.scale.set(1.3, 0.35, 0.6);
      add(e, onHead(sx * 0.36, 0.28), 0.05);
      if (eyeStyle === 'big') {
        const shine = new THREE.Mesh(new THREE.SphereGeometry(er * 0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        add(
          shine,
          onHead(sx * 0.36 + 0.05, 0.34)
            .multiplyScalar(1)
            .add(V(0, 0, 0.02)),
          0.02,
        );
      }
      if (eyeStyle === 'glasses') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.2, hr * 0.03, 8, 24), pick([HAT, METAL]));
        add(ring, onHead(sx * 0.36, 0.28).add(V(0, 0, hr * 0.06)), 0.04);
      }
    }
    if (eyeStyle === 'glasses') {
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.02, hr * 0.02, hr * 0.28, 6), HAT);
      bridge.rotation.z = Math.PI / 2;
      add(bridge, onHead(0, 0.3).add(V(0, 0, hr * 0.08)), 0.04);
    }

    const noseStyle = Math.random() < 0.2 ? 'red' : Math.random() < 0.3 ? 'short' : 'carrot';
    if (noseStyle === 'red') {
      add(new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 16, 12), RED_NOSE), onHead(0, 0.08), 0.08);
    } else {
      const len = hr * (noseStyle === 'short' ? rand(0.5, 0.75) : rand(0.9, 1.6));
      const nose = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.16, len, 14), CARROT);
      nose.rotation.x = Math.PI / 2 + rand(-0.15, 0.25);
      nose.rotation.z = rand(-0.2, 0.2);
      add(nose, onHead(0, 0.08).add(V(0, 0, len * 0.45)), 0.08);
    }

    const mouth = pick(['smile', 'smile', 'grin', 'o']);
    if (mouth === 'o') {
      add(new THREE.Mesh(new THREE.TorusGeometry(hr * 0.08, hr * 0.03, 8, 18), COAL), onHead(0, -0.32), 0.05);
    } else {
      const n = mouth === 'grin' ? 7 : 5;
      const w = mouth === 'grin' ? 0.9 : 0.6;
      const dot = new THREE.SphereGeometry(hr * 0.055, 8, 6);
      for (let i = 0; i < n; i++) {
        const a = -w / 2 + (i * w) / (n - 1);
        add(new THREE.Mesh(dot, COAL), onHead(Math.sin(a) * 0.55, -0.2 - Math.cos(a) * 0.18), 0.025);
      }
    }
    if (Math.random() < 0.5) {
      const bl = new THREE.SphereGeometry(hr * 0.13, 12, 8);
      for (const sx of [-1, 1]) {
        const c = new THREE.Mesh(bl, BLUSH);
        c.scale.set(1, 0.6, 0.3);
        add(c, onHead(sx * 0.62, -0.05), 0.02);
      }
    }

    const btn = pick(['coal', 'coal', 'candy', 'none']);
    if (btn !== 'none') {
      const candy = [0xd8344a, 0x2e8b57, 0xffc23a].map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, emissive: c, emissiveIntensity: 0.25 }),
      );
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(bodyR * 0.09, 10, 8), btn === 'candy' ? candy[i] : COAL);
        add(m, onBody(0, 0.45 - i * 0.38), 0.06);
      }
    }

    const neckY = hy - hr * 0.78;
    const neck = pick(['scarf', 'scarf', 'striped', 'bow', 'none']);
    const c1 = pick(CLOTH_COLORS);
    let c2 = pick(CLOTH_COLORS);
    if (c2 === c1) c2 = 0xffffff;
    const clothMat = neck === 'striped' ? stripedCloth(hex(c1), hex(c2)) : cloth(c1);
    if (neck === 'scarf' || neck === 'striped') {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.95, hr * 0.24, 12, 32), clothMat);
      scarf.rotation.x = Math.PI / 2;
      add(scarf, V(0, neckY, 0), 0.1);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.42, hr * 1.4, hr * 0.14), clothMat);
      tail.rotation.z = rand(0.15, 0.4);
      add(tail, V(hr * 0.5, neckY - hr * 0.7, hr * 0.85), 0.08);
    } else if (neck === 'bow') {
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.2, hr * 0.42, 12), clothMat);
        wing.rotation.z = (sx * Math.PI) / 2;
        add(wing, V(sx * hr * 0.2, neckY, bodyR * 0.2 + hr * 0.85), 0.05);
      }
      add(new THREE.Mesh(new THREE.SphereGeometry(hr * 0.1, 10, 8), clothMat), V(0, neckY, bodyR * 0.2 + hr * 0.9), 0.05);
    }

    const armStyle = pick(['sticks', 'wave', 'wave', 'mittens', 'up']);
    const mitten = cloth(pick(CLOTH_COLORS));
    let waveArm = null;
    const armLen = bodyR * rand(1.3, 1.8);
    const armG = new THREE.CylinderGeometry(0.022, 0.032, armLen, 6);
    armG.translate(0, armLen / 2, 0);
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * bodyR * 0.88, bodyY + bodyR * 0.25, 0);
      const raised = armStyle === 'up' || (armStyle === 'wave' && sx === 1);
      pivot.rotation.z = -sx * (raised ? rand(0.3, 0.6) : rand(0.9, 1.35));
      pivot.rotation.y = rand(-0.3, 0.3);
      const arm = new THREE.Mesh(armG, WOOD);
      pivot.add(arm);
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, armLen * 0.3, 5), WOOD);
      twig.position.set(0, armLen * 0.72, 0);
      twig.rotation.z = sx * 0.7;
      twig.position.x = sx * 0.05;
      pivot.add(twig);
      if (armStyle === 'mittens' || (armStyle === 'wave' && Math.random() < 0.5)) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), mitten);
        m.scale.set(1, 1.2, 0.8);
        m.position.y = armLen;
        pivot.add(m);
      }
      pivot.userData.target = pivot.scale.clone();
      pivot.scale.setScalar(0.0001);
      g.add(pivot);
      parts.push({ mesh: pivot, delay });
      delay += 0.08;
      if (armStyle === 'wave' && sx === 1) waveArm = pivot;
    }

    const hatStyle = pick(['top', 'beanie', 'santa', 'earmuffs', 'bucket', 'straw']);
    const top = hy + hr * 0.8;
    const hatColor = cloth(pick(CLOTH_COLORS));
    const hatG = new THREE.Group();
    hatG.position.set(0, top, 0);
    hatG.rotation.z = rand(-0.18, 0.18);
    hatG.rotation.x = rand(-0.12, 0.05);
    if (hatStyle === 'top') {
      const h = hr * rand(1.0, 1.5);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(hr * 1.05, hr * 1.05, hr * 0.08, 28), HAT);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.66, hr * 0.7, h, 28), HAT);
      crown.position.y = h / 2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.71, hr * 0.71, hr * 0.2, 28), hatColor);
      band.position.y = hr * 0.14;
      hatG.add(brim, crown, band);
    } else if (hatStyle === 'beanie') {
      const knit = Math.random() < 0.5 ? stripedCloth(hex(c1), '#ffffff') : hatColor;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.86, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), knit);
      dome.position.y = -hr * 0.2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.84, hr * 0.13, 12, 32), knit);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -hr * 0.18;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.24, 16, 12), FUR);
      pom.position.y = hr * 0.72;
      hatG.add(dome, rim, pom);
    } else if (hatStyle === 'santa') {
      const red = cloth(0xd21f35);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.8, hr * 1.7, 28), red);
      cone.position.y = hr * 0.7;
      cone.rotation.z = -0.35;
      cone.position.x = hr * 0.18;
      const brim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.78, hr * 0.17, 12, 32), FUR);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = -hr * 0.05;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 16, 12), FUR);
      pom.position.set(hr * 0.75, hr * 1.35, 0);
      hatG.add(cone, brim, pom);
    } else if (hatStyle === 'earmuffs') {
      hatG.position.y = hy;
      const band = new THREE.Mesh(new THREE.TorusGeometry(hr * 1.02, hr * 0.06, 8, 32, Math.PI), hatColor);
      for (const sx of [-1, 1]) {
        const muff = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.32, 16, 12), FUR);
        muff.scale.set(0.6, 1, 1);
        muff.position.set(sx * hr * 1.0, 0, 0);
        hatG.add(muff);
      }
      hatG.add(band);
    } else if (hatStyle === 'bucket') {
      const pail = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.62, hr * 0.85, hr * 0.9, 28), METAL);
      pail.position.y = hr * 0.3;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.85, hr * 0.05, 8, 28), METAL);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -hr * 0.14;
      hatG.add(pail, rim);
    } else {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(hr * 1.4, hr * 1.4, hr * 0.06, 32), STRAW);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), STRAW);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.71, hr * 0.71, hr * 0.16, 28), hatColor);
      band.position.y = hr * 0.08;
      hatG.add(brim, crown, band);
    }
    hatG.traverse((o) => o.isMesh && (o.castShadow = true));
    hatG.userData.target = hatG.scale.clone();
    hatG.scale.setScalar(0.0001);
    g.add(hatG);
    parts.push({ mesh: hatG, delay: delay + 0.1 });
    delay += 0.2;

    if (Math.random() < 0.2) {
      const broom = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), WOOD);
      stick.position.y = 0.75;
      const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 14), STRAW);
      bristles.position.y = 0.05;
      broom.add(stick, bristles);
      broom.rotation.z = 0.25;
      add(broom, V(-bodyR * 1.25, 0, bodyR * 0.3), 0.1);
    }

    const sm = {
      g,
      parts,
      t: 0,
      hop: 0,
      spin: 0,
      base: g.position.y,
      sc,
      dying: false,
      took,
      waveArm,
      wavePhase: Math.random() * 6,
      vol: 0.32 * sc * sc * sc * (balls === 3 ? 1 : 0.75) * chubby,
      scooped: 0,
      shake: 0,
    };
    this.list.push(sm);
    if (this.list.filter((s) => !s.dying).length > this.max) {
      const old = this.list.find((s) => !s.dying);
      old.dying = true;
      old.dieT = 0;
    }
    this.sparkles.emit({
      position: g.position.clone().add(V(0, 0.4, 0)),
      count: 60,
      speed: 3.5,
      colors: ['#ffffff', '#cfe6ff', '#ffe7a8'],
      size: 0.25,
      life: 1.2,
      gravity: -1.5,
      intensity: 2,
    });
    return sm;
  }

  hit(raycaster) {
    for (const s of this.list) {
      if (s.dying) continue;
      const h = raycaster.intersectObject(s.g, true);
      if (h.length) return { snowman: s, point: h[0].point };
    }
    return null;
  }

  near(x, z, radius = 0.9) {
    let best = null;
    let bd = Infinity;
    for (const s of this.list) {
      if (s.dying) continue;
      const d = Math.hypot(s.g.position.x - x, s.g.position.z - z) - 0.45 * s.sc;
      if (d < radius && d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  /** shovel scoops snow off a snowman; returns volume taken */
  scoop(s, amount) {
    const left = s.vol - s.scooped;
    const take = Math.min(left, amount);
    s.scooped += take;
    s.shake = 1;
    if (s.vol - s.scooped < 0.01) {
      s.dying = true;
      s.dieT = 0;
      s.crumble = true;
      const p = s.g.position.clone().add(new THREE.Vector3(0, 0.6 * s.sc, 0));
      this.sparkles.emit({ position: p, count: 50, speed: 3, colors: ['#ffffff', '#cfe6ff'], size: 0.3, life: 1, gravity: -4, intensity: 1.4 });
      this.sfx?.thud(0.6);
    }
    return take;
  }

  hop(s) {
    s.hop = 1;
    s.spin = 1;
    this.sfx?.pop(1.4);
    this.sparkles.emit({
      position: s.g.position.clone().add(new THREE.Vector3(0, 2.6 * s.sc, 0)),
      count: 30,
      speed: 2.5,
      colors: ['#ffe7a8', '#ffffff', '#ff8a2a'],
      size: 0.22,
      life: 1,
      intensity: 2,
    });
  }

  update(dt, t) {
    for (const s of this.list) {
      s.t += dt;
      for (const p of s.parts) {
        const k = (s.t - p.delay) / 0.55;
        if (k > 0 && !p.done) {
          if (!p.popped) {
            p.popped = true;
            this.sfx?.pop(0.7 + Math.min(1, p.delay / 2.5) * 0.9);
            if (p.mesh.userData.snowBall) {
              const wp = p.mesh.getWorldPosition(new THREE.Vector3());
              this.sparkles.emit({ position: wp, count: 18, speed: 2, colors: ['#ffffff', '#cfe6ff'], size: 0.2, life: 0.8, intensity: 1.6 });
            }
          }
          const e = elastic(Math.min(1, k));
          p.mesh.scale.copy(p.mesh.userData.target).multiplyScalar(Math.max(0.0001, e));
          if (k >= 1) p.done = true;
        }
      }
      const gh = this.snow.getHeight(s.g.position.x, s.g.position.z) - 0.08;
      s.base += (gh - s.base) * Math.min(1, dt * 2);
      s.hop = Math.max(0, s.hop - dt * 1.6);
      s.g.position.y = s.base + Math.sin(s.hop * Math.PI) * 0.6;
      if (s.spin > 0) {
        s.spin = Math.max(0, s.spin - dt * 1.2);
        s.g.rotation.y += dt * 12 * s.spin;
      }
      s.shake = Math.max(0, s.shake - dt * 4);
      s.g.rotation.z = Math.sin(t * 1.3 + s.base * 9) * 0.015 + Math.sin(t * 50) * 0.06 * s.shake;
      if (s.waveArm && s.t > 3) s.waveArm.rotation.z = -0.45 + Math.sin(t * 6 + s.wavePhase) * 0.35;

      const left = Math.max(0, 1 - s.scooped / s.vol);
      const shrink = Math.cbrt(Math.max(0.05, left));
      if (!s.dying) s.g.scale.set(s.sc * (0.5 + 0.5 * shrink), s.sc * shrink, s.sc * (0.5 + 0.5 * shrink));

      if (s.dying) {
        s.dieT += dt;
        const dur = s.crumble ? 0.35 : 1.2;
        const k = Math.max(0, 1 - s.dieT / dur);
        s.g.scale.set(s.sc * (1 + (1 - k) * 0.3) * (s.crumble ? 0.6 : 1), s.sc * k * (s.crumble ? 0.3 : 1), s.sc * (1 + (1 - k) * 0.3) * (s.crumble ? 0.6 : 1));
        if (k <= 0) {
          this.scene.remove(s.g);
          s.removed = true;
        }
      }
    }
    this.list = this.list.filter((s) => !s.removed);
  }
}

const GIFT_COLORS = [0xc0142c, 0x14683c, 0xd9a63a, 0x2b4fb3, 0xf1efe9, 0x6c2a8a, 0x0e8a8a];
const RIBBONS = [0xf2c46d, 0xffffff, 0xd8344a, 0xc9d3dd];

export class GiftManager {
  constructor(scene, snow, sparkles, sfx) {
    this.scene = scene;
    this.snow = snow;
    this.sparkles = sparkles;
    this.sfx = sfx;
    this.list = [];
    this.max = 36;
  }

  makeGift(w, h, d) {
    const g = new THREE.Group();
    const boxColor = pick(GIFT_COLORS);
    let rc = pick(RIBBONS);
    if (rc === boxColor) rc = 0xf2c46d;
    const boxMat = new THREE.MeshPhysicalMaterial({ color: boxColor, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    const ribMat = new THREE.MeshPhysicalMaterial({ color: rc, metalness: 0.55, roughness: 0.28, clearcoat: 0.8, sheen: 0.5 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, h * 0.86, d, 5, 0.05), boxMat);
    body.position.y = h * 0.43;
    body.castShadow = true;
    body.receiveShadow = true;
    const lid = new THREE.Mesh(new RoundedBoxGeometry(w * 1.07, h * 0.2, d * 1.07, 5, 0.045), boxMat);
    lid.position.y = h * 0.9;
    lid.castShadow = true;
    const rw = Math.min(w, d) * 0.16;
    const r1 = new THREE.Mesh(new RoundedBoxGeometry(w * 1.09, h * 1.03, rw, 3, rw * 0.3), ribMat);
    r1.position.y = h * 0.5;
    const r2 = new THREE.Mesh(new RoundedBoxGeometry(rw, h * 1.03, d * 1.09, 3, rw * 0.3), ribMat);
    r2.position.y = h * 0.5;
    const s = Math.min(w, d);
    const loopG = new THREE.TorusGeometry(s * 0.17, s * 0.05, 16, 36);
    const l1 = new THREE.Mesh(loopG, ribMat);
    l1.scale.set(1.25, 1, 1.6);
    l1.position.set(-s * 0.19, h * 1.04 + s * 0.12, 0);
    l1.rotation.set(0, 0, 0.55);
    const l2 = new THREE.Mesh(loopG, ribMat);
    l2.scale.set(1.25, 1, 1.6);
    l2.position.set(s * 0.19, h * 1.04 + s * 0.12, 0);
    l2.rotation.set(0, 0, -0.55);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(s * 0.085, 20, 14), ribMat);
    knot.scale.set(1, 0.8, 1);
    knot.position.y = h * 1.03;
    g.add(body, lid, r1, r2, l1, l2, knot);
    return g;
  }

  place(x, z, yaw = Math.random() * 6) {
    const w = rand(0.45, 0.85);
    const g = this.makeGift(w, rand(0.35, 0.75), w * rand(0.7, 1.2));
    g.position.set(x, this.snow.getHeight(x, z), z);
    g.rotation.y = yaw;
    this.scene.add(g);
    this.list.push({ g, vy: 0, landed: true, base: g.position.y, bounces: 3 });
  }

  drop(point) {
    const p = point.clone();
    const rr = Math.hypot(p.x, p.z);
    if (rr < 0.9) {
      p.x += 1.2;
    }
    const w = rand(0.45, 0.9);
    const g = this.makeGift(w, rand(0.35, 0.8), w * rand(0.7, 1.2));
    g.position.set(p.x, 11, p.z);
    g.rotation.set(rand(-0.6, 0.6), Math.random() * 6, rand(-0.6, 0.6));
    this.scene.add(g);
    const item = { g, vy: 0, landed: false, bounces: 0, spin: rand(-4, 4), base: 0, wob: 0 };
    this.list.push(item);
    this.sparkles.emit({
      position: g.position.clone(),
      count: 40,
      speed: 2.5,
      colors: ['#ffe7a8', '#ffffff', '#ff6b7d', '#7dffb0'],
      size: 0.25,
      life: 1.0,
      gravity: -1,
      intensity: 2,
    });
    if (this.list.length > this.max) {
      const old = this.list.shift();
      this.scene.remove(old.g);
    }
  }

  hit(raycaster) {
    for (const it of this.list) {
      const h = raycaster.intersectObject(it.g, true);
      if (h.length) return it;
    }
    return null;
  }

  jiggle(it) {
    it.wob = 1;
    this.sfx?.pop(1.8);
  }

  update(dt, t) {
    for (const it of this.list) {
      const g = it.g;
      const gh = this.snow.getHeight(g.position.x, g.position.z);
      if (!it.landed) {
        it.vy -= 22 * dt;
        g.position.y += it.vy * dt;
        g.rotation.y += it.spin * dt;
        g.rotation.x *= Math.pow(0.1, dt);
        g.rotation.z *= Math.pow(0.1, dt);
        if (Math.random() < 0.6)
          this.sparkles.emit({
            position: g.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
            count: 1,
            speed: 0.4,
            colors: ['#ffe7a8', '#ffffff'],
            size: 0.2,
            life: 0.7,
            gravity: 0,
            intensity: 2,
          });
        if (g.position.y <= gh) {
          g.position.y = gh;
          if (it.bounces < 2 && Math.abs(it.vy) > 2.5) {
            it.vy = -it.vy * 0.32;
            it.bounces++;
            it.spin *= 0.4;
            this.sfx?.thud(it.bounces === 1 ? 1 : 0.5);
            if (it.bounces === 1) {
              this.sparkles.emit({
                position: g.position.clone().add(new THREE.Vector3(0, 0.2, 0)),
                count: 26,
                speed: 2.2,
                colors: ['#ffffff', '#cfe6ff'],
                size: 0.22,
                life: 0.8,
                gravity: -2,
                intensity: 1.4,
              });
              this.snow.dig(g.position.x, g.position.z, 0.6, 0.12);
            }
          } else {
            it.landed = true;
            it.base = gh;
            g.rotation.x = 0;
            g.rotation.z = 0;
          }
        }
      } else {
        it.base += (gh - it.base) * Math.min(1, dt * 2);
        it.wob = Math.max(0, (it.wob || 0) - dt * 1.5);
        g.position.y = it.base + Math.sin(it.wob * Math.PI) * 0.35;
        g.rotation.z = Math.sin(t * 18) * 0.08 * it.wob;
      }
    }
  }
}
