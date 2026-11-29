import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Gnome } from './gnome.js';

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const rand = (a, b) => a + Math.random() * (b - a);

// waiting this long (s) without receiving snow makes the gnome honk, then stomp
const HONK_AFTER = 22;
const STOMP_AFTER = 40;
const MAX_LUMPS = 120;

const _v = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();

/**
 * Little snow truck. Its front (local +x) faces the left of the screen; it
 * reverses in from the left edge, drives forward out to the left when full,
 * then reverses back in empty. A gnome drives it.
 */
export class Truck {
  constructor(scene, snow, { puffs, sparkles, audio }) {
    this.scene = scene;
    this.snow = snow;
    this.puffs = puffs;
    this.sparkles = sparkles;
    this.audio = audio;
    this.capacity = 2.2;
    this.load = 0;
    this.trips = 0;
    this.state = 'hidden';
    this.stateT = 0;
    this.park = new THREE.Vector3(-8, 0, 8);
    this.off = new THREE.Vector3(-26, 0, 8);
    this.yaw = Math.PI;
    this.listeners = {};
    this.glow = 0;
    this.waitT = 0;
    this.honked = false;
    this.lightTimer = rand(12, 22);
    this.lampOK = true;
    this.lampLevel = 1;
    this.beepT = 0;
    this.chatT = 12;
    this.build();
    this.gnome = new Gnome(this, { audio, puffs, sparkles });
    this.group.visible = false;
    this.group.position.copy(this.off);
  }

  on(ev, fn) {
    (this.listeners[ev] ||= []).push(fn);
  }
  emit(ev, d) {
    (this.listeners[ev] || []).forEach((f) => f(d));
  }

