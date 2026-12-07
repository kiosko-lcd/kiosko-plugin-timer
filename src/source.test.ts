import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { watchTimers } from './source.ts';
import { keyOf, update, type ScoreState, type Timers } from './state.ts';
import { tempDir } from './test-helpers.ts';

/** Waits until `ok` holds (or a couple of seconds). */
async function until(ok: () => boolean, ms = 2_000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
}

test('the source gives the file at once, and again when a tap changes it; nothing between', async () => {
  const dir = join(tempDir(), 'not-yet');
  const got: Timers[] = [];
  const stop = watchTimers(dir, (t) => got.push(t));
  try {
    assert.equal(got.length, 1, 'read once when it starts (the folder is made)');
    assert.deepEqual(got[0]!.t, {});
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(got.length, 1, 'no polling');
    update<ScoreState>(dir, keyOf('score', ''), 1, () => ({ kind: 'score', left: 2, right: 1 }));
    await until(() => got.length > 1);
    assert.equal((got.at(-1)!.t['score:'] as ScoreState).left, 2);
    const n = got.length;
    update<ScoreState>(dir, keyOf('score', ''), 2, (s) => ({ ...s!, left: 3 }));
    await until(() => got.length > n);
    assert.equal((got.at(-1)!.t['score:'] as ScoreState).left, 3);
  } finally {
    stop();
  }
  const n = got.length;
  update<ScoreState>(dir, keyOf('score', ''), 3, (s) => ({ ...s!, left: 4 }));
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(got.length, n, 'stopped: no more');
});
