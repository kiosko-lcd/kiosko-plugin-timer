/**
 * Timers for the panel and the tablet: a countdown, a stopwatch, a pomodoro,
 * a scoreboard and reminders every so often (water, a stretch, your eyes).
 * Started, paused and cleared with a tap (capability `touch`), or from the
 * editor's live picture without a touch screen. When a timer ends, an alert
 * takes the screens over, on whatever page they show. Their state is one
 * small file in the plugin's data folder, watched: nothing ticks in the
 * background, what a timer shows is worked out from the clock at each paint.
 */
import { definePlugin } from '@kiosko/sdk';
import { countdown, pomodoro, stopwatch } from './clocks.ts';
import { L, LANGUAGES } from './i18n.ts';
import { reminder } from './reminder.ts';
import { score } from './score.ts';
import { stateSource } from './source.ts';
import { VERSION } from './version.ts';

export { countdown, pomodoro, stopwatch } from './clocks.ts';
export { reminder } from './reminder.ts';
export { score } from './score.ts';
export { stateSource } from './source.ts';

export default definePlugin({
  id: 'timer',
  name: L('Timers', 'Temporizadores', 'Timer', '计时器', '計時器'),
  version: VERSION,
  description: L(
    'A timer, a stopwatch, a pomodoro, a scoreboard and reminders to drink water or stretch, started with a tap. When the time is up, an alert takes the screens over. Nothing on the network.',
    'Temporizador, cronómetro, pomodoro, marcador y recordatorios para beber agua o estirarse, que se manejan con un toque. Cuando se acaba el tiempo, un aviso ocupa las pantallas. Nada por la red.',
    'Timer, Stoppuhr, Pomodoro, Anzeigetafel und Erinnerungen ans Trinken oder Strecken, per Tippen bedient. Ist die Zeit um, übernimmt eine Meldung die Bildschirme. Nichts übers Netz.',
    '倒计时、秒表、番茄钟、记分牌，以及喝水、活动的定时提醒，轻触即可操作。时间到时，提醒会占满屏幕。不联网。',
    '倒數計時、碼錶、番茄鐘、記分板，以及喝水、活動的定時提醒，輕觸即可操作。時間到時，提醒會佔滿螢幕。不連網。',
  ),
  author: 'Loksly',
  license: 'MIT',
  homepage: 'https://github.com/kiosko-lcd/kiosko-plugin-timer#readme',
  repository: 'https://github.com/kiosko-lcd/kiosko-plugin-timer',
  icon: 'timer',
  sdk: '^0.2.24',
  platforms: ['linux', 'darwin', 'win32'],
  languages: LANGUAGES,
  // Taps start and stop it, and alerts say when the time is up (Kiosko 0.2.24 or later).
  requires: ['touch', 'alerts'],
  // No network, no programs: one small file in its data folder.
  permissions: {},
  resources: {
    memoryMb: 40,
    cpu: 'low',
    note: L(
      'A small file in its data folder; while a timer runs, its tile is painted once a second.',
      'Un fichero pequeño en su carpeta de datos; mientras un temporizador corre, su tesela se pinta una vez por segundo.',
      'Eine kleine Datei in seinem Datenordner; solange ein Timer läuft, wird seine Kachel einmal pro Sekunde gezeichnet.',
      '数据文件夹中的一个小文件；计时器运行时，其图块每秒绘制一次。',
      '資料夾中的一個小檔案；計時器運行時，其圖塊每秒繪製一次。',
    ),
  },
  sources: [stateSource],
  widgets: [countdown, stopwatch, pomodoro, score, reminder],
});
