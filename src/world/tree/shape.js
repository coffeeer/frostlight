import * as THREE from 'three';
import { rand } from '../../core/math.js';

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

export function rimPoint(minTier, maxTier, drop, clearance) {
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
