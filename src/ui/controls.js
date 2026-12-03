import { settings, saveSetting } from '../core/settings.js';
import { $, toast } from './dom.js';
import { makeSlider } from './slider.js';

const MIN_LIGHTS = 150;
const LIGHT_MODES = [
  ['twinkle', 'Đèn: Lấp lánh'],
  ['wave', 'Đèn: Gợn sóng'],
  ['steady', 'Đèn: Sáng đều'],
  ['off', 'Đèn: Tắt (lướt chuột để thắp)'],
];

const fmtCount = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n));

/** Snow amount slider, tree light-count slider and the light-mode button. */
export function setupControls({ snow, tree, audio, cursor }) {
  makeSlider($('snowSlider'), {
    value: Math.max(0, Math.min(1, settings.snow)),
    format: (v) => Math.round(v * 100) + '%',
    onChange: (v) => {
      snow.setIntensity(v);
      saveSetting('snow', v);
    },
    cursor,
  });

  // The slider is quadratic so the low end, where changes are most visible, gets more travel.
  const lightsFromV = (v) => Math.round(MIN_LIGHTS + v * v * (tree.maxLights - MIN_LIGHTS));
  makeSlider($('lightSlider'), {
    value: Math.sqrt((Math.max(MIN_LIGHTS, Math.min(settings.lights, tree.maxLights)) - MIN_LIGHTS) / (tree.maxLights - MIN_LIGHTS)),
    format: (v) => fmtCount(lightsFromV(v)),
    onChange: (v) => {
      const n = lightsFromV(v);
      tree.setLightCount(n);
      saveSetting('lights', n);
    },
    cursor,
  });

  const button = $('lightsBtn');
  let idx = Math.max(
    0,
    LIGHT_MODES.findIndex((m) => m[0] === settings.lightMode),
  );
  const apply = () => {
    tree.lightMode = LIGHT_MODES[idx][0];
    button.dataset.tip = LIGHT_MODES[idx][1];
    saveSetting('lightMode', LIGHT_MODES[idx][0]);
  };
  apply();
  button.addEventListener('click', (e) => {
    idx = (idx + 1) % LIGHT_MODES.length;
    apply();
    toast(LIGHT_MODES[idx][1], 1500);
    audio.sparkle();
    cursor.burst(e.clientX, e.clientY, 24, ['#fff6cf', '#ffd54a', '#ff2a3d', '#3dff7a']);
  });
}
