import * as THREE from 'three';
import { TREE_TOP } from './shape.js';
import { TreeIntro } from './intro.js';
import { TreeLights, MAX_RIPPLES } from './lights.js';
import { TreeOrnaments } from './ornaments.js';
import { TreeStar } from './star.js';

const RIPPLE_LIFE = 2.2;
const ICE_LIGHT = new THREE.Color(0x9cc8ff);
const WARM_LIGHT = new THREE.Color(0xffe2b8);

export { TREE_TOP };

// Set `groundAt(x, z)` so the intro lands on the snow surface, and
// `onLand(worldPoint, strength)` to react to each landing.
export class ChristmasTree {
  constructor() {
    this.group = new THREE.Group();
    this.spin = 0;
    this.baseSpeed = 0.14;
    this.lightMode = 'twinkle';
    this.ripples = [];
    this.hoverLocal = new THREE.Vector3();
    this.hoverTarget = 0;
    this.hoverAmt = 0;
    this.mouseSpeed = 0;
    this.groundAt = null;
    this.onLand = null;

    this.intro = new TreeIntro(this.group, {
      groundAt: (x, z) => (this.groundAt ? this.groundAt(x, z) : 0),
      onLand: (local, strength) => {
        this.ripple(local);
        this.onLand?.(this.group.localToWorld(local), strength);
      },
    });
    this.lights = new TreeLights((y) => this.intro.riseTime(y));
    this.group.add(this.lights.points);
    this.ornaments = new TreeOrnaments(this.group);
    this.star = new TreeStar();
    this.group.add(this.star.group);

    this.innerLight = new THREE.PointLight(0xffe2b8, 9, 9, 1.6);
    this.innerLight.position.set(0, 4, 0);
    this.group.add(this.innerLight);

    const hitGeo = new THREE.ConeGeometry(3.55, TREE_TOP - 0.6, 20, 1);
    hitGeo.translate(0, 0.6 + (TREE_TOP - 0.6) / 2, 0);
    this.hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.group.add(this.hitMesh);
  }

  get formed() {
    return this.intro.formed;
  }

  get maxLights() {
    return this.lights.maxLights;
  }

  get lightCount() {
    return this.lights.lightCount;
  }

  setLightCount(n) {
    this.lights.setLightCount(n);
  }

  setScale(v) {
    this.lights.setScale(v);
    this.intro.setScale(v);
  }

  replayIntro() {
    this.intro.replay();
  }

  ripple(localPoint) {
    this.ripples.push({ o: localPoint.clone(), t: 0 });
    if (this.ripples.length > MAX_RIPPLES) this.ripples.shift();
  }

  addSpin(v) {
    this.spin += v;
  }

  setHover(localPoint, speed) {
    if (localPoint) {
      this.hoverLocal.copy(localPoint);
      this.hoverTarget = 1;
    } else this.hoverTarget = 0;
    this.mouseSpeed = speed;
  }

  // `introDt` is wall-clock time so the opening keeps its pace on slow devices.
  update(dt, t, introDt = dt) {
    const intro = this.intro;
    this.spin *= Math.pow(0.12, dt);
    this.group.rotation.y += (this.baseSpeed * intro.spinUp + this.spin) * dt;
    intro.update(introDt, t);
    this.star.group.position.copy(intro.starPos);
    this.star.group.scale.copy(intro.starScale);
    this.innerLight.color.copy(ICE_LIGHT).lerp(WARM_LIGHT, intro.green);

    this.hoverAmt += (this.hoverTarget - this.hoverAmt) * Math.min(1, dt * 8);

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      if ((this.ripples[i].t += dt) >= RIPPLE_LIFE) this.ripples.splice(i, 1);
    }
    this.lights.update(t, intro.t, intro.green, this.lightMode, this.hoverLocal, this.hoverAmt, this.ripples);
    this.ornaments.update(dt, intro.t, this.hoverLocal, this.hoverAmt, this.mouseSpeed, this.spin);
    this.star.update(dt, t, this.group.rotation.y, this.hoverAmt);
  }
}
