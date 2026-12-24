import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../extension/label.js';

const link = (innerText) => ({ tagName: 'A', innerText, getAttribute: () => null });

test('drops a counter that is repeated for screen readers', () => {
  assert.equal(cwLabel(link('Pull requests 1 (1)')), 'Pull requests');
});

test('keeps numbers that are part of the name', () => {
  assert.equal(cwLabel(link('Plan 2 (3)')), 'Plan 2 (3)');
  assert.equal(cwLabel(link('Windows 11')), 'Windows 11');
});
