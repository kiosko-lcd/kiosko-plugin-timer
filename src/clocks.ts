/**
 * The three clock widgets: a timer that counts down, a stopwatch and a
 * pomodoro. A tap starts, pauses and goes on; "Reset", in the corner while
 * paused, clears it. When a timer or a pomodoro phase ends, an alert takes
 * the screens over (panels have no sound; browser screens chime).
 */
import { defineWidget, t, type Alert, type Graphics, type Localized, type RenderContext, type TapContext } from '@kiosko/sdk';
import { clockText, drawBar, drawHead, drawLine, drawTime, fill, inside, layoutOf, lengthText } from './draw.ts';
import { each, L, pick } from './i18n.ts';
import { demoTimers } from './demo.ts';
import { STATE, timersOf } from './source.ts';
import { elapsed, keyOf, pause, resume, start, started, stateOf, update, type CountdownState, type PomodoroState, type StopwatchState } from './state.ts';
import { W } from './words.ts';

export const nameOption = t.string({
  label: L('Name', 'Nombre', 'Name', '名称', '名稱'),
  help: L(
    'Widgets of a kind with the same name share one, on every screen: start it on one, see it on all. Empty: the kind’s name.',
    'Los widgets de un tipo con el mismo nombre comparten uno, en todas las pantallas: se empieza en una y se ve en todas. Vacío: el nombre del tipo.',
    'Widgets einer Art mit gleichem Namen teilen sich einen, auf allen Bildschirmen: auf einem starten, auf allen sehen. Leer: der Name der Art.',
    '同类小组件名称相同则共用一个，所有屏幕同步：在一处开始，处处可见。留空：使用类型名称。',
    '同類小工具名稱相同則共用一個，所有螢幕同步：在一處開始，處處可見。留空：使用類型名稱。',
  ),
  maxLength: 40,
});

/** The name to show: the instance's, or the kind's in the screen's language. */
export const shownName = (name: string, kind: Localized, lang: (l: Localized) => string) => name.trim() || lang(kind);

const demo = ({ now }: { now: number }) => ({ sources: { [STATE]: demoTimers(now) } });

/** What the person sees a clock doing. */
export type Phase = 'idle' | 'running' | 'paused' | 'done';

type ClockCtx = RenderContext<{ name: string }, unknown>;

/** The line under the time and the word on the right for a phase. */
function lineOf(ctx: ClockCtx, phase: Phase, idleWord: Localized = W.ready): { left: string; color: string; right: string } {
  const c = ctx.theme.colors;
  switch (phase) {
    case 'idle':
      return { left: ctx.t(ctx.touch ? W.tapToStart : idleWord), color: c.inkDim, right: '' };
    case 'running':
      return { left: ctx.touch ? ctx.t(W.tapToPause) : '', color: c.inkFaint, right: '' };
    case 'paused':
      // "Paused" is at the top already.
      return { left: ctx.touch ? ctx.t(W.tapToResume) : '', color: c.inkDim, right: ctx.t(W.reset) };
    case 'done':
      // On a touch screen "Time's up" goes to the top (see `render`) and the line says how to clear it.
      return ctx.touch ? { left: ctx.t(W.tapToClear), color: c.ink, right: '' } : { left: ctx.t(W.timesUp), color: c.alert, right: '' };
  }
}

/** Whether a tap at the event's point fell on "Reset" (shown while paused). */
const onReset = (ctx: TapContext<any, any>) => inside(layoutOf(ctx.box).reset, ctx.event.x, ctx.event.y);

/* ---------- countdown ---------- */

const countdownOptions = t.object({
  name: nameOption,
  durationMs: t.duration({
    default: 10 * 60_000,
    min: 5_000,
    label: L('Length', 'Duración', 'Dauer', '时长', '時長'),
  }),
});

export function countdownPhase(s: CountdownState | undefined, now: number): Phase {
  if (!s || !started(s.clock)) return 'idle';
  if (elapsed(s.clock, now) >= s.durationMs) return 'done';
  return s.clock.running ? 'running' : 'paused';
}

