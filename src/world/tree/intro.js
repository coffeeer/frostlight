import * as THREE from 'three';
import { clamp01, easeOutCubic, easeOutBack } from '../../core/math.js';
import { TREE_TOP } from './shape.js';
import { HOPS, LAND_LIFT, RIBBON, T_SPIRAL, T_SPIRAL_START, T_TOP, T_SETTLE, T_GREEN, GREEN_DUR } from './timeline.js';

const RING_LIFE = 1.5;
const RING_MAX = 5.5;
const TRAIL = 48;
const STAR_TOP = TREE_TOP + 0.32;
const _up = new THREE.Vector3(0, 1, 0);
const easeOut = (x) => easeOutCubic(clamp01(x));
const easeBack = (x) => easeOutBack(clamp01(x));

// Each frame the intro publishes where the star is (`starPos`, `starScale`,
// tree-local) and how far the tree has turned green (`green`).
export class TreeIntro {
  constructor(tree, { groundAt, onLand }) {
    this.tree = tree;
    this.groundAt = groundAt;
    this.onLand = onLand;
    this.t = 0;
    this.hops = null;
    this.landed = 0;
    this.lastLand = -9;
    this.lastStrength = 0;
    this.green = 0;
    this.starPos = new THREE.Vector3(0, STAR_TOP, 0);
    this.starScale = new THREE.Vector3(1, 1, 1);
    this._rigPos = new THREE.Vector3();
    this._land = new THREE.Vector3();

    // The rig holds everything laid out relative to the camera, so a replay
    // starts in front of the viewer whatever the tree's current rotation.
    this.rig = new THREE.Group();
    tree.add(this.rig);
    this.buildRibbon();
    this.buildFx();
  }

  get formed() {
    return this.t > T_TOP;
  }

  get spinUp() {
    return clamp01((this.t - T_SPIRAL_START) / 1.5);
  }

  replay() {
    this.t = 0;
    this.hops = null;
  }

  plan() {
    this.rig.rotation.y = -this.tree.rotation.y;
    const ground = (x, z) => Math.max(0, this.groundAt(x, z)) + LAND_LIFT;
    let start = 0;
    let prev = new THREE.Vector3(-1.6, 16, 4.3);
    this.hops = HOPS.map((h) => {
      const to = new THREE.Vector3(h.to[0], ground(h.to[0], h.to[1]), h.to[1]);
      const hop = { ...h, from: prev, to, start };
      start += h.dur;
      prev = to;
      return hop;
    });
    this.landed = 0;
    this.lastLand = -9;
    for (const r of this.rings) r.material.uniforms.uT.value = 99;
    this.trailStamp.fill(-99);
    this.trail.geometry.attributes.stamp.needsUpdate = true;
  }

  // A conical helix from the foot of the tree up to the treetop. Particles
  // rise when the star passes their height.
  buildRibbon() {
    const { r0, r1, y0, y1, turns } = RIBBON;
    const helix = [];
    const n = 720;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const ang = Math.PI / 2 - k * turns * Math.PI * 2;
      const r = r0 + (r1 - r0) * Math.pow(k, 0.85);
      helix.push(new THREE.Vector3(Math.cos(ang) * r, y0 + (y1 - y0) * k, Math.sin(ang) * r));
    }
    const cum = [0];
    for (let i = 1; i < helix.length; i++) cum.push(cum[i - 1] + helix[i].distanceTo(helix[i - 1]));
    const total = cum[cum.length - 1];
    this.helixArc = cum.map((c) => c / total);

