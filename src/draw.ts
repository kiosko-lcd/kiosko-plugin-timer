/**
 * How the timers are laid out and painted alike: the name at the top, the
 * time as big as the tile allows, a line under it, a thin bar of how far it
 * has gone, and the corner where "Reset" is tapped. One layout for `render`
 * and `tap`, so what is drawn is what is tapped.
 */
import type { Box, Graphics, RenderContext } from '@kiosko/sdk';

type Ctx = RenderContext<any, any>;
type TextOpts = Parameters<Ctx['kit']['drawTracked']>[4];

export interface Layout {
  head: Box;
  time: Box;
  line: Box;
  bar: Box;
  /** Where "Reset" is drawn and tapped (bottom right). */
  reset: Box;
}

export function layoutOf(box: Box): Layout {
  const pad = Math.round(Math.min(box.h, box.w) * 0.02);
  const headH = Math.round(Math.max(12, Math.min(30, box.h * 0.13)));
  const lineH = Math.round(Math.max(12, Math.min(34, box.h * 0.14)));
  const barH = Math.max(3, Math.round(box.h * 0.025));
  const time: Box = { x: box.x, y: box.y + headH + pad, w: box.w, h: Math.max(10, box.h - headH - lineH - barH - 3 * pad) };
  const line: Box = { x: box.x, y: time.y + time.h + pad, w: box.w, h: lineH };
  const bar: Box = { x: box.x, y: box.y + box.h - barH, w: box.w, h: barH };
  // The reset corner: the right part of the line, a good finger wide.
  const rw = Math.round(Math.max(Math.min(box.w * 0.4, 160), Math.min(box.w * 0.3, 90)));
  const reset: Box = { x: box.x + box.w - rw, y: line.y - pad, w: rw, h: box.y + box.h - (line.y - pad) };
  return { head: { x: box.x, y: box.y, w: box.w, h: headH }, time, line, bar, reset };
}