/** When a running countdown ends. */
export const countdownEnd = (s: CountdownState) => s.clock.startedAt + (s.durationMs - s.clock.banked);

export const countdown = defineWidget({
  id: 'countdown',
  name: L('Timer', 'Temporizador', 'Timer', '倒计时', '倒數計時'),
  description: L(
    'A timer: a tap starts it, pauses it and goes on; "Reset" clears it. When the time is up, an alert takes the screens over until it is seen, and the tile says so until a tap clears it.',
    'Un temporizador: un toque lo pone en marcha, lo pausa y lo reanuda; «Reiniciar» lo borra. Cuando se acaba el tiempo, un aviso ocupa las pantallas hasta que se ve, y la tesela lo dice hasta que un toque lo borra.',
    'Ein Timer: Tippen startet, pausiert und setzt fort; „Zurücksetzen“ löscht ihn. Ist die Zeit um, übernimmt eine Meldung die Bildschirme, bis sie gesehen wird, und die Kachel zeigt es, bis ein Tippen sie löscht.',
    '倒计时：轻触开始、暂停和继续；“重置”清除。时间到时，提醒会占满屏幕直到被看到，图块会一直显示，直到轻触清除。',
    '倒數計時：輕觸開始、暫停和繼續；「重置」清除。時間到時，提醒會佔滿螢幕直到被看到，圖塊會一直顯示，直到輕觸清除。',
  ),
  icon: 'timer',
  category: 'time',
  tags: ['timer', 'countdown', 'kitchen', 'touch'],
  size: { min: { w: 160, h: 90 }, preferred: { w: 320, h: 200 } },
  options: countdownOptions,
  sources: [STATE],
  redraw: ({ sources, options, now }) => (countdownPhase(stateOf(timersOf(sources), 'countdown', options.name), now) === 'running' ? 'second' : 'never'),
  urgent: ({ sources, options, now }) => countdownPhase(stateOf(timersOf(sources), 'countdown', options.name), now) === 'done',
  alerts: ({ sources, options, now }): Alert[] => {
    const s = stateOf(timersOf(sources), 'countdown', options.name);
    if (!s || countdownPhase(s, now) !== 'done') return [];
    const end = s.clock.running ? countdownEnd(s) : s.clock.startedAt;
    return [
      {
        id: `${keyOf('countdown', options.name)}-${end}`,
        level: 'warn',
        title: each((lang) => fill(pick(W.timesUpOf, lang), { name: shownName(options.name, W.timer, (x) => pick(x, lang)) })),
        text: each((lang) => fill(pick(W.timerOf, lang), { t: lengthText(s.durationMs, (w) => pick(W[w], lang)) })),
        icon: 'bell-ring',
        sound: 'chime',
      },
    ];
  },
  // Starting, pausing, resetting: shared on every screen and kept, so a tap that acts (touch mode "all").
  tapActs: true,
  tap: (ctx) => {
    const key = keyOf('countdown', ctx.options.name);
    const seen = countdownPhase(stateOf(timersOf(ctx.sources), 'countdown', ctx.options.name), ctx.now);
    const reset = seen === 'done' || (seen === 'paused' && onReset(ctx));
    update<CountdownState>(ctx.dataDir, key, ctx.now, (s) => {
      if (reset) return undefined;
      if (seen === 'idle') return countdownPhase(s, ctx.now) === 'idle' ? { kind: 'countdown', clock: start(ctx.now), durationMs: ctx.options.durationMs } : s;
      if (!s) return s;
      return seen === 'running' ? { ...s, clock: pause(s.clock, ctx.now) } : { ...s, clock: resume(s.clock, ctx.now) };
    });
    return {};
  },
  render(g, ctx) {
    const s = stateOf(timersOf(ctx.sources), 'countdown', ctx.options.name);
    const phase = countdownPhase(s, ctx.now);
    const l = layoutOf(ctx.box);
    const c = ctx.theme.colors;
    const length = s?.durationMs ?? ctx.options.durationMs;
    const left = phase === 'idle' ? length : length - elapsed(s!.clock, ctx.now);
    const state = phase === 'paused' ? ctx.t(W.paused) : phase === 'done' && ctx.touch ? ctx.t(W.timesUp) : '';
    drawHead(g, ctx, l, shownName(ctx.options.name, W.timer, ctx.t), state, phase === 'done' ? c.alert : undefined);
    drawTime(g, ctx, l, clockText(left, 'up'), phase === 'done' ? c.alert : phase === 'running' ? c.ink : c.inkDim);
    const line = lineOf(ctx, phase);
    drawLine(g, ctx, l, line.left, line.color, line.right);
    if (phase !== 'idle') drawBar(g, ctx, l, 1 - left / length, phase === 'done' ? c.alert : c.accent);
  },
  demo,
});

