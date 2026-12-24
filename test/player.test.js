import test from 'node:test';
import assert from 'node:assert/strict';
import { camera } from '../extension/player.js';

const img = { imgW: 2560, imgH: 1600, cssW: 1280 };
const tiny = { x: 0.85, y: 0.05, w: 0.1, h: 0.05 };
const visible = (c, t, s) => {
  const l = c.x + t.x * img.imgW * c.scale, top = c.y + t.y * img.imgH * c.scale;
  return l >= -0.5 && top >= -0.5 && l + t.w * img.imgW * c.scale <= s.stageW + 0.5 && top + t.h * img.imgH * c.scale <= s.stageH + 0.5;
};

test('on a wide stage the whole screen is shown', () => {
  const c = camera({ stageW: 1280, stageH: 800, ...img, target: tiny });
  assert.equal(c.scale, 0.5);
  assert.deepEqual([c.x, c.y], [0, 0]);
});

test('on a phone the camera zooms to a readable scale and keeps the target in view', () => {
  const s = { stageW: 390, stageH: 600 };
  const c = camera({ ...s, ...img, target: tiny });
  assert.ok(c.scale * img.imgW / img.cssW >= 0.75 - 1e-9, `source shown at ${c.scale * 2}`);
  assert.ok(visible(c, tiny, s));
});

test('the camera never leaves a gap at an edge of a zoomed picture', () => {
  const c = camera({ stageW: 390, stageH: 600, ...img, target: { x: 0, y: 0, w: 0.05, h: 0.05 } });
  assert.equal(c.x, 0);
  assert.equal(c.y, 0);
});

test('a wide target limits the zoom so it still fits', () => {
  const s = { stageW: 390, stageH: 600 };
  const wide = { x: 0.1, y: 0.4, w: 0.8, h: 0.1 };
  assert.ok(visible(camera({ ...s, ...img, target: wide }), wide, s));
});

test('without a target the whole screen is centred', () => {
  const c = camera({ stageW: 390, stageH: 600, ...img, target: null });
  assert.equal(c.scale, 390 / 2560);
  assert.equal(c.x, 0);
  assert.ok(c.y > 0);
});

test('a closing frame stays framed on the last click so it is still readable', async () => {
  const { focusOf } = await import('../extension/player.js');
  const a = { x: 0.1, y: 0.1, w: 0.1, h: 0.1 };
  assert.equal(focusOf([{ target: a }, { target: null }], 1), a);
  assert.equal(focusOf([{ target: null }], 0), null);
});

test('the locator map moves to a corner that does not cover the click', async () => {
  const { mapCorner } = await import('../extension/player.js');
  const size = { stageW: 390, stageH: 600, mapW: 104, mapH: 69 };
  assert.equal(mapCorner({ ...size, box: { x: 200, y: 300, w: 80, h: 30 } }), 'tl');
  assert.equal(mapCorner({ ...size, box: { x: 20, y: 20, w: 80, h: 30 } }), 'tr');
  assert.equal(mapCorner({ ...size, box: { x: 0, y: 20, w: 390, h: 30 } }), 'bl');
});
