/**
 * Reminders every so often (drink water, get up and stretch, rest your
 * eyes, or your own words) between two times of the day: an alert when one
 * is due, the tile counting down to the next. A tap marks it done, and the
 * next one counts from then. Worked out from the clock and the last tap:
 * nothing runs between them.
 */
import { defineWidget, isWorkingAt, t, type Alert, type RenderContext, type Workday } from '@kiosko/sdk';
import { drawHead, drawLine, drawTime, fill, layoutOf } from './draw.ts';
import { L } from './i18n.ts';
import { demoTimers } from './demo.ts';
import { STATE, timersOf } from './source.ts';
import { keyOf, stateOf, update, type ReminderState } from './state.ts';
import { REMINDERS, W, type ReminderKind } from './words.ts';

/** How long a due reminder's alert stays on the screens. */
export const ALERT_MS = 10 * 60_000;
/** Taps kept: a few days'. */
const KEEP_MS = 3 * 86_400_000;

const options = t.object({
  kind: t.enum(['water', 'move', 'eyes', 'custom'] as const, {
    default: 'water',
    label: L('Reminder', 'Recordatorio', 'Erinnerung', '提醒', '提醒'),
    labels: {
      water: L('Drink water', 'Beber agua', 'Wasser trinken', '喝水', '喝水'),
      move: L('Get up and stretch', 'Levantarse y estirarse', 'Aufstehen und strecken', '起身活动', '起身活動'),
      eyes: L('Rest your eyes', 'Descansar la vista', 'Augen entspannen', '让眼睛休息', '讓眼睛休息'),
      custom: L('My own words', 'Con mis palabras', 'Eigener Text', '自定义文字', '自訂文字'),
    },
  }),
  text: t.string({
    label: L('Your words', 'Tus palabras', 'Dein Text', '你的文字', '你的文字'),
    help: L('For “My own words”: what the alert says.', 'Para «Con mis palabras»: lo que dice el aviso.', 'Für „Eigener Text“: was die Meldung sagt.', '用于“自定义文字”：提醒显示的内容。', '用於「自訂文字」：提醒顯示的內容。'),
    maxLength: 60,
  }),
  everyMs: t.duration({ default: 60 * 60_000, min: 5 * 60_000, label: L('Every', 'Cada', 'Alle', '间隔', '間隔') }),
  from: t.string({ default: '09:00', format: 'time', label: L('From', 'Desde', 'Ab', '开始时间', '開始時間') }),
  to: t.string({ default: '21:00', format: 'time', label: L('Until', 'Hasta', 'Bis', '结束时间', '結束時間') }),
  name: t.string({
    label: L('Name', 'Nombre', 'Name', '名称', '名稱'),
    help: L(
      'Reminders of a kind with the same name (and the same words, for your own) share their count on every screen: marked done on one, done on all. Give another name to keep two apart, such as water at home and at the office. Shown at the top when set.',
      'Los recordatorios de un tipo con el mismo nombre (y las mismas palabras, en los tuyos) comparten la cuenta en todas las pantallas: hecho en una, hecho en todas. Ponles otro nombre para separarlos, como el agua de casa y la de la oficina. Si lo pones, se ve arriba.',
      'Erinnerungen einer Art mit gleichem Namen (und gleichem Text, bei eigenen) teilen ihre Zählung auf allen Bildschirmen: auf einem erledigt, auf allen erledigt. Ein anderer Name trennt zwei, etwa Wasser zu Hause und im Büro. Oben gezeigt, wenn gesetzt.',
      '同类提醒名称相同（自定义提醒还需文字相同）则在所有屏幕共用计数：一处完成，处处完成。起不同的名称可将两者分开，例如家里和办公室的喝水提醒。设置后显示在顶部。',
      '同類提醒名稱相同（自訂提醒還需文字相同）則在所有螢幕共用計數：一處完成，處處完成。取不同的名稱可將兩者分開，例如家裡和辦公室的喝水提醒。設定後顯示在頂部。',
    ),
    maxLength: 40,
  }),
  onlyWorkHours: t.boolean({
    label: L('Only in work hours', 'Solo en horario de trabajo', 'Nur in der Arbeitszeit', '仅在工作时间', '僅在工作時間'),
    help: L('As set in Settings → Work schedule.', 'Según Ajustes → Horario de trabajo.', 'Wie unter Einstellungen → Arbeitszeit.', '按“设置 → 工作时间”。', '按「設定 → 工作時間」。'),
  }),
});
type Opts = typeof options.default;