/* ---------- stopwatch ---------- */

export function stopwatchPhase(s: StopwatchState | undefined): Phase {
  if (!s || !started(s.clock)) return 'idle';
  return s.clock.running ? 'running' : 'paused';
}

export const stopwatch = defineWidget({
  id: 'stopwatch',
  name: L('Stopwatch', 'Cronómetro', 'Stoppuhr', '秒表', '碼錶'),
  description: L(
    'A stopwatch: a tap starts it, pauses it and goes on; "Reset" clears it. Hours, minutes and seconds.',
    'Un cronómetro: un toque lo pone en marcha, lo pausa y lo reanuda; «Reiniciar» lo pone a cero. Horas, minutos y segundos.',
    'Eine Stoppuhr: Tippen startet, pausiert und setzt fort; „Zurücksetzen“ stellt sie auf null. Stunden, Minuten und Sekunden.',
    '秒表：轻触开始、暂停和继续；“重置”归零。显示时、分、秒。',
    '碼錶：輕觸開始、暫停和繼續；「重置」歸零。顯示時、分、秒。',
  ),
  icon: 'watch',
  category: 'time',
  tags: ['stopwatch', 'timer', 'touch'],
  size: { min: { w: 160, h: 90 }, preferred: { w: 320, h: 200 } },
  options: t.object({ name: nameOption }),
  sources: [STATE],
  redraw: ({ sources, options }) => (stopwatchPhase(stateOf(timersOf(sources), 'stopwatch', options.name)) === 'running' ? 'second' : 'never'),
  // Starting, pausing, resetting: shared on every screen and kept, so a tap that acts (touch mode "all").
  tapActs: true,
  tap: (ctx) => {
    const key = keyOf('stopwatch', ctx.options.name);
    const seen = stopwatchPhase(stateOf(timersOf(ctx.sources), 'stopwatch', ctx.options.name));
    const reset = seen === 'paused' && onReset(ctx);
    update<StopwatchState>(ctx.dataDir, key, ctx.now, (s) => {
      if (reset) return undefined;
      if (seen === 'idle') return stopwatchPhase(s) === 'idle' ? { kind: 'stopwatch', clock: start(ctx.now) } : s;
      if (!s) return s;
      return seen === 'running' ? { ...s, clock: pause(s.clock, ctx.now) } : { ...s, clock: resume(s.clock, ctx.now) };
    });
    return {};
  },
  render(g, ctx) {
    const s = stateOf(timersOf(ctx.sources), 'stopwatch', ctx.options.name);
    const phase = stopwatchPhase(s);
    const l = layoutOf(ctx.box);
    const c = ctx.theme.colors;
    drawHead(g, ctx, l, shownName(ctx.options.name, W.stopwatch, ctx.t), phase === 'paused' ? ctx.t(W.paused) : '');
    drawTime(g, ctx, l, clockText(s ? elapsed(s.clock, ctx.now) : 0, 'down'), phase === 'running' ? c.ink : c.inkDim);
    const line = lineOf(ctx, phase);
    drawLine(g, ctx, l, line.left, line.color, line.right);
  },
  demo,
});