export const inside = (b: Box, x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** `{name}` in a text replaced by `vars.name`. */
export const fill = (text: string, vars: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** A length in words, for alerts: `20 s`, `9 min`, `1 h 30 min` (`say` gives a word in the alert's language). */
export function lengthText(ms: number, say: (w: 'seconds' | 'minutes' | 'hours') => string): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return fill(say('seconds'), { n: s });
  const m = Math.round(s / 60);
  if (m < 60) return fill(say('minutes'), { n: m });
  const h = Math.floor(m / 60);
  return m % 60 ? `${fill(say('hours'), { n: h })} ${fill(say('minutes'), { n: m % 60 })}` : fill(say('hours'), { n: h });
}

/** A length of time as a clock: `4:59`, `12:00`, `1:02:03`. Seconds rounded up for what is left, down for what has run. */
export function clockText(ms: number, round: 'up' | 'down'): string {
  const s = Math.max(0, round === 'up' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * How far a text's ink goes past where the kit puts it, in whole pixels: its
 * first letter before its start (a "T" or an "A" in some fonts) and its last
 * one past its width (a bold "t"). Measured with the font that paints it, as
 * each system paints with its own, and rounded up.
 */
export function overhang(g: Graphics, kit: Ctx['kit'], text: string, o: TextOpts): { left: number; right: number } {
  const chars = [...text];
  if (!chars.length) return { left: 0, right: 0 };
  const small = o.smallCaps === true && !kit.hasCjk(text);
  const measure = (ch: string) => {
    const lower = small && ch !== ch.toUpperCase() && ch === ch.toLowerCase();
    g.font = `${lower ? o.size * (o.capRatio ?? 0.76) : o.size}px "${o.family}"`;
    return g.measureText(small ? ch.toUpperCase() : ch);
  };
  g.save();
  const first = measure(chars[0]!);
  const last = measure(chars.at(-1)!);
  g.restore();
  return { left: Math.max(0, Math.ceil(first.actualBoundingBoxLeft)), right: Math.max(0, Math.ceil(last.actualBoundingBoxRight - last.width)) };
}

/**
 * A text from `x` (or, right-aligned, up to `x`), cut to `max` wide by its
 * ink rather than its advance, so a text on the tile's edge paints nothing
 * past it whatever the font.
 */
export function drawFitted(g: Graphics, kit: Ctx['kit'], text: string, x: number, y: number, max: number, o: TextOpts): number {
  const whole = overhang(g, kit, text, o);
  const shown = kit.truncate(g, text, Math.max(0, max - whole.left - whole.right), o);
  const ink = shown === text ? whole : overhang(g, kit, shown, o);
  return kit.drawTracked(g, shown, o.align === 'right' ? x - ink.right : x + ink.left, y, o);
}

/** Small caps, faint: the name at the top left, and a word at the top right (the state). */
export function drawHead(g: Graphics, ctx: Ctx, l: Layout, left: string, right = '', rightColor?: string): void {
  const { kit, theme } = ctx;
  const size = Math.round(l.head.h * 0.72);
  const font = { size, family: theme.fonts.sans, color: theme.colors.inkDim, smallCaps: true, tracking: 0.6 };
  const bold = { ...font, family: theme.fonts.sansBold };
  if (right) bold.size = Math.max(Math.round(size * 0.75), Math.min(size, kit.fitSize(g, right, l.head.w * 0.45, bold, Math.round(size * 0.75))));
  const rw = right ? Math.min(l.head.w * 0.45, kit.measureTracked(g, right, bold)) : 0;
  drawFitted(g, kit, left, l.head.x, l.head.y + size, l.head.w - rw - size, font);
  if (right) drawFitted(g, kit, right, l.head.x + l.head.w, l.head.y + size, rw + 1, { ...bold, color: rightColor ?? theme.colors.inkDim, align: 'right' });
}

/** The time, as big as its box allows, centred. */
export function drawTime(g: Graphics, ctx: Ctx, l: Layout, text: string, color: string): void {
  const { kit, theme } = ctx;
  // Sized for the widest digits, so the numbers don't jump as they change.
  const sample = text.replace(/\d/g, '0');
  const font = { size: Math.round(l.time.h * 0.92), family: theme.fonts.sansBold, color };
  font.size = Math.max(10, Math.min(font.size, kit.fitSize(g, sample, l.time.w * 0.98, font, 10)));
  const w = kit.measureTracked(g, sample, font);
  kit.drawTracked(g, text, l.time.x + (l.time.w - w) / 2, l.time.y + l.time.h / 2 + font.size * 0.36, font);
}

/** The line under the time: a word on the left, and "Reset" (or another word) on the right. */
export function drawLine(g: Graphics, ctx: Ctx, l: Layout, left: string, leftColor: string, right = ''): void {
  const { kit, theme } = ctx;
  const size = Math.round(l.line.h * 0.7);
  const rf = { size, family: theme.fonts.sansBold, color: theme.colors.accent };
  if (right) rf.size = Math.max(Math.round(size * 0.72), Math.min(size, kit.fitSize(g, right, l.reset.w, rf, Math.round(size * 0.72))));
  const rw = right ? Math.min(l.reset.w, kit.measureTracked(g, right, rf)) : 0;
  const lf = { size, family: theme.fonts.sans, color: leftColor };
  const room = l.line.w - (rw ? rw + size : 0);
  // A little smaller rather than cut ("Time's up" in a narrow tile), then cut.
  lf.size = Math.max(Math.round(size * 0.72), Math.min(size, kit.fitSize(g, left, room, lf, Math.round(size * 0.72))));
  drawFitted(g, kit, left, l.line.x, l.line.y + size * 0.95, room, lf);
  if (right) drawFitted(g, kit, right, l.line.x + l.line.w, l.line.y + size * 0.95, rw + 1, { ...rf, align: 'right' });
}

/** A thin bar of how far it has gone (0 to 1). */
export function drawBar(g: Graphics, ctx: Ctx, l: Layout, part: number, color: string): void {
  const { theme } = ctx;
  g.save();
  g.fillStyle = theme.colors.surface;
  g.fillRect(l.bar.x, l.bar.y, l.bar.w, l.bar.h);
  g.fillStyle = color;
  g.fillRect(l.bar.x, l.bar.y, Math.round(l.bar.w * Math.max(0, Math.min(1, part))), l.bar.h);
  g.restore();
}
