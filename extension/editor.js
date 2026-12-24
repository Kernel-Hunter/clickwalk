import { bake } from './bake.js';
import { buildHtml, publicDemo } from './export.js';
import { clampBox, cropBox, hideArea, moveStep, removeStep } from './model.js';
import { mountPlayer } from './player.js';
import { deleteDemo, getDemo, listDemos, saveDemo } from './store.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const percent = (node, box) => Object.assign(node.style, {
  left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%`,
});
const plural = (n) => `${n} ${n === 1 ? 'step' : 'steps'}`;

let demo, at = 0, hiding = false, saving, player;
const removed = []; // deleted steps, newest last

const note = (text) => { $('note').textContent = text; };
// Writes only when something changed here, so an idle tab never overwrites newer data.
const flush = () => {
  if (!saving) return;
  clearTimeout(saving);
  saving = undefined;
  saveDemo(demo).catch((e) => note(`Not saved: ${e.message}`));
};
const save = () => {
  clearTimeout(saving);
  saving = setTimeout(flush, 200);
};
addEventListener('pagehide', flush);

async function library() {
  $('library').hidden = false;
  const demos = (await listDemos()).sort((a, b) => b.createdAt - a.createdAt);
  $('empty').hidden = demos.length > 0;
  $('demos').replaceChildren(...demos.map((d) => {
    const drop = make('button', { type: 'button', className: 'danger', textContent: 'Delete' });
    const row = make('li', {},
      make('a', { href: `editor.html?demo=${d.id}`, textContent: d.title }),
      make('span', { textContent: plural(d.steps.length) }), drop);
    drop.addEventListener('click', async () => {
      if (!drop.dataset.sure) {
        drop.dataset.sure = 'yes';
        drop.textContent = 'Delete for good?';
        return;
      }
      await deleteDemo(d.id);
      row.remove();
      $('empty').hidden = $('demos').children.length > 0;
    });
    return row;
  }));
}

function route() {
  $('route').replaceChildren(...demo.steps.map((s, i) => {
    const go = make('button', { type: 'button' },
      make('img', { src: s.image, alt: '' }), make('span', { textContent: s.caption || 'No caption' }));
    if (i === at) go.setAttribute('aria-current', 'step');
    go.addEventListener('click', () => { at = i; render(); $('route').children[i].querySelector('button').focus(); });
    return make('li', { className: i === at ? 'on' : '' }, make('b', { textContent: i + 1 }), go);
  }));
}

function overlay() {
  const s = demo.steps[at];
  $('target').hidden = !s?.target;
  if (s?.target) percent($('target'), s.target);
  $('areas').replaceChildren(...(s?.redactions ?? []).map((r, i) => {
    const show = make('button', { type: 'button', textContent: 'Show' });
    show.setAttribute('aria-label', 'Stop hiding this area');
    show.addEventListener('click', () => { s.redactions.splice(i, 1); overlay(); save(); });
    const area = make('div', { className: 'area' }, show);
    percent(area, r);
    return area;
  }));
}

function render() {
  at = Math.min(at, Math.max(0, demo.steps.length - 1));
  const s = demo.steps[at];
  route();
  $('stepname').textContent = s ? `Step ${at + 1} of ${demo.steps.length}` : 'No steps left';
  $('shot').src = s?.image ?? '';
  $('frame').hidden = !s;
  $('caption').value = s?.caption ?? '';
  for (const id of ['caption', 'up', 'down', 'remove', 'hide', 'hotspot']) $(id).disabled = !s;
  $('preview').disabled = $('export').disabled = !s;
  $('up').disabled = !s || at === 0;
  $('down').disabled = !s || at === demo.steps.length - 1;
  $('hotspot').textContent = s?.target ? 'Remove hotspot' : 'Add hotspot';
  $('tip').textContent = hiding ? 'Drag over anything that should not be in the file.' : 'Drag the hotspot to move it, or its corner to resize.';
  overlay();
}

function drag(event) {
  const s = demo.steps[at];
  const onTarget = event.target.closest('#target');
  if (event.button !== 0 || event.target.closest('button') || (!hiding && !onTarget)) return;
  event.preventDefault();
  const frame = $('frame').getBoundingClientRect();
  const point = (e) => ({ x: (e.clientX - frame.x) / frame.width, y: (e.clientY - frame.y) / frame.height });
  const from = point(event);
  const start = s.target && { ...s.target };
  const resizing = event.target.tagName === 'SPAN';
  let area;
  const move = (e) => {
    const p = point(e), dx = p.x - from.x, dy = p.y - from.y;
    if (hiding) {
      area = cropBox({ x: Math.min(from.x, p.x), y: Math.min(from.y, p.y), w: Math.abs(dx), h: Math.abs(dy) });
      overlay();
      const draft = make('div', { className: 'area' });
      percent(draft, area);
      $('areas').append(draft);
    } else {
      s.target = resizing
        ? cropBox({ ...start, w: start.w + dx, h: start.h + dy })
        : clampBox({ ...start, x: start.x + dx, y: start.y + dy });
      percent($('target'), s.target);
    }
  };
  const end = () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (area) Object.assign(s, hideArea(s, area));
    render();
    save();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}

const baked = async () => ({ ...demo, steps: await Promise.all(demo.steps.map(bake)) });

async function preview() {
  const ready = publicDemo(await baked());
  $('viewer').showModal();
  player = mountPlayer($('player'), ready, { keys: $('viewer') });
}

async function exportHtml() {
  $('export').disabled = true;
  note('Building the file…');
  try {
    const [js, css] = await Promise.all(['player.js', 'player.css'].map((f) => fetch(f).then((r) => r.text())));
    const blob = new Blob([buildHtml(await baked(), { js, css })], { type: 'text/html' });
    const name = `${demo.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'demo'}.html`;
    const url = URL.createObjectURL(blob);
    make('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    note(`Saved ${name}, ${Math.ceil(blob.size / 1024)} KB`);
  } catch (error) {
    note(`Export failed: ${error.message}`);
  }
  $('export').disabled = false;
}

function wire() {
  $('title').addEventListener('input', () => { demo.title = $('title').value.trim() || 'Untitled demo'; save(); });
  $('caption').addEventListener('input', () => {
    demo.steps[at].caption = $('caption').value;
    $('route').children[at].querySelector('span').textContent = $('caption').value || 'No caption';
    save();
  });
  $('frame').addEventListener('pointerdown', drag);
  $('target').addEventListener('keydown', (e) => {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [];
    if (dx === undefined) return;
    e.preventDefault();
    const s = demo.steps[at], t = s.target;
    s.target = e.shiftKey
      ? cropBox({ ...t, w: t.w + dx * 0.005, h: t.h + dy * 0.005 })
      : clampBox({ ...t, x: t.x + dx * 0.005, y: t.y + dy * 0.005 });
    percent($('target'), s.target);
    save();
  });
  $('hide').addEventListener('click', () => {
    hiding = !hiding;
    $('hide').setAttribute('aria-pressed', String(hiding));
    $('frame').classList.toggle('hiding', hiding);
    render();
  });
  $('hotspot').addEventListener('click', () => {
    const s = demo.steps[at];
    s.target = s.target ? null : { x: 0.45, y: 0.47, w: 0.1, h: 0.06 };
    render();
    save();
  });
  for (const [id, by] of [['up', -1], ['down', 1]]) {
    $(id).addEventListener('click', () => { demo = moveStep(demo, at, at + by); at += by; render(); save(); });
  }
  $('remove').addEventListener('click', () => {
    const step = demo.steps[at];
    removed.push({ step, index: at });
    demo = removeStep(demo, step.id);
    $('undo').hidden = false;
    render();
    save();
  });
  $('undo').addEventListener('click', () => {
    const { step, index } = removed.pop();
    demo.steps.splice(index, 0, step);
    at = index;
    $('undo').hidden = !removed.length;
    render();
    save();
  });
  $('preview').addEventListener('click', () => preview().catch((e) => note(`Preview failed: ${e.message}`)));
  $('export').addEventListener('click', exportHtml);
  $('close').addEventListener('click', () => $('viewer').close());
  $('viewer').addEventListener('close', () => player?.destroy());
  for (const button of document.querySelectorAll('[data-size]')) {
    button.addEventListener('click', () => {
      document.querySelector('.screen').className = `screen ${button.dataset.size}`;
      for (const b of document.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', String(b === button));
    });
  }
}

const id = new URLSearchParams(location.search).get('demo');
demo = id && (await getDemo(id));
if (demo) {
  wire();
  $('editor').hidden = false;
  for (const el of ['titlebox', 'preview', 'export']) $(el).hidden = false;
  $('title').value = demo.title;
  render();
} else {
  await library();
}
