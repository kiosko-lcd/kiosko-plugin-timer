/**
 * The pictures of the README and the store (docs/*.png), painted by Kiosko's
 * own compositor with the widgets' samples, at the sizes panels have: a card
 * per widget (on a touch screen, so with its hints), a 1920×462 bar, a small
 * tile, a time that's up and a Kindle page in the e-ink theme.
 *
 *   node --conditions=source scripts/screenshots.ts [folder]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Registry, composePage, normalize, type Page } from '@kiosko/core';
import { themeById } from '@kiosko/sdk';
import core from '@kiosko/plugin-core';
import plugin from '../src/index.ts';
import { demoTimers } from '../src/demo.ts';
import { keyOf } from '../src/state.ts';

const registry = new Registry();
registry.add(core);
registry.add(plugin);
// A weekday morning in Madrid.
process.env.TZ ??= 'Europe/Madrid';
const now = Date.parse('2026-12-09T11:47:00');
const out = new URL(process.argv[2] ? `file://${process.argv[2].replace(/\/?$/, '/')}` : '../docs/', import.meta.url);
mkdirSync(out, { recursive: true });

// The demo, and a timer whose time is up and a paused stopwatch.
const demo = demoTimers(now);
const upAndPaused = {
  v: 1,
  t: {
    ...demo.t,
    [keyOf('countdown', 'Pasta')]: { kind: 'countdown', clock: { running: true, startedAt: now - 9 * 60_000 - 20_000, banked: 0 }, durationMs: 9 * 60_000, at: now },
    [keyOf('stopwatch', '')]: { kind: 'stopwatch', clock: { running: false, startedAt: now - 900_000, banked: 1_312_000 }, at: now },
  },
};

type Shot = { file: string; type: string; w: number; h: number; locale: string; theme: string; options?: Record<string, unknown>; touch?: boolean; view?: unknown; state?: unknown };
const shots: Shot[] = [
  { file: 'countdown.png', type: 'timer/countdown', w: 360, h: 220, locale: 'en', theme: 'midnight', touch: true },
  { file: 'stopwatch.png', type: 'timer/stopwatch', w: 360, h: 220, locale: 'en', theme: 'midnight', touch: true, state: upAndPaused },
  { file: 'pomodoro.png', type: 'timer/pomodoro', w: 360, h: 220, locale: 'en', theme: 'midnight', touch: true },
  { file: 'score.png', type: 'timer/score', w: 400, h: 220, locale: 'en', theme: 'midnight', touch: true, options: { left: 'Red', right: 'Blue' } },
  { file: 'reminder.png', type: 'timer/reminder', w: 360, h: 220, locale: 'en', theme: 'midnight', touch: true },
  { file: 'countdown-up.png', type: 'timer/countdown', w: 480, h: 240, locale: 'es', theme: 'graphite', touch: true, options: { name: 'Pasta', durationMs: 540_000 }, state: upAndPaused },
  { file: 'pomodoro-bar.png', type: 'timer/pomodoro', w: 1920, h: 462, locale: 'de', theme: 'midnight' },
  { file: 'score-confirm.png', type: 'timer/score', w: 480, h: 260, locale: 'zh-Hant', theme: 'graphite', touch: true, view: 'confirm' },
  { file: 'countdown-small.png', type: 'timer/countdown', w: 200, h: 100, locale: 'zh-Hans', theme: 'midnight' },
  { file: 'reminder-kindle.png', type: 'timer/reminder', w: 600, h: 800, locale: 'en', theme: 'ink', options: { kind: 'move', everyMs: 45 * 60_000 } },
];
for (const s of shots) {
  const cfg = normalize({ locale: s.locale, theme: s.theme });
  const theme = themeById(s.theme);
  const page: Page = {
    id: 'p',
    name: 'p',
    grid: { cols: 1, rows: 1, gap: 0, padding: 0 },
    gravity: 'none',
    background: { color: theme.colors.bg },
    tiles: [{ id: 't', x: 0, y: 0, w: 1, h: 1, widgets: [{ id: 'w', type: s.type, options: s.options ?? {} }], rotateMs: 0, chrome: 'auto' }],
  };
  const r = composePage({
    cfg,
    screen: { width: s.w, height: s.h, pixelShift: { enabled: false, amplitude: 0, periodMs: 1 } },
    page,
    theme,
    registry,
    now,
    working: true,
    dataOf: () => undefined,
    sourcesOf: (types) => Object.fromEntries((types ?? []).map((t) => [t, s.state])),
    preview: true,
    demo: true,
    noShift: true,
    ...(s.touch ? { touch: true } : {}),
    ...(s.view !== undefined ? { viewOf: () => s.view } : {}),
  });
  writeFileSync(new URL(s.file, out), r.canvas.toBuffer('image/png'));
  console.log(new URL(s.file, out).pathname);
}
