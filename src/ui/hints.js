import { settings, saveSetting } from '../core/settings.js';
import { $, replayClass, toast } from './dom.js';
import { GOLD_BURST } from '../fx/palette.js';

const TOUCH = matchMedia('(hover: none)').matches;
const HINTS = TOUCH
  ? {
      wand: 'Chạm & kéo trên cây để <b>thắp sáng</b> và <b>xoay</b> · Chạm lên trời để <b>rắc phép</b>',
      shovel: 'Kéo trên tuyết hoặc người tuyết để <b>xúc</b> · Chạm vào <b>xe</b> để đổ tuyết',
      snowman: 'Chạm lên mặt đất để <b>nặn người tuyết</b>',
      gift: 'Chạm lên mặt đất để <b>thả quà</b>',
    }
  : {
      wand: 'Lướt chuột qua cây để <b>thắp sáng</b> · Kéo trên cây để <b>xoay</b> · Bấm để <b>rắc phép</b>',
      shovel: 'Giữ & kéo trên tuyết hoặc người tuyết để <b>xúc</b> · Bấm vào <b>xe</b> để đổ tuyết',
      snowman: 'Bấm lên mặt đất để <b>nặn người tuyết</b>',
      gift: 'Bấm lên mặt đất để <b>thả quà</b> từ trên trời',
    };

/** The hint bar under the scene and the dock button that toggles it. */
export function createHints(cursor) {
  const hintEl = $('hint');
  const button = $('hintBtn');

  function setHints(on) {
    saveSetting('hints', on);
    hintEl.classList.toggle('is-hidden', !on);
    document.body.classList.toggle('hints-on', on);
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-pressed', on);
    button.dataset.tip = on ? 'Ẩn hướng dẫn' : 'Hiện hướng dẫn';
  }

  hintEl.innerHTML = HINTS.wand;
  setHints(settings.hints);
  button.addEventListener('click', (e) => {
    setHints(!settings.hints);
    toast(settings.hints ? 'Đã bật hướng dẫn' : 'Đã tắt hướng dẫn', 1400);
    cursor.burst(e.clientX, e.clientY, 18, GOLD_BURST);
  });

  return {
    show(tool) {
      hintEl.innerHTML = HINTS[tool];
      replayClass(hintEl, 'swap');
    },
    toggle() {
      button.click();
    },
  };
}
