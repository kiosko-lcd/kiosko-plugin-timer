import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Theme } from '@kiosko/sdk';
import { renderWidget } from '@kiosko/sdk/testing';
import plugin from './index.ts';
import { demoTimers } from './demo.ts';
import { STATE } from './source.ts';
import { keyOf, type Timers } from './state.ts';
import { at, PANEL_FONTS, panelTheme } from './test-helpers.ts';

const now = at('11:47');
const LOCALES = ['en', 'es', 'de', 'zh-CN', 'zh-TW'];

// Besides the demo: a time that is up, a paused stopwatch, a pomodoro over, a long score.
const demo = demoTimers(now);
const other: Timers = {
  v: 1,
  t: {
    ...demo.t,
    [keyOf('countdown', '')]: { kind: 'countdown', clock: { running: true, startedAt: now - 700_000, banked: 0 }, durationMs: 600_000, at: now },
    [keyOf('stopwatch', '')]: { kind: 'stopwatch', clock: { running: false, startedAt: now - 9e6, banked: 36_000_000 - 1_000 }, at: now },
    [keyOf('pomodoro', '')]: { kind: 'pomodoro', clock: { running: true, startedAt: now - 31 * 60_000, banked: 0 }, round: 7, workMs: 25 * 60_000, breakMs: 5 * 60_000, long: false, at: now },
    [keyOf('score', '')]: { kind: 'score', left: 9999, right: 1234, at: now },
  },
};

// Small and odd sizes in every language; the big ones (slow to check) in two.
const CASES = [
  ...[{ w: 160, h: 90 }, { w: 320, h: 240 }, { w: 160, h: 400 }].flatMap((size) => LOCALES.map((locale) => ({ size, locale }))),
  ...[{ w: 1920, h: 462 }, { w: 600, h: 800 }].flatMap((size) => ['de', 'zh-TW'].map((locale) => ({ size, locale }))),
];

/** Where the widgets paint outside their box, with the system's fonts or with the given theme's. */
function spills(theme: (id: string) => string | Theme = (id) => id): string[] {
  const problems: string[] = [];
  for (const w of plugin.widgets ?? []) {
    const cases = [...CASES, ...LOCALES.map((locale) => ({ size: w.size!.preferred!, locale }))];
    for (const { size, locale } of cases) {
      const runs: [string, Record<string, unknown>, boolean][] = [
        ['demo', { [STATE]: demo }, false],
        ['other', { [STATE]: other }, true],
        ['empty', {}, true],
      ];
      for (const [label, sources, touch] of runs) {
        for (const view of w.id === 'score' && touch ? [undefined, 'confirm'] : [undefined]) {
          const r = renderWidget(w, { now, size, locale, sources, touch, ...(view ? { view } : {}), theme: theme(size.w === 600 ? 'ink' : 'midnight'), options: { left: 'Ballesteros', right: 'Fernández-Villaverde' } });
          const where = `${w.id} ${size.w}×${size.h} ${locale} ${label}${touch ? ' touch' : ''}${view ? ` ${view}` : ''}`;
          if (r.error) problems.push(`${where}: ${r.error}`);
          else if (r.outside > 0) problems.push(`${where}: ${r.outside} px outside`);
        }
      }
    }
  }
  return problems;
}

test('every widget, at every size and language, with and without touch, paints inside its box', () => {
  assert.deepEqual(spills(), []);
});

// Text is kept in by its ink, not its advance: a "T" or an "A" paints before its start in some
// fonts, a bold "t" past its width.
test('and with the panel’s own fonts, the same on every system', { skip: PANEL_FONTS ? false : 'DejaVu not found' }, () => {
  assert.deepEqual(spills(panelTheme), []);
});

test('the gallery shows each one doing something', () => {
  const texts = (id: string) => renderWidget(plugin.widgets!.find((w) => w.id === id)!, { now, touch: true }).texts;
  assert.ok(texts('countdown').includes('03:12'));
  assert.ok(texts('stopwatch').includes('12:34'));
  assert.ok(texts('pomodoro').includes('13:40'));
  assert.deepEqual(texts('score').slice(0, 4), ['Home', '3', 'Away', '2']);
  assert.ok(texts('reminder').includes('Today: 3'));
});

test('without touch, no "Tap…" hints', () => {
  for (const w of plugin.widgets ?? []) {
    for (const sources of [{ [STATE]: demoTimers(now) }, { [STATE]: other }, {}]) {
      const t = renderWidget(w, { now, sources, touch: false }).texts.join(' | ');
      assert.doesNotMatch(t, /Tap/, `${w.id}: ${t}`);
    }
  }
});
