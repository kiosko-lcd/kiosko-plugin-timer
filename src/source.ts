/**
 * The `timer/state` source: the timers' file, watched. Nothing is polled:
 * the file is read once when the source starts and again when a tap
 * changes it, and every widget of the plugin gets it at once, on every
 * screen. No option, nothing on the network.
 */
import { defineSource, t } from '@kiosko/sdk';
import { mkdirSync, watch } from 'node:fs';
import { L } from './i18n.ts';
import { demoTimers } from './demo.ts';
import { EMPTY, FILE, onWrite, readTimers, type Timers } from './state.ts';

export const STATE = 'timer/state';

/** Reads the folder's file now and whenever it changes; returns how to stop. */
export function watchTimers(dir: string, emit: (t: Timers) => void, log: (m: string) => void = () => undefined, watchDir: typeof watch = watch): () => void {
  try {
    mkdirSync(dir, { recursive: true });
  } catch {
    /* read() says EMPTY */
  }
  emit(readTimers(dir));
  let pending: ReturnType<typeof setTimeout> | undefined;
  let w: ReturnType<typeof watch> | undefined;
  // A write and its rename come together (and a tap here is told twice: by the watch and by the write): read once, a moment after.
  const soon = () => {
    clearTimeout(pending);
    pending = setTimeout(() => emit(readTimers(dir)), 25);
  };
  // The taps of this process, even where watching fails (no inotify left, a network folder).
  const unpoke = onWrite(dir, soon);
  try {
    // The folder, not the file: a tap replaces the file (a rename), which a watch on the file would lose.
    w = watchDir(dir, { persistent: false }, (_ev, file) => {
      if (file && file !== FILE) return;
      soon();
    });
    w.on('error', (err) => log(`watch: ${err.message}`));
  } catch (err) {
    log(`watch: ${(err as Error).message}`);
  }
  return () => {
    clearTimeout(pending);
    unpoke();
    w?.close();
  };
}

export const stateSource = defineSource({
  id: 'state',
  name: L('Timers', 'Temporizadores', 'Timer', '计时器', '計時器'),
  description: L(
    'The state of the plugin’s timers, kept in its data folder: shared by every screen, read again when a tap changes it.',
    'El estado de los temporizadores del plugin, guardado en su carpeta de datos: el mismo en todas las pantallas, leído de nuevo cuando un toque lo cambia.',
    'Der Zustand der Timer des Plugins, in seinem Datenordner: auf allen Bildschirmen derselbe, neu gelesen, wenn ein Tippen ihn ändert.',
    '插件计时器的状态，保存在其数据文件夹中：所有屏幕共用，轻触改变后立即重新读取。',
    '外掛計時器的狀態，保存在其資料夾中：所有螢幕共用，輕觸改變後立即重新讀取。',
  ),
  options: t.object({}),
  watch: (ctx, emit) => watchTimers(ctx.dataDir, emit, ctx.log),
  demo: ({ now }) => demoTimers(now),
});

export const timersOf = (sources: Record<string, unknown>) => (sources[STATE] as Timers | undefined) ?? EMPTY;
