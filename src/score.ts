/**
 * A scoreboard for two: a tap on a side adds a point to it; the strip at the
 * foot takes one off each side and, in the middle, clears both (with a
 * second tap on the strip, so a stray finger doesn't).
 */
import { defineWidget, t, type Box, type Graphics, type RenderContext } from '@kiosko/sdk';
import { nameOption, shownName } from './clocks.ts';
import { inside } from './draw.ts';
import { L } from './i18n.ts';
import { demoTimers } from './demo.ts';
import { STATE, timersOf } from './source.ts';
import { keyOf, stateOf, update, type ScoreState } from './state.ts';
import { W } from './words.ts';

const HOME = L('Home', 'Local', 'Heim', '主队', '主隊');
const AWAY = L('Away', 'Visitante', 'Gast', '客队', '客隊');

const options = t.object({
  name: nameOption,
  left: t.string({ label: L('Left side', 'Lado izquierdo', 'Linke Seite', '左侧', '左側'), help: L('Empty: “Home”.', 'Vacío: «Local».', 'Leer: „Heim“.', '留空：“主队”。', '留空：「主隊」。'), maxLength: 24 }),
  right: t.string({ label: L('Right side', 'Lado derecho', 'Rechte Seite', '右侧', '右側'), help: L('Empty: “Away”.', 'Vacío: «Visitante».', 'Leer: „Gast“.', '留空：“客队”。', '留空：「客隊」。'), maxLength: 24 }),
});

export interface ScoreLayout {
  left: Box;
  right: Box;
  /** The strip at the foot: one off the left, clear, one off the right. */
  minusLeft: Box;
  clear: Box;
  minusRight: Box;
}

export function scoreLayout(box: Box): ScoreLayout {
  const stripH = Math.round(Math.max(18, Math.min(48, box.h * 0.2)));
  const top = box.h - stripH;
  const half = box.w / 2;
  const third = box.w / 3;
  return {
    left: { x: box.x, y: box.y, w: half, h: top },
    right: { x: box.x + half, y: box.y, w: box.w - half, h: top },
    minusLeft: { x: box.x, y: box.y + top, w: third, h: stripH },
    clear: { x: box.x + third, y: box.y + top, w: third, h: stripH },
    minusRight: { x: box.x + 2 * third, y: box.y + top, w: box.w - 2 * third, h: stripH },
  };
}

export type ScoreAction = 'left+' | 'right+' | 'left-' | 'right-' | 'clear' | 'confirm';

/** What a tap at (x, y) does; `confirming`: the strip's middle was tapped a moment ago. */
export function scoreAction(box: Box, x: number, y: number, confirming: boolean): ScoreAction {
  const l = scoreLayout(box);
  // Asking: the whole strip says "again to clear", and is where to tap.
  if (confirming && y >= l.clear.y) return 'clear';
  if (inside(l.clear, x, y)) return 'confirm';
  if (inside(l.minusLeft, x, y)) return 'left-';
  if (inside(l.minusRight, x, y)) return 'right-';
  return x < l.right.x ? 'left+' : 'right+';
}

type Ctx = RenderContext<typeof options.default, unknown>;

function side(g: Graphics, ctx: Ctx, b: Box, name: string, points: number, lead: boolean): void {
  const { kit, theme } = ctx;
  const pad = Math.round(b.w * 0.04);
  const ns = Math.round(Math.max(9, Math.min(28, b.h * 0.13)));
  const nameFont = { size: ns, family: theme.fonts.sans, color: theme.colors.inkDim, smallCaps: true, tracking: 0.5 };
  const nt = kit.truncate(g, name, b.w - 2 * pad, nameFont);
  kit.drawTracked(g, nt, b.x + (b.w - kit.measureTracked(g, nt, nameFont)) / 2, b.y + ns, nameFont);
  const text = String(points);
  const font = { size: Math.round((b.h - ns * 1.6) * 0.9), family: theme.fonts.sansBold, color: lead ? theme.colors.accent : theme.colors.ink };
  // A clear gap to the line between the sides, so 0 0 never reads as 00.
  font.size = Math.max(10, Math.min(font.size, kit.fitSize(g, text.replace(/\d/g, '0'), b.w * 0.72, font, 10)));
  const w = kit.measureTracked(g, text, font);
  kit.drawTracked(g, text, b.x + (b.w - w) / 2, b.y + ns * 1.6 + (b.h - ns * 1.6) / 2 + font.size * 0.36, font);
}