/* ---------- pomodoro ---------- */

const pomodoroOptions = t.object({
  name: nameOption,
  workMs: t.duration({ default: 25 * 60_000, min: 60_000, label: L('Focus', 'Concentración', 'Fokus', '专注时长', '專注時長') }),
  shortMs: t.duration({ default: 5 * 60_000, min: 60_000, label: W.shortBreak }),
  longMs: t.duration({ default: 15 * 60_000, min: 60_000, label: W.longBreak }),
  longEvery: t.integer({
    default: 4,
    min: 2,
    max: 8,
    label: L('Long break every', 'Pausa larga cada', 'Lange Pause alle', '每几轮长休息', '每幾輪長休息'),
    help: L('Rounds.', 'Rondas.', 'Runden.', '轮。', '輪。'),
  }),
});

export type PomodoroPhase = 'idle' | 'work' | 'break' | 'over';

/** Where a round is: working, on its break or over, how much of that is left, and whether it is paused. */
export function pomodoroAt(s: PomodoroState | undefined, now: number): { phase: PomodoroPhase; left: number; part: number; paused: boolean } {
  if (!s || !started(s.clock)) return { phase: 'idle', left: 0, part: 0, paused: false };
  const el = elapsed(s.clock, now);
  const paused = !s.clock.running;
  if (el < s.workMs) return { phase: 'work', left: s.workMs - el, part: el / s.workMs, paused };
  if (el < s.workMs + s.breakMs) return { phase: 'break', left: s.workMs + s.breakMs - el, part: (el - s.workMs) / s.breakMs, paused };
  return { phase: 'over', left: 0, part: 1, paused: false };
}

const newRound = (round: number, o: typeof pomodoroOptions.default, now: number): PomodoroState => {
  const long = round % o.longEvery === 0;
  return { kind: 'pomodoro', clock: start(now), round, workMs: o.workMs, breakMs: long ? o.longMs : o.shortMs, long, roundAt: now };
};

