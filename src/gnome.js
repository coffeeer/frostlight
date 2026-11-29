import * as THREE from 'three';
import { LineBag } from './lines.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Positions in the truck's local space: front is +x, the camera side is -z.
const SEAT = V(0.8, 0.66, -0.26);
const DOOR = V(0.95, 0.78, -0.86);
const DOOR_GROUND = V(0.95, 0, -1.3);
const LIGHT_SPOT = V(2.55, 0, -0.5);
const STOMP_SPOT = V(0.7, 0, -1.7);
const LAMP = V(2.12, 0.9, -0.48);

const SKIN = new THREE.Color(0xf2c4a2);
const ANGRY = new THREE.Color(0xff4a3a);

// While seated, arm 1 is on the camera side and a positive head yaw turns towards the camera.
const CAM_YAW = 1.1;

/**
 * Gnome who drives the snow truck. He lives in the truck's local space and his
 * behaviours are generator scripts advanced once per frame.
 */
export class Gnome {
  constructor(truck, { audio, puffs, sparkles }) {
    this.truck = truck;
    this.audio = audio;
    this.puffs = puffs;
    this.sparkles = sparkles;
    this.lines = new LineBag();
    this.dt = 0;
    this.t = 0;
    this.script = null;
    this.seated = true;
    this.anger = 0;
    this.bubble = null;
    this.hurry = false;
    this.pokes = [];
    this.build();
    this.root.position.copy(SEAT);
    this.face(V(1, 0, 0));
    this.sitPose(1);
  }