export const score = defineWidget({
  id: 'score',
  name: L('Scoreboard', 'Marcador', 'Anzeigetafel', '记分牌', '記分板'),
  description: L(
    'A scoreboard for two sides, for a game at home: a tap on a side adds a point; the strip at the foot takes one off and, tapped twice in its middle, clears both.',
    'Un marcador para dos, para jugar en casa: un toque en un lado suma un punto; la franja de abajo quita uno y, con dos toques en el centro, pone los dos a cero.',
    'Eine Anzeigetafel für zwei Seiten, für ein Spiel zu Hause: Tippen auf eine Seite gibt einen Punkt; der Streifen unten zieht einen ab und setzt, zweimal in der Mitte getippt, beide auf null.',
    '双方记分牌，适合在家玩游戏：轻触一侧加一分；底部条可减一分，中间连按两次则双方清零。',
    '雙方記分板，適合在家玩遊戲：輕觸一側加一分；底部條可減一分，中間連按兩次則雙方歸零。',
  ),
  icon: 'trophy',
  category: 'fun',
  tags: ['score', 'scoreboard', 'game', 'touch'],
  size: { min: { w: 160, h: 90 }, preferred: { w: 360, h: 200 } },
  options,
  sources: [STATE],
  redraw: 'never',
  viewMs: 6_000,
  // Kept and shared on every screen: a tap that acts (touch mode "all").
  tapActs: true,
  tap: (ctx) => {
    const action = scoreAction(ctx.box, ctx.event.x, ctx.event.y, ctx.view === 'confirm');
    if (action === 'confirm') return { view: 'confirm' };
    update<ScoreState>(ctx.dataDir, keyOf('score', ctx.options.name), ctx.now, (s) => {
      if (action === 'clear') return undefined;
      const n = s ?? { kind: 'score', left: 0, right: 0 };
      const add = (v: number, d: number) => Math.max(0, Math.min(9999, v + d));
      if (action === 'left+') return { ...n, left: add(n.left, 1) };
      if (action === 'right+') return { ...n, right: add(n.right, 1) };
      if (action === 'left-') return { ...n, left: add(n.left, -1) };
      return { ...n, right: add(n.right, -1) };
    });
    return { view: null };
  },
  render(g, ctx) {
    const s = stateOf(timersOf(ctx.sources), 'score', ctx.options.name);
    const l = scoreLayout(ctx.box);
    const { kit, theme } = ctx;
    const a = s?.left ?? 0;
    const b = s?.right ?? 0;
    side(g, ctx, l.left, shownName(ctx.options.left, HOME, ctx.t), a, a > b);
    side(g, ctx, l.right, shownName(ctx.options.right, AWAY, ctx.t), b, b > a);
    // A thin line between the sides.
    g.save();
    g.fillStyle = theme.colors.inkFaint;
    g.globalAlpha = 0.5;
    g.fillRect(Math.round(l.right.x) - 1, l.left.y + l.left.h * 0.2, 2, l.left.h * 0.6);
    g.restore();
    // The strip: −1 on each side, clear in the middle.
    const size = Math.round(Math.max(9, Math.min(22, l.clear.h * 0.55)));
    const y = l.clear.y + l.clear.h / 2 + size * 0.36;
    const faint = { size, family: theme.fonts.sans, color: theme.colors.inkFaint };
    const confirm = ctx.view === 'confirm';
    // Asking before clearing: the question across the whole strip, the −1s gone.
    const zone = confirm ? { x: ctx.box.x, w: ctx.box.w } : { x: l.clear.x, w: l.clear.w };
    const midFont = { ...faint, family: confirm ? theme.fonts.sansBold : theme.fonts.sans, color: confirm ? theme.colors.warn : theme.colors.inkFaint };
    const midText = ctx.t(confirm ? W.again : W.reset);
    // Smaller rather than cut, down to a legible size.
    midFont.size = Math.max(9, Math.min(size, kit.fitSize(g, midText, zone.w - 4, midFont, 9)));
    const mid = kit.truncate(g, midText, zone.w - 4, midFont);
    kit.drawTracked(g, mid, zone.x + (zone.w - kit.measureTracked(g, mid, midFont)) / 2, y, midFont);
    if (!confirm) {
      kit.drawTracked(g, '−1', l.minusLeft.x + size * 0.3, y, faint);
      kit.drawTracked(g, '−1', l.minusRight.x + l.minusRight.w - size * 0.3, y, { ...faint, align: 'right' });
    }
  },
  demo: ({ now }) => ({ sources: { [STATE]: demoTimers(now) } }),
});