/** Its timer's name: reminders of a kind share one (with the same words, for your own), unless their names differ. */
const nameKey = (o: Pick<Opts, 'kind' | 'text' | 'name'>) => `${o.kind}:${o.kind === 'custom' ? o.text : ''}${o.name.trim() ? `:${o.name}` : ''}`;
const stateFor = (sources: Record<string, unknown>, o: Opts) => stateOf(timersOf(sources), 'reminder', nameKey(o));
/** Whether it counts now: always, or only in work hours when it says so. */
const counts = (o: Opts, workday: Workday, now: number) => !o.onlyWorkHours || isWorkingAt(workday, now);

/** The same wall-clock time a day later (or earlier): 23 or 25 hours across a change of summer time. */
export function dayAfter(ms: number, days = 1): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** `HH:MM` of the day of `now`, as epoch ms (local time). */
function at(now: number, hhmm: string, fallback: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim()) ?? /^(\d{1,2}):(\d{2})$/.exec(fallback)!;
  const d = new Date(now);
  d.setHours(Math.min(23, Number(m[1])), Math.min(59, Number(m[2])), 0, 0);
  return d.getTime();
}

export interface Due {
  /** Inside its hours now. */
  on: boolean;
  /** The reminder due now (it came less than `ALERT_MS` ago and wasn't marked done). */
  due?: number;
  /** The next one, today. */
  next?: number;
  /** When its hours start again (outside them). */
  backAt?: number;
  /** Marked done today. */
  today: number;
}

/** Where the reminders stand at `now`. */
export function dueAt(o: Pick<Opts, 'everyMs' | 'from' | 'to'>, s: ReminderState | undefined, now: number, working = true): Due {
  let start = at(now, o.from, '09:00');
  let end = at(now, o.to, '21:00');
  // Hours across midnight (22:00–02:00): the window that holds `now`, or the next.
  if (end <= start) {
    if (now < end) start = dayAfter(start, -1);
    else end = dayAfter(end);
  }
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const today = (s?.done ?? []).filter((d) => d >= dayStart && d <= now).length;
  if (now < start || now >= end || !working) {
    return { on: false, ...(working ? { backAt: now < start ? start : dayAfter(start) } : {}), today };
  }
  const last = Math.max(start, ...(s?.done ?? []).filter((d) => d >= start && d <= now));
  const every = Math.max(60_000, o.everyMs);
  const k = Math.floor((now - last) / every);
  const current = k >= 1 ? last + k * every : undefined;
  const next = last + (k + 1) * every;
  return { on: true, ...(current !== undefined && now - current < ALERT_MS ? { due: current } : {}), ...(next < end ? { next } : { backAt: dayAfter(start) }), today };
}

const titleOf = (o: Pick<Opts, 'kind' | 'text'>) => (o.kind === 'custom' && o.text.trim() ? o.text.trim() : REMINDERS[o.kind as ReminderKind].alert);
const nameOf = (o: Pick<Opts, 'kind' | 'text' | 'name'>) => o.name.trim() || (o.kind === 'custom' && o.text.trim() ? o.text.trim() : REMINDERS[o.kind as ReminderKind].name);

type Ctx = RenderContext<Opts, unknown>;

