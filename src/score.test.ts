import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, scoreAction } from './score.ts';
import { readTimers, stateOf } from './state.ts';
import { at, paint, tap, tempDir } from './test-helpers.ts';

const box = { x: 0, y: 0, w: 360, h: 200 };

test('where a tap falls: a side adds to it; the strip at the foot takes one off or, twice in its middle, clears', () => {
  assert.equal(scoreAction(box, 90, 80, false), 'left+');
  assert.equal(scoreAction(box, 270, 80, false), 'right+');
  assert.equal(scoreAction(box, 30, 190, false), 'left-');
  assert.equal(scoreAction(box, 330, 190, false), 'right-');
  assert.equal(scoreAction(box, 180, 190, false), 'confirm');
  assert.equal(scoreAction(box, 180, 190, true), 'clear');
  assert.equal(scoreAction(box, 20, 190, true), 'clear', 'asking: the whole strip');
  assert.equal(scoreAction(box, 90, 80, true), 'left+', 'a side still counts (and the question goes)');
});

test('points go up and down (never under 0), the leader is marked, and clearing asks twice', async () => {
  const dir = tempDir();
  const now = at('18:00');
  const L = { fx: 0.25, fy: 0.4 };
  const R = { fx: 0.75, fy: 0.4 };
  for (const p of [L, L, R, L]) assert.deepEqual(await tap(score, p, { dir, now }), { view: null });
  await tap(score, { fx: 0.95, fy: 0.95 }, { dir, now });
  await tap(score, { fx: 0.95, fy: 0.95 }, { dir, now });
  const s = stateOf(readTimers(dir), 'score', '')!;
  assert.deepEqual([s.left, s.right], [3, 0]);
  const texts = paint(score, dir, now, { options: { left: 'Red' } }).texts;
  assert.deepEqual(texts.slice(0, 4), ['Red', '3', 'Away', '0']);
  // The middle of the strip: first a question, then the clear.
  assert.deepEqual(await tap(score, { fx: 0.5, fy: 0.95 }, { dir, now }), { view: 'confirm' });
  assert.ok(paint(score, dir, now, { view: 'confirm' }).texts.includes('Again to clear'));
  assert.equal(stateOf(readTimers(dir), 'score', '')!.left, 3, 'not yet');
  await tap(score, { fx: 0.5, fy: 0.95 }, { dir, now, view: 'confirm' });
  assert.equal(stateOf(readTimers(dir), 'score', ''), undefined);
  assert.deepEqual(paint(score, dir, now).texts.slice(0, 4), ['Home', '0', 'Away', '0']);
});

test('the question goes away by itself after a few seconds', () => {
  assert.ok(score.viewMs && score.viewMs <= 10_000);
});
