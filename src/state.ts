/**
 * The timers' state, one small JSON file in the plugin's data folder
 * (`timers.json`), so a timer started on the tablet in the hall runs on the
 * panel in the office too, and survives a restart. A tap writes it (read,
 * change, write to a temporary file and rename); the `timer/state` source
 * watches it and gives it to every widget. Nothing ticks: what a timer shows
 * is worked out from when it started and the clock, at each paint.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const FILE = 'timers.json';

/** A clock that can be paused: `banked` ms run before `startedAt`, and running since then if `running`. */
export interface Clock {
  running: boolean;
  /** When it last started running (epoch ms); 0 when it never has. */
  startedAt: number;
  banked: number;
}

export const IDLE: Clock = { running: false, startedAt: 0, banked: 0 };

/** How long a clock has run, at `now`. */
export const elapsed = (c: Clock, now: number) => c.banked + (c.running ? Math.max(0, now - c.startedAt) : 0);
export const started = (c: Clock) => c.running || c.banked > 0;
export const start = (now: number): Clock => ({ running: true, startedAt: now, banked: 0 });
export const pause = (c: Clock, now: number): Clock => (c.running ? { running: false, startedAt: c.startedAt, banked: elapsed(c, now) } : c);
export const resume = (c: Clock, now: number): Clock => (c.running ? c : { running: true, startedAt: now, banked: c.banked });

export interface CountdownState {
  kind: 'countdown';
  clock: Clock;
  /** The length it was started with (the option may change while it runs). */
  durationMs: number;
}

export interface StopwatchState {
  kind: 'stopwatch';
  clock: Clock;
}

export interface PomodoroState {
  kind: 'pomodoro';
  /** One round: work, then its break, on one clock. */
  clock: Clock;
  round: number;
  workMs: number;
  breakMs: number;
  /** The break of this round is the long one. */
  long: boolean;
  /** When the round began: fixed, unlike the clock's `startedAt`, which a pause and resume move. Names its alerts. */
  roundAt?: number;
}

export interface ScoreState {
  kind: 'score';
  left: number;
  right: number;
}

export interface ReminderState {
  kind: 'reminder';
  /** When it was marked done, newest last (the last few days'). */
  done: number[];
}

export type TimerState = CountdownState | StopwatchState | PomodoroState | ScoreState | ReminderState;
export type Kind = TimerState['kind'];

/** Every timer, by key (`kind:name`), with when it last changed. */
export interface Timers {
  v: 1;
  t: Record<string, TimerState & { at: number }>;
}

export const EMPTY: Timers = { v: 1, t: {} };

/** Timers kept at most: the ones changed longest ago go first (renamed instances leave old keys behind). */
export const MAX_TIMERS = 40;

/** The key of an instance's timer: instances of a kind with the same name share it. */
export const keyOf = (kind: Kind, name: string) => `${kind}:${name.trim().toLowerCase().replace(/\s+/g, ' ')}`;

export function readTimers(dir: string): Timers {
  try {
    const j = JSON.parse(readFileSync(join(dir, FILE), 'utf8')) as Timers;
    return j && j.v === 1 && j.t && typeof j.t === 'object' ? j : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Who reads each folder's file in this process (the source's watch): told after each write, so a tap shows even where file watching fails. */
const readers = new Map<string, Set<() => void>>();

/** Calls `poke` whenever this process writes the timers of `dir`; returns how to stop. */
export function onWrite(dir: string, poke: () => void): () => void {
  let set = readers.get(dir);
  if (!set) readers.set(dir, (set = new Set()));
  set.add(poke);
  return () => {
    set.delete(poke);
    if (!set.size) readers.delete(dir);
  };
}

/**
 * Changes one timer: `change` gets its state (undefined when there is none)
 * and returns the new one (undefined: removed; the same one: left as it is).
 * Written whole, atomically. Returns the timers as they are now.
 */
export function update<S extends TimerState>(dir: string, key: string, now: number, change: (s: S | undefined) => S | undefined): Timers {
  // No folder (a check that gives none): nothing kept, never in the working directory.
  if (!dir) return EMPTY;
  const all = readTimers(dir);
  const t = { ...all.t };
  const current = t[key] as (S & { at: number }) | undefined;
  const next = change(current);
  // Nothing changed (a tap that found it already so): nothing written.
  if (next === current) return all;
  if (next) t[key] = { ...next, at: now };
  else delete t[key];
  const keys = Object.keys(t).sort((a, b) => t[b]!.at - t[a]!.at);
  for (const k of keys.slice(MAX_TIMERS)) delete t[k];
  const out: Timers = { v: 1, t };
  mkdirSync(dir, { recursive: true });
  const file = join(dir, FILE);
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  writeFileSync(tmp, JSON.stringify(out));
  renameSync(tmp, file);
  for (const poke of readers.get(dir) ?? []) poke();
  return out;
}

/** An instance's timer from the source's data, if it is of that kind. */
export function stateOf<K extends Kind>(timers: Timers | undefined, kind: K, name: string): Extract<TimerState, { kind: K }> | undefined {
  const s = timers?.t[keyOf(kind, name)];
  return s?.kind === kind ? (s as unknown as Extract<TimerState, { kind: K }>) : undefined;
}
