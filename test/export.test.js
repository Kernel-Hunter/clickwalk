import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHtml } from '../extension/export.js';

const step = (o = {}) => ({ id: '1', image: 'data:image/webp;base64,AA', w: 10, h: 10, cssW: 10, target: null, caption: 'Hi', redactions: [], ...o });
const player = { js: 'export function mountPlayer(){}', css: '.cw{}' };
const data = (html) => JSON.parse(html.match(/<script type="application\/json" id="cw-data">([\s\S]*?)<\/script>/)[1]);

test('a caption or title cannot break out of the page', () => {
  const evil = '</script><img src=x onerror=alert(1)>';
  const html = buildHtml({ title: evil, steps: [step({ caption: evil })] }, player);
  assert.ok(!html.includes(evil));
  assert.equal(data(html).steps[0].caption, evil);
});

test('only what the player needs is embedded', () => {
  const html = buildHtml({ id: 'secret-id', title: 'T', createdAt: 5, url: 'https://intranet/x', steps: [step({ url: 'https://intranet/y' })] }, player);
  assert.ok(!html.includes('intranet') && !html.includes('secret-id'));
  assert.deepEqual(Object.keys(data(html).steps[0]), ['image', 'w', 'h', 'cssW', 'target', 'caption']);
});

test('the file cannot make network requests and the player is inlined as a classic script', () => {
  const html = buildHtml({ title: 'T', steps: [step()] }, player);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /<script>\nfunction mountPlayer/);
  assert.doesNotMatch(html, /(src|href)="https?:/);
});

test('refuses to export a hidden area that was not burned into the picture', () => {
  const redactions = [{ x: 0, y: 0, w: 0.5, h: 0.5 }];
  assert.throws(() => buildHtml({ title: 'T', steps: [step({ redactions })] }, player), /hidden/);
  assert.doesNotThrow(() => buildHtml({ title: 'T', steps: [step({ redactions, baked: true })] }, player));
});

test('refuses an empty demo', () => {
  assert.throws(() => buildHtml({ title: 'T', steps: [] }, player), /no steps/);
});
