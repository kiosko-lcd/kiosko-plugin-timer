/** The plugin's words, in its five languages. Units are kept on the number's line (no-break space). */
import { L } from './i18n.ts';

export const W = {
  timer: L('Timer', 'Temporizador', 'Timer', '计时器', '計時器'),
  stopwatch: L('Stopwatch', 'Cronómetro', 'Stoppuhr', '秒表', '碼錶'),
  pomodoro: L('Pomodoro', 'Pomodoro', 'Pomodoro', '番茄钟', '番茄鐘'),
  tapToStart: L('Tap to start', 'Toca para empezar', 'Tippen zum Starten', '轻触开始', '輕觸開始'),
  tapToPause: L('Tap to pause', 'Toca para pausar', 'Tippen zum Pausieren', '轻触暂停', '輕觸暫停'),
  tapToResume: L('Tap to go on', 'Toca para seguir', 'Tippen zum Fortsetzen', '轻触继续', '輕觸繼續'),
  tapToClear: L('Tap to clear', 'Toca para borrar', 'Tippen zum Löschen', '轻触清除', '輕觸清除'),
  ready: L('Ready', 'Listo', 'Bereit', '就绪', '就緒'),
  paused: L('Paused', 'En pausa', 'Pausiert', '已暂停', '已暫停'),
  timesUp: L('Time’s up', 'Se acabó el tiempo', 'Zeit ist um', '时间到', '時間到'),
  reset: L('Reset', 'Reiniciar', 'Zurücksetzen', '重置', '重置'),
  again: L('Again to clear', 'Otra vez para borrar', 'Nochmal zum Löschen', '再按一次清零', '再按一次清零'),
  focus: L('Focus', 'Concentración', 'Fokus', '专注', '專注'),
  shortBreak: L('Short break', 'Pausa corta', 'Kurze Pause', '短休息', '短休息'),
  longBreak: L('Long break', 'Pausa larga', 'Lange Pause', '长休息', '長休息'),
  breakOver: L('Break over', 'Fin del descanso', 'Pause vorbei', '休息结束', '休息結束'),
  round: L('Round {n}', 'Ronda {n}', 'Runde {n}', '第 {n} 轮', '第 {n} 輪'),
  tapForRound: L('Tap for round {n}', 'Toca para la ronda {n}', 'Tippen für Runde {n}', '轻触开始第 {n} 轮', '輕觸開始第 {n} 輪'),
  // Alerts
  timesUpOf: L('{name}: time’s up', '{name}: se acabó el tiempo', '{name}: Zeit ist um', '{name}：时间到', '{name}：時間到'),
  breakTime: L('Time for a break', 'Hora de descansar', 'Zeit für eine Pause', '该休息了', '該休息了'),
  backToWork: L('Break over: back to it', 'Se acabó el descanso: a ello', 'Pause vorbei: weiter geht’s', '休息结束，继续吧', '休息結束，繼續吧'),
  seconds: L('{n}\u00a0s', '{n}\u00a0s', '{n}\u00a0s', '{n}\u00a0秒', '{n}\u00a0秒'),
  minutes: L('{n}\u00a0min', '{n}\u00a0min', '{n}\u00a0Min.', '{n}\u00a0分钟', '{n}\u00a0分鐘'),
  hours: L('{n}\u00a0h', '{n}\u00a0h', '{n}\u00a0Std.', '{n}\u00a0小时', '{n}\u00a0小時'),
  timerOf: L('{t} timer', 'Temporizador de {t}', 'Timer über {t}', '{t}倒计时', '{t}倒數計時'),
  // Reminders
  now: L('Now', 'Ahora', 'Jetzt', '现在', '現在'),
  nextAt: L('Next: {time}', 'Siguiente: {time}', 'Nächste: {time}', '下次：{time}', '下次：{time}'),
  backAt: L('Back at {time}', 'Vuelve a las {time}', 'Wieder um {time}', '{time} 恢复', '{time} 恢復'),
  today: L('Today: {n}', 'Hoy: {n}', 'Heute: {n}', '今天：{n}', '今天：{n}'),
  offHours: L('Outside work hours', 'Fuera del horario de trabajo', 'Außerhalb der Arbeitszeit', '非工作时间', '非工作時間'),
  tapWhenDone: L('Tap when done', 'Toca al terminar', 'Tippen, wenn erledigt', '完成后轻触', '完成後輕觸'),
};

export const REMINDERS = {
  water: {
    name: L('Water', 'Agua', 'Wasser', '喝水', '喝水'),
    alert: L('Time to drink some water', 'Hora de beber agua', 'Zeit, etwas Wasser zu trinken', '该喝水了', '該喝水了'),
    icon: 'droplet',
  },
  move: {
    name: L('Move', 'Muévete', 'Bewegen', '活动', '活動'),
    alert: L('Time to get up and stretch', 'Hora de levantarse y estirarse', 'Zeit, aufzustehen und sich zu strecken', '该起身活动一下了', '該起身活動一下了'),
    icon: 'activity',
  },
  eyes: {
    name: L('Eyes', 'Vista', 'Augen', '眼睛', '眼睛'),
    alert: L('Rest your eyes: look far away for 20 s', 'Descansa la vista: mira lejos 20 s', 'Augen entspannen: 20 s in die Ferne schauen', '让眼睛休息：远眺 20 秒', '讓眼睛休息：遠眺 20 秒'),
    icon: 'info',
  },
  custom: {
    name: L('Reminder', 'Recordatorio', 'Erinnerung', '提醒', '提醒'),
    alert: L('Reminder', 'Recordatorio', 'Erinnerung', '提醒', '提醒'),
    icon: 'bell',
  },
} as const;
export type ReminderKind = keyof typeof REMINDERS;