  build() {
    const g = new THREE.Group();
    this.group = g;
    this.body = new THREE.Group();
    g.add(this.body);

    const red = new THREE.MeshPhysicalMaterial({ color: 0xc21f32, metalness: 0.35, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 });
    this.redMat = red;
    const green = new THREE.MeshPhysicalMaterial({ color: 0x1c5e3b, metalness: 0.3, roughness: 0.45, clearcoat: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.7, metalness: 0.4 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x5a2a1a, roughness: 0.8 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, metalness: 1, roughness: 0.18 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fc4e8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8c36a, metalness: 1, roughness: 0.3 });
    const box = (w, h, d, mat, x, y, z, rad, parent = this.body) => {
      const r = rad ?? Math.min(0.12, Math.min(w, h, d) * 0.45);
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
      m.position.set(x, y, z);
      m.castShadow = mat !== glass;
      parent.add(m);
      return m;
    };

    box(3.5, 0.24, 1.36, dark, -0.05, 0.56, 0);

    box(1.1, 0.08, 1.36, dark, 1.0, 0.74, 0, 0.03);
    box(1.1, 0.4, 0.07, red, 1.0, 0.9, 0.66, 0.03);
    box(0.1, 0.4, 1.36, red, 1.47, 0.9, 0, 0.04);
    box(1.16, 0.12, 1.44, red, 1.0, 1.9, 0, 0.06);
    box(0.08, 1.2, 1.4, red, 0.47, 1.3, 0, 0.04);
    for (const z of [0.66, -0.66]) box(0.08, 0.76, 0.08, red, 1.52, 1.48, z, 0.03);
    box(0.06, 0.76, 0.08, red, 0.5, 1.48, 0.66, 0.02);
    box(0.03, 0.72, 1.26, glass, 1.53, 1.48, 0, 0.01);
    box(0.95, 0.72, 0.03, glass, 1.0, 1.48, 0.67, 0.01);
    box(0.36, 0.1, 0.44, seatMat, 0.72, 0.85, -0.26, 0.04);
    box(0.08, 0.46, 0.44, seatMat, 0.54, 1.1, -0.26, 0.04);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.41, 10), dark);
    column.position.set(1.24, 1.0, -0.26);
    column.rotation.z = 1.06;
    this.body.add(column);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 10, 28), dark);
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(1.06, 1.1, -0.26);
    wheelPivot.rotation.z = 0.55;
    wheel.rotation.y = Math.PI / 2;
    wheelPivot.add(wheel);
    this.steering = wheel;
    this.body.add(wheelPivot);

    const door = new THREE.Group();
    door.position.set(1.46, 0, -0.66);
    this.door = door;
    box(0.9, 0.4, 0.07, red, -0.45, 0.9, 0, 0.03, door);
    box(0.9, 0.05, 0.06, red, -0.45, 1.85, 0, 0.02, door);
    box(0.05, 0.76, 0.06, red, -0.88, 1.48, 0, 0.02, door);
    box(0.84, 0.72, 0.02, glass, -0.45, 1.48, 0, 0.01, door);
    box(0.12, 0.03, 0.04, chrome, -0.72, 0.98, -0.05, 0.012, door);
    box(0.92, 0.04, 0.075, gold, -0.45, 0.76, 0, 0.015, door);
    this.body.add(door);

    box(0.6, 0.44, 1.36, red, 1.8, 0.86, 0, 0.16);
    box(0.05, 0.3, 0.95, chrome, 2.11, 0.84, 0);
    box(0.12, 0.12, 1.5, chrome, 2.14, 0.6, 0);
    box(0.46, 0.05, 1.38, gold, 1.8, 1.08, 0);

    this.lampMats = [];
    this.beams = [];
    const lensG = new THREE.SphereGeometry(0.1, 20, 14);
    lensG.scale(0.45, 1, 1);
    const ringG = new THREE.TorusGeometry(0.1, 0.022, 10, 24);
    ringG.rotateY(Math.PI / 2);
    const beamLen = 5.5;
    const beamG = new THREE.ConeGeometry(1.0, beamLen, 32, 1, true);
    beamG.rotateZ(Math.PI / 2);
    beamG.translate(beamLen / 2, 0, 0);
    const makeBeamMat = () =>
      new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0.14 }, uColor: { value: new THREE.Color(1, 0.92, 0.72) } },
        vertexShader: `varying float vT; void main(){ vT = clamp(position.x / ${beamLen.toFixed(2)}, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying float vT; void main(){ float a = uOpacity * pow(1.0 - vT, 2.0) * smoothstep(0.0, 0.08, vT); gl_FragColor = vec4(uColor * a, a); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
    // index 0 = far side, index 1 = camera side (the one that breaks)
    for (const z of [0.48, -0.48]) {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 2.2), toneMapped: false });
      this.lampMats.push(m);
      const lens = new THREE.Mesh(lensG, m);
      lens.position.set(2.1, 0.9, z);
      const ring = new THREE.Mesh(ringG, chrome);
      ring.position.set(2.1, 0.9, z);
      const beam = new THREE.Mesh(beamG, makeBeamMat());
      beam.position.set(2.14, 0.9, z);
      beam.rotation.z = -0.12;
      beam.renderOrder = 3;
      beam.raycast = () => {};
      this.beams.push(beam);
      this.body.add(lens, ring, beam);
    }
    const tl = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.15, 0.15), toneMapped: false });
    box(0.05, 0.14, 0.18, tl, -1.83, 0.8, 0.55);
    box(0.05, 0.14, 0.18, tl, -1.83, 0.8, -0.55);
    this.reverseMat = new THREE.MeshBasicMaterial({ color: 0x262626, toneMapped: false });
    box(0.05, 0.1, 0.14, this.reverseMat, -1.83, 0.8, 0.3);
    box(0.05, 0.1, 0.14, this.reverseMat, -1.83, 0.8, -0.3);
    this.beacon = box(0.22, 0.1, 0.22, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.1), toneMapped: false }), 1.0, 2.01, 0);

    box(2.2, 0.1, 1.4, green, -0.72, 0.72, 0);
    box(0.08, 0.62, 1.4, green, -1.8, 1.05, 0);
    box(0.08, 0.62, 1.4, green, 0.36, 1.05, 0);
    box(2.2, 0.62, 0.07, green, -0.72, 1.05, 0.67);
    box(2.2, 0.62, 0.07, green, -0.72, 1.05, -0.67);
    box(2.24, 0.06, 0.1, gold, -0.72, 1.38, 0.67);
    box(2.24, 0.06, 0.1, gold, -0.72, 1.38, -0.67);

    const railPts = [];
    for (let i = 0; i <= 12; i++) railPts.push([-1.8 + (i * 2.16) / 12, -0.72]);
    for (let i = 1; i <= 6; i++) railPts.push([-1.84, -0.72 + (i * 1.44) / 6]);
    for (let i = 1; i <= 12; i++) railPts.push([-1.8 + (i * 2.16) / 12, 0.72]);
    const bulbG = new THREE.SphereGeometry(0.045, 12, 10);
    bulbG.scale(1, 1.3, 1);
    const bulbMesh = new THREE.InstancedMesh(bulbG, new THREE.MeshBasicMaterial({ toneMapped: false }), railPts.length);
    const bulbCols = [0xff2a3d, 0x3dff7a, 0xffc23a, 0xfff6e8, 0x6aa8ff].map((c) => new THREE.Color(c));
    this.bulbs = [];
    railPts.forEach(([x, z], i) => {
      const sag = 0.06 + 0.03 * Math.abs(Math.sin(i * 1.3));
      _m4.makeTranslation(x, 1.36 - sag, z);
      bulbMesh.setMatrixAt(i, _m4);
      const c = bulbCols[i % bulbCols.length];
      bulbMesh.setColorAt(i, c);
      this.bulbs.push({ c, ph: Math.random() * 6 });
    });
    bulbMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    bulbMesh.raycast = () => {};
    this.bulbMesh = bulbMesh;
    this.body.add(bulbMesh);
    this._bc = new THREE.Color();

    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 16, 36), new THREE.MeshStandardMaterial({ color: 0x1f7a44, roughness: 0.8 }));
    wreath.position.set(2.16, 0.82, 0);
    wreath.rotation.y = Math.PI / 2;
    this.body.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd8344a }));
    bow.position.set(2.21, 0.68, 0);
    this.body.add(bow);

    const mg = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = mg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const n = 1 + (Math.random() - 0.5) * 0.12 * y;
      p.setXYZ(i, p.getX(i) * n, y * n, p.getZ(i) * n);
    }
    mg.computeVertexNormals();
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef4ff, roughness: 0.9, emissive: 0x1c2433 });
    this.mound = new THREE.Mesh(mg, snowMat);
    this.mound.position.set(-0.72, 0.76, 0);
    this.mound.scale.setScalar(0.001);
    this.mound.castShadow = true;
    this.body.add(this.mound);
    this.lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 2), snowMat, MAX_LUMPS);
    this.lumps.count = 0;
    this.lumps.castShadow = true;
    this.lumps.frustumCulled = false;
    this.lumpData = [];
    this.body.add(this.lumps);

    this.wheels = [];
    const wg = new THREE.TorusGeometry(0.27, 0.12, 18, 40);
    wg.scale(1, 1, 1.25);
    const tire = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.85 });
    const hubG = new THREE.CylinderGeometry(0.2, 0.2, 0.22, 32);
    hubG.rotateX(Math.PI / 2);
    const capG = new THREE.SphereGeometry(0.09, 20, 14);
    capG.scale(1, 1, 0.6);
    const fenderG = new THREE.CylinderGeometry(0.47, 0.47, 0.34, 32, 1, true, Math.PI / 2, Math.PI);
    fenderG.rotateX(Math.PI / 2);
    const fenderMat = red.clone();
    fenderMat.side = THREE.DoubleSide;
    for (const [x, z] of [
      [1.35, 0.68],
      [1.35, -0.68],
      [-1.05, 0.68],
      [-1.05, -0.68],
    ]) {
      const w = new THREE.Group();
      w.position.set(x, 0.39, z);
      const t = new THREE.Mesh(wg, tire);
      t.castShadow = true;
      const hub = new THREE.Mesh(hubG, chrome);
      const cap = new THREE.Mesh(capG, gold);
      cap.position.z = Math.sign(z) * 0.12;
      const spoke = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 0.24, 2, 0.02), gold);
      w.add(t, hub, cap, spoke);
      g.add(w);
      this.wheels.push(w);
      const fender = new THREE.Mesh(fenderG, fenderMat);
      fender.position.set(x, 0.42, z * 0.98);
      fender.castShadow = true;
      this.body.add(fender);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.25, 48),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.6, 1.3, 0.6),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.raycast = () => {};
    this.ring = ring;
    g.add(ring);

    const lamp = new THREE.SpotLight(0xfff0d0, 0, 14, 0.6, 0.6, 1.2);
    lamp.position.set(2.14, 0.9, 0);
    lamp.target.position.set(7, 0, 0);
    this.body.add(lamp, lamp.target);
    this.lamp = lamp;

    g.scale.setScalar(0.8);
    g.rotation.y = this.yaw;
    this.scene.add(g);
  }

  setParking(p) {
    this.park.copy(p);
    this.off.set(p.x - 15, 0, p.z);
    if (this.state === 'parked' || this.state === 'full') this.group.position.copy(this.park);
  }

  get ready() {
    return this.state === 'parked';
  }

  show() {
    this.wantHidden = false;
    if (this.state === 'hidden' || this.state === 'departing') {
      this.group.visible = true;
      this.from = this.state === 'hidden' ? this.off.clone() : this.group.position.clone();
      this.setState('arriving');
    }
  }

  hide() {
    this.wantHidden = true;
    if (this.state === 'parked' || this.state === 'arriving') {
      this.from = this.group.position.clone();
      this.setState('departing');
    }
  }

  setState(s) {
    this.state = s;
    this.stateT = 0;
    this.emit('state', s);
  }

  addLoad(v) {
    this.load = Math.min(this.capacity, this.load + v);
    this.bounce = 1;
    this.waitT = 0;
    this.honked = false;
    const g = this.gnome;
    if (g.anger > 0.3 && !g.busy) g.react('pleased');
    g.anger = 0;
    this.addLump();
    if (this.load >= this.capacity - 1e-3 && this.state === 'parked') {
      this.setState('full');
      this.emit('full');
      if (g.seated) g.say(g.lines.next('full'), 1.6);
    }
  }

  addLump() {
    if (this.lumpData.length >= MAX_LUMPS) return;
    const f = this.load / this.capacity;
    const x = rand(-1.6, 0.16);
    const z = rand(-0.5, 0.5);
    const mid = 1 - Math.min(1, Math.abs(x + 0.72) / 0.95) * 0.55;
    const y = 0.8 + f * 0.7 * mid * (1 - Math.abs(z) * 0.5) + rand(-0.03, 0.05);
    this.lumpData.push({ x, y, z, s: rand(0.7, 1.25), rx: rand(0, 6), ry: rand(0, 6), t: 0 });
  }

  bedWorld(out = new THREE.Vector3()) {
    return this.body.localToWorld(out.set(-0.72, 1.4, 0));
  }

  hit(raycaster) {
    if (!this.group.visible) return null;
    const h = raycaster.intersectObject(this.body, true);
    return h[0] || null;
  }

  setHighlight(on) {
    this.highlight = on;
  }

  lampFlicker(fixed) {
    this.flick = 0.25;
    if (fixed) {
      this.lampOK = true;
      this.lightTimer = rand(20, 38);
    }
  }

  breakLamp() {
    this.lampOK = false;
    this.breakT = 0;
    this.audio?.fizz?.();
    this.gnome.run(this.gnome.fixLightScript);
  }

  update(dt, t, { lookAt } = {}) {
    this.stateT += dt;
    const g = this.group;
    _p.copy(g.position);
    const T = this.stateT;
    const gnome = this.gnome;

    switch (this.state) {
      case 'arriving': {
        if (!gnome.seated) {
          gnome.hurry = true;
          this.stateT = 0;
          break;
        }
        const k = Math.min(1, T / 1.9);
        g.position.lerpVectors(this.from, this.park, easeOut(k));
        if (k >= 1) {
          this.waitT = 0;
          this.honked = false;
          this.setState(this.load >= this.capacity - 1e-3 ? 'full' : 'parked');
          this.chatT = rand(9, 15);
          if (!gnome.busy) gnome.run(gnome.waveScript, this.trips > 0 ? 'back' : 'arrive');
          this.emit('arrived');
        }
        break;
      }
      case 'full': {
        if (!gnome.seated) {
          gnome.hurry = true;
          this.stateT = 0;
        } else if (T > 0.6 && !gnome.busy) {
          this.from = g.position.clone();
          this.setState('leaving');
          this.emit('leaving');
        }
        break;
      }
      case 'leaving': {
        const k = Math.min(1, T / 1.5);
        g.position.lerpVectors(this.from, this.off, easeIn(k));
        if (k >= 1) this.setState('away');
        break;
      }
      case 'away': {
        g.visible = false;
        if (T > 0.9) {
          this.load = 0;
          this.lumpData.length = 0;
          this.mound.scale.setScalar(0.001);
          this.trips++;
          this.emit('emptied', this.trips);
          this.from = this.off.clone();
          g.position.copy(this.off);
          if (this.wantHidden) {
            this.setState('hidden');
          } else {
            g.visible = true;
            this.setState('arriving');
          }
        }
        break;
      }
      case 'departing': {
        if (!gnome.seated) {
          gnome.hurry = true;
          this.stateT = 0;
          this.from = g.position.clone();
          break;
        }
        if (T < dt * 1.5) gnome.react('leave');
        const k = Math.min(1, T / 1.4);
        g.position.lerpVectors(this.from, this.off, easeIn(k));
        if (k >= 1) {
          g.visible = false;
          this.setState('hidden');
        }
        break;
      }
      case 'parked': {
        if (gnome.seated && !gnome.busy) {
          this.waitT += dt;
          if (this.waitT > STOMP_AFTER) {
            gnome.anger = 1;
            gnome.run(gnome.stompScript);
            this.waitT = HONK_AFTER - 8;
            this.honked = false;
          } else if (this.waitT > HONK_AFTER && !this.honked) {
            this.honked = true;
            gnome.anger = 0.7;
            gnome.run(gnome.honkScript);
          } else if (this.waitT > HONK_AFTER) {
            gnome.anger = Math.min(1, gnome.anger + dt * 0.02);
          } else {
            gnome.anger = Math.max(0, gnome.anger - dt * 0.3);
          }
          this.chatT -= dt;
          if (this.chatT <= 0 && !gnome.busy && this.waitT < HONK_AFTER - 3) {
            this.chatT = rand(10, 18);
            gnome.run(gnome.idleScript);
          }
          this.lightTimer -= dt;
          if (this.lightTimer <= 0 && this.lampOK) {
            if (this.waitT < HONK_AFTER - 5) this.breakLamp();
            else this.lightTimer = 6;
          }
        }
        break;
      }
      default:
        break;
    }

    _v.copy(g.position).sub(_p);
    const spd = _v.length() / Math.max(dt, 1e-4);
    const dir = Math.sign(_v.x * Math.cos(this.yaw) - _v.z * Math.sin(this.yaw)) || 1;
    const moving = spd > 0.3 && g.visible;
    const reversing = moving && dir < 0;
    for (const w of this.wheels) w.rotation.z -= (dir * spd * dt) / 0.39;
    this.steering.rotation.x = moving ? Math.sin(t * 2.5) * 0.4 : this.steering.rotation.x * 0.9;

    this.bounce = (this.bounce || 0) * Math.pow(0.02, dt);
    this.body.position.y = (moving ? Math.sin(t * 22) * 0.025 : 0) - Math.sin(this.bounce * Math.PI) * 0.06;
    this.body.rotation.z = moving ? Math.sin(t * 9) * 0.01 : 0;

    const rv = reversing ? 2.4 : 0.15;
    this.reverseMat.color.setRGB(rv, rv, rv * 0.92);
    if (reversing) {
      this.beepT -= dt;
      if (this.beepT <= 0) {
        this.audio?.beep?.();
        this.beepT = 0.55;
      }
    } else this.beepT = 0;

    if (moving) {
      for (const w of this.wheels) {
        w.getWorldPosition(_v);
        this.snow.dig(_v.x, _v.z, 0.42, 0.25);
      }
      if (Math.random() < 0.5) {
        const ex = this.body.localToWorld(new THREE.Vector3(-1.9, 0.5, 0.5));
        this.puffs.emit({ position: ex, count: 1, speed: 0.4, colors: ['#8a8f99', '#6b707a'], size: 0.5, life: 1.4, gravity: 0.6, drag: 1.2 });
      }
    }

    const f = this.load / this.capacity;
    const on = f > 0 ? 1 : 0.001;
    const sx = (0.35 + 0.65 * Math.sqrt(f)) * on;
    const sy = (0.04 + f * 0.6) * on;
    const sz = (0.35 + 0.65 * Math.sqrt(f)) * 0.62 * on;
    const ms = this.mound.scale;
    const kk = Math.min(1, dt * 5);
    ms.set(ms.x + (sx - ms.x) * kk, ms.y + (sy - ms.y) * kk, ms.z + (sz - ms.z) * kk);
    for (let i = 0; i < this.lumpData.length; i++) {
      const L = this.lumpData[i];
      L.t = Math.min(1, L.t + dt * 3.5);
      const pop = L.t < 1 ? 1 + Math.sin(L.t * Math.PI) * 0.35 : 1;
      const s = L.s * pop * Math.min(1, L.t * 2);
      _q.setFromEuler(_e.set(L.rx, L.ry, 0));
      _m4.compose(_v.set(L.x, L.y + (1 - easeOut(L.t)) * 0.5, L.z), _q, _s.set(s, s * 0.75, s));
      this.lumps.setMatrixAt(i, _m4);
    }
    this.lumps.count = this.lumpData.length;
    this.lumps.instanceMatrix.needsUpdate = true;

    let lvl;
    if (!this.lampOK) {
      this.breakT = (this.breakT || 0) + dt;
      lvl = this.breakT < 1.0 ? (Math.random() < 0.45 ? 0.08 : 1) : 0.05;
      if (this.flick > 0) lvl = Math.random() < 0.5 ? 0.9 : 0.1;
    } else lvl = this.flick > 0 && Math.random() < 0.4 ? 0.2 : 1;
    this.flick = Math.max(0, (this.flick || 0) - dt);
    this.lampLevel = lvl;
    this.lampMats[1].color.setRGB(0.12 + 2.88 * lvl, 0.1 + 2.7 * lvl, 0.08 + 2.12 * lvl);
    this.beams[1].material.uniforms.uOpacity.value = 0.14 * lvl;
    this.beams[0].visible = this.beams[1].visible = g.visible;
    this.lamp.intensity = g.visible ? 8 + 10 * lvl : 0;

    for (let i = 0; i < this.bulbs.length; i++) {
      const b = this.bulbs[i];
      const k = Math.max(0, Math.sin(t * 2.2 + b.ph + i * 0.6));
      this._bc.copy(b.c).multiplyScalar(0.35 + k * 1.9);
      this.bulbMesh.setColorAt(i, this._bc);
    }
    this.bulbMesh.instanceColor.needsUpdate = true;

    const want = this.highlight && this.state === 'parked' ? 0.85 : 0;
    this.glow += (want - this.glow) * Math.min(1, dt * 8);
    this.ring.material.opacity = this.glow * (0.6 + 0.4 * Math.sin(t * 6));
    this.redMat.emissive.setRGB(0.18 * this.glow, 0.1 * this.glow, 0.04 * this.glow);
    this.beacon.visible = this.state === 'parked' ? true : Math.sin(t * 12) > 0;

    gnome.update(dt, t, { driving: moving, lookAt });
  }
}
