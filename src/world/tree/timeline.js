import { TREE_TOP } from './shape.js';

export const T_SPIRAL = 3.4;
export const LAND_LIFT = 0.25;

// Intro choreography in camera-facing coordinates (front is +z): fall from the
// sky, bounce once, hop right, hop back to the foot of the spiral.
export const HOPS = [
  { to: [-0.8, 4.3], dur: 0.9, h: 0, strength: 1 },
  { to: [0.1, 4.1], dur: 0.75, h: 2.0, strength: 0.75 },
  { to: [1.7, 4.1], dur: 0.45, h: 0.8, strength: 0.5 },
  { to: [0, 4.5], dur: 0.45, h: 0.8, strength: 0.5 },
];
export const T_SPIRAL_START = HOPS.reduce((a, h) => a + h.dur, 0) + 0.1;
export const T_TOP = T_SPIRAL_START + T_SPIRAL;
export const T_SETTLE = 0.7;
export const T_GREEN = T_TOP + T_SETTLE + 0.3;
export const GREEN_DUR = 2.6;
export const RISE_DUR = 1.2;

export const RIBBON = { r0: 4.5, r1: 0.3, y0: 0.15, y1: TREE_TOP - 0.1, turns: 4.5 };
