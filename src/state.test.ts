import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY, FILE, IDLE, MAX_TIMERS, elapsed, keyOf, pause, readTimers, resume, start, started, stateOf, update, type CountdownState, type ScoreState } from './state.ts';
import { tempDir } from './test-helpers.ts';

test('a clock runs, pauses keeping what it ran, and goes on from there', () => {
  const c = start(1_000);
  assert.equal(elapsed(c, 6_000), 5_000);
  const p = pause(c, 6_000);
  assert.equal(p.running, false);
  assert.equal(elapsed(p, 60_000), 5_000, 'a paused clock stands still');
  const r = resume(p, 100_000);
  assert.equal(elapsed(r, 103_000), 8_000);
  assert.equal(pause(p, 9e9), p, 'pausing a paused clock changes nothing');
  assert.equal(resume(r, 9e9), r);
  assert.equal(started(IDLE), false);
  assert.equal(started(p), true);
});

test('a key is the kind and the name, trimmed, lower case, single spaces', () => {
  assert.equal(keyOf('countdown', '  Pasta  Time '), 'countdown:pasta time');
  assert.equal(keyOf('countdown', ''), 'countdown:');
  assert.notEqual(keyOf('countdown', 'x'), keyOf('stopwatch', 'x'));
});

test('a change is written whole to one file, through a temporary one that never stays', () => {
  const dir = tempDir();
  assert.deepEqual(readTimers(dir), EMPTY, 'no file: no timers');
  update<ScoreState>(dir, keyOf('score', 'a'), 10, () => ({ kind: 'score', left: 1, right: 0 }));
  update<ScoreState>(dir, keyOf('score', 'a'), 20, (s) => ({ ...s!, right: s!.right + 1 }));
  assert.deepEqual(readdirSync(dir), [FILE]);
  const s = stateOf(readTimers(dir), 'score', 'A');
  assert.equal(s?.left, 1);
  assert.equal(s?.right, 1);
  assert.equal(readTimers(dir).t['score:a']!.at, 20);
  const same = readTimers(dir);
  update<ScoreState>(dir, keyOf('score', 'a'), 25, (s) => s);
  assert.deepEqual(readTimers(dir), same, 'given back as it was: not written');
  update(dir, keyOf('score', 'a'), 30, () => undefined);
  assert.deepEqual(readTimers(dir).t, {}, 'undefined removes it');
});

test('a timer of another kind under the same name is not taken for it', () => {
  const dir = tempDir();
  update<ScoreState>(dir, keyOf('score', 'x'), 1, () => ({ kind: 'score', left: 0, right: 0 }));
  assert.equal(stateOf(readTimers(dir), 'countdown', 'x'), undefined);
});

test('an unreadable or foreign file counts as no timers, and is replaced at the next tap', () => {
  const dir = tempDir();
  writeFileSync(join(dir, FILE), '{"not json');
  assert.deepEqual(readTimers(dir), EMPTY);
  writeFileSync(join(dir, FILE), '{"v":2,"t":{}}');
  assert.deepEqual(readTimers(dir), EMPTY);
  update<CountdownState>(dir, keyOf('countdown', ''), 5, () => ({ kind: 'countdown', clock: start(5), durationMs: 1000 }));
  assert.equal(Object.keys(readTimers(dir).t).length, 1);
});

test(`at most ${MAX_TIMERS} timers are kept: those changed longest ago go`, () => {
  const dir = tempDir();
  for (let i = 0; i < MAX_TIMERS + 5; i++) update<ScoreState>(dir, keyOf('score', `n${i}`), 1000 + i, () => ({ kind: 'score', left: i, right: 0 }));
  const keys = Object.keys(readTimers(dir).t);
  assert.equal(keys.length, MAX_TIMERS);
  assert.ok(!keys.includes('score:n0') && keys.includes(`score:n${MAX_TIMERS + 4}`));
});

test('without a data folder nothing is written (never in the working directory)', () => {
  const before = readdirSync('.');
  assert.deepEqual(update<ScoreState>('', 'score:', 1, () => ({ kind: 'score', left: 1, right: 1 })), EMPTY);
  assert.deepEqual(readdirSync('.'), before);
});