    this.path = new THREE.CatmullRomCurve3(helix);
    this.path.arcLengthDivisions = 2000;
    this.ribbonUniforms = {
      uDraw: { value: 0 },
      uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.ribbonUniforms,
      vertexShader: `
        varying float vK;
        void main(){
          vK = uv.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uDraw, uTime;
        varying float vK;
        void main(){
          if (vK > uDraw) discard;
          float head = exp(-(uDraw - vK) * 40.0) * (1.0 - step(0.999, uDraw));
          float flow = pow(0.5 + 0.5 * sin(vK * 24.0 - uTime * 2.5), 12.0);
          vec3 col = vec3(0.82, 0.92, 1.0) * (0.8 + flow * 0.6 + head * 1.6);
          gl_FragColor = vec4(col * smoothstep(0.0, 0.01, vK), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.ribbon = new THREE.Mesh(new THREE.TubeGeometry(this.path, 1600, 0.017, 6, false), mat);
    this.ribbon.renderOrder = 3;
    this.rig.add(this.ribbon);
  }

  buildFx() {
    const ringGeo = new THREE.PlaneGeometry(RING_MAX * 2, RING_MAX * 2);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 99 }, uStrength: { value: 1 } },
      vertexShader: `
        varying vec2 vP;
        void main(){
          vP = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uT, uStrength;
        varying vec2 vP;
        float wave(float d, float r, float w){ float x = (d - r) / w; return r > 0.0 ? exp(-x * x) : 0.0; }
        void main(){
          float d = length(vP);
          float speed = 2.4 + 2.2 * uStrength;
          float g = wave(d, uT * speed, 0.07 + uT * 0.06) + 0.55 * wave(d, (uT - 0.2) * speed, 0.06 + uT * 0.05)
            + 0.3 * wave(d, (uT - 0.4) * speed, 0.05 + uT * 0.04);
          float flash = exp(-d * d * 4.0) * exp(-uT * 9.0);
          float fade = pow(max(0.0, 1.0 - uT / ${RING_LIFE.toFixed(1)}), 2.0) * (1.0 - smoothstep(${(RING_MAX * 0.7).toFixed(1)}, ${RING_MAX.toFixed(1)}, d));
          vec3 col = vec3(0.55, 0.82, 1.25) * (g * fade + flash) * uStrength;
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      // Uneven snow around the landing spot would otherwise hide parts of the ring.
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.rings = [];
    for (let i = 0; i < HOPS.length; i++) {
      const m = new THREE.Mesh(ringGeo, ringMat.clone());
      m.renderOrder = 1;
      m.visible = false;
      this.rig.add(m);
      this.rings.push(m);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.trailStamp = new Float32Array(TRAIL).fill(-99);
    g.setAttribute('stamp', new THREE.BufferAttribute(this.trailStamp, 1).setUsage(THREE.DynamicDrawUsage));
    this.trailHead = 0;
    this.trailUniforms = { uNow: { value: 0 }, uScale: { value: 400 } };
    this.trail = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.trailUniforms,
        vertexShader: `
          attribute float stamp;
          uniform float uNow, uScale;
          varying float vA;
          void main(){
            float age = uNow - stamp;
            vA = exp(-age * 5.0);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = min(48.0, 0.32 * vA * uScale / max(0.1, -mv.z));
          }`,
        fragmentShader: `
          varying float vA;
          void main(){
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            gl_FragColor = vec4(vec3(0.75, 0.9, 1.3) * exp(-d * d * 18.0) * vA, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.trail.frustumCulled = false;
    this.rig.add(this.trail);
  }

  setScale(v) {
    this.trailUniforms.uScale.value = v;
  }

  riseTime(y) {
    const k = clamp01((y - RIBBON.y0) / (RIBBON.y1 - RIBBON.y0));
    const arc = this.helixArc[Math.round(k * (this.helixArc.length - 1))];
    return T_SPIRAL_START + arc * T_SPIRAL - 0.35;
  }

  land(hop) {
    const ring = this.rings[this.landed % this.rings.length];
    ring.position.set(hop.to.x, hop.to.y - LAND_LIFT + 0.04, hop.to.z);
    ring.material.uniforms.uT.value = 0;
    ring.material.uniforms.uStrength.value = hop.strength;
    ring.visible = true;
    this.lastLand = this.t;
    this.lastStrength = hop.strength;
    this._land.copy(ring.position).applyAxisAngle(_up, this.rig.rotation.y);
    this.onLand(this._land, hop.strength);
  }

  pushTrail(p) {
    const i = this.trailHead;
    this.trail.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
    this.trailStamp[i] = this.t;
    this.trailHead = (i + 1) % TRAIL;
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.attributes.stamp.needsUpdate = true;
  }

  update(dt, time) {
    if (!this.hops) this.plan();
    this.t += dt;
    const it = this.t;
    const rp = this._rigPos;
    // Until the spiral starts, cancel any drag-spin so the hops stay on the
    // camera-facing spots whose snow heights plan() measured.
    if (it < T_SPIRAL_START) this.rig.rotation.y = -this.tree.rotation.y;

    while (this.landed < this.hops.length && it >= this.hops[this.landed].start + this.hops[this.landed].dur) {
      this.land(this.hops[this.landed]);
      this.landed++;
    }
    const draw = clamp01((it - T_SPIRAL_START) / T_SPIRAL);
    this.ribbonUniforms.uDraw.value = draw;
    this.ribbonUniforms.uTime.value = time;
    if (this.landed < this.hops.length) {
      const h = this.hops[this.landed];
      const k = clamp01((it - h.start) / h.dur);
      rp.lerpVectors(h.from, h.to, k);
      if (h.h === 0) rp.y = h.from.y + (h.to.y - h.from.y) * k * k;
      else rp.y += 4 * h.h * k * (1 - k);
    } else {
      this.path.getPointAt(draw, rp);
      const foot = this.hops[this.hops.length - 1].to;
      rp.lerp(foot, 1 - easeOut((it - T_SPIRAL_START) / 0.35));
    }
    if (it < T_TOP + 0.3) this.pushTrail(rp);
    this.trailUniforms.uNow.value = it;

    for (const r of this.rings) {
      const u = r.material.uniforms.uT;
      if (u.value < RING_LIFE) u.value += dt;
      r.visible = u.value < RING_LIFE;
    }

    const sp = rp.applyAxisAngle(_up, this.rig.rotation.y);
    const s = easeOut((it - T_TOP) / T_SETTLE);
    this.starPos.set(sp.x * (1 - s), sp.y + (STAR_TOP - sp.y) * s, sp.z * (1 - s));
    const base = 0.5 + 0.5 * easeBack((it - T_TOP) / T_SETTLE);
    const squash = Math.exp(-(it - this.lastLand) * 14) * this.lastStrength * 0.45;
    this.starScale.set(base * (1 + squash * 0.6), base * (1 - squash), base * (1 + squash * 0.6));
    this.green = clamp01((it - T_GREEN) / GREEN_DUR);
  }
}
