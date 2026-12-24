// The demo player. One file, no imports: the editor preview imports it and the export inlines it.

// Where to put the screenshot in the stage. Shows the whole screen when that is readable,
// otherwise zooms until the page is at least `minScale` of its real size, around the target.
export function camera({ stageW, stageH, imgW, imgH, cssW, target, minScale = 0.75 }) {
  const fit = Math.min(stageW / imgW, stageH / imgH);
  let scale = fit;
  if (target) {
    const readable = (minScale * cssW) / imgW;
    const roomy = Math.min((stageW * 0.8) / (target.w * imgW), (stageH * 0.6) / (target.h * imgH));
    scale = Math.max(fit, Math.min(readable, roomy));
  }
  const place = (stage, image, centre) => {
    const size = image * scale;
    if (size <= stage + 0.5) return (stage - size) / 2;
    return Math.min(0, Math.max(stage - size, stage / 2 - centre * size));
  };
  return {
    scale,
    x: place(stageW, imgW, target ? target.x + target.w / 2 : 0.5),
    y: place(stageH, imgH, target ? target.y + target.h / 2 : 0.5),
  };
}

// A step with no click (the closing frame) keeps looking where the last click was.
export const focusOf = (steps, i) => steps.slice(0, i + 1).reverse().find((s) => s.target)?.target ?? null;

// The first corner where the locator map does not sit on the thing you are asked to click.
export function mapCorner({ stageW, stageH, mapW, mapH, box }) {
  const gap = 12;
  const at = { tl: [gap, gap], tr: [stageW - mapW - gap, gap], bl: [gap, stageH - mapH - gap], br: [stageW - mapW - gap, stageH - mapH - gap] };
  const free = ([x, y]) => !box || box.x > x + mapW + gap || box.x + box.w < x - gap || box.y > y + mapH + gap || box.y + box.h < y - gap;
  return Object.keys(at).find((corner) => free(at[corner])) ?? 'tl';
}

export function mountPlayer(root, demo, { keys = root } = {}) {
  root.classList.add('cw');
  root.innerHTML = `
    <div class="cw-stage">
      <img class="cw-shot" alt="">
      <button type="button" class="cw-target"><i></i><i></i><i></i><i></i></button>
      <button type="button" class="cw-map" aria-label="Show the whole screen"><img alt=""><b></b></button>
    </div>
    <div class="cw-dock">
      <ol class="cw-route" aria-hidden="true"></ol>
      <p class="cw-caption" aria-live="polite"></p>
      <div class="cw-actions">
        <span class="cw-count"></span>
        <button type="button" class="cw-whole" aria-pressed="false">Whole screen</button>
        <button type="button" class="cw-back">Back</button>
        <button type="button" class="cw-next">Next</button>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const stage = $('.cw-stage'), shot = $('.cw-shot'), hot = $('.cw-target'), map = $('.cw-map');
  const whole = $('.cw-whole'), back = $('.cw-back'), next = $('.cw-next'), route = $('.cw-route');
  const last = demo.steps.length - 1;
  let at = 0, wide = false;
  for (let i = 0; i <= last; i++) route.append(document.createElement('li'));

  const replay = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };

  function layout() {
    const s = demo.steps[at];
    const view = { stageW: stage.clientWidth, stageH: stage.clientHeight, imgW: s.w, imgH: s.h, cssW: s.cssW };
    if (!view.stageW || !view.stageH) return;
    const focus = focusOf(demo.steps, at);
    const zoomed = camera({ ...view, target: focus }).scale > camera({ ...view, target: null }).scale + 1e-6;
    const c = camera({ ...view, target: wide ? null : focus });
    shot.style.width = `${s.w}px`;
    shot.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.scale})`;
    whole.hidden = !zoomed;
    map.hidden = !zoomed || wide;
    if (!map.hidden) {
      const rect = map.querySelector('b').style;
      rect.left = `${(Math.max(0, -c.x) / (s.w * c.scale)) * 100}%`;
      rect.top = `${(Math.max(0, -c.y) / (s.h * c.scale)) * 100}%`;
      rect.width = `${Math.min(1, view.stageW / (s.w * c.scale)) * 100}%`;
      rect.height = `${Math.min(1, view.stageH / (s.h * c.scale)) * 100}%`;
      const t = s.target;
      map.dataset.corner = mapCorner({
        ...view, mapW: map.offsetWidth, mapH: (map.offsetWidth * s.h) / s.w,
        box: t && { x: c.x + t.x * s.w * c.scale, y: c.y + t.y * s.h * c.scale, w: t.w * s.w * c.scale, h: t.h * s.h * c.scale },
      });
    }
    hot.hidden = !s.target;
    if (!s.target) return;
    // The frame sits outside the element so it never covers what you are asked to click.
    const pad = 6, t = s.target;
    hot.style.left = `${c.x + t.x * s.w * c.scale - pad}px`;
    hot.style.top = `${c.y + t.y * s.h * c.scale - pad}px`;
    hot.style.width = `${t.w * s.w * c.scale + pad * 2}px`;
    hot.style.height = `${t.h * s.h * c.scale + pad * 2}px`;
  }

  function go(i) {
    at = Math.min(last, Math.max(0, i));
    wide = false;
    const s = demo.steps[at];
    const held = root.contains(document.activeElement) && document.activeElement;
    if (shot.getAttribute('src') !== s.image) {
      shot.src = s.image;
      map.querySelector('img').src = s.image;
      replay(shot, 'cw-fresh');
    }
    whole.setAttribute('aria-pressed', 'false');
    $('.cw-caption').textContent = s.caption;
    $('.cw-count').textContent = `${at + 1} of ${last + 1}`;
    hot.setAttribute('aria-label', s.caption.trim() ? `${s.caption}. Continue` : 'Continue');
    back.disabled = at === 0;
    next.textContent = at === last ? 'Replay' : 'Next';
    [...route.children].forEach((li, n) => li.classList.toggle('cw-done', n <= at));
    layout();
    replay(hot, 'cw-lock');
    if (held === hot || (held && held.disabled)) (s.target ? hot : next).focus({ preventScroll: true });
  }

  const forward = () => go(at === last ? 0 : at + 1);
  const toggle = () => {
    wide = !wide;
    whole.setAttribute('aria-pressed', String(wide));
    layout();
  };
  hot.addEventListener('click', (e) => { e.stopPropagation(); forward(); });
  map.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  whole.addEventListener('click', toggle);
  next.addEventListener('click', forward);
  back.addEventListener('click', () => go(at - 1));
  stage.addEventListener('click', () => replay(hot, 'cw-lock'));
  const onKey = (e) => {
    if (e.key === 'ArrowRight') go(at + 1);
    if (e.key === 'ArrowLeft') go(at - 1);
  };
  keys.addEventListener('keydown', onKey);
  const sizes = new ResizeObserver(() => {
    root.classList.add('cw-still');
    layout();
    requestAnimationFrame(() => root.classList.remove('cw-still'));
  });
  sizes.observe(stage);
  go(0);
  return { go, destroy() { sizes.disconnect(); keys.removeEventListener('keydown', onKey); root.innerHTML = ''; } };
}
