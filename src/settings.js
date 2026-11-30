const KEY = 'xmas3d.settings.v1';

const DEFAULTS = {
  snow: 0.4,
  lights: 6000,
  lightMode: 'twinkle',
  hints: true,
  music: true,
  song: 0,
  quality: -1,
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k]) out[k] = saved[k];
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

/** User preferences persisted in localStorage; writes are debounced. */
export const settings = load();

let timer;
export function saveSetting(key, value) {
  settings[key] = value;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {}
  }, 250);
}

addEventListener('pagehide', () => {
  clearTimeout(timer);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {}
});