export const reminder = defineWidget({
  id: 'reminder',
  name: L('Reminder', 'Recordatorio', 'Erinnerung', '定时提醒', '定時提醒'),
  description: L(
    'Every so often, between two times of the day: drink water, get up and stretch, rest your eyes, or your own words. An alert when one is due; a tap on the tile marks it done, and the next counts from then. It shows how many today.',
    'Cada cierto tiempo, entre dos horas del día: beber agua, levantarse y estirarse, descansar la vista o tus propias palabras. Un aviso cuando toca; un toque en la tesela lo marca como hecho, y el siguiente cuenta desde entonces. Enseña cuántos van hoy.',
    'Immer wieder, zwischen zwei Uhrzeiten: Wasser trinken, aufstehen und strecken, die Augen entspannen oder eigener Text. Eine Meldung, wenn es so weit ist; Tippen auf die Kachel hakt es ab, und die nächste zählt ab dann. Zeigt, wie viele heute.',
    '在一天中的两个时间之间定时提醒：喝水、起身活动、让眼睛休息，或自定义文字。到时会弹出提醒；轻触图块标记完成，下一次从那时起算。显示今天完成了几次。',
    '在一天中的兩個時間之間定時提醒：喝水、起身活動、讓眼睛休息，或自訂文字。到時會彈出提醒；輕觸圖塊標記完成，下一次從那時起算。顯示今天完成了幾次。',
  ),
  icon: 'bell',
  category: 'productivity',
  tags: ['reminder', 'water', 'stretch', 'breaks', 'health', 'touch'],
  size: { min: { w: 160, h: 90 }, preferred: { w: 320, h: 200 } },
  options,
  sources: [STATE],
  redraw: 'minute',
  urgent: ({ sources, options, now, workday }) => dueAt(options, stateFor(sources, options), now, counts(options, workday, now)).due !== undefined,
  alerts: ({ sources, options, now, workday }): Alert[] => {
    const d = dueAt(options, stateFor(sources, options), now, counts(options, workday, now));
    if (d.due === undefined) return [];
    const r = REMINDERS[options.kind as ReminderKind];
    // The title says it all: no "tap when done" (the alert shows on screens without touch too).
    return [{ id: `${keyOf('reminder', nameKey(options))}-${d.due}`, level: 'info', title: titleOf(options), icon: r.icon, sound: 'chime', ttlMs: ALERT_MS }];
  },
  // Kept and shared on every screen: a tap that acts (touch mode "all").
  tapActs: true,
  tap: (ctx) => {
    update<ReminderState>(ctx.dataDir, keyOf('reminder', nameKey(ctx.options)), ctx.now, (s) => ({ kind: 'reminder', done: [...(s?.done ?? []).filter((d) => d > ctx.now - KEEP_MS), ctx.now].slice(-200) }));
    return {};
  },
  render(g, ctx: Ctx) {
    const d = dueAt(ctx.options, stateFor(ctx.sources, ctx.options), ctx.now, counts(ctx.options, ctx.workday, ctx.now));
    const l = layoutOf(ctx.box);
    const c = ctx.theme.colors;
    const name = nameOf(ctx.options);
    drawHead(g, ctx, l, typeof name === 'string' ? name : ctx.t(name), fill(ctx.t(W.today), { n: d.today }));
    if (d.due !== undefined) {
      drawTime(g, ctx, l, ctx.t(W.now), c.accent);
      drawLine(g, ctx, l, ctx.touch ? ctx.t(W.tapWhenDone) : ctx.fmt.time(d.due), ctx.touch ? c.ink : c.inkDim);
    } else if (d.on && d.next !== undefined) {
      drawTime(g, ctx, l, ctx.fmt.duration(d.next - ctx.now, { round: 'up' }), c.ink);
      drawLine(g, ctx, l, fill(ctx.t(W.nextAt), { time: ctx.fmt.time(d.next) }), c.inkDim);
    } else {
      // Outside its hours: when they start again (or outside work hours, which it can't tell).
      drawTime(g, ctx, l, d.backAt !== undefined ? ctx.fmt.time(d.backAt) : '—', c.inkDim);
      drawLine(g, ctx, l, d.backAt !== undefined ? fill(ctx.t(W.backAt), { time: ctx.fmt.time(d.backAt) }) : ctx.t(W.offHours), c.inkFaint);
    }
  },
  demo: ({ now }) => ({ sources: { [STATE]: demoTimers(now) } }),
});

