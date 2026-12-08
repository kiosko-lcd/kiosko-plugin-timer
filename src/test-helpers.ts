/**
 * For the tests: a throwaway data folder, and taps and paints the way a
 * screen does them: the widget sees what the source last read from the
 * folder, and its tap writes to the folder.
 */
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { createBaseContext, DEFAULT_WORKDAY, themeById, validate, type Box, type TapResult, type Theme, type ThemeFonts, type WidgetDefinition, type Workday } from '@kiosko/sdk';
import { renderWidget, type RenderOptions } from '@kiosko/sdk/testing';
import { STATE } from './source.ts';
import { readTimers } from './state.ts';

process.env.TZ = 'Europe/Madrid';

const made: string[] = [];
after(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

export const tempDir = () => {
  const d = mkdtempSync(join(tmpdir(), 'timer-test-'));
  made.push(d);
  return d;
};

/**
 * The panel's own fonts: Kiosko paints with DejaVu Sans Condensed and DejaVu
 * Sans Mono (from the `dejavu-fonts-ttf` it depends on), but `renderWidget`
 * registers no font, so the other tests paint with whatever the system falls
 * back to (Arial on macOS and Windows). Registered under names of their own;
 * null where the files are not found (the plugin installed on its own).
 */
export const PANEL_FONTS: ThemeFonts | null = (() => {
  let dir = '/usr/share/fonts/truetype/dejavu';
  try {
    dir = join(dirname(createRequire(import.meta.url).resolve('dejavu-fonts-ttf/package.json')), 'ttf');
  } catch {
    /* not installed: the system's, if any */
  }
  const fonts: ThemeFonts = { sans: 'Panel Sans', sansBold: 'Panel Sans Bold', mono: 'Panel Mono', monoBold: 'Panel Mono Bold' };
  const files = ['DejaVuSansCondensed.ttf', 'DejaVuSansCondensed-Bold.ttf', 'DejaVuSansMono.ttf', 'DejaVuSansMono-Bold.ttf'];
  if (!files.every((f) => existsSync(join(dir, f)))) return null;
  Object.values(fonts).forEach((family, i) => GlobalFonts.registerFromPath(join(dir, files[i]!), family));
  return fonts;
})();

/** A theme painted with the panel's own fonts. */
export const panelTheme = (id: string): Theme => ({ ...themeById(id), fonts: PANEL_FONTS! });

/** A local time of 9 December 2026 (a Wednesday), as epoch ms. */
export const at = (hhmm: string, day = 9) => new Date(`2026-12-${String(day).padStart(2, '0')}T${hhmm}:00`).getTime();

export interface TapOptions {
  dir: string;
  now: number;
  options?: Record<string, unknown>;
  view?: unknown;
  size?: { w: number; h: number };
  workday?: Workday;
}

/** Taps a widget at a point of its box (fractions), having seen the folder's state. */
export async function tap(w: WidgetDefinition<any, any>, p: { fx: number; fy: number }, o: TapOptions): Promise<TapResult | undefined> {
  const size = o.size ?? w.size?.preferred ?? { w: 320, h: 200 };
  const box: Box = { x: 0, y: 0, w: size.w, h: size.h };
  const options = w.options ? (validate(w.options, o.options ?? {}).value as Record<string, unknown>) : {};
  const x = p.fx * box.w;
  const y = p.fy * box.h;
  const r = await w.tap!({
    ...createBaseContext({ now: o.now, dataDir: o.dir, ...(o.workday ? { workday: o.workday } : {}) }),
    options,
    data: undefined,
    sources: { [STATE]: readTimers(o.dir) },
    working: true,
    ...(o.view !== undefined ? { view: o.view } : {}),
    event: { kind: 'tap', x, y, fx: p.fx, fy: p.fy, at: o.now, changedMs: 60_000 },
    box,
    signal: new AbortController().signal,
    canvas: { createCanvas, loadImage },
  });
  return r && typeof r === 'object' ? r : undefined;
}

/** Paints a widget with the folder's state. */
export const paint = (w: WidgetDefinition<any, any>, dir: string, now: number, o: RenderOptions = {}) =>
  renderWidget(w, { demo: false, now, sources: { [STATE]: readTimers(dir) }, ...o });

/** The state hooks' context, with the folder's state. */
export const stateCtx = (w: WidgetDefinition<any, any>, dir: string, now: number, options: Record<string, unknown> = {}, workday: Workday = DEFAULT_WORKDAY) => ({
  options: w.options ? (validate(w.options, options).value as Record<string, unknown>) : {},
  data: undefined,
  sources: { [STATE]: readTimers(dir) },
  now,
  working: true,
  workday,
});
