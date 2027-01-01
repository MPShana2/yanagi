# Yanagi

柳, willow: bends without breaking. A bodyweight strength and flexibility plan, workout guide and log for a pull-up bar, rings and resistance tubes. It installs from the browser on Android and Windows, works offline, and syncs through a private GitHub repo you own.

This repo only holds the app. Your workouts, notes and measurements are never stored here.

## Set it up

**1. Put the app online (once).** In **Settings > Pages**, set **Branch** to `main`, folder `/ (root)`, and press **Save**. After a minute or two it's at `https://mpshana2.github.io/yanagi/`.

**2. Connect your log on the PC.** Open that address in Chrome or Edge, go to **Settings > Sync**, and follow the two steps there. You need the private repo `yanagi-log` and a token that can only reach that repo, with **Contents: Read and write**.

**3. Add your phone.** On the PC choose **Settings > Sync > Connect another device** and scan the code with the phone's camera. Then use Chrome's menu, **Add to Home screen > Install**. The code contains your token, so don't share it.

## The plan

Three full-body strength days and two stretch days a week. You can move the days around in **Plan**.

- **Strength** follows the r/bodyweightfitness [Recommended Routine](https://redditbwf.github.io/wiki/recommended_routine.html): three pairs (pull-up and squat, dip and hinge, row and push-up) and a core triplet. 3 sets of 5–8 reps, 8–12 for core, 10–30 seconds for holds. Three full sets at the top of the range offers the next step.
- **Stretching** follows r/flexibility's Starting to Stretch: ten stretches, each with three rounds of ten pulses and a 10, 20 then 30 second hold.
- **Changed to fit the kit:** dips start with ring supports, the hinge ladder uses tubes and ring hamstring curls, and the pull-up ladder uses negatives because tubes with handles aren't made to hold body weight.

## Routine

- **Daily habits:** a few small things to tick off on Today, each tied to a cue. Days are counted out of the last 7 and 28, so one missed day doesn't reset anything.
- **Minimum workout:** one set of everything, about 20 minutes, for days when a full session isn't happening.
- **Calendar reminders:** set a usual time in **Plan** and download a calendar file with your training days.

## Instructor and extras

- **Spoken instructor:** runs a whole workout by voice, from warm-up to cool-down. It explains each exercise, counts reps and rests, and logs each set as done. Stop a set early, or correct the number during the rest, if you did fewer. The voice is a set of recordings made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open-source AI voice (Apache 2.0). Each voice downloads once, about 3.5 MB, and then works offline. You can also pick one of the device's own voices in **Settings**.
- **Bands only:** set your holiday dates and strength days switch to a version that needs no bar or rings. Steps that travel well are kept, and the rest swap to a stand-in with its own progress (`away` in `js/plan.js`).
- **Extra sessions:** shoulders, upper arms, hips and calves, and waist, for areas the main plan only touches in passing. They don't count as strength sessions.
- **Mini sessions:** one to four minutes, any time of day. They're logged but never change your targets.
- **How hard was it:** easy raises every set next time, very hard keeps the targets where they are.
- **Personal bests, a monthly look back, and optional challenges** are worked out from your log.

## Good to know

- Sync is one file, `log.json`, in the private repo. Every sync is a commit, so older versions stay in its history.
- If the same record is changed on two offline devices, the later change counts. Sessions logged on different devices are all kept.
- The token lasts up to a year. When it ends, the app asks for a new one.
- Other apps on the same `github.io` address share the browser's storage. When removing one, leave "Also clear data" unticked.

## How it's built

`js/script.js` writes what the instructor does and says, `js/runner.js` plays it, and `js/voice.js` speaks it.

The recordings in `voice/` hold one clip per sentence. If you change anything the instructor says, including exercise names and cues in `js/plan.js`, run `tools/record.py` again and raise `PACK` in `js/voice.js`. It only records lines that are new. The tests fail if a line has no recording.

Plain HTML, CSS and JavaScript with no build step.

| File | What it does |
|---|---|
| `js/plan.js` | Exercises, steps, cues, stretches and the default week. Edit this to change the plan |
| `js/moves.js`, `js/body.js` | How each exercise goes, and the jointed body that follows it |
| `js/trainer.js`, `js/figure.js` | The 3D trainer (WebGL, built from profiles, no model files), and the animation with its caption. A device without WebGL 2 gets flat figures |
| `js/coach.js` | Targets, moving up, moving down, streaks |
| `js/merge.js` | Combines logs from two devices |
| `js/calendar.js` | The calendar file |
| `js/store.js`, `js/sync.js` | Saving on the device, and syncing with GitHub |
| `js/views/` | One file per screen |
| `tests/run.mjs` | `npm test` |

After changing any file, raise `VERSION` in both `sw.js` and `js/ui.js` so installed copies notice. Keep the `id` of every exercise once it has been logged.

Font: Archivo (SIL Open Font License). QR codes: qrcode-generator by Kazuhiko Arase (MIT).
