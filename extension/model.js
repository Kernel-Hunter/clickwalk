const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v) => Math.round(v * 1e4) / 1e4;

export const newDemo = (title = 'Untitled demo') => ({
  id: crypto.randomUUID(), title, createdAt: Date.now(), steps: [],
});

export function clampBox({ x, y, w, h }) {
  w = clamp(w, 0.005, 1);
  h = clamp(h, 0.005, 1);
  return { x: round(clamp(x, 0, 1 - w)), y: round(clamp(y, 0, 1 - h)), w: round(w), h: round(h) };
}

export function stepFromClick({ image, w, h, cssW, cssH, rect, label }) {
  const target = rect
    ? clampBox({ x: rect.x / cssW, y: rect.y / cssH, w: rect.w / cssW, h: rect.h / cssH })
    : null;
  const caption = !rect ? 'Done' : label ? `Click “${label}”` : 'Click here';
  return { id: crypto.randomUUID(), image, w, h, cssW, target, caption, redactions: [] };
}

export function moveStep(demo, from, to) {
  const steps = [...demo.steps];
  const [s] = steps.splice(from, 1);
  steps.splice(clamp(to, 0, steps.length), 0, s);
  return { ...demo, steps };
}

export const removeStep = (demo, id) => ({ ...demo, steps: demo.steps.filter((s) => s.id !== id) });
