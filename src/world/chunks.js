import * as THREE from 'three';
import { SNOW_PUFF } from '../fx/palette.js';

/** Snow chunks tossed from the shovel into the truck bed. */
export class SnowChunks {
  constructor(scene, truck, puffs) {
    this.scene = scene;
    this.truck = truck;
    this.puffs = puffs;
    this.geo = new THREE.IcosahedronGeometry(0.16, 1);
    this.mat = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.9, emissive: 0x1a2230 });
    this.chunks = [];
  }

  launch(from, vol) {
    const n = Math.max(3, Math.round((vol / this.truck.capacity) * 30));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo, this.mat);
      m.scale.setScalar(0.6 + Math.random() * 0.9);
      m.position.copy(from);
      this.scene.add(m);
      this.chunks.push({
        m,
        t: -i * 0.035,
        from: from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.3, (Math.random() - 0.5) * 0.5)),
        vol: vol / n,
        dur: 0.55 + Math.random() * 0.15,
      });
    }
  }

  update(dt) {
    const bed = this.truck.bedWorld();
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      c.t += dt;
      if (c.t < 0) continue;
      const k = Math.min(1, c.t / c.dur);
      const p = c.m.position;
      p.lerpVectors(c.from, bed, k);
      p.y += Math.sin(k * Math.PI) * 2.2;
      c.m.rotation.x += dt * 6;
      c.m.rotation.y += dt * 4;
      if (k >= 1) {
        this.scene.remove(c.m);
        this.chunks.splice(i, 1);
        this.truck.addLoad(c.vol);
        if (Math.random() < 0.3) this.puffs.emit({ position: bed, count: 3, speed: 1, colors: SNOW_PUFF, size: 0.25, life: 0.6, gravity: -3 });
      }
    }
  }
}
