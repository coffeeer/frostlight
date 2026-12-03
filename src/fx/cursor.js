import { CURSORS } from '../ui/icons.js';

const SIZE = 60;
const PALETTES = {
  wand: ['#fff6cf', '#ffd54a', '#ffffff', '#ffb43a'],
  shovel: ['#ffffff', '#cfe6ff', '#9fd0ff'],
  snowman: ['#ffffff', '#cfe6ff', '#ff8a2a', '#d8344a'],
  gift: ['#ffd54a', '#d8344a', '#3fb27f', '#ffffff'],
};

export class MagicCursor {
  constructor() {
    this.el = document.getElementById('cursor');
    this.inner = this.el.querySelector('.cursor-inner');
    this.ring = this.el.querySelector('.cursor-ring');
    this.canvas = document.getElementById('fx2d');
    this.ctx = this.canvas.getContext('2d');
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.lastX = this.x;
    this.lastY = this.y;
    this.vx = 0;
    this.tilt = 0;
    this.trailAcc = 0;
    this.particles = [];
    this.tool = 'wand';
    this.isTouch = false;
    this.swapTimer = null;

    this.fine = matchMedia('(pointer: fine)').matches;
    if (this.fine) document.body.classList.add('custom-cursor');

    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => this.onMove(e), { passive: true });
    addEventListener('pointerdown', (e) => this.onMove(e), { passive: true });
    document.addEventListener('pointerleave', () => this.el.classList.remove('visible'));
    document.addEventListener('mouseleave', () => this.el.classList.remove('visible'));

    this.applyTool('wand');
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = innerWidth * dpr;
    this.canvas.height = innerHeight * dpr;
    this.canvas.style.width = innerWidth + 'px';
    this.canvas.style.height = innerHeight + 'px';
  }

  onMove(e) {
    this.isTouch = e.pointerType === 'touch';
    this.x = e.clientX;
    this.y = e.clientY;
    if (!this.isTouch && this.fine) this.el.classList.add('visible');
    else this.el.classList.remove('visible');
    const overUI = !!e.target.closest?.('.dock');
    this.el.classList.toggle('over-ui', overUI);
  }

  applyTool(tool) {
    const c = CURSORS[tool];
    this.tool = tool;
    this.hotspot = c.hotspot;
    this.inner.innerHTML = c.svg;
    this.inner.style.transformOrigin = `${c.hotspot[0] * 100}% ${c.hotspot[1] * 100}%`;
    this.loadEl = this.inner.querySelector('#shovelLoad');
    this.setLoad(this._load || 0);
  }

  setTool(tool) {
    if (tool === this.tool) return;
    clearTimeout(this.swapTimer);
    this.inner.classList.remove('poof-in', 'scoop', 'dump', 'zap');
    void this.inner.offsetWidth;
    this.inner.classList.add('poof-out');
    this.burst(this.x, this.y, 46, PALETTES[tool], 1.4);
    this.ringPulse();
    this.swapTimer = setTimeout(() => {
      this.inner.classList.remove('poof-out');
      this.applyTool(tool);
      void this.inner.offsetWidth;
      this.inner.classList.add('poof-in');
      this.burst(this.x, this.y, 30, PALETTES[tool], 0.9, true);
    }, 210);
  }

  ringPulse() {
    this.ring.classList.remove('go');
    void this.ring.offsetWidth;
    this.ring.classList.add('go');
  }

  setLoad(f) {
    this._load = f;
    if (this.loadEl) this.loadEl.style.transform = `scale(${Math.min(1.15, f * 1.15).toFixed(3)})`;
  }

  setScooping(on) {
    if (this.inner.classList.contains('poof-out') || this.inner.classList.contains('poof-in')) return;
    this.inner.classList.toggle('scoop', on);
  }

  play(cls) {
    this.inner.classList.remove('scoop', 'dump', 'zap', 'poof-in');
    void this.inner.offsetWidth;
    this.inner.classList.add(cls);
    setTimeout(() => this.inner.classList.remove(cls), 600);
  }

  burst(x, y, n = 30, palette = PALETTES.wand, power = 1, stars = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (60 + Math.random() * 260) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0,
        max: 0.5 + Math.random() * 0.7,
        size: 1.5 + Math.random() * 3.5,
        color: palette[(Math.random() * palette.length) | 0],
        star: stars || Math.random() < 0.4,
        g: 120,
        rot: Math.random() * 6,
      });
    }
  }

  trail(x, y, palette) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40 + 20,
      life: 0,
      max: 0.4 + Math.random() * 0.6,
      size: 1 + Math.random() * 2.6,
      color: palette[(Math.random() * palette.length) | 0],
      star: Math.random() < 0.5,
      g: 40,
      rot: Math.random() * 6,
    });
  }

  update(dt) {
    const hx = this.hotspot[0] * SIZE;
    const hy = this.hotspot[1] * SIZE;
    this.vx += (this.x - this.lastX - this.vx) * 0.3;
    this.tilt += (Math.max(-18, Math.min(18, this.vx * 0.8)) - this.tilt) * 0.15;
    this.el.style.transform = `translate3d(${this.x - hx}px, ${this.y - hy}px, 0) rotate(${this.tilt.toFixed(2)}deg)`;
    this.el.style.transformOrigin = `${hx}px ${hy}px`;
    this.ring.style.left = hx + 'px';
    this.ring.style.top = hy + 'px';

    const dx = this.x - this.lastX;
    const dy = this.y - this.lastY;
    const dist = Math.hypot(dx, dy);
    this.trailAcc += dist;
    const step = this.tool === 'wand' ? 5 : 16;
    const pal = PALETTES[this.tool];
    while (this.trailAcc > step && this.el.classList.contains('visible')) {
      this.trailAcc -= step;
      const t = Math.random();
      this.trail(this.lastX + dx * t, this.lastY + dy * t, pal);
    }
    if (this.tool === 'wand' && Math.random() < 0.25 && this.el.classList.contains('visible')) {
      this.trail(this.x, this.y, pal);
    }
    this.lastX = this.x;
    this.lastY = this.y;

    this.draw(dt);
  }

  draw(dt) {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = 'lighter';
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life += dt;
      if (p.life >= p.max) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      p.vx *= 1 - 2.5 * dt;
      p.vy = p.vy * (1 - 2.5 * dt) + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 3;
      const k = 1 - p.life / p.max;
      const s = p.size * (0.4 + k * 0.8);
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      if (p.star) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        const L = s * 2.6;
        const w = s * 0.45;
        ctx.moveTo(0, -L);
        ctx.quadraticCurveTo(w, -w, L, 0);
        ctx.quadraticCurveTo(w, w, 0, L);
        ctx.quadraticCurveTo(-w, w, -L, 0);
        ctx.quadraticCurveTo(-w, -w, 0, -L);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
