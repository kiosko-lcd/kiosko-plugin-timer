# kiosko-plugin-timer

Timers for the panel and the tablet: a **countdown**, a **stopwatch**, a **pomodoro**, a **scoreboard** and **reminders** every so often (drink water, get up and stretch, rest your eyes, or your own words). Started, paused and cleared with a tap. When the time is up, an **alert takes the screens over**, whatever page they show. Nothing on the network.

A plugin for [Kiosko](https://github.com/kiosko-lcd/kiosko), the widget mosaic for small USB LCD panels.

![A pomodoro on a 1920×462 bar](docs/pomodoro-bar.png)

## Install

In Kiosko, **Plugins → Install from npm** → `kiosko-plugin-timer`, then restart Kiosko. Or from a terminal:

```sh
npm install --prefix ~/.config/kiosko/plugins kiosko-plugin-timer
```

(macOS: `~/Library/Application Support/Kiosko/plugins`, Windows: `%APPDATA%\Kiosko\plugins`.)

Needs Kiosko 0.2.24 or later for taps (capability `touch`).

## Tapping it

**Taps act only on screens that allow it.** Every tap here changes what is kept and shared on every screen (start, pause, reset, a point, a reminder done), so its widgets declare that their tap acts (`tapActs`), and Kiosko asks them only on screens whose owner allows it. In Kiosko's config file, on each screen where they should work:

```json
"touch": { "mode": "all" }
```

With the default (`"navigate"`), a tap on these tiles does what it does on any tile (the next widget of the tile, or the next page) and the timer is left alone; the tile still shows its state, and on a touch screen even its hints ("Tap to start"), because Kiosko tells widgets whether a screen takes taps, not whether theirs reach. The same rule holds for a finger, for the editor's **Tap** and for `POST /api/screens/<screen>/tap`.

**A tap right after the tile changed by itself is not taken** (the screen's `settleMs`, 0.7 s): nobody resets what they hadn't seen. A running timer changes every second, so a tap on it often falls in that window: in a test, 14 of 20 taps on a running stopwatch were not taken and needed a second one. Tap again; or, on a screen used mostly for timers, set `"touch": { "mode": "all", "settleMs": 0 }` and give that protection up there. Taps on a paused or finished timer, the scoreboard and the reminders don't have this problem: their tiles stand still.

- **On a touch screen** (a tablet or phone used as a screen, a panel with touch): tap the tile. The tile says what a tap does ("Tap to start", "Tap to pause"…).
- **Without a touch screen** (most USB panels): in the editor, on the screen's live picture, switch on **Tap** and click the tile, as a finger would. The tile then says the state ("Ready", "Paused") instead of what to tap.
- **From a script or a home automation** (a button by the door): `POST /api/screens/<screen>/tap` with the point, in the screen's pixels, and the header `X-Kiosko: 1`:

  ```sh
  curl -X POST -H 'X-Kiosko: 1' -H 'Content-Type: application/json' \
    -d '{"x":160,"y":120}' http://localhost:7420/api/screens/desk/tap
  ```

## One timer, every screen

Widgets of a kind with the **same name** share one timer, on every screen: start the "Pasta" timer on the kitchen tablet and the office panel counts it down too. Different names are different timers. Their state is a small file in the plugin's data folder (`timers.json`), so a timer keeps running through a restart of Kiosko.

## Alerts

When a timer's time is up, or a pomodoro's work or break ends, or a reminder is due, the plugin raises a Kiosko **alert**: it takes the screens over on whatever page they show, even when the timer's own page isn't on. Panels have no sound; screens in a browser chime. Seen or closed, it doesn't come back. A timer whose time is up stays in its tile ("Time's up") until a tap clears it.

| Widget | Alert | Level |
|---|---|---|
| Timer | "‹name›: time's up" | Warning |
| Pomodoro | "Time for a break", then "Break over: back to it" | Info (2 and 5 minutes) |
| Reminder | "Time to drink some water" (or your words) | Info (10 minutes) |

## What it does on your machine

- **No network, no programs**: it asks for no permission.
- **Files**: `timers.json` in its data folder, a few hundred bytes, written only when a tap changes something (to a temporary file, then renamed).
- **Nothing ticks in the background**: what a timer shows is worked out from when it started and the clock, at each paint. While one runs, its tile is painted once a second; a paused or finished one, or a scoreboard, isn't painted again until something changes; a reminder once a minute. The state file is watched, not read over and over: a tap on one screen shows on the others at once.

## Widgets

### Timer — `timer/countdown`

Counts down from its length: a tap starts it, pauses it and goes on; while paused, **Reset** (bottom right) clears it. When the time is up: the tile turns to "Time's up" (urgent: a tile with others stays on it) and an alert goes out; a tap clears it. A thin bar shows how far it has gone.

| Option | |
|---|---|
| Name | Widgets with the same name share one timer. Empty: "Timer". |
| Length | 10 minutes (from 5 seconds). The length it was started with holds if you change it while it runs. |

![A timer running](docs/countdown.png) ![Time's up, in Spanish](docs/countdown-up.png) ![Small, without touch, in Chinese](docs/countdown-small.png)

### Stopwatch — `timer/stopwatch`

Counts up: minutes and seconds, hours when there are. A tap starts, pauses and goes on; **Reset** while paused.

| Option | |
|---|---|
| Name | As above. Empty: "Stopwatch". |

![A paused stopwatch](docs/stopwatch.png)

### Pomodoro — `timer/pomodoro`

Rounds of focus and a break: 25 minutes of work, 5 of break, 15 every fourth round. A tap starts a round; the break follows by itself, and an alert says when each begins. When the break is over the tile offers the next round. Pause and **Reset** as above.

| Option | |
|---|---|
| Name | As above. Empty: "Pomodoro". |
| Focus | 25 minutes. |
| Short break | 5 minutes. |
| Long break | 15 minutes. |
| Long break every | 4 rounds (2 to 8). |

![A pomodoro in its second round](docs/pomodoro.png)

### Scoreboard — `timer/score`

Two sides for a game at home: a tap on a side adds a point; the strip at the foot takes one off the left or the right and, in its middle, **Reset**, which asks once more ("Again to clear", across the strip: a second tap on it) before both go to 0. The side ahead is picked out.

| Option | |
|---|---|
| Name | As above (two scoreboards with different names keep their own score). |
| Left side, Right side | Empty: "Home" and "Away". |

![A scoreboard](docs/score.png) ![Asking before clearing, in Traditional Chinese](docs/score-confirm.png)

### Reminder — `timer/reminder`

Every so often, between two times of the day: **drink water**, **get up and stretch**, **rest your eyes** (look far away for 20 seconds), or your own words. The tile counts down to the next; when one is due it says "Now" and an alert goes out. A tap marks it done, and the next counts from then. It shows how many today. Outside its hours, when they start again.

| Option | |
|---|---|
| Reminder | Drink water (default), get up and stretch, rest your eyes, or your own words. |
| Your words | For "your own words": what the tile and the alert say, as you write them (not translated). |
| Every | 60 minutes (from 5). |
| From, Until | 09:00 to 21:00 (across midnight works too: 22:00 to 02:00). |
| Name | Empty. Reminders of a kind with the same name (and the same words, for your own) share their count on every screen; another name keeps two apart (water at home and at the office). Shown at the top when set. |
| Only in work hours | Off. On: only inside the work schedule of Kiosko's Settings. Its hours follow the clock across a change of summer time. |

![Water, three times today](docs/reminder.png) ![On a Kindle page, in the e-ink theme](docs/reminder-kindle.png)

The pictures above are the samples the gallery and the store show too: made up.

## Tested against

- **Unit tests**: the clock arithmetic, the state file (written whole, never half; unchanged taps write nothing), the watch (one read at the start and one per change, nothing between), every tap of every widget with its result on the file, the alerts (when, which, the same one while it lasts), the reminders' hours (across midnight, work hours only, the last of the day), and every widget at every size, language and theme, with and without touch, painting inside its box.
- **A Kiosko 0.2.29 sandbox**, live, the plugin isolated in its own process, three screens without touch: every widget driven by taps through `POST /api/screens/<screen>/tap`; a timer started on one screen, paused from another and shown on both; the alerts (time's up, the pomodoro's break and its end, a reminder) taking over every screen, the one with no timer too, and dismissed with a tap; the state kept through a restart.
- **Again, with `tapActs`**, in a Kiosko 0.2.29 sandbox: a tap on a screen with `"mode": "all"` starts the stopwatch; on one with the default it doesn't reach it; on the running stopwatch, 6 of 20 taps were taken at once and 14 waited for the next (`settleMs`).

## Development

```sh
npm test                                          # the tests
npm run check                                     # types
node --conditions=source scripts/screenshots.ts   # docs/*.png from the samples
```

## License

MIT (see LICENSE and NOTICE).
