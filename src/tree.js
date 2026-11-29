import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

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

    this.buildBase();
    this.buildLightTree();
    this.buildOrnaments();
    this.buildStockings();
    this.buildStar();

    const hitGeo = new THREE.ConeGeometry(3.55, TREE_TOP - 0.6, 20, 1);
    hitGeo.translate(0, 0.6 + (TREE_TOP - 0.6) / 2, 0);
    this.hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.group.add(this.hitMesh);
  }

  buildBase() {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 0.08, 40),
      new THREE.MeshPhysicalMaterial({ color: 0x7a0f1d, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(0xff6b7d), sheenRoughness: 0.5 }),
    );
    skirt.position.y = 0.04;
    skirt.receiveShadow = true;
    this.group.add(skirt);
  }

  buildLightTree() {
    const pts = [];
    const cols = [];
    const sizes = [];
    const phases = [];
    const speeds = [];

    const palette = [
      { c: new THREE.Color(0xfff7ea), w: 0.56 },
      { c: new THREE.Color(0xe8f1ff), w: 0.16 },
      { c: new THREE.Color(0x45ff86), w: 0.1 },
      { c: new THREE.Color(0xff3448), w: 0.09 },
      { c: new THREE.Color(0xffc53a), w: 0.09 },
    ];
    const pickColor = () => {
      let r = Math.random();
      for (const p of palette) if ((r -= p.w) <= 0) return p.c;
      return palette[0].c;
    };
    // "fixed" points (trunk, garland) are always shown; "variable" ones (the
    // tree body) are shuffled so the density slider can show any random subset.
    const fixed = [];
    const variable = [];
    let bucket = variable;
    const push = (x, y, z, color, size) => {
      bucket.push([x, y, z, color, size]);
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
        push(Math.cos(a) * r, y + droop, Math.sin(a) * r, pickColor(), rand(0.07, 0.13));
      }
    });

    TIERS.forEach((t, ti) => {
      const n = Math.round(t.r * 110);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const wav = 0.1 * Math.sin(a * 11 + ti * 1.7) + 0.06 * Math.sin(a * 23 + ti * 3.9);
        const r = t.r * (1.02 + wav) * rand(0.97, 1.03);
        const y = t.yb - 0.22 - Math.max(0, wav) * 1.4 + rand(-0.05, 0.05);
        push(Math.cos(a) * r, y, Math.sin(a) * r, pickColor(), rand(0.08, 0.13));
      }
    });

    bucket = fixed;
    const warm = new THREE.Color(0xffa860).multiplyScalar(0.5);
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(0.15, 0.35);
      push(Math.cos(a) * r, rand(0.05, 1.3), Math.sin(a) * r, warm, rand(0.04, 0.07));
    }

    const gold = new THREE.Color(0xffd27a);
    for (let i = 0; i < 180; i++) {
      const k = i / 180;
      const y = 1.2 + k * (TREE_TOP - 1.6);
      const a = k * Math.PI * 2 * 5.5;
      const r = surfaceRadius(y) * 1.02 + 0.04;
      push(Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.03, Math.sin(a) * r, gold, 0.045);
    }

    for (let i = variable.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [variable[i], variable[j]] = [variable[j], variable[i]];
    }
    for (const [x, y, z, c, sz] of [...fixed, ...variable]) {
      pts.push(x, y, z);
      cols.push(c.r, c.g, c.b);
      sizes.push(sz);
      phases.push(Math.random() * Math.PI * 2);
      speeds.push(rand(0.8, 4));
    }
    this.fixedCount = fixed.length;
    this.maxLights = variable.length;
    this.pointCount = pts.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(phases, 1));
    g.setAttribute('speed', new THREE.Float32BufferAttribute(speeds, 1));

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) ripples.push(new THREE.Vector4(0, 0, 0, 99));
    this.uniforms = {
      uTime: { value: 0 },
      uScale: { value: 400 },
      uHover: { value: new THREE.Vector3() },
      uHoverAmt: { value: 0 },
      uMode: { value: 0 },
      uRip: { value: ripples },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        attribute float size; attribute float phase; attribute float speed; attribute vec3 color;
        uniform float uTime, uScale, uHoverAmt; uniform vec3 uHover; uniform int uMode;
        uniform vec4 uRip[${MAX_RIPPLES}];
        varying vec3 vColor; varying float vGlow;
        void main(){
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
          float d2 = dot(position - uHover, position - uHover);
          float hov = uHoverAmt * exp(-d2 / 1.1);
          float rip = 0.0;
          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            float t = uRip[i].w;
            if (t < 2.2) {
              float d = distance(position, uRip[i].xyz);
              rip = max(rip, exp(-pow(d - t * 5.5, 2.0) / 0.35) * (1.0 - t / 2.2));
            }
          }
          vec3 col = mix(color, vec3(1.0, 0.82, 0.45), clamp(rip, 0.0, 1.0));
          float inten = min(1.7, (b + hov * 2.2 + rip * 1.8) * 1.05);
          vColor = col * inten;
          vGlow = hov + rip;

          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = size * 1.7 * (1.0 + hov * 1.1 + rip * 0.6) * (0.75 + 0.25 * b);
          gl_PointSize = min(64.0, sz * uScale / max(0.1, -mv.z));
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vGlow;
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
  }

  setLightCount(n) {
    this.lightCount = Math.max(0, Math.min(this.maxLights, Math.round(n)));
    this.points.geometry.setDrawRange(0, this.fixedCount + this.lightCount);
  }

  makeHanger(point, length) {
    const pivot = new THREE.Group();
    pivot.position.copy(point);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, length, 4), new THREE.MeshBasicMaterial({ color: 0xd8c08a }));
    string.position.y = -length / 2;
    pivot.add(string);
    pivot.userData = { ax: 0, az: 0, vx: 0, vz: 0 };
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
    this.hangers = [];
    const mats = [
      new THREE.MeshPhysicalMaterial({ color: 0xc0142c, metalness: 0.7, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 }),
      new THREE.MeshPhysicalMaterial({ color: 0xd9a63a, metalness: 1, roughness: 0.16, clearcoat: 1 }),
      new THREE.MeshPhysicalMaterial({ color: 0xd7dde4, metalness: 1, roughness: 0.1, clearcoat: 1 }),
      new THREE.MeshPhysicalMaterial({ color: 0x0f6b3a, metalness: 0.6, roughness: 0.22, clearcoat: 1 }),
      new THREE.MeshPhysicalMaterial({ color: 0x8b0f22, metalness: 0.3, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xff8a9a) }),
    ];
    const capMat = new THREE.MeshStandardMaterial({ color: 0xe8c36a, metalness: 1, roughness: 0.3 });
    const placed = [];
    let tries = 0;
    while (placed.length < 18 && tries++ < 600) {
      const radius = rand(0.15, 0.24);
      const L = rand(0.14, 0.3);
      const { p } = this.rimPoint(0, 5, L + radius * 2, radius + 0.02);
      const s = radius * (p.y < 5 ? 1 : 0.8);
      if (placed.some((q) => q.distanceTo(p) < 1.0)) continue;
      placed.push(p);
      const pivot = this.makeHanger(p, L);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 20), capMat);
      cap.position.y = -L;
      pivot.add(cap);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(s, 28, 20), pick(mats));
      ball.position.y = -L - s + 0.01;
      ball.castShadow = true;
      pivot.add(ball);
      this.group.add(pivot);
      this.hangers.push(pivot);
    }
  }

  buildStockings() {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.22, 0),
      new THREE.Vector3(0.01, -0.44, 0),
      new THREE.Vector3(0.07, -0.58, 0),
      new THREE.Vector3(0.2, -0.65, 0),
      new THREE.Vector3(0.33, -0.65, 0),
    ]);
    const legGeo = new THREE.TubeGeometry(curve, 64, 0.125, 28, false);
    {
      const p = legGeo.attributes.position;
      const v = new THREE.Vector3();
      const c = new THREE.Vector3();
      const tubular = 64;
      const radial = 28;
      for (let i = 0; i <= tubular; i++) {
        const u = i / tubular;
        curve.getPointAt(u, c);
        const k = 1 + 0.12 * Math.sin(u * Math.PI) - 0.08 * u;
        for (let j = 0; j <= radial; j++) {
          const idx = i * (radial + 1) + j;
          v.fromBufferAttribute(p, idx).sub(c).multiplyScalar(k);
          v.z *= 0.78;
          v.add(c);
          p.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      legGeo.computeVertexNormals();
    }
    const toeGeo = new THREE.SphereGeometry(0.118, 28, 20);
    toeGeo.scale(1.05, 1, 0.78);
    const cuffGeo = new THREE.TorusGeometry(0.132, 0.062, 20, 40);
    cuffGeo.rotateX(Math.PI / 2);
    const cuffFill = new THREE.CylinderGeometry(0.135, 0.135, 0.1, 32, 1, true);
    const pomGeo = new THREE.SphereGeometry(0.055, 20, 16);
    const holeGeo = new THREE.CircleGeometry(0.1, 24);
    holeGeo.rotateX(-Math.PI / 2);

    const stripeTex = (a, b) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 16;
      const g = c.getContext('2d');
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? b : a;
        g.fillRect(i * 32, 0, 32, 16);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const bodies = [
      new THREE.MeshPhysicalMaterial({
        color: 0xb3122a,
        roughness: 0.65,
        sheen: 1,
        sheenRoughness: 0.4,
        sheenColor: new THREE.Color(0xff8a9a),
        emissive: 0x2a0008,
        clearcoat: 0.15,
      }),
      new THREE.MeshPhysicalMaterial({
        map: stripeTex('#c8142e', '#f4efe8'),
        roughness: 0.6,
        sheen: 0.8,
        sheenColor: new THREE.Color(0xffffff),
        emissive: 0x150306,
      }),
      new THREE.MeshPhysicalMaterial({
        color: 0x14683c,
        roughness: 0.65,
        sheen: 1,
        sheenRoughness: 0.4,
        sheenColor: new THREE.Color(0x9cffc4),
        emissive: 0x00200c,
        clearcoat: 0.15,
      }),
      new THREE.MeshPhysicalMaterial({
        map: stripeTex('#167a45', '#f4efe8'),
        roughness: 0.6,
        sheen: 0.8,
        sheenColor: new THREE.Color(0xffffff),
        emissive: 0x021208,
      }),
    ];
    const fur = new THREE.MeshPhysicalMaterial({
      color: 0xf8f5f0,
      roughness: 1,
      sheen: 1,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color(0xffffff),
      emissive: 0x262626,
    });
    const hole = new THREE.MeshBasicMaterial({ color: 0x120406 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 1, roughness: 0.25 });

    const placed = [];
    let tries = 0;
    while (placed.length < 6 && tries++ < 400) {
      const L = rand(0.1, 0.18);
      const { p, a } = this.rimPoint(0, 3, L + 0.95, 0.22);
      if (placed.some((q) => q.distanceTo(p) < 1.3)) continue;
      if (this.hangers.some((h) => h.position.distanceTo(p) < 0.7)) continue;
      placed.push(p);
      const pivot = this.makeHanger(p, L);
      const st = new THREE.Group();
      st.position.y = -L - 0.06;
      const mat = bodies[placed.length % bodies.length];
      const leg = new THREE.Mesh(legGeo, mat);
      const toe = new THREE.Mesh(toeGeo, Math.random() < 0.5 ? fur : mat);
      toe.position.set(0.33, -0.65, 0);
      const heel = new THREE.Mesh(toeGeo, fur);
      heel.scale.setScalar(0.72);
      heel.position.set(-0.035, -0.58, 0);
      const cuff = new THREE.Mesh(cuffGeo, fur);
      cuff.scale.set(1, 1.15, 0.85);
      const cuff2 = new THREE.Mesh(cuffFill, fur);
      cuff2.position.y = -0.03;
      cuff2.scale.z = 0.85;
      const top = new THREE.Mesh(holeGeo, hole);
      top.position.y = 0.01;
      top.scale.z = 0.8;
      const pom = new THREE.Mesh(pomGeo, gold);
      pom.position.set(-0.13, -0.02, 0.06);
      [leg, toe, heel, cuff].forEach((m) => (m.castShadow = true));
      st.add(leg, heel, toe, cuff2, cuff, top, pom);
      st.rotation.y = -a + Math.PI / 2;
      pivot.add(st);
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
      color: 0xffe9a8,
      vertexColors: true,
      emissive: 0xffc24a,
      emissiveIntensity: 1.25,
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
    this.halo = sprite(glow, new THREE.Color(1.5, 1.15, 0.6), 3.0);
    this.core = sprite(makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,245,220,0.5)'), new THREE.Color(2.6, 2.45, 2.1), 1.15);
    const raysTex = makeRaysTexture();
    this.rays = sprite(raysTex, new THREE.Color(1.6, 1.35, 0.85), 3.8, 0.8);
    this.rays2 = sprite(raysTex, new THREE.Color(1.8, 1.7, 1.4), 2.6, 0.5);
    this.flare = sprite(makeFlareTexture(), new THREE.Color(2.2, 2.0, 1.6), 4.6, 0.7);
    this.glintT = 2;

    const pl = new THREE.PointLight(0xffd88a, 18, 16, 1.6);
    pl.position.set(0, 0.2, 1.4);
    this.star.add(pl);
    const facetLight = new THREE.PointLight(0xfff1cc, 3, 3, 2);
    facetLight.position.set(0.6, 0.8, 1.0);
    this.star.add(facetLight);
    this.group.add(this.star);

    const inner = new THREE.PointLight(0xffe2b8, 9, 9, 1.6);
    inner.position.set(0, 4, 0);
    this.group.add(inner);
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

  update(dt, t) {
    this.spin *= Math.pow(0.12, dt);
    this.group.rotation.y += (this.baseSpeed + this.spin) * dt;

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
