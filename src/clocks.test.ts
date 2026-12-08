import { test } from 'node:test';
import { createBaseContext } from '@kiosko/sdk';
import assert from 'node:assert/strict';
import { countdown, countdownPhase, pomodoro, pomodoroAt, stopwatch, stopwatchPhase } from './clocks.ts';
import { readTimers, stateOf } from './state.ts';
import { at, paint, stateCtx, tap, tempDir } from './test-helpers.ts';

const MID = { fx: 0.5, fy: 0.4 };
/** "Reset", bottom right, shown while paused. */
const CORNER = { fx: 0.95, fy: 0.93 };
const min = 60_000;
const redrawOf = (w: typeof countdown | typeof stopwatch | typeof pomodoro, ctx: ReturnType<typeof stateCtx>) =>
  typeof w.redraw === 'function' ? (w.redraw as (c: unknown) => unknown)(ctx) : w.redraw;

test('countdown: a tap starts it with its length, it counts down by the clock, and pauses and goes on', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  assert.deepEqual(paint(countdown, dir, t0, { touch: true }).texts.slice(0, 3), ['Timer', '10:00', 'Tap to start']);
  await tap(countdown, MID, { dir, now: t0 });
  const s = stateOf(readTimers(dir), 'countdown', '')!;
  assert.equal(countdownPhase(s, t0), 'running');
  assert.equal(redrawOf(countdown, stateCtx(countdown, dir, t0)), 'second', 'once a second while it runs');
  assert.ok(paint(countdown, dir, t0 + 3 * min + 400).texts.includes('07:00'), 'what is left, seconds rounded up');
  await tap(countdown, MID, { dir, now: t0 + 4 * min });
  assert.equal(countdownPhase(stateOf(readTimers(dir), 'countdown', '')!, t0 + 4 * min), 'paused');
  assert.equal(redrawOf(countdown, stateCtx(countdown, dir, t0 + 4 * min)), 'never', 'nothing to paint while paused');
  const paused = paint(countdown, dir, t0 + 30 * min, { touch: true }).texts;
  assert.ok(paused.includes('06:00') && paused.includes('Paused') && paused.includes('Reset') && paused.includes('Tap to go on'), paused.join(' | '));
  assert.ok(!paint(countdown, dir, t0 + 30 * min).texts.includes('Tap to go on'), 'no hint without touch');
  await tap(countdown, MID, { dir, now: t0 + 30 * min });
  assert.ok(paint(countdown, dir, t0 + 31 * min).texts.includes('05:00'), 'goes on from where it was');
});

test('countdown: when the time is up it is urgent and raises one alert, the same until a tap clears it', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(countdown, MID, { dir, now: t0, options: { name: 'Pasta', durationMs: 9 * min } });
  const opts = { name: 'Pasta', durationMs: 9 * min };
  assert.equal(countdown.urgent!(stateCtx(countdown, dir, t0 + 8 * min, opts) as never), false);
  assert.deepEqual(countdown.alerts!(stateCtx(countdown, dir, t0 + 8 * min, opts) as never), []);
  const a1 = countdown.alerts!(stateCtx(countdown, dir, t0 + 9 * min + 1, opts) as never);
  const a2 = countdown.alerts!(stateCtx(countdown, dir, t0 + 20 * min, opts) as never);
  assert.equal(a1.length, 1);
  assert.equal(a1[0]!.id, a2[0]!.id, 'one alert, not one per check');
  assert.equal(a1[0]!.level, 'warn');
  assert.equal(a1[0]!.sound, 'chime');
  assert.deepEqual([(a1[0]!.title as Record<string, string>).en, (a1[0]!.title as Record<string, string>).es], ['Pasta: time’s up', 'Pasta: se acabó el tiempo']);
  assert.deepEqual([(a1[0]!.text as Record<string, string>).en, (a1[0]!.text as Record<string, string>).de], ['9\u00a0min timer', 'Timer über 9\u00a0Min.']);
  assert.equal(countdown.urgent!(stateCtx(countdown, dir, t0 + 9 * min, opts) as never), true);
  const done = paint(countdown, dir, t0 + 10 * min, { options: opts, touch: true }).texts;
  assert.ok(done.includes('00:00') && done.includes('Time’s up') && done.includes('Tap to clear'), done.join(' | '));
  await tap(countdown, MID, { dir, now: t0 + 10 * min, options: opts });
  assert.equal(stateOf(readTimers(dir), 'countdown', 'Pasta'), undefined);
  assert.deepEqual(countdown.alerts!(stateCtx(countdown, dir, t0 + 10 * min, opts) as never), []);
  // A second run is a new alert.
  await tap(countdown, MID, { dir, now: t0 + 11 * min, options: opts });
  const a3 = countdown.alerts!(stateCtx(countdown, dir, t0 + 21 * min, opts) as never);
  assert.notEqual(a3[0]!.id, a1[0]!.id);
});

