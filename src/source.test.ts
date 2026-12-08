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

test('where watching fails (no inotify left, a network folder), a tap still reaches every widget of this process', async () => {
  const dir = tempDir();
  const seen: Timers[] = [];
  const logged: string[] = [];
  const broken = (() => {
    throw new Error('ENOSPC: System limit for number of file watchers reached');
  }) as unknown as typeof import('node:fs').watch;
  const stop = watchTimers(dir, (t) => seen.push(t), (m) => logged.push(m), broken);
  try {
    assert.equal(seen.length, 1);
    assert.match(logged[0]!, /ENOSPC/);
    update<ScoreState>(dir, keyOf('score', 'darts'), 1000, () => ({ kind: 'score', left: 1, right: 0 }));
    for (let i = 0; i < 50 && seen.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
    assert.equal(seen.length, 2, 'told by the write itself');
    assert.equal((seen[1]!.t[keyOf('score', 'darts')] as ScoreState).left, 1);
  } finally {
    stop();
  }
  // Stopped: not told any more.
  update<ScoreState>(dir, keyOf('score', 'darts'), 2000, () => ({ kind: 'score', left: 2, right: 0 }));
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(seen.length, 2);
});
