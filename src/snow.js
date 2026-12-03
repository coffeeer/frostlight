import * as THREE from 'three';

const MAX_FLAKES = 16000;
const SIZE = 40;
const N = 140;
const CELL = SIZE / N;
const HALF = SIZE / 2;
const HMAX = 1.5;
const TALUS = 0.05;
const SPAWN_TOP = 17;

export class SnowSystem {
  constructor(scene) {
    this.scene = scene;
    this.intensity = 0;
    this.quality = 1;
    this.wind = 0.15;
    this.heights = new Float32Array((N + 1) * (N + 1));
    this.dirty = true;
    this.relaxTimer = 0;
    this.frame = 0;
    this.time = { value: 0 };

    this.cover = new Float32Array((N + 1) * (N + 1));
    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const x = -HALF + ix * CELL;
        const z = -HALF + iz * CELL;
        const r = Math.hypot(x, z);
        const canopy = r < 2.2 ? 0.2 : r < 3.4 ? 0.2 + ((r - 2.2) / 1.2) * 0.8 : 1;
        const n = 0.85 + 0.15 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) * Math.cos(z * 0.6 - x * 0.2);
        const edge = Math.min(1, Math.max(0, (HALF - Math.max(Math.abs(x), Math.abs(z))) / 6), Math.max(0, (z + HALF - 1) / 15));
        this.cover[iz * (N + 1) + ix] = canopy * n * edge * edge * (3 - 2 * edge);
      }
    }

    this.buildFlakes();
    this.buildGround();
  }

  buildFlakes() {
    this.fp = new Float32Array(MAX_FLAKES * 3);
    this.fSpeed = new Float32Array(MAX_FLAKES);
    this.fPhase = new Float32Array(MAX_FLAKES);
    this.fAlive = new Uint8Array(MAX_FLAKES);
    this.fAlpha = new Float32Array(MAX_FLAKES);
    this.span = 0;
    const sizes = new Float32Array(MAX_FLAKES);
    for (let i = 0; i < MAX_FLAKES; i++) {
      this.fp[i * 3 + 1] = -1000;
      this.fSpeed[i] = 0.9 + Math.random() * 1.4;
      this.fPhase[i] = Math.random() * 100;
      sizes[i] = 0.035 + Math.pow(Math.random(), 3) * 0.07;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.fp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.fAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.flakeGeo = g;
    this.flakeMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: `
        attribute float size; attribute float alpha; uniform float uScale; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float dz = -mv.z;
          gl_PointSize = clamp(size * uScale / max(dz, 0.1), 0.0, 9.0);
          vA = alpha * smoothstep(2.0, 6.0, dz) * (1.0 - smoothstep(30.0, 55.0, dz));
        }`,
      fragmentShader: `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = (1.0 - smoothstep(0.05, 0.5, d));
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), a * 0.85 * vA);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.flakes = new THREE.Points(g, this.flakeMat);
    this.flakes.frustumCulled = false;
    this.scene.add(this.flakes);
  }

  spawn(i, anywhere) {
    const i3 = i * 3;
    this.fp[i3] = (Math.random() * 2 - 1) * 19;
    this.fp[i3 + 1] = anywhere ? Math.random() * SPAWN_TOP : SPAWN_TOP + Math.random() * 4;
    this.fp[i3 + 2] = -15 + Math.random() * 31;
    this.fAlpha[i] = anywhere ? 0 : 1;
  }

  setIntensity(v) {
    const was = this.intensity;
    this.intensity = v;
    if (v > was) {
      const from = Math.floor(MAX_FLAKES * this.quality * was * was);
      const to = Math.floor(MAX_FLAKES * this.quality * v * v);
      for (let i = from; i < to; i++) {
        if (!this.fAlive[i]) {
          this.fAlive[i] = 1;
          this.spawn(i, true);
        }
      }
    }
  }

  setScale(v) {
    this.flakeMat.uniforms.uScale.value = v;
  }

  buildGround() {
    const verts = (N + 1) * (N + 1);
    const pos = new Float32Array(verts * 3);
    const col = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2);
    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const i = iz * (N + 1) + ix;
        pos[i * 3] = -HALF + ix * CELL;
        pos[i * 3 + 1] = 0;
        pos[i * 3 + 2] = -HALF + iz * CELL;
        uv[i * 2] = ix / N;
        uv[i * 2 + 1] = iz / N;
      }
    }
    const idx = [];
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const a = iz * (N + 1) + ix;
        const b = a + 1;
        const c = a + (N + 1);
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.groundGeo = g;

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
    const timeU = this.time;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeU;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWPos; uniform float uTime;
          float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 cell = floor(vWPos * 26.0);
            float g = h31(cell);
            float tw = 0.5 + 0.5 * sin(uTime * 2.5 + g * 80.0);
            float snowAmt = smoothstep(0.2, 0.6, vColor.b);
            totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * step(0.982, g) * tw * snowAmt * 2.2;
            totalEmissiveRadiance += vec3(0.02, 0.05, 0.11) * snowAmt;
            totalEmissiveRadiance += vec3(0.6, 0.8, 1.0) * step(0.99, g) * tw * (1.0 - snowAmt) * 1.4;
          }`,
        );
    };
    this.ground = new THREE.Mesh(g, mat);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0a1a34, roughness: 0.35, metalness: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.groundColor = new THREE.Color(0x0b1c38);
    this.snowColor = new THREE.Color(0x8fbaf0);
    this.snowShade = new THREE.Color(0x4a74b4);
    this.updateGroundMesh(true);
  }

  idx(ix, iz) {
    return iz * (N + 1) + ix;
  }

  heightAtCell(x, z) {
    const ix = Math.round((x + HALF) / CELL);
    const iz = Math.round((z + HALF) / CELL);
    if (ix < 0 || iz < 0 || ix > N || iz > N) return 0;
    return this.heights[iz * (N + 1) + ix];
  }

  getHeight(x, z) {
    const fx = (x + HALF) / CELL;
    const fz = (z + HALF) / CELL;
    if (fx < 0 || fz < 0 || fx >= N || fz >= N) return 0;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const h = this.heights;
    const a = h[this.idx(ix, iz)];
    const b = h[this.idx(ix + 1, iz)];
    const c = h[this.idx(ix, iz + 1)];
    const d = h[this.idx(ix + 1, iz + 1)];
    return a * (1 - tx) * (1 - tz) + b * tx * (1 - tz) + c * (1 - tx) * tz + d * tx * tz;
  }

  inBounds(x, z) {
    return Math.abs(x) < HALF - 0.5 && Math.abs(z) < HALF - 0.5;
  }

  deposit(x, z, amount) {
    const ix = Math.round((x + HALF) / CELL);
    const iz = Math.round((z + HALF) / CELL);
    if (ix < 1 || iz < 1 || ix >= N || iz >= N) return;
    const h = this.heights;
    const i = iz * (N + 1) + ix;
    const dh = amount / (CELL * CELL);
    h[i] = Math.min(HMAX, h[i] + dh * 0.5);
    h[i - 1] = Math.min(HMAX, h[i - 1] + dh * 0.125);
    h[i + 1] = Math.min(HMAX, h[i + 1] + dh * 0.125);
    h[i - (N + 1)] = Math.min(HMAX, h[i - (N + 1)] + dh * 0.125);
    h[i + (N + 1)] = Math.min(HMAX, h[i + (N + 1)] + dh * 0.125);
    this.dirty = true;
  }

  /**
   * Remove snow in a circular brush. Returns removed volume.
   * depth: max height removed at the center this call. maxVol: volume cap.
   */
  dig(x, z, radius, depth, maxVol = Infinity) {
    const h = this.heights;
    const r2 = radius * radius;
    const ix0 = Math.max(0, Math.floor((x - radius + HALF) / CELL));
    const ix1 = Math.min(N, Math.ceil((x + radius + HALF) / CELL));
    const iz0 = Math.max(0, Math.floor((z - radius + HALF) / CELL));
    const iz1 = Math.min(N, Math.ceil((z + radius + HALF) / CELL));
    let vol = 0;
    const area = CELL * CELL;
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = -HALF + ix * CELL - x;
        const wz = -HALF + iz * CELL - z;
        const d2 = wx * wx + wz * wz;
        if (d2 > r2) continue;
        const i = iz * (N + 1) + ix;
        const fall = 1 - d2 / r2;
        let rem = Math.min(h[i], depth * fall);
        if (vol + rem * area > maxVol) rem = Math.max(0, (maxVol - vol) / area);
        h[i] -= rem;
        vol += rem * area;
      }
    }
    if (vol > 0) this.dirty = true;
    return vol;
  }

  groundPoint(ray, out = new THREE.Vector3()) {
    if (Math.abs(ray.direction.y) < 1e-4) return null;
    let t = -ray.origin.y / ray.direction.y;
    if (t < 0) return null;
    for (let k = 0; k < 4; k++) {
      ray.at(t, out);
      const hh = this.getHeight(out.x, out.z);
      t = (hh - ray.origin.y) / ray.direction.y;
    }
    ray.at(t, out);
    return out;
  }

  /** talus relaxation: lets steep snow slide so holes/piles look natural */
  relax() {
    const h = this.heights;
    const W = N + 1;
    for (let iz = 1; iz < N; iz++) {
      for (let ix = 1; ix < N; ix++) {
        const i = iz * W + ix;
        const hi = h[i];
        const right = i + 1;
        const down = i + W;
        let d = hi - h[right];
        if (d > TALUS) {
          const m = (d - TALUS) * 0.25;
          h[i] -= m;
          h[right] += m;
        } else if (d < -TALUS) {
          const m = (-d - TALUS) * 0.25;
          h[i] += m;
          h[right] -= m;
        }
        d = h[i] - h[down];
        if (d > TALUS) {
          const m = (d - TALUS) * 0.25;
          h[i] -= m;
          h[down] += m;
        } else if (d < -TALUS) {
          const m = (-d - TALUS) * 0.25;
          h[i] += m;
          h[down] -= m;
        }
      }
    }
  }

  updateGroundMesh(force) {
    if (!this.dirty && !force) return;
    this.dirty = false;
    const pos = this.groundGeo.attributes.position.array;
    const col = this.groundGeo.attributes.color.array;
    const h = this.heights;
    const gc = this.groundColor;
    const sc = this.snowColor;
    const sh = this.snowShade;
    for (let i = 0; i < h.length; i++) {
      const hh = h[i];
      pos[i * 3 + 1] = hh;
      let k = hh / 0.1;
      k = k > 1 ? 1 : k * k * (3 - 2 * k);
      const deep = Math.min(1, hh / 0.6);
      const r = sh.r + (sc.r - sh.r) * deep;
      const g = sh.g + (sc.g - sh.g) * deep;
      const b = sh.b + (sc.b - sh.b) * deep;
      col[i * 3] = gc.r + (r - gc.r) * k;
      col[i * 3 + 1] = gc.g + (g - gc.g) * k;
      col[i * 3 + 2] = gc.b + (b - gc.b) * k;
    }
    this.groundGeo.attributes.position.needsUpdate = true;
    this.groundGeo.attributes.color.needsUpdate = true;
    this.groundGeo.computeVertexNormals();
  }

  /** Snow builds up to a depth that follows the snowfall slider and slowly melts back when it is lowered. */
  accumulate(dt) {
    const rate = 0.0048 * this.intensity * this.intensity * dt;
    const level = 0.3 + 0.7 * Math.min(1, this.intensity / 0.4);
    const melt = 0.05 * dt;
    const h = this.heights;
    const c = this.cover;
    let changed = false;
    for (let i = 0; i < h.length; i++) {
      const cap = HMAX * Math.min(1, c[i] * 1.6) * level;
      const v = h[i];
      if (v > cap) {
        h[i] = Math.max(cap, v - melt);
        changed = true;
      } else if (rate > 0 && v < cap) {
        const nv = v + rate * c[i];
        h[i] = nv > cap ? cap : nv;
        changed = true;
      }
    }
    if (changed) this.dirty = true;
  }

  update(dt, t) {
    this.time.value = t;
    const target = Math.floor(MAX_FLAKES * this.quality * this.intensity * this.intensity);
    const fp = this.fp;
    const dep = 0.0022;
    this.accumulate(dt);
    const windX = this.wind + Math.sin(t * 0.15) * 0.25;
    const alpha = this.fAlpha;
    const span = Math.max(target, this.span);
    let last = 0;
    for (let i = 0; i < span; i++) {
      const i3 = i * 3;
      if (!this.fAlive[i]) {
        if (i < target) {
          this.fAlive[i] = 1;
          this.spawn(i, false);
          last = i + 1;
        }
        continue;
      }
      if (i >= target) {
        alpha[i] -= dt * 2;
        if (alpha[i] <= 0) {
          this.fAlive[i] = 0;
          fp[i3 + 1] = -1000;
          continue;
        }
      } else if (alpha[i] < 1) {
        alpha[i] = Math.min(1, alpha[i] + dt * 1.5);
      }
      last = i + 1;
      const ph = this.fPhase[i];
      const sp = this.fSpeed[i];
      fp[i3] += (Math.sin(t * 0.7 + ph) * 0.35 + windX) * dt;
      fp[i3 + 1] -= sp * dt;
      fp[i3 + 2] += Math.cos(t * 0.5 + ph * 1.3) * 0.25 * dt;
      const y = fp[i3 + 1];
      if (y < 1.6) {
        const x = fp[i3];
        const z = fp[i3 + 2];
        if (y <= this.heightAtCell(x, z)) {
          const rr = x * x + z * z;
          const cover = rr < 4.5 ? 0.25 : rr < 9 ? 0.6 : 1;
          this.deposit(x, z, dep * cover);
          if (i < target) this.spawn(i, false);
          else {
            this.fAlive[i] = 0;
            fp[i3 + 1] = -1000;
          }
        }
      }
    }
    this.span = last;
    this.flakeGeo.setDrawRange(0, last);
    this.flakeGeo.attributes.position.needsUpdate = true;
    this.flakeGeo.attributes.alpha.needsUpdate = true;

    this.relaxTimer += dt;
    if (this.relaxTimer > 0.12) {
      this.relaxTimer = 0;
      this.relax();
      this.dirty = true;
    }
    this.frame++;
    if (this.frame % 2 === 0) this.updateGroundMesh();
  }

  get maxSnow() {
    return HMAX;
  }
}
