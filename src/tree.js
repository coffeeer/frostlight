import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

export const TIERS = [
  { yb: 1.0, yt: 4.7, r: 3.45 },
  { yb: 2.3, yt: 5.9, r: 2.95 },
  { yb: 3.5, yt: 7.0, r: 2.45 },
  { yb: 4.65, yt: 8.0, r: 1.95 },
  { yb: 5.75, yt: 8.8, r: 1.42 },
  { yb: 6.75, yt: 9.45, r: 0.92 },
];
export const TREE_TOP = 9.45;

export function surfaceRadius(y) {
  let r = 0;
  for (const t of TIERS) {
    if (y >= t.yb - 0.001 && y <= t.yt) r = Math.max(r, (t.r * (t.yt - y)) / (t.yt - t.yb));
  }
  return r;
}

function makeGlowTexture(inner = 'rgba(255,240,200,1)', mid = 'rgba(255,190,80,0.35)') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.18, mid);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRaysTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  for (let i = 0; i < 16; i++) {
    g.rotate((Math.PI * 2) / 16);
    const len = i % 2 ? 150 : 250;
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,235,180,0.9)');
    grd.addColorStop(1, 'rgba(255,200,100,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -3);
    g.lineTo(len, 0);
    g.lineTo(0, 3);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFlareTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 4);
    const len = i % 2 ? 170 : 256;
    const grd = g.createLinearGradient(-len, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(-len, 0);
    g.quadraticCurveTo(0, -5, len, 0);
    g.quadraticCurveTo(0, 5, -len, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const MODES = { twinkle: 0, wave: 1, steady: 2, off: 3 };
const MAX_RIPPLES = 4;

const T_SPIRAL = 3.4;
const LAND_LIFT = 0.25;
const RING_LIFE = 1.5;
const RING_MAX = 5.5;
const TRAIL = 48;

// Intro choreography in camera-facing coordinates (front is +z): fall from the
// sky, bounce once, hop right, hop back to the foot of the spiral.
const HOPS = [
  { to: [-0.8, 4.3], dur: 0.9, h: 0, strength: 1 },
  { to: [0.1, 4.1], dur: 0.75, h: 2.0, strength: 0.75 },
  { to: [1.7, 4.1], dur: 0.45, h: 0.8, strength: 0.5 },
  { to: [0, 4.5], dur: 0.45, h: 0.8, strength: 0.5 },
];
const T_SPIRAL_START = HOPS.reduce((a, h) => a + h.dur, 0) + 0.1;
const T_TOP = T_SPIRAL_START + T_SPIRAL;
const T_SETTLE = 0.7;
const T_GREEN = T_TOP + T_SETTLE + 0.3;
const GREEN_DUR = 2.6;
const RISE_DUR = 1.2;

const RIBBON = { r0: 4.5, r1: 0.3, y0: 0.15, y1: TREE_TOP - 0.1, turns: 4.5 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeBack = (x) => {
  const k = clamp01(x) - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
};

function weighted(palette) {
  return () => {
    let r = Math.random();
    for (const p of palette) if ((r -= p.w) <= 0) return p;
    return palette[0];
  };
}

const ICE = weighted([
  { c: new THREE.Color(0xdff0ff), w: 0.25 },
  { c: new THREE.Color(0x9fd0ff), w: 0.35 },
  { c: new THREE.Color(0x6aaeff), w: 0.3 },
  { c: new THREE.Color(0x3f80ff), w: 0.1 },
]);
const EVERGREEN = weighted([
  { c: new THREE.Color(0x1fbf6c), w: 0.42, s: 1 },
  { c: new THREE.Color(0x0e8a4a), w: 0.26, s: 1 },
  { c: new THREE.Color(0x4fe8a4), w: 0.12, s: 1 },
  { c: new THREE.Color(0xe6fff2), w: 0.1, s: 1 },
  { c: new THREE.Color(0xff2238), w: 0.06, s: 1.5 },
  { c: new THREE.Color(0xffc85a), w: 0.04, s: 1.3 },
]);

export class ChristmasTree {
  constructor() {
    this.group = new THREE.Group();
    this.spin = 0;
    this.baseSpeed = 0.14;
    this.lightMode = 'twinkle';
    this.ripples = [];
    this.hoverLocal = new THREE.Vector3();
    this.hoverAmt = 0;
    this.mouseSpeed = 0;
    this.introT = 0;
    this.hangers = [];
    this._starPos = new THREE.Vector3();
    this._rigPos = new THREE.Vector3();
    this._from = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._land = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this.groundAt = null;
    this.onLand = null;
    this.hops = null;
    this.landed = 0;
    this.lastLand = -9;
    this.lastStrength = 0;
    this._iceLight = new THREE.Color(0x9cc8ff);
    this._warmLight = new THREE.Color(0xffe2b8);

    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.buildRibbon();
    this.buildIntroFx();
    this.buildLightTree();
    this.buildOrnaments();
    this.buildStar();

    const hitGeo = new THREE.ConeGeometry(3.55, TREE_TOP - 0.6, 20, 1);
    hitGeo.translate(0, 0.6 + (TREE_TOP - 0.6) / 2, 0);
    this.hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.group.add(this.hitMesh);
  }

  replayIntro() {
    this.introT = 0;
    this.hops = null;
  }

  // The rig holds everything laid out relative to the camera, so a replay
  // starts in front of the viewer whatever the tree's current rotation.
  planIntro() {
    this.rig.rotation.y = -this.group.rotation.y;
    const ground = (x, z) => Math.max(0, this.groundAt ? this.groundAt(x, z) : 0) + LAND_LIFT;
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

  buildIntroFx() {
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

  land(hop) {
    const ring = this.rings[this.landed % this.rings.length];
    ring.position.set(hop.to.x, hop.to.y - LAND_LIFT + 0.04, hop.to.z);
    ring.material.uniforms.uT.value = 0;
    ring.material.uniforms.uStrength.value = hop.strength;
    ring.visible = true;
    this.lastLand = this.introT;
    this.lastStrength = hop.strength;
    this._land.copy(ring.position).applyAxisAngle(this._up, this.rig.rotation.y);
    this.ripple(this._land);
    this.group.localToWorld(this._land);
    this.onLand?.(this._land, hop.strength);
  }

  pushTrail(p) {
    const i = this.trailHead;
    this.trail.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
    this.trailStamp[i] = this.introT;
    this.trailHead = (i + 1) % TRAIL;
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.attributes.stamp.needsUpdate = true;
  }

  riseTime(y) {
    const k = clamp01((y - RIBBON.y0) / (RIBBON.y1 - RIBBON.y0));
    const arc = this.helixArc[Math.round(k * (this.helixArc.length - 1))];
    return T_SPIRAL_START + arc * T_SPIRAL - 0.35;
  }

  buildLightTree() {
    // "fixed" points (trunk) are always shown; "variable" ones (the tree body)
    // are shuffled so the density slider can show any random subset.
    const fixed = [];
    const variable = [];
    let bucket = variable;
    const push = (x, y, z, size) => {
      const fin = EVERGREEN();
      bucket.push([x, y, z, ICE().c, fin.c, size * fin.s]);
    };

    TIERS.forEach((t, ti) => {
      const h = t.yt - t.yb;
      const n = Math.round(t.r * h * 230);
      for (let i = 0; i < n; i++) {
        const u = 1 - Math.sqrt(Math.random());
        const y = t.yb + u * h;
        const a = Math.random() * Math.PI * 2;
        const wav = 0.1 * Math.sin(a * 11 + ti * 1.7) + 0.06 * Math.sin(a * 23 + ti * 3.9);
        const depth = Math.random() < 0.9 ? rand(0.92, 1.04) : rand(0.6, 0.9);
        const r = t.r * (1 - u) * (1 + (1 - u) * wav) * depth;
        const droop = u < 0.12 ? -(0.12 - u) * 2.2 * (0.6 + Math.max(0, wav) * 4) : 0;
        push(Math.cos(a) * r, y + droop, Math.sin(a) * r, rand(0.07, 0.13));
      }
    });

    TIERS.forEach((t, ti) => {
      const n = Math.round(t.r * 110);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const wav = 0.1 * Math.sin(a * 11 + ti * 1.7) + 0.06 * Math.sin(a * 23 + ti * 3.9);
        const r = t.r * (1.02 + wav) * rand(0.97, 1.03);
        const y = t.yb - 0.22 - Math.max(0, wav) * 1.4 + rand(-0.05, 0.05);
        push(Math.cos(a) * r, y, Math.sin(a) * r, rand(0.08, 0.13));
      }
    });

    bucket = fixed;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(0.15, 0.35);
      push(Math.cos(a) * r, rand(0.05, 1.3), Math.sin(a) * r, rand(0.04, 0.07));
    }

    for (let i = variable.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [variable[i], variable[j]] = [variable[j], variable[i]];
    }
    const pts = [];
    const ground = [];
    const ice = [];
    const fin = [];
    const sizes = [];
    const phases = [];
    const speeds = [];
    const rises = [];
    for (const [x, y, z, ci, cf, sz] of [...fixed, ...variable]) {
      pts.push(x, y, z);
      const a = Math.atan2(z, x) + rand(-0.6, 0.6);
      const r = Math.hypot(x, z) * rand(1.1, 2.2) + rand(0.3, 1.6);
      ground.push(Math.cos(a) * r, rand(0.1, 0.3), Math.sin(a) * r);
      ice.push(ci.r, ci.g, ci.b);
      fin.push(cf.r, cf.g, cf.b);
      sizes.push(sz);
      phases.push(Math.random() * Math.PI * 2);
      speeds.push(rand(0.8, 4));
      rises.push(this.riseTime(y) + rand(0, 0.45));
    }
    this.fixedCount = fixed.length;
    this.maxLights = variable.length;
    this.pointCount = pts.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('ground', new THREE.Float32BufferAttribute(ground, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(ice, 3));
    g.setAttribute('color2', new THREE.Float32BufferAttribute(fin, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(phases, 1));
    g.setAttribute('speed', new THREE.Float32BufferAttribute(speeds, 1));
    g.setAttribute('rise', new THREE.Float32BufferAttribute(rises, 1));

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) ripples.push(new THREE.Vector4(0, 0, 0, 99));
    this.uniforms = {
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uFront: { value: TREE_TOP + 1 },
      uScale: { value: 400 },
      uHover: { value: new THREE.Vector3() },
      uHoverAmt: { value: 0 },
      uMode: { value: 0 },
      uRip: { value: ripples },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        attribute float size; attribute float phase; attribute float speed; attribute float rise;
        attribute vec3 color; attribute vec3 color2; attribute vec3 ground;
        uniform float uTime, uIntro, uFront, uScale, uHoverAmt; uniform vec3 uHover; uniform int uMode;
        uniform vec4 uRip[${MAX_RIPPLES}];
        varying vec3 vColor;
        void main(){
          float k = clamp((uIntro - rise) / ${RISE_DUR.toFixed(2)}, 0.0, 1.0);
          float e = 1.0 - pow(1.0 - k, 3.0);
          float sw = (1.0 - e) * 1.4;
          vec3 p = mix(ground, position, e);
          p.xz = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * p.xz;

          float b;
          if (uMode == 0) {
            float s = sin(uTime * speed + phase);
            b = 0.45 + 0.55 * s * s;
            b += step(0.992, sin(uTime * speed * 0.37 + phase * 3.0)) * 0.8;
          } else if (uMode == 1) {
            float ang = atan(position.z, position.x);
            b = 0.2 + 1.1 * max(0.0, sin(position.y * 1.4 - uTime * 3.2 + ang));
          } else if (uMode == 2) {
            b = 1.0;
          } else {
            b = 0.06;
          }
          b *= mix(0.4, 1.0, e);

          vec3 dh = p - uHover;
          float hov = uHoverAmt * exp(-dot(dh, dh) / 1.1);
          p += normalize(dh + 1e-4) * hov * 0.35;
          float rip = 0.0;
          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            float t = uRip[i].w;
            if (t < 2.2) {
              vec3 dr = p - uRip[i].xyz;
              float r = exp(-pow(length(dr) - t * 5.5, 2.0) / 0.35) * (1.0 - t / 2.2);
              p += normalize(dr + 1e-4) * r * 0.45;
              rip = max(rip, r);
            }
          }
          float green = smoothstep(uFront - 0.7, uFront + 0.7, position.y);
          vec3 col = mix(mix(color, color2, green), vec3(1.0, 0.82, 0.45), clamp(rip, 0.0, 1.0));
          vColor = col * min(1.7, (b + hov * 2.2 + rip * 1.8) * 1.05);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = size * 1.7 * mix(0.6, 1.0, e) * (1.0 + hov * 1.1 + rip * 0.6) * (0.75 + 0.25 * b);
          gl_PointSize = min(64.0, sz * uScale / max(0.1, -mv.z));
        }`,
      fragmentShader: `
        varying vec3 vColor;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float core = 1.0 - smoothstep(0.0, 0.13, d);
          float halo = exp(-d * d * 26.0) * 0.55;
          float a = core + halo * (1.0 - core);
          gl_FragColor = vec4(vColor * (core * 1.25 + halo * 0.6), a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.group.add(this.points);
  }

  setScale(v) {
    this.uniforms.uScale.value = v;
    this.trailUniforms.uScale.value = v;
  }

  setLightCount(n) {
    this.lightCount = Math.max(0, Math.min(this.maxLights, Math.round(n)));
    this.points.geometry.setDrawRange(0, this.fixedCount + this.lightCount);
  }

  makeHanger(point, length) {
    const pivot = new THREE.Group();
    pivot.position.copy(point);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, length, 4), new THREE.MeshBasicMaterial({ color: 0xcfe6ff }));
    string.position.y = -length / 2;
    pivot.add(string);
    pivot.scale.setScalar(0.001);
    pivot.userData = { ax: 0, az: 0, vx: 0, vz: 0, reveal: T_GREEN + rand(0.6, GREEN_DUR + 0.4) };
    return pivot;
  }

  rimPoint(minTier, maxTier, drop, clearance) {
    const ti = minTier + ((Math.random() * (maxTier - minTier + 1)) | 0);
    const t = TIERS[ti];
    const h = t.yt - t.yb;
    const y = t.yb + rand(0.05, 0.35) * h;
    const a = Math.random() * Math.PI * 2;
    let r = (t.r * (t.yt - y)) / h;
    const yb = y - drop;
    r = Math.max(r * 0.97, surfaceRadius(yb) + clearance);
    return { p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), a };
  }

  buildOrnaments() {
    const crystalGeo = new THREE.LatheGeometry(
      [new THREE.Vector2(0, -0.42), new THREE.Vector2(0.1, -0.16), new THREE.Vector2(0.12, -0.02), new THREE.Vector2(0.07, 0.08), new THREE.Vector2(0, 0.12)],
      6,
    );
    crystalGeo.computeVertexNormals();
    const crystal = new THREE.MeshPhysicalMaterial({
      color: 0xe4f4ff,
      emissive: 0x2a5a88,
      emissiveIntensity: 0.7,
      metalness: 0.15,
      roughness: 0.04,
      clearcoat: 1,
      iridescence: 0.8,
      iridescenceIOR: 1.6,
      envMapIntensity: 3,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xe2ad48, emissive: 0x3a2204, metalness: 1, roughness: 0.18, clearcoat: 1 });
    const ballGeo = new THREE.SphereGeometry(0.13, 24, 16);
    const ringGeo = new THREE.TorusGeometry(0.22, 0.012, 8, 48);

    const placed = [];
    let tries = 0;
    while (placed.length < 18 && tries++ < 600) {
      const isCrystal = placed.length % 2 === 0;
      const L = rand(0.12, 0.26);
      const drop = L + (isCrystal ? 0.56 : 0.3);
      const { p } = this.rimPoint(0, 5, drop, isCrystal ? 0.16 : 0.26);
      if (placed.some((q) => q.distanceTo(p) < 1.0)) continue;
      placed.push(p);
      const pivot = this.makeHanger(p, L);
      if (isCrystal) {
        const m = new THREE.Mesh(crystalGeo, crystal);
        m.position.y = -L - 0.12;
        m.rotation.y = Math.random() * Math.PI;
        pivot.add(m);
      } else {
        const ball = new THREE.Mesh(ballGeo, goldMat);
        ball.position.y = -L - 0.13;
        ball.castShadow = true;
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.position.y = ball.position.y;
        ring.rotation.set(Math.PI / 2 - 0.45, 0, rand(-0.3, 0.3));
        pivot.add(ball, ring);
      }
      this.group.add(pivot);
      this.hangers.push(pivot);
    }
  }

  makeStarGeometry(R = 0.46, r = 0.2, depth = 0.2) {
    const outline = [];
    for (let i = 0; i < 10; i++) {
      const ang = Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? R : r;
      outline.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, 0));
    }
    const front = new THREE.Vector3(0, 0, depth);
    const back = new THREE.Vector3(0, 0, -depth);
    const pos = [];
    const col = [];
    for (let i = 0; i < 10; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % 10];
      pos.push(front.x, front.y, front.z, a.x, a.y, a.z, b.x, b.y, b.z);
      pos.push(back.x, back.y, back.z, b.x, b.y, b.z, a.x, a.y, a.z);
      const k = i % 2 ? 1.0 : 0.72;
      for (let j = 0; j < 6; j++) col.push(k, k, k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  buildStar() {
    const geo = this.makeStarGeometry();
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xf2f8ff,
      vertexColors: true,
      emissive: 0xa9ccff,
      emissiveIntensity: 1.1,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      envMapIntensity: 2.5,
      flatShading: true,
    });
    this.star = new THREE.Group();
    this.star.position.y = TREE_TOP + 0.32;
    const starMesh = new THREE.Mesh(geo, mat);
    this.starMesh = starMesh;
    this.star.add(starMesh);

    const glow = makeGlowTexture();
    const sprite = (map, color, scale, opacity = 1) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      );
      sp.scale.setScalar(scale);
      this.star.add(sp);
      return sp;
    };
    this.halo = sprite(glow, new THREE.Color(0.75, 1.0, 1.5), 3.0);
    this.core = sprite(makeGlowTexture('rgba(255,255,255,1)', 'rgba(220,235,255,0.5)'), new THREE.Color(2.2, 2.4, 2.6), 1.15);
    const raysTex = makeRaysTexture();
    this.rays = sprite(raysTex, new THREE.Color(1.0, 1.3, 1.7), 3.8, 0.8);
    this.rays2 = sprite(raysTex, new THREE.Color(1.5, 1.7, 1.9), 2.6, 0.5);
    this.flare = sprite(makeFlareTexture(), new THREE.Color(1.8, 2.0, 2.3), 4.6, 0.7);
    this.glintT = 2;

    const pl = new THREE.PointLight(0xd8e8ff, 18, 16, 1.6);
    pl.position.set(0, 0.2, 1.4);
    this.star.add(pl);
    const facetLight = new THREE.PointLight(0xfff1cc, 3, 3, 2);
    facetLight.position.set(0.6, 0.8, 1.0);
    this.star.add(facetLight);
    this.group.add(this.star);

    this.innerLight = new THREE.PointLight(0xffe2b8, 9, 9, 1.6);
    this.innerLight.position.set(0, 4, 0);
    this.group.add(this.innerLight);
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

  updateIntro(dt) {
    if (!this.hops) this.planIntro();
    this.introT += dt;
    const it = this.introT;
    const rp = this._rigPos;

    while (this.landed < this.hops.length && it >= this.hops[this.landed].start + this.hops[this.landed].dur) {
      this.land(this.hops[this.landed]);
      this.landed++;
    }
    const draw = clamp01((it - T_SPIRAL_START) / T_SPIRAL);
    this.ribbonUniforms.uDraw.value = draw;
    if (this.landed < this.hops.length) {
      const h = this.hops[this.landed];
      const k = clamp01((it - h.start) / h.dur);
      if (h.h === 0) {
        rp.lerpVectors(h.from, h.to, k);
        rp.y = h.from.y + (h.to.y - h.from.y) * k * k;
      } else {
        rp.lerpVectors(h.from, h.to, k);
        rp.y += 4 * h.h * k * (1 - k);
      }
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

    this._starPos.copy(rp).applyAxisAngle(this._up, this.rig.rotation.y);
    const top = TREE_TOP + 0.32;
    const s = easeOut((it - T_TOP) / T_SETTLE);
    const sp = this._starPos;
    this.star.position.set(sp.x * (1 - s), sp.y + (top - sp.y) * s, sp.z * (1 - s));
    const base = 0.5 + 0.5 * easeBack((it - T_TOP) / T_SETTLE);
    const squash = Math.exp(-(it - this.lastLand) * 14) * this.lastStrength * 0.45;
    this.star.scale.set(base * (1 + squash * 0.6), base * (1 - squash), base * (1 + squash * 0.6));

    const green = clamp01((it - T_GREEN) / GREEN_DUR);
    this.uniforms.uIntro.value = it;
    this.uniforms.uFront.value = TREE_TOP + 1 - green * (TREE_TOP + 2.5);
    this.innerLight.color.copy(this._iceLight).lerp(this._warmLight, green);
    return green;
  }

  update(dt, t) {
    this.spin *= Math.pow(0.12, dt);
    const spinUp = clamp01((this.introT - T_SPIRAL_START) / 1.5);
    this.group.rotation.y += (this.baseSpeed * spinUp + this.spin) * dt;
    this.updateIntro(dt);
    this.ribbonUniforms.uTime.value = t;

    this.hoverAmt += ((this.hoverTarget || 0) - this.hoverAmt) * Math.min(1, dt * 8);

    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 2.2);
    const u = this.uniforms;
    u.uTime.value = t;
    u.uHover.value.copy(this.hoverLocal);
    u.uHoverAmt.value = this.hoverAmt;
    u.uMode.value = MODES[this.lightMode] ?? 0;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      if (r) u.uRip.value[i].set(r.o.x, r.o.y, r.o.z, r.t);
      else u.uRip.value[i].w = 99;
    }

    const hp = this.hoverLocal;
    for (const h of this.hangers) {
      const ud = h.userData;
      h.scale.setScalar(Math.max(0.001, easeBack((this.introT - ud.reveal) / 0.6)));
      if (this.hoverAmt > 0.05 && this.mouseSpeed > 0.5) {
        const d = h.position.distanceTo(hp);
        if (d < 1.1) {
          const f = (1.1 - d) * Math.min(this.mouseSpeed, 12) * 0.25 * this.hoverAmt;
          ud.vx += (Math.random() - 0.5) * f;
          ud.vz += (Math.random() - 0.5) * f;
        }
      }
      const k = 9;
      const damp = 1.4;
      ud.vx += (-k * ud.ax - damp * ud.vx) * dt;
      ud.vz += (-k * ud.az - damp * ud.vz + this.spin * 0.6) * dt;
      ud.ax += ud.vx * dt;
      ud.az += ud.vz * dt;
      ud.ax = Math.max(-0.9, Math.min(0.9, ud.ax));
      ud.az = Math.max(-0.9, Math.min(0.9, ud.az));
      h.rotation.x = ud.ax;
      h.rotation.z = ud.az;
    }

    this.star.rotation.y = -this.group.rotation.y + Math.sin(t * 0.9) * 0.5;
    const pulse = 1 + Math.sin(t * 2.2) * 0.08;
    this.glintT -= dt;
    if (this.glintT < -0.5) this.glintT = 2 + Math.random() * 3;
    const glint = this.glintT < 0 ? Math.sin((-this.glintT / 0.5) * Math.PI) : 0;
    this.halo.scale.setScalar(3.0 * pulse * (1 + this.hoverAmt * 0.15));
    this.core.scale.setScalar(1.15 * (1 + Math.sin(t * 5.3) * 0.06 + glint * 0.35));
    this.rays.material.rotation = t * 0.15;
    this.rays.material.opacity = 0.7 + Math.sin(t * 1.3) * 0.15;
    this.rays2.material.rotation = -t * 0.22 + 0.2;
    this.rays2.material.opacity = 0.45 + Math.sin(t * 1.9 + 1) * 0.15;
    this.flare.material.rotation = Math.sin(t * 0.4) * 0.12;
    this.flare.material.opacity = 0.45 + Math.sin(t * 2.7) * 0.1 + glint * 0.55;
    this.flare.scale.setScalar(4.6 * (1 + glint * 0.4));
  }
}
