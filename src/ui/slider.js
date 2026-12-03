/** A 0..1 dock slider driven by pointer drag and arrow keys. */
export function makeSlider(el, { value, onChange, format, step = 0.05, cursor }) {
  const label = el.parentElement.querySelector('.vval');
  let v = value;
  let dragging = false;
  const set = (nv) => {
    v = Math.max(0, Math.min(1, nv));
    el.style.setProperty('--v', v.toFixed(4));
    el.setAttribute('aria-valuenow', Math.round(v * 100));
    label.textContent = format(v);
    onChange(v);
  };
  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    return r.width > r.height ? (e.clientX - r.left) / r.width : 1 - (e.clientY - r.top) / r.height;
  };
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    el.classList.add('dragging');
    el.setPointerCapture(e.pointerId);
    set(fromEvent(e));
    e.stopPropagation();
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    set(fromEvent(e));
    if (Math.random() < 0.3) cursor.trail(e.clientX, e.clientY, ['#ffffff', '#cfe6ff', '#ffe7a8']);
  });
  const end = () => {
    dragging = false;
    el.classList.remove('dragging');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(v + step);
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(v - step);
  });
  set(value);
  return { set };
}
