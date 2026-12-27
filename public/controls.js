// Small building blocks for the panel at the bottom right. Every simulation uses these, so they all look and work the same.
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
export { el };

// A labelled slider. format turns the number into text, for example (v) => `${v} MeV`.
export function slider({ label, min, max, step = 1, value, format = String, onInput }) {
  const shown = el('output', { textContent: format(value) });
  const input = el('input', { type: 'range', min, max, step, value });
  const show = () => { shown.textContent = format(+input.value); input.style.setProperty('--at', (input.value - min) / (max - min)); };
  input.addEventListener('input', () => { show(); onInput?.(+input.value); });
  const row = el('label', { className: 'slider' }, el('span', { textContent: label }), shown, input);
  show();
  return { row, get value() { return +input.value; }, set value(v) { input.value = v; show(); } };
}

// A button. With pressed set to true or false it becomes an on/off switch and onClick receives the new state.
export function button(label, onClick, { primary = false, pressed } = {}) {
  const b = el('button', { type: 'button', textContent: label, className: primary ? 'primary' : 'soft' });
  if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
  b.addEventListener('click', () => {
    if (pressed === undefined) return onClick();
    pressed = !pressed;
    b.setAttribute('aria-pressed', pressed);
    onClick(pressed);
  });
  return b;
}

// Pick one of a few. options: [[value, text], ...]
export function choice({ label, options, value, onChange }) {
  const box = el('div', { className: 'choice', role: 'group' });
  box.setAttribute('aria-label', label);
  const set = (v) => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.value === String(v)); };
  for (const [v, text] of options) {
    const b = el('button', { type: 'button', textContent: text });
    b.dataset.value = v;
    b.addEventListener('click', () => { set(v); onChange(v); });
    box.append(b);
  }
  set(value);
  return { row: box, set };
}

// A row of buttons side by side.
export const row = (...children) => el('div', { className: 'row' }, ...children);

// A drawing area for a graph. draw(pen, width, height) is called with sizes in CSS pixels whenever you call redraw().
export function chart(height, draw, label) {
  const canvas = el('canvas', { className: 'chart' });
  canvas.style.height = `${height}px`;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const redraw = () => {
    const width = canvas.clientWidth, ratio = Math.min(devicePixelRatio, 2);
    if (!width) return;
    if (canvas.width !== Math.round(width * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
    const pen = canvas.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.font = '350 13px Geologica, sans-serif';
    draw(pen, width, height);
  };
  return { canvas, redraw };
}