test('countdown: "Reset" in the corner clears a paused one; the corner does nothing special while it runs', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(countdown, MID, { dir, now: t0 });
  await tap(countdown, CORNER, { dir, now: t0 + min });
  assert.equal(countdownPhase(stateOf(readTimers(dir), 'countdown', '')!, t0 + min), 'paused', 'a tap in the corner while running pauses it');
  await tap(countdown, CORNER, { dir, now: t0 + 2 * min });
  assert.equal(stateOf(readTimers(dir), 'countdown', ''), undefined);
});

test('countdown: the length it started with holds if the option changes while it runs', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(countdown, MID, { dir, now: t0, options: { durationMs: 5 * min } });
  assert.ok(paint(countdown, dir, t0 + min, { options: { durationMs: 30 * min } }).texts.includes('04:00'));
});

test('one timer per name, on every screen: a second screen that saw it idle does not restart it', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(countdown, MID, { dir, now: t0, options: { name: 'Kitchen' } });
  // Another widget named alike (case and spaces aside) shows the same timer.
  assert.ok(paint(countdown, dir, t0 + 2 * min, { options: { name: ' kitchen ' } }).texts.includes('08:00'));
  assert.ok(paint(countdown, dir, t0 + 2 * min, { options: { name: 'Oven' } }).texts.includes('10:00'), 'other names are other timers');
  // A tap from a screen that still showed it idle (it had not repainted yet): it stays as it is.
  const before = readTimers(dir);
  await countdown.tap!({ ...createBaseContext({ now: t0 + 3 * min, dataDir: dir }), options: { name: 'Kitchen', durationMs: 10 * min }, data: undefined, sources: {}, working: true, event: { kind: 'tap', x: 160, y: 80, fx: 0.5, fy: 0.4, at: t0 + 3 * min, changedMs: 1 }, box: { x: 0, y: 0, w: 320, h: 200 }, signal: new AbortController().signal, canvas: {} as never } as never);
  assert.deepEqual(readTimers(dir), before, 'not restarted, not even rewritten');
});

test('stopwatch: starts, pauses, goes on and is reset from the corner', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  assert.equal(stopwatchPhase(undefined), 'idle');
  await tap(stopwatch, MID, { dir, now: t0 });
  assert.ok(paint(stopwatch, dir, t0 + 65_900).texts.includes('01:05'), 'what has run, seconds rounded down');
  assert.ok(paint(stopwatch, dir, t0 + 3_725_000).texts.includes('1:02:05'), 'hours when there are');
  await tap(stopwatch, MID, { dir, now: t0 + 90_000 });
  assert.ok(paint(stopwatch, dir, t0 + 10 * min).texts.includes('01:30'));
  await tap(stopwatch, CORNER, { dir, now: t0 + 10 * min });
  assert.equal(stateOf(readTimers(dir), 'stopwatch', ''), undefined);
});

