import test from 'node:test';
import assert from 'node:assert/strict';
import { newDemo, stepFromClick, clampBox, moveStep, removeStep } from '../extension/model.js';
import '../extension/label.js';
import { captureWithRetry } from '../extension/capture.js';

const shot = { image: 'data:image/jpeg;base64,AA', w: 2560, h: 1600, cssW: 1280, cssH: 800 };

test('stepFromClick stores the target as viewport fractions and captions from the label', () => {
  const s = stepFromClick({ ...shot, rect: { x: 640, y: 400, w: 128, h: 40 }, label: 'Save' });
  assert.deepEqual(s.target, { x: 0.5, y: 0.5, w: 0.1, h: 0.05 });
  assert.equal(s.caption, 'Click “Save”');
  assert.equal(s.cssW, 1280);
  assert.deepEqual(s.redactions, []);
});

test('a step without a click has no target, and a nameless target gets a plain caption', () => {
  assert.equal(stepFromClick({ ...shot }).target, null);
  assert.equal(stepFromClick({ ...shot }).caption, 'Done');
  assert.equal(stepFromClick({ ...shot, rect: { x: 0, y: 0, w: 10, h: 10 }, label: '' }).caption, 'Click here');
});

test('clampBox keeps a box inside the picture', () => {
  assert.deepEqual(clampBox({ x: -0.1, y: 0.95, w: 0.3, h: 0.2 }), { x: 0, y: 0.8, w: 0.3, h: 0.2 });
});

test('moveStep and removeStep', () => {
  const d = newDemo('T');
  d.steps = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(moveStep(d, 0, 2).steps.map((s) => s.id), ['b', 'c', 'a']);
  assert.deepEqual(moveStep(d, 0, 9).steps.map((s) => s.id), ['b', 'c', 'a']);
  assert.deepEqual(removeStep(d, 'b').steps.map((s) => s.id), ['a', 'c']);
  assert.equal(d.steps.length, 3);
});

const el = (tag, attrs = {}, text = '', extra = {}) => ({
  tagName: tag.toUpperCase(), innerText: text, getAttribute: (n) => attrs[n] ?? null, ...extra,
});

test('label uses the accessible name and never a typed value', () => {
  assert.equal(cwLabel(el('button', { 'aria-label': 'Close' }, 'x')), 'Close');
  assert.equal(cwLabel(el('button', {}, '  New\n  report ')), 'New report');
  assert.equal(cwLabel(el('input', { type: 'password', placeholder: 'Password' }, '', { value: 'hunter2' })), 'Password');
  assert.equal(cwLabel(el('input', { type: 'text' }, '', { value: 'jane@x.com' })), '');
  assert.equal(cwLabel(el('textarea', {}, 'secret notes')), '');
  assert.equal(cwLabel(el('div', { contenteditable: 'true' }, 'secret', { isContentEditable: true })), '');
  assert.equal(cwLabel(el('input', { type: 'submit' }, '', { value: 'Sign up' })), 'Sign up');
  assert.equal(cwLabel(el('div', {}, 'a'.repeat(200))), '');
});

test('captureWithRetry waits out the Chrome capture quota, then gives up loudly', async () => {
  const waits = [];
  let n = 0;
  const sleep = async (ms) => waits.push(ms);
  assert.equal(await captureWithRetry(async () => { if (++n < 3) throw new Error('quota'); return 'img'; }, { sleep }), 'img');
  assert.equal(waits.length, 2);
  await assert.rejects(captureWithRetry(async () => { throw new Error('quota'); }, { sleep, tries: 2 }), /quota/);
});

test('a partly off-screen element is cropped to what is visible, not shifted', () => {
  const s = stepFromClick({ ...shot, rect: { x: -40, y: 700, w: 120, h: 400 }, label: 'Row' });
  assert.deepEqual(s.target, { x: 0, y: 0.875, w: 0.0625, h: 0.125 });
});

test('hiding the clicked element also drops the caption that quoted it', async () => {
  const { hideArea } = await import('../extension/model.js');
  const target = { x: 0.5, y: 0.5, w: 0.1, h: 0.05 };
  const over = { x: 0.45, y: 0.45, w: 0.3, h: 0.2 };
  const hidden = hideArea({ target, caption: 'Click “jane@x.com”', redactions: [] }, over);
  assert.equal(hidden.caption, 'Click here');
  assert.deepEqual(hidden.redactions, [over]);
  assert.equal(hideArea({ target, caption: 'Open the account', redactions: [] }, over).caption, 'Open the account');
  assert.equal(hideArea({ target, caption: 'Click “Save”', redactions: [] }, { x: 0, y: 0, w: 0.1, h: 0.1 }).caption, 'Click “Save”');
});

test('a box dragged past the edge is cut there, never grown back over the other side', async () => {
  const { cropBox } = await import('../extension/model.js');
  assert.deepEqual(cropBox({ x: 0.9, y: 0.5, w: 0.4, h: 0.1 }), { x: 0.9, y: 0.5, w: 0.1, h: 0.1 });
  assert.deepEqual(cropBox({ x: -0.2, y: 0.9, w: 0.3, h: 0.4 }), { x: 0, y: 0.9, w: 0.1, h: 0.1 });
});

test('with no hotspot left, hiding also drops the caption that quoted the click', async () => {
  const { hideArea } = await import('../extension/model.js');
  const hidden = hideArea({ target: null, caption: 'Click “jane@x.com”', redactions: [] }, { x: 0, y: 0, w: 0.5, h: 0.5 });
  assert.equal(hidden.caption, 'Click here');
});
