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

// Keeps the part of a box that is on the picture. A box that runs off an edge gets smaller, it does not move.
export function cropBox({ x, y, w, h }) {
  const span = (from, size) => [clamp(from, 0, 1), clamp(from + size, 0, 1) - clamp(from, 0, 1)];
  const [left, width] = span(x, w), [top, height] = span(y, h);
  return clampBox({ x: left, y: top, w: width, h: height });
}

export function stepFromClick({ image, w, h, cssW, cssH, rect, label }) {
  const target = rect ? cropBox({ x: rect.x / cssW, y: rect.y / cssH, w: rect.w / cssW, h: rect.h / cssH }) : null;
  const caption = !rect ? 'Done' : label ? `Click “${label}”` : 'Click here';
  return { id: crypto.randomUUID(), image, w, h, cssW, target, caption, redactions: [] };
}

// Hiding what was clicked also removes the automatic caption that quoted its text.
export function hideArea(step, area) {
  const t = step.target;
  // Without a hotspot there is no telling whether the area covers the quoted text, so assume it does.
  const covers = !t || (area.x < t.x + t.w && area.x + area.w > t.x && area.y < t.y + t.h && area.y + area.h > t.y);
  const caption = covers && /^Click “.*”$/s.test(step.caption) ? 'Click here' : step.caption;
  return { ...step, caption, redactions: [...step.redactions, area] };
}

export function moveStep(demo, from, to) {
  const steps = [...demo.steps];
  const [s] = steps.splice(from, 1);
  steps.splice(clamp(to, 0, steps.length), 0, s);
  return { ...demo, steps };
}

export const removeStep = (demo, id) => ({ ...demo, steps: demo.steps.filter((s) => s.id !== id) });