  build() {
    const r = new THREE.Group();
    this.root = r;
    const body = new THREE.Group();
    this.body = body;
    r.add(body);

    const tunic = new THREE.MeshPhysicalMaterial({ color: 0x1f8a4c, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(0x9cffc4) });
    const pants = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.9 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 });
    const red = new THREE.MeshPhysicalMaterial({ color: 0xd01f33, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color(0xff9aa6) });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 1, emissive: 0x1a1a1a });
    const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 1, roughness: 0.3 });
    this.skinMat = new THREE.MeshStandardMaterial({ color: SKIN.clone(), roughness: 0.7 });

    this.legs = [];
    for (const sx of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * 0.055, 0.2, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.1, 4, 10), pants);
      leg.position.y = -0.09;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), boot);
      b.scale.set(0.9, 0.7, 1.35);
      b.position.set(0, -0.17, 0.025);
      hip.add(leg, b);
      body.add(hip);
      this.legs.push(hip);
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.12, 6, 16), tunic);
    torso.position.y = 0.33;
    torso.scale.z = 0.9;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20), black);
    belt.position.y = 0.28;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.02), gold);
    buckle.position.set(0, 0.28, 0.105);
    body.add(torso, belt, buckle);

    this.arms = [];
    for (const sx of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(sx * 0.12, 0.42, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.12, 4, 10), tunic);
      arm.position.y = -0.08;
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), red);
      mitt.position.y = -0.17;
      sh.add(arm, mitt);
      sh.rotation.z = sx * 0.25;
      body.add(sh);
      this.arms.push(sh);
    }

    const head = new THREE.Group();
    head.position.y = 0.5;
    this.head = head;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 18), this.skinMat);
    face.position.y = 0.06;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), new THREE.MeshStandardMaterial({ color: 0xff9a8a, roughness: 0.5 }));
    nose.position.set(0, 0.055, 0.095);
    this.brows = [];
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), black);
      e.position.set(sx * 0.035, 0.085, 0.085);
      head.add(e);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.01), white);
      brow.position.set(sx * 0.036, 0.108, 0.088);
      brow.userData.sx = sx;
      head.add(brow);
      this.brows.push(brow);
    }
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), white);
    beard.scale.set(1.05, 1.35, 0.75);
    beard.position.set(0, -0.025, 0.05);
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.05, 4, 8), white);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, 0.03, 0.098);
    head.add(face, beard, mustache, nose);

    const hat = new THREE.Group();
    hat.position.y = 0.11;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 10, 24), white);
    brim.rotation.x = Math.PI / 2;
    const cone1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.095, 0.13, 20), red);
    cone1.position.y = 0.065;
    const tip = new THREE.Group();
    tip.position.y = 0.13;
    this.hatTip = tip;
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 20), red);
    cone2.position.y = 0.065;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), white);
    pom.position.y = 0.13;
    tip.add(cone2, pom);
    hat.add(brim, cone1, tip);
    head.add(hat);
    body.add(head);

    r.traverse((o) => o.isMesh && (o.castShadow = true));
    r.scale.setScalar(1.2);
    this.truck.body.add(r);
  }

  face(dir) {
    this.root.rotation.y = Math.atan2(dir.x, dir.z);
  }

  sitPose(k) {
    for (const l of this.legs) l.rotation.x = -1.45 * k;
  }

  restArms() {
    this.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * 0.25));
  }

  say(text, time = 2.2) {
    if (text) this.bubble = { text, time: time + text.length * 0.03 };
  }

  sayLine(key, time) {
    this.say(this.lines.next(key), time);
  }

  *wait(sec) {
    let t = 0;
    while (t < sec) {
      t += this.dt * (this.hurry ? 3 : 1);
      yield;
    }
  }

  *tween(sec, fn) {
    let t = 0;
    while (t < sec) {
      t += this.dt * (this.hurry ? 3 : 1);
      fn(Math.min(1, t / sec));
      yield;
    }
    fn(1);
  }

  *walkTo(target, speed = 0.9) {
    const from = this.root.position.clone();
    const d = from.distanceTo(target);
    this.face(target.clone().sub(from).setY(0));
    yield* this.tween(Math.max(0.2, d / speed), (k) => {
      this.root.position.lerpVectors(from, target, k);
      const step = Math.sin(k * d * 18);
      this.legs[0].rotation.x = step * 0.6;
      this.legs[1].rotation.x = -step * 0.6;
      this.arms[0].rotation.x = -step * 0.5;
      this.arms[1].rotation.x = step * 0.5;
      this.root.position.y += Math.abs(step) * 0.02;
    });
    this.legs.forEach((l) => (l.rotation.x = 0));
    this.arms.forEach((a) => (a.rotation.x = 0));
  }

  *jumpTo(target, dur = 0.45, height = 0.35) {
    const from = this.root.position.clone();
    this.audio?.boing?.();
    yield* this.tween(dur, (k) => {
      this.root.position.lerpVectors(from, target, k);
      this.root.position.y += Math.sin(k * Math.PI) * height;
      this.legs.forEach((l) => (l.rotation.x = -0.5 * Math.sin(k * Math.PI)));
    });
  }

  *openDoor(open) {
    this.audio?.door?.();
    const d = this.truck.door;
    const a0 = d.rotation.y;
    const a1 = open ? -1.25 : 0;
    yield* this.tween(0.4, (k) => (d.rotation.y = a0 + (a1 - a0) * ease(k)));
  }

  *getOut() {
    this.seated = false;
    yield* this.openDoor(true);
    this.sitPose(0);
    this.restArms();
    this.head.rotation.y = 0;
    yield* this.tween(0.3, (k) => this.root.position.lerpVectors(SEAT, DOOR, k));
    this.face(V(0, 0, -1));
    yield* this.jumpTo(DOOR_GROUND, 0.45, 0.25);
  }

  *getIn() {
    yield* this.walkTo(DOOR_GROUND);
    this.face(V(0, 0, 1));
    yield* this.jumpTo(DOOR, 0.45, 0.4);
    yield* this.tween(0.3, (k) => this.root.position.lerpVectors(DOOR, SEAT, k));
    this.face(V(1, 0, 0));
    this.sitPose(1);
    yield* this.openDoor(false);
    this.seated = true;
    this.hurry = false;
  }

  *turnHead(yaw, sec = 0.25) {
    const y0 = this.head.rotation.y;
    yield* this.tween(sec, (k) => (this.head.rotation.y = y0 + (yaw - y0) * ease(k)));
  }

  run(gen, ...args) {
    this.script = gen.apply(this, args);
  }

  get busy() {
    return !!this.script;
  }

  *fixLightScript() {
    this.sayLine('lightBroken');
    yield* this.wait(1.1);
    yield* this.getOut();
    yield* this.walkTo(LIGHT_SPOT);
    this.face(V(-1, 0, 0));
    this.sayLine('lightFixing', 1.2);
    for (let i = 0; i < 4; i++) {
      const base = this.root.position.clone();
      yield* this.tween(0.32, (k) => {
        this.root.position.y = base.y + Math.sin(k * Math.PI) * 0.32;
        this.arms[1].rotation.x = -2.6 * Math.sin(k * Math.PI);
        this.arms[1].rotation.z = 0.1;
      });
      this.audio?.bonk?.();
      const lamp = this.truck.body.localToWorld(LAMP.clone());
      this.sparkles.emit({
        position: lamp,
        count: 14,
        speed: 2.5,
        colors: ['#ffe7a8', '#ffffff', '#ffb43a'],
        size: 0.14,
        life: 0.5,
        gravity: -6,
        intensity: 2.5,
      });
      this.truck.lampFlicker(i === 3);
      yield* this.wait(0.18);
    }
    this.restArms();
    this.sayLine('lightFixed', 1.8);
    yield* this.wait(0.6);
    yield* this.getIn();
  }

  *honkScript() {
    this.sayLine('honk');
    for (let i = 0; i < 3; i++) {
      yield* this.tween(0.22, (k) => {
        this.arms.forEach((a) => (a.rotation.x = -1.2 - Math.sin(k * Math.PI) * 0.5));
        this.body.position.y = -Math.sin(k * Math.PI) * 0.03;
      });
      this.audio?.honk(1);
      yield* this.wait(0.25);
    }
  }

  *stompScript() {
    this.sayLine('stomp', 3);
    yield* this.getOut();
    yield* this.walkTo(STOMP_SPOT, 1.4);
    this.face(V(0, 0, -1));
    const base = this.root.position.clone();
    for (let i = 0; i < 7; i++) {
      yield* this.tween(0.28, (k) => {
        this.root.position.y = base.y + Math.sin(k * Math.PI) * 0.28;
        this.arms[0].rotation.z = -2.4 * Math.sin(k * Math.PI);
        this.arms[1].rotation.z = 2.4 * Math.sin(k * Math.PI);
        this.root.rotation.y = Math.PI + Math.sin(k * Math.PI * 2) * 0.3;
      });
      this.audio?.grr?.();
      const foot = this.truck.body.localToWorld(this.root.position.clone());
      this.puffs.emit({ position: foot, count: 8, speed: 1.6, colors: ['#ffffff', '#e6efff'], size: 0.22, life: 0.6, gravity: -3 });
    }
    this.restArms();
    this.sayLine('calm', 1.8);
    yield* this.wait(0.5);
    yield* this.getIn();
  }

  *waveScript(key = 'arrive') {
    this.sayLine(key, 1.8);
    yield* this.turnHead(CAM_YAW);
    yield* this.tween(1.4, (k) => {
      this.arms[1].rotation.x = 0;
      this.arms[1].rotation.z = 2.5 + Math.sin(k * Math.PI * 6) * 0.35;
    });
    this.restArms();
  }

  *hopScript() {
    this.sayLine('poke');
    yield* this.turnHead(CAM_YAW, 0.2);
    for (let i = 0; i < 2; i++) {
      this.audio?.boing?.();
      yield* this.tween(0.32, (k) => {
        this.root.position.y = SEAT.y + Math.sin(k * Math.PI) * 0.18;
        this.arms.forEach((a, j) => (a.rotation.z = (j ? 1 : -1) * (0.25 + Math.sin(k * Math.PI) * 1.6)));
      });
    }
    this.root.position.copy(SEAT);
    this.restArms();
  }

  *laughScript() {
    this.sayLine('poke');
    yield* this.turnHead(CAM_YAW, 0.2);
    yield* this.tween(1.1, (k) => {
      this.body.position.y = Math.abs(Math.sin(k * Math.PI * 8)) * 0.025;
      this.head.rotation.x = -0.25 * Math.sin(k * Math.PI);
      this.body.rotation.z = Math.sin(k * Math.PI * 8) * 0.06;
    });
    this.body.rotation.z = 0;
    this.head.rotation.x = 0;
  }

  *thumbsScript() {
    this.sayLine('poke');
    yield* this.turnHead(CAM_YAW, 0.2);
    yield* this.tween(0.3, (k) => {
      this.arms[1].rotation.x = -1.2 * k;
      this.arms[1].rotation.z = 0.25 + 1.3 * k;
    });
    const p = this.truck.body.localToWorld(this.root.position.clone().add(V(0, 0.75, -0.3)));
    this.sparkles.emit({ position: p, count: 16, speed: 1.4, colors: ['#ffe7a8', '#ffffff'], size: 0.14, life: 0.7, gravity: 0, intensity: 2 });
    yield* this.wait(0.9);
    this.restArms();
  }

  *grumpScript() {
    this.sayLine('annoyed');
    this.anger = Math.max(this.anger, 0.6);
    yield* this.turnHead(CAM_YAW, 0.15);
    yield* this.tween(0.8, (k) => {
      this.arms[1].rotation.x = -1.6 + Math.sin(k * Math.PI * 6) * 0.4;
      this.head.rotation.z = Math.sin(k * Math.PI * 6) * 0.12;
    });
    this.head.rotation.z = 0;
    this.restArms();
    this.audio?.grr?.();
  }

  *idleScript() {
    this.sayLine('idle', 2.4);
    if (Math.random() < 0.5) {
      yield* this.turnHead(rand(-0.6, 1.3), 0.4);
      yield* this.wait(1.2);
    } else {
      yield* this.tween(1.6, (k) => {
        this.body.rotation.z = Math.sin(k * Math.PI * 4) * 0.08;
        this.hatTip.rotation.x = Math.sin(k * Math.PI * 4) * 0.3;
      });
      this.body.rotation.z = 0;
      this.hatTip.rotation.x = 0;
    }
  }

  poke() {
    const now = this.t;
    this.pokes = this.pokes.filter((p) => now - p < 6);
    this.pokes.push(now);
    if (!this.seated) {
      this.sayLine('busy', 1.2);
      return;
    }
    if (this.busy) return;
    if (this.pokes.length >= 5) {
      this.pokes.length = 0;
      this.run(this.grumpScript);
      return;
    }
    const scripts = [this.waveScript, this.hopScript, this.laughScript, this.thumbsScript];
    let s;
    do s = scripts[(Math.random() * scripts.length) | 0];
    while (s === this.lastPoke);
    this.lastPoke = s;
    this.run(s, 'poke');
  }

  react(key, chance = 1) {
    if (Math.random() > chance) return;
    if (this.bubble && this.bubble.time > 0.6) return;
    this.sayLine(key, 1.5);
  }

  update(dt, t, { driving = false, lookAt = null } = {}) {
    this.dt = dt;
    this.t = t;
    if (this.bubble) {
      this.bubble.time -= dt;
      if (this.bubble.time <= 0) this.bubble = null;
    }
    if (this.script) {
      const r = this.script.next();
      if (r.done) this.script = null;
    } else if (this.seated) {
      this.body.position.y = Math.sin(t * (driving ? 14 : 2)) * (driving ? 0.012 : 0.006);
      this.arms.forEach((a, i) => {
        a.rotation.x = -1.4 + (driving ? Math.sin(t * 6 + i * Math.PI) * 0.15 : 0);
        a.rotation.z = (i ? 1 : -1) * 0.12;
      });
      let yaw = Math.sin(t * 0.7) * 0.3;
      if (lookAt && !driving) {
        const lp = this.root.worldToLocal(lookAt.clone());
        yaw = Math.max(-1.3, Math.min(1.3, Math.atan2(lp.x, lp.z)));
      }
      this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
    }

    const ang = this.anger;
    this.skinMat.color.copy(SKIN).lerp(ANGRY, ang * 0.8);
    for (const b of this.brows) b.rotation.z = -b.userData.sx * ang * 0.6;
    if (ang > 0.5 && Math.random() < dt * 10) {
      const top = this.head.localToWorld(V(rand(-0.08, 0.08), 0.2, 0));
      this.puffs.emit({ position: top, count: 1, speed: 0.4, dir: V(0, 1.2, 0), colors: ['#ffffff', '#dfe6ee'], size: 0.12, life: 0.8, gravity: 0.5 });
    }
    this.hatTip.rotation.z = -0.5 + Math.sin(t * 3) * 0.1;
  }

  headWorld(out = new THREE.Vector3()) {
    return this.head.localToWorld(out.set(0, 0.35, 0));
  }
}
