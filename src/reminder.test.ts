import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALERT_MS, dueAt, reminder } from './reminder.ts';
import { at, paint, stateCtx, tap, tempDir } from './test-helpers.ts';
import type { ReminderState } from './state.ts';

const hourly = { everyMs: 60 * 60_000, from: '09:00', to: '21:00' };
const done = (...d: number[]): ReminderState => ({ kind: 'reminder', done: d });

test('before its hours it says when they start; in them, one is due every so often from the start', () => {
  assert.deepEqual(dueAt(hourly, undefined, at('08:30')), { on: false, backAt: at('09:00'), today: 0 });
  assert.deepEqual(dueAt(hourly, undefined, at('09:30')), { on: true, next: at('10:00'), today: 0 });
  assert.deepEqual(dueAt(hourly, undefined, at('10:00')), { on: true, due: at('10:00'), next: at('11:00'), today: 0 });
  assert.equal(dueAt(hourly, undefined, at('10:09')).due, at('10:00'), 'due for a while');
  assert.equal(dueAt(hourly, undefined, at('10:00') + ALERT_MS).due, undefined, 'missed: it waits for the next');
});

test('marked done, the next counts from then; how many today', () => {
  const s = done(at('09:40', 8), at('10:05'));
  const d = dueAt(hourly, s, at('10:30'));
  assert.equal(d.due, undefined);
  assert.equal(d.next, at('11:05'));
  assert.equal(d.today, 1, 'yesterday’s don’t count');
});

test('the last of the day: after it, when the hours start again tomorrow', () => {
  assert.deepEqual(dueAt(hourly, undefined, at('20:30')), { on: true, backAt: at('09:00', 10), today: 0 });
  assert.deepEqual(dueAt(hourly, undefined, at('21:30')), { on: false, backAt: at('09:00', 10), today: 0 });
});

test('hours across midnight', () => {
  const night = { everyMs: 60 * 60_000, from: '22:00', to: '02:00' };
  assert.equal(dueAt(night, undefined, at('23:00')).due, at('23:00'));
  assert.equal(dueAt(night, undefined, at('01:30', 10)).next, undefined, 'the next would be past 02:00');
  assert.equal(dueAt(night, undefined, at('01:30', 10)).on, true);
  assert.deepEqual(dueAt(night, undefined, at('03:00', 10)), { on: false, backAt: at('22:00', 10), today: 0 });
});

test('an alert when one is due, the same one while it lasts, gone once marked done', async () => {
  const dir = tempDir();
  const a = reminder.alerts!(stateCtx(reminder, dir, at('11:02')) as never);
  assert.equal(a.length, 1);
  assert.deepEqual({ level: a[0]!.level, icon: a[0]!.icon, sound: a[0]!.sound, ttlMs: a[0]!.ttlMs }, { level: 'info', icon: 'droplet', sound: 'chime', ttlMs: ALERT_MS });
  assert.equal((a[0]!.title as Record<string, string>).en, 'Time to drink some water');
  assert.equal(reminder.alerts!(stateCtx(reminder, dir, at('11:08')) as never)[0]!.id, a[0]!.id);
  assert.equal(reminder.urgent!(stateCtx(reminder, dir, at('11:02')) as never), true);
  const due = paint(reminder, dir, at('11:02'), { touch: true }).texts;
  assert.deepEqual(due.slice(0, 4), ['Water', 'Today: 0', 'Now', 'Tap when done']);
  await tap(reminder, { fx: 0.5, fy: 0.5 }, { dir, now: at('11:03') });
  assert.deepEqual(reminder.alerts!(stateCtx(reminder, dir, at('11:04')) as never), []);
  const after = paint(reminder, dir, at('11:04')).texts;
  assert.deepEqual(after.slice(0, 2), ['Water', 'Today: 1']);
  assert.ok(after.some((x) => /^Next: 12:03/.test(x)), after.join(' | '));
});

test('your own words name it and say it; other words are another reminder', () => {
  const dir = tempDir();
  const own = { kind: 'custom', text: 'Water the plants', everyMs: 3 * 60 * 60_000 };
  const a = reminder.alerts!(stateCtx(reminder, dir, at('12:00'), own) as never);
  assert.equal(a[0]!.title, 'Water the plants');
  assert.notEqual(a[0]!.id, reminder.alerts!(stateCtx(reminder, dir, at('12:00'), { ...own, text: 'Feed the cat' }) as never)[0]!.id);
  assert.equal(paint(reminder, dir, at('12:30'), { options: own }).texts[0], 'Water the plants');
});

test('only in work hours: quiet on a Saturday, and it says why', () => {
  const dir = tempDir();
  const o = { onlyWorkHours: true };
  assert.equal(reminder.alerts!(stateCtx(reminder, dir, at('10:00'), o) as never).length, 1, 'a Wednesday');
  assert.deepEqual(reminder.alerts!(stateCtx(reminder, dir, at('10:00', 12), o) as never), [], 'a Saturday');
  assert.ok(paint(reminder, dir, at('10:00', 12), { options: o }).texts.includes('Outside work hours'));
});

test('the eve of a change of summer time: back at its time tomorrow, not an hour off', () => {
  const tz = process.env.TZ;
  process.env.TZ = 'Europe/Madrid';
  try {
    // Saturday 27 March 2027, 22:00; the clocks go forward that night.
    const sat = new Date(2027, 2, 27, 22, 0).getTime();
    const d = dueAt(hourly, undefined, sat);
    assert.equal(new Date(d.backAt!).getHours(), 9);
    assert.equal(new Date(d.backAt!).getDate(), 28);
    // The last one of the day, the same.
    const last = dueAt(hourly, undefined, new Date(2027, 2, 27, 20, 30).getTime());
    assert.equal(new Date(last.backAt!).getHours(), 9);
    // Hours across midnight on the night they go back (31 October 2027).
    const night = { ...hourly, from: '22:00', to: '02:00' };
    const sun = dueAt(night, undefined, new Date(2027, 9, 31, 1, 30).getTime());
    assert.equal(sun.on, true);
    assert.equal(new Date(dueAt(night, undefined, new Date(2027, 9, 30, 21, 0).getTime()).backAt!).getHours(), 22);
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test('two reminders of a kind with different names keep their own count; the name shows at the top', async () => {
  const dir = tempDir();
  const now = at('10:30');
  await tap(reminder, { fx: 0.5, fy: 0.5 }, { dir, now, options: { name: 'Office' } });
  assert.ok(paint(reminder, dir, now + 1000, { options: { name: 'Office' } }).texts.includes('Office'));
  const office = paint(reminder, dir, now + 1000, { options: { name: 'Office' } }).texts.join(' | ');
  const home = paint(reminder, dir, now + 1000, { options: { name: 'Home' } }).texts.join(' | ');
  const plain = paint(reminder, dir, now + 1000).texts.join(' | ');
  assert.match(office, /Today: 1/);
  assert.match(home, /Today: 0/);
  assert.match(plain, /Today: 0/);
});
