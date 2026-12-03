export const LEVELS = [
  { pixelRatio: 2, shadow: 2048, snow: 1 },
  { pixelRatio: 1.5, shadow: 2048, snow: 1 },
  { pixelRatio: 1.25, shadow: 1024, snow: 0.75 },
  { pixelRatio: 1, shadow: 1024, snow: 0.55 },
  { pixelRatio: 0.8, shadow: 0, snow: 0.4 },
];

const SLOW_FRAME = 1 / 45;
const VERY_SLOW_FRAME = 1 / 25;
const SMOOTH_FRAME = 1 / 57;
const WINDOW = 60;
const SETTLE = 2;
const UPGRADE_AFTER = 20;

function gpuName(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch {
    return '';
  }
}

/** Best-guess starting level before any frame has been measured. */
export function guessLevel(renderer) {
  const gpu = gpuName(renderer).toLowerCase();
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  const touch = matchMedia('(pointer: coarse)').matches;
  let level = 0;
  if (touch) level = 2;
  if (cores <= 4 || memory <= 4 || /intel|mali|adreno [1-5]\d\d|powervr/.test(gpu)) level = Math.max(level, 2);
  if (cores <= 2 || memory <= 2) level = Math.max(level, 3);
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) level = LEVELS.length - 1;
  return level;
}

/**
 * Watches frame times and steps rendering quality down while the scene runs
 * below ~45 fps. It tries one step up per session if frames stay smooth.
 */
export class QualityManager {
  constructor(level, onChange) {
    this.level = Math.max(0, Math.min(LEVELS.length - 1, level));
    this.onChange = onChange;
    this.frames = [];
    this.settle = SETTLE;
    this.smoothWindows = 0;
    this.dropped = false;
    this.triedUp = false;
  }

  get current() {
    return LEVELS[this.level];
  }

  set(level) {
    level = Math.max(0, Math.min(LEVELS.length - 1, level));
    if (level === this.level) return;
    this.level = level;
    this.frames.length = 0;
    this.settle = SETTLE;
    this.smoothWindows = 0;
    this.onChange(this.current, level);
  }

  sample(dt) {
    if (dt > 0.25) return;
    if (this.settle > 0) {
      this.settle -= dt;
      return;
    }
    this.frames.push(dt);
    if (this.frames.length < WINDOW) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames.length = 0;
    if (avg > SLOW_FRAME && this.level < LEVELS.length - 1) {
      this.dropped = true;
      this.set(this.level + (avg > VERY_SLOW_FRAME ? 2 : 1));
      return;
    }
    if (avg < SMOOTH_FRAME && this.level > 0 && !this.dropped && !this.triedUp) {
      if (++this.smoothWindows >= UPGRADE_AFTER) {
        this.triedUp = true;
        this.set(this.level - 1);
      }
    } else {
      this.smoothWindows = 0;
    }
  }
}