export const pomodoro = defineWidget({
  id: 'pomodoro',
  name: L('Pomodoro', 'Pomodoro', 'Pomodoro', '番茄钟', '番茄鐘'),
  description: L(
    'Focus and breaks: 25 minutes of work and a 5-minute break, a long one every fourth round (all of it can be changed). A tap starts a round, pauses and goes on; the break follows the work by itself, and an alert says when each begins.',
    'Concentración y descansos: 25 minutos de trabajo y 5 de pausa, una larga cada cuatro rondas (todo se puede cambiar). Un toque empieza una ronda, la pausa y la reanuda; el descanso sigue solo al trabajo, y un aviso dice cuándo empieza cada uno.',
    'Fokus und Pausen: 25 Minuten Arbeit und 5 Minuten Pause, jede vierte Runde eine lange (alles änderbar). Tippen startet eine Runde, pausiert und setzt fort; die Pause folgt von selbst, und eine Meldung sagt, wann was beginnt.',
    '专注与休息：工作 25 分钟、休息 5 分钟，每四轮一次长休息（均可修改）。轻触开始一轮、暂停和继续；工作结束后自动进入休息，每段开始时都会提醒。',
    '專注與休息：工作 25 分鐘、休息 5 分鐘，每四輪一次長休息（均可修改）。輕觸開始一輪、暫停和繼續；工作結束後自動進入休息，每段開始時都會提醒。',
  ),
  icon: 'hourglass',
  category: 'productivity',
  tags: ['pomodoro', 'focus', 'timer', 'breaks', 'touch'],
  size: { min: { w: 160, h: 90 }, preferred: { w: 320, h: 200 } },
  options: pomodoroOptions,
  sources: [STATE],
  redraw: ({ sources, options, now }) => {
    const p = pomodoroAt(stateOf(timersOf(sources), 'pomodoro', options.name), now);
    return (p.phase === 'work' || p.phase === 'break') && !p.paused ? 'second' : 'never';
  },
  alerts: ({ sources, options, now }): Alert[] => {
    const s = stateOf(timersOf(sources), 'pomodoro', options.name);
    const p = pomodoroAt(s, now);
    if (!s || p.paused) return [];
    const key = keyOf('pomodoro', options.name);
    // Named by the round, not by when its clock last ran: pausing and going on in the break doesn't say "break" again.
    const round = `${s.round}-${s.roundAt ?? s.clock.startedAt}`;
    if (p.phase === 'break')
      return [
        {
          id: `${key}-${round}-break`,
          level: 'info',
          title: W.breakTime,
          text: each((lang) => `${pick(s.long ? W.longBreak : W.shortBreak, lang)} · ${lengthText(s.breakMs, (w) => pick(W[w], lang))}`),
          icon: 'bell',
          sound: 'chime',
          ttlMs: 2 * 60_000,
        },
      ];
    if (p.phase === 'over')
      return [{ id: `${key}-${round}-over`, level: 'info', title: W.backToWork, text: each((lang) => fill(pick(W.round, lang), { n: s.round + 1 })), icon: 'bell-ring', sound: 'chime', ttlMs: 5 * 60_000 }];
    return [];
  },
  // Starting, pausing, resetting: shared on every screen and kept, so a tap that acts (touch mode "all").
  tapActs: true,
  tap: (ctx) => {
    const key = keyOf('pomodoro', ctx.options.name);
    const seenState = stateOf(timersOf(ctx.sources), 'pomodoro', ctx.options.name);
    const seen = pomodoroAt(seenState, ctx.now);
    const reset = seen.paused && onReset(ctx);
    update<PomodoroState>(ctx.dataDir, key, ctx.now, (s) => {
      if (reset) return undefined;
      if (seen.phase === 'idle') return pomodoroAt(s, ctx.now).phase === 'idle' ? newRound(1, ctx.options, ctx.now) : s;
      if (seen.phase === 'over') return s && pomodoroAt(s, ctx.now).phase === 'over' ? newRound(s.round + 1, ctx.options, ctx.now) : s;
      if (!s) return s;
      return seen.paused ? { ...s, clock: resume(s.clock, ctx.now) } : { ...s, clock: pause(s.clock, ctx.now) };
    });
    return {};
  },
  render(g, ctx) {
    const s = stateOf(timersOf(ctx.sources), 'pomodoro', ctx.options.name);
    const p = pomodoroAt(s, ctx.now);
    const l = layoutOf(ctx.box);
    const c = ctx.theme.colors;
    const name = shownName(ctx.options.name, W.pomodoro, ctx.t);
    drawHead(g, ctx, l, name, s ? fill(ctx.t(W.round), { n: s.round }) : '', p.paused ? c.inkDim : undefined);
    const color = p.phase === 'work' ? c.accent : p.phase === 'break' ? c.ok : c.inkDim;
    drawTime(g, ctx, l, clockText(p.phase === 'idle' ? ctx.options.workMs : p.left, 'up'), p.paused || p.phase === 'over' || p.phase === 'idle' ? c.inkDim : c.ink);
    const word =
      p.phase === 'idle' ? ctx.t(ctx.touch ? W.tapToStart : W.ready)
      : p.phase === 'over' ? (ctx.touch ? fill(ctx.t(W.tapForRound), { n: (s?.round ?? 0) + 1 }) : ctx.t(W.breakOver))
      : p.paused ? ctx.t(W.paused)
      : ctx.t(p.phase === 'work' ? W.focus : s?.long ? W.longBreak : W.shortBreak);
    drawLine(g, ctx, l, word, p.phase === 'idle' || p.paused ? c.inkDim : color, p.paused ? ctx.t(W.reset) : '');
    if (p.phase === 'work' || p.phase === 'break') drawBar(g, ctx, l, p.part, color);
  },
  demo,
});
