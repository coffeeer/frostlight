import * as THREE from 'three';
import { TREE_TOP } from './shape.js';
import { makeGlowTexture, makeRaysTexture, makeFlareTexture } from './textures.js';

function makeStarGeometry(R = 0.46, r = 0.2, depth = 0.2) {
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

export class TreeStar {
  constructor() {
    const geo = makeStarGeometry();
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
    this.group = new THREE.Group();
    this.group.position.y = TREE_TOP + 0.32;
    this.mesh = new THREE.Mesh(geo, mat);
    this.group.add(this.mesh);

    const glow = makeGlowTexture();
    const sprite = (map, color, scale, opacity = 1) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      );
      sp.scale.setScalar(scale);
      this.group.add(sp);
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
    this.group.add(pl);
    const facetLight = new THREE.PointLight(0xfff1cc, 3, 3, 2);
    facetLight.position.set(0.6, 0.8, 1.0);
    this.group.add(facetLight);
  }

  update(dt, t, treeYaw, hoverAmt) {
    this.group.rotation.y = -treeYaw + Math.sin(t * 0.9) * 0.5;
    const pulse = 1 + Math.sin(t * 2.2) * 0.08;
    this.glintT -= dt;
    if (this.glintT < -0.5) this.glintT = 2 + Math.random() * 3;
    const glint = this.glintT < 0 ? Math.sin((-this.glintT / 0.5) * Math.PI) : 0;
    this.halo.scale.setScalar(3.0 * pulse * (1 + hoverAmt * 0.15));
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