test('pomodoro: work, then its break by itself, then over; an alert at each change', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(pomodoro, MID, { dir, now: t0 });
  const s = stateOf(readTimers(dir), 'pomodoro', '')!;
  assert.equal(s.round, 1);
  assert.equal(pomodoroAt(s, t0 + 10 * min).phase, 'work');
  assert.deepEqual(pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 10 * min) as never), []);
  const brk = pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 25 * min + 1_000) as never);
  assert.equal(brk.length, 1);
  assert.equal((brk[0]!.title as Record<string, string>).en, 'Time for a break');
  assert.match((brk[0]!.text as Record<string, string>).en!, /Short break · 5\u00a0min/);
  assert.equal(pomodoroAt(s, t0 + 25 * min + 1_000).phase, 'break');
  assert.ok(paint(pomodoro, dir, t0 + 27 * min).texts.includes('03:00'));
  const over = pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 31 * min) as never);
  assert.equal((over[0]!.title as Record<string, string>).en, 'Break over: back to it');
  assert.notEqual(over[0]!.id, brk[0]!.id);
  assert.equal(redrawOf(pomodoro, stateCtx(pomodoro, dir, t0 + 31 * min)), 'never', 'nothing ticks once over');
  assert.ok(paint(pomodoro, dir, t0 + 31 * min, { touch: true }).texts.includes('Tap for round 2'));
  await tap(pomodoro, MID, { dir, now: t0 + 40 * min });
  assert.equal(stateOf(readTimers(dir), 'pomodoro', '')!.round, 2);
});

test('pomodoro: every fourth round the break is the long one; paused, no alert', async () => {
  const dir = tempDir();
  let now = at('09:00');
  await tap(pomodoro, MID, { dir, now, options: { longEvery: 3 } });
  for (let round = 2; round <= 3; round++) {
    now += 40 * min; // past the round's end
    await tap(pomodoro, MID, { dir, now, options: { longEvery: 3 } });
  }
  const s = stateOf(readTimers(dir), 'pomodoro', '')!;
  assert.equal(s.round, 3);
  assert.equal(s.long, true);
  assert.equal(s.breakMs, 15 * min);
  await tap(pomodoro, MID, { dir, now: now + 26 * min, options: { longEvery: 3 } });
  assert.equal(pomodoroAt(stateOf(readTimers(dir), 'pomodoro', '')!, now + 60 * min).paused, true);
  assert.deepEqual(pomodoro.alerts!(stateCtx(pomodoro, dir, now + 60 * min) as never), []);
});

test('lengths in the alerts read as people say them', async () => {
  const { lengthText } = await import('./draw.ts');
  const { W } = await import('./words.ts');
  const { pick } = await import('./i18n.ts');
  const en = (ms: number) => lengthText(ms, (w) => pick(W[w], 'en'));
  assert.deepEqual([en(20_000), en(9 * min), en(90 * min), en(120 * min)], ['20\u00a0s', '9\u00a0min', '1\u00a0h 30\u00a0min', '2\u00a0h']);
  assert.equal(lengthText(90 * min, (w) => pick(W[w], 'zh-Hans')), '1\u00a0小时 30\u00a0分钟');
});

test('pomodoro: paused in the break and going on again does not say "Time for a break" a second time', async () => {
  const dir = tempDir();
  const t0 = at('10:00');
  await tap(pomodoro, MID, { dir, now: t0 });
  const first = pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 26 * min) as never);
  assert.equal(first.length, 1);
  // Paused two minutes into the break, then on again: the same round, the same alert (already seen, not raised again).
  await tap(pomodoro, MID, { dir, now: t0 + 27 * min });
  await tap(pomodoro, MID, { dir, now: t0 + 30 * min });
  const again = pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 30 * min + 1_000) as never);
  assert.equal(again.length, 1);
  assert.equal(again[0]!.id, first[0]!.id);
  // The next round's break is another one.
  await tap(pomodoro, MID, { dir, now: t0 + 45 * min });
  const next = pomodoro.alerts!(stateCtx(pomodoro, dir, t0 + 71 * min) as never);
  assert.notEqual(next[0]!.id, first[0]!.id);
});
