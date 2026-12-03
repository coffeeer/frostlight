export const $ = (id) => document.getElementById(id);

// Reading offsetWidth forces a reflow, so re-adding the class restarts its animation.
export function replayClass(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

const toastEl = $('toast');
let toastTimer;
export function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}
