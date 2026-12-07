/**
 * What the gallery shows: a timer with a few minutes left, a stopwatch and
 * a pomodoro running, a game at 3–2 and water drunk a few times today. Made
 * up, for widgets with the default (empty) name.
 */
import { keyOf, type Timers } from './state.ts';

export function demoTimers(now: number): Timers {
  const min = 60_000;
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  return {
    v: 1,
    t: {
      [keyOf('countdown', '')]: { kind: 'countdown', clock: { running: true, startedAt: now - 6 * min - 48_000, banked: 0 }, durationMs: 10 * min, at: now - 7 * min },
      [keyOf('stopwatch', '')]: { kind: 'stopwatch', clock: { running: true, startedAt: now - 754_000, banked: 0 }, at: now - 13 * min },
      [keyOf('pomodoro', '')]: { kind: 'pomodoro', clock: { running: true, startedAt: now - 11 * min - 20_000, banked: 0 }, round: 2, workMs: 25 * min, breakMs: 5 * min, long: false, at: now - 12 * min },
      [keyOf('score', '')]: { kind: 'score', left: 3, right: 2, at: now - 4 * min },
      [keyOf('reminder', 'water:')]: { kind: 'reminder', done: [now - 160 * min, now - 95 * min, now - 38 * min].filter((d) => d >= dayStart), at: now - 38 * min },
    },
  };
}
