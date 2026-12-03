import * as THREE from 'three';
import { $, replayClass } from './dom.js';

const _v = new THREE.Vector3();

/** The gnome's speech bubble, pinned above its head in screen space. */
export function createBubble() {
  const bubble = $('bubble');

  return function update(truck, camera) {
    const line = truck.gnome.bubble;
    if (line && truck.group.visible) {
      if (bubble.dataset.text !== line.text) {
        bubble.dataset.text = line.text;
        bubble.textContent = line.text;
        replayClass(bubble, 'pop');
      }
      const p = truck.gnome.headWorld(_v).project(camera);
      const x = (p.x * 0.5 + 0.5) * innerWidth;
      const y = (-p.y * 0.5 + 0.5) * innerHeight;
      const bx = Math.max(8, Math.min(innerWidth - bubble.offsetWidth - 8, x - 18));
      bubble.style.transform = `translate(${bx}px, ${y - bubble.offsetHeight - 10}px)`;
      bubble.style.setProperty('--tail', `${Math.max(10, Math.min(bubble.offsetWidth - 20, x - bx - 6))}px`);
      bubble.classList.add('show');
    } else if (bubble.classList.contains('show')) {
      bubble.classList.remove('show');
      bubble.dataset.text = '';
    }
  };
}
