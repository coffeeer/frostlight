import * as THREE from 'three';
import { rand, clamp01, easeOutBack } from '../../core/math.js';
import { rimPoint } from './shape.js';
import { T_GREEN, GREEN_DUR } from './timeline.js';

export class TreeOrnaments {
  constructor(parent) {
    this.hangers = [];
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
      const { p } = rimPoint(0, 5, drop, isCrystal ? 0.16 : 0.26);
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
      parent.add(pivot);
      this.hangers.push(pivot);
    }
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

  update(dt, introT, hp, hoverAmt, mouseSpeed, spin) {
    for (const h of this.hangers) {
      const ud = h.userData;
      h.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((introT - ud.reveal) / 0.6))));
      if (hoverAmt > 0.05 && mouseSpeed > 0.5) {
        const d = h.position.distanceTo(hp);
        if (d < 1.1) {
          const f = (1.1 - d) * Math.min(mouseSpeed, 12) * 0.25 * hoverAmt;
          ud.vx += (Math.random() - 0.5) * f;
          ud.vz += (Math.random() - 0.5) * f;
        }
      }
      const k = 9;
      const damp = 1.4;
      ud.vx += (-k * ud.ax - damp * ud.vx) * dt;
      ud.vz += (-k * ud.az - damp * ud.vz + spin * 0.6) * dt;
      ud.ax += ud.vx * dt;
      ud.az += ud.vz * dt;
      ud.ax = Math.max(-0.9, Math.min(0.9, ud.ax));
      ud.az = Math.max(-0.9, Math.min(0.9, ud.az));
      h.rotation.x = ud.ax;
      h.rotation.z = ud.az;
    }
  }
}
