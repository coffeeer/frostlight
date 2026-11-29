import * as THREE from 'three';

export class Particles3D {
  constructor(scene, { max = 3000, additive = true } = {}) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max).fill(1);
    this.maxLife = new Float32Array(max).fill(1);
    this.baseSize = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.alive = new Uint8Array(max);
    this.aliveCount = 0;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry = g;

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 }, uAdd: { value: additive ? 1 : 0 } },
      vertexShader: `
        attribute float size; attribute float alpha; attribute vec3 color;
        uniform float uScale; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(64.0, size * uScale / max(0.1, -mv.z));
          vColor = color; vAlpha = alpha;
        }`,
      fragmentShader: `
        uniform float uAdd; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c);
          if (d > 0.5) discard;
          float core = (1.0 - smoothstep(0.0, 0.5, d));
          float a = uAdd > 0.5 ? pow(core, 1.6) : (1.0 - smoothstep(0.25, 0.5, d));
          float flare = uAdd > 0.5 ? max(0.0, 1.0 - abs(c.x)*14.0) * (1.0 - smoothstep(0.0, 0.5, abs(c.y))) + max(0.0, 1.0 - abs(c.y)*14.0) * (1.0 - smoothstep(0.0, 0.5, abs(c.x))) : 0.0;
          gl_FragColor = vec4(vColor * (1.0 + flare*0.8), (a + flare*0.6) * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: !additive,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this._c = new THREE.Color();
  }

  setScale(v) {
    this.material.uniforms.uScale.value = v;
  }

  emit(o) {
    const n = o.count ?? 20;
    const colors = o.colors ?? ['#ffffff'];
    const speed = o.speed ?? 2;
    const spread = o.spread ?? 0;
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      if (!this.alive[i]) this.aliveCount++;
      this.alive[i] = 1;
      const i3 = i * 3;
      const sx = typeof spread === 'number' ? spread : spread.x;
      const sy = typeof spread === 'number' ? spread : spread.y;
      const sz = typeof spread === 'number' ? spread : spread.z;
      this.pos[i3] = o.position.x + (Math.random() - 0.5) * sx;
      this.pos[i3 + 1] = o.position.y + (Math.random() - 0.5) * sy;
      this.pos[i3 + 2] = o.position.z + (Math.random() - 0.5) * sz;
      let vx = Math.random() * 2 - 1;
      let vy = Math.random() * 2 - 1;
      let vz = Math.random() * 2 - 1;
      const l = Math.hypot(vx, vy, vz) || 1;
      const s = speed * (0.3 + Math.random() * 0.7);
      vx = (vx / l) * s;
      vy = (vy / l) * s;
      vz = (vz / l) * s;
      if (o.dir) {
        vx += o.dir.x;
        vy += o.dir.y;
        vz += o.dir.z;
      }
      this.vel[i3] = vx;
      this.vel[i3 + 1] = vy;
      this.vel[i3 + 2] = vz;
      this._c.set(colors[(Math.random() * colors.length) | 0]).multiplyScalar(o.intensity ?? 1);
      this.col[i3] = this._c.r;
      this.col[i3 + 1] = this._c.g;
      this.col[i3 + 2] = this._c.b;
      this.baseSize[i] = (o.size ?? 0.2) * (0.5 + Math.random() * 0.8);
      this.life[i] = 0;
      this.maxLife[i] = (o.life ?? 1) * (0.6 + Math.random() * 0.6);
      this.grav[i] = o.gravity ?? -2;
      this.drag[i] = o.drag ?? 1.5;
    }
  }

  update(dt) {
    if (this.aliveCount === 0) return;
    const { pos, vel, life, maxLife, alive, size, alpha, baseSize, grav, drag } = this;
    let count = 0;
    for (let i = 0; i < this.max; i++) {
      if (!alive[i]) continue;
      life[i] += dt;
      const k = life[i] / maxLife[i];
      if (k >= 1) {
        alive[i] = 0;
        size[i] = 0;
        alpha[i] = 0;
        continue;
      }
      count++;
      const i3 = i * 3;
      const d = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= d;
      vel[i3 + 1] = vel[i3 + 1] * d + grav[i] * dt;
      vel[i3 + 2] *= d;
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      const tw = 0.75 + 0.25 * Math.sin(life[i] * 30 + i);
      size[i] = baseSize[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) * 0.6);
      alpha[i] = (1 - k) * tw;
    }
    this.aliveCount = count;
    const a = this.geometry.attributes;
    a.position.needsUpdate = true;
    a.color.needsUpdate = true;
    a.size.needsUpdate = true;
    a.alpha.needsUpdate = true;
  }
}
