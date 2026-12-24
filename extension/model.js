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
  // Keep the visible part of an element that runs off the screen.
  const span = (start, size, max) => {
    const from = clamp(start, 0, max);
    return [from / max, (clamp(start + size, 0, max) - from) / max];
  };
  let target = null;
  if (rect) {
    const [x, bw] = span(rect.x, rect.w, cssW), [y, bh] = span(rect.y, rect.h, cssH);
    target = clampBox({ x, y, w: bw, h: bh });
  }
  const caption = !rect ? 'Done' : label ? `Click “${label}”` : 'Click here';
  return { id: crypto.randomUUID(), image, w, h, cssW, target, caption, redactions: [] };
}

// Hiding what was clicked also removes the automatic caption that quoted its text.
export function hideArea(step, area) {
  const t = step.target;
  const covers = t && area.x < t.x + t.w && area.x + area.w > t.x && area.y < t.y + t.h && area.y + area.h > t.y;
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
