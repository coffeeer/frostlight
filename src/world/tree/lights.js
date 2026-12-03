import * as THREE from 'three';
import { rand } from '../../core/math.js';
import { TIERS, TREE_TOP } from './shape.js';
import { RISE_DUR } from './timeline.js';

const MODES = { twinkle: 0, wave: 1, steady: 2, off: 3 };
export const MAX_RIPPLES = 4;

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

export class TreeLights {
  constructor(riseTime) {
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
      rises.push(riseTime(y) + rand(0, 0.45));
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
  }

  setScale(v) {
    this.uniforms.uScale.value = v;
  }

  setLightCount(n) {
    this.lightCount = Math.max(0, Math.min(this.maxLights, Math.round(n)));
    this.points.geometry.setDrawRange(0, this.fixedCount + this.lightCount);
  }

  update(t, intro, green, mode, hoverLocal, hoverAmt, ripples) {
    const u = this.uniforms;
    u.uTime.value = t;
    u.uIntro.value = intro;
    u.uFront.value = TREE_TOP + 1 - green * (TREE_TOP + 2.5);
    u.uHover.value.copy(hoverLocal);
    u.uHoverAmt.value = hoverAmt;
    u.uMode.value = MODES[mode] ?? 0;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = ripples[i];
      if (r) u.uRip.value[i].set(r.o.x, r.o.y, r.o.z, r.t);
      else u.uRip.value[i].w = 99;
    }
  }
}
