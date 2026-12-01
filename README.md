# Walk Guide

A Spectacles (SPECS) Lens demo for **Learn AR with SPECS**: navigation cues for people with low vision that do not depend on looking at a screen.

> **This is a demo. It is not a real walking aid and must not be used for real walking guidance.**

<img width="2542" height="1373" alt="Learn-AR-Beyond-Sight-with-SPECS" src="https://github.com/user-attachments/assets/aa9144e9-3c58-4939-a16f-5c1babfde712" />

▶️ Watch the Demo Video: https://youtu.be/g5GTSNJ1TM4

## Idea

Direction is carried by vibration pulse count (ahead 1, left 2, right 3). Distance is carried by strength and repeat rate. Spatial sound is a secondary channel, kept sparse to reduce auditory load. Pointing an arm works like a cane sweep: the Lens buzzes when the arm points at an obstacle and gives a success pulse when it points along the route.

Full design, decisions and known limits: [`Learn AR with SPECS/devpost/design-brief.md`](Learn%20AR%20with%20SPECS/devpost/design-brief.md).
Devpost submission text: [Learn AR with SPECS/devpost/submission.md](Learn%20AR%20with%20SPECS/devpost/submission.md).
Demo video plan: [`Learn AR with SPECS/devpost/video-script.md`](Learn%20AR%20with%20SPECS/devpost/video-script.md).

## Run it

1. Open `Learn AR with SPECS/Learn AR with SPECS.esproj` in **Lens Studio 5.25 or newer**.
2. In the Preview panel choose device **SPECS 27** and input **Interactive**.
3. Walk with WASD, look with right-drag, click acts as a pinch.

| Control | Action |
|---|---|
| Start/Stop | Start or stop guidance |
| Check road | Shows the current road name (a hard-coded stand-in) |
| Alert mode | Cycles Both, Haptic only, Sound only |
| Practice | Plays six obstacle patterns; answer each with phone taps (1 ahead, 2 left, 3 right). Long press leaves practice |
| Phone tap / long press | Start-stop / change mode (needs a paired phone). In practice: taps answer, long press leaves |
| Arm extended | Pointing scan (needs hand tracking) |

## What is real and what is not

| Part | Status |
|---|---|
| Direction, distance and mode logic | Verified in the preview by LEAF tests |
| Vibration requests | **Not runnable in the preview.** The preset, length and timing of every pulse that would reach the phone are checked by unit tests with a recording stand-in |
| Vibration feel | Not felt on Spectacles. The same timing can be felt on an Android phone with the [pulse trainer](docs/pulse-trainer/index.html), without the strength presets |
| Phone touch input | Gesture logic and tap counting for practice answers are unit-tested. Real touch events are unverified |
| Sound direction | Spatial audio settings are verified. Listening was not done |
| Obstacle and road recognition | **Simulated** with virtual objects |
| Arm scan | Verified with a simulated hand over roughly ±12°, and the angle logic over a full ±90° sweep in unit tests. Wide real arm sweeps are unverified. Hand tracking only works inside the glasses camera view, so a lost hand gives one Error pulse and "Scan: arm out of view" |

If no phone is connected, the default "both" mode falls back to sound so the on-course signal is not lost.

## Tests

**Node unit tests** (no Lens Studio needed, run in CI): `npm install` then `npm test`. They cover route, haptic plan, alert mode, scan, touch and practice logic, the signal cycle, and record the exact haptic requests (preset, length, start time) to check priority cut-off, confirmation cues and that every pattern stays countable. Each of 8 deliberately injected faults made them fail.

**Property-based QC** (`tests/qc.test.ts`, part of `npm test`): 17 rules from the design brief are checked against reference models on random cases: direction code, obstacle priority and bands, gaze and scan cones, route geometry and look-ahead, lost-hand timing, touch gestures, alert modes, the haptic player's timeline, and the pulse trainer rows. CI runs 1,000 cases per rule. For a full pass run `QC_RUNS=10000 npm test`; `QC_SEED` reproduces a run. On 2026-12-01, 10,000 cases per rule on three seeds (480,000 cases) passed, and the QC caught 23 of 24 injected faults (the one it missed only changes behavior at exactly 150 cm).

**LEAF scenarios** live in `Learn AR with SPECS/Assets/LeafTests/` (23 scenarios plus the demo, all passing in the preview when last run). To run them, open the LEAF panel, make sure the Preview panel is running with an Interactive input, list the scenarios first, then run them one at a time. The first run right after a refresh can be cancelled by a scene reset. That is not a failure, so run it again.

**Scripted demo:** run `walk-guide-demo` (165.6 s at the default `speed` = `1` on 2026-12-01, 0 failed checks) to play the whole story with captions for the video. The captions come from the demo only.

## Before you push

CI runs only the Node tests. LEAF needs a running Lens Studio, so it is a manual gate. On 2026-12-01 a scene edit broke the scripted demo and nothing noticed until it was run by hand.

1. `npm test` (unit tests, QC at 1,000 cases per rule, pulse trainer sync). If you changed `WalkGuidePlan.ts` or `WalkGuideConfig.ts`, run `npm run patterns` first.
2. For a full QC pass: `QC_RUNS=10000 npm test`.
3. In Lens Studio, with the Preview panel running on Interactive input, run all 23 LEAF scenarios.
4. If you touched the scene, the demo or anything it shows, run `walk-guide-demo`. The Lens Studio log ends with `[Demo] elapsed ... failed checks 0`; keep it under 3 minutes.

Known preview problem (2026-12-01): the preview sometimes froze for 9 to 50 s while the guidance sounds were playing. When a freeze hits a script, Lens Studio stops it with `Javascript execution has timed out`, guidance stops updating, and every later demo check fails. A probe that glided the course for 45 s froze in 2 of 3 runs with guidance sounds playing and in neither run without sound; on that machine the Windows audio engine (`audiodg`) was busy even at idle. The demo with the practice chapter has not passed end to end yet for this reason. If the log shows that error, check the audio output setup (for example a virtual mixer device) and run again before looking for a bug in the Lens.

## Recording the video

The submission video (`video/walk-guide-demo.mp4`, 2:58, not committed, with `walk-guide-demo.srt` subtitles) opens with an 8 s card on the problem, then shows the real Lens Studio preview running `walk-guide-demo` beside a side panel, with English narration, burned-in narration subtitles, the Lens sounds and a vibration track that draws and buzzes every pulse. `scripts/video/` rebuilds it on Windows (Pillow, numpy, ffmpeg):

1. In a scratch folder: `place.ps1 -X -7000 -Y 100 -Wd 3660 -Ht 1200` moves the Lens Studio window off-screen and makes the Preview panel about 720 x 1050. Nothing on the desktop is touched after that.
2. Start `capture.ps1 -Seconds 185 -Fps 25 -CX 2926 -CY 106 -CW 720 -CH 1050 -OutDir frames` (it grabs the window with `PrintWindow`, so the window does not need to be visible), then run `walk-guide-demo` with `muteAudio` = `1` and `__leaf__log_level` = `ERROR` (the default log level prints LEAF's run line over the preview).
3. `restore.ps1 -X <x> -Y <y> -Wd <w> -Ht <h>` puts the window back. `python tts_edge.py` writes the narration from `narration.json` with a Microsoft neural male voice (en-US-AndrewNeural, through edge-tts; this sends the narration text to Microsoft's speech service), plus the time of every spoken word for the subtitles. `tts.ps1` is an offline fallback with the built-in Windows voice. Then `python compose.py <Lens Studio log> walk-guide-demo.mp4` draws every frame and builds the video and the `.srt` file. The first narration line (`@opening`) plays over the opening card; the others start at their demo caption.

`muteAudio` = `1` makes the Lens log each sound (`[WalkGuideAudio] <track>`) instead of playing it, because the preview froze while playing sounds (see "Before you push"). `compose.py` then mixes the Lens's own sound files in at the logged times. The sounds in the video are therefore the right files at the right moments, but mono, not spatial. With `muteAudio` the Lens also logs each vibration (`[WalkGuidePulse] <kind>`); the video draws those pulses on a 3 s track with the pattern read out ("3 pulses - right, medium") and plays each one as a short synthetic buzz, since the preview cannot vibrate.

## Pulse trainer

`docs/pulse-trainer/index.html` lets anyone feel the Walk Guide code on an Android phone with Chrome: explore each pattern, then take a 12-pattern quiz on direction and distance, at the Lens gap of 180 ms or at 250 and 350 ms. Phones without vibration (such as iPhone) get sound clicks. The patterns are generated from the Lens scripts by `npm run patterns`, and a unit test fails if the page and the Lens drift apart. A web page can only switch the motor on and off, so the strength presets of the Spectacles app are not reproduced.

## Pulse light

The preview cannot vibrate, so a small light beside the status card flashes for each pulse that would be sent: light blue weak, yellow medium, orange strong, green arrived. It is a visual echo for demos and not part of the non-visual experience.

## Project layout

```
Learn AR with SPECS/            Lens Studio project
  Assets/Scripts/               Lens scripts (guidance, haptics, scan, touch, config)
  Assets/LeafTests/             LEAF test scenarios
  Assets/GeneratedSFX/          Generated sound effects
  devpost/                      Design brief, submission text, video plan, lens icon
docs/pulse-trainer/             Pulse trainer page (feel the code on a phone)
scripts/                        Pattern export for the pulse trainer, lens icon drawing
tests/                          Node unit tests
```

## Lens icon

The icon source is `Learn AR with SPECS/devpost/lens-icon.png`, drawn by `python scripts/lens-icon.py` (needs Pillow): the tactile guide strip, the warning dot band, the walking figure of the signal and vibration arcs, matching the scenery. Lens Studio keeps its working copy under `Cache/`, which is not committed. After a fresh clone, set the icon again. In the Editor API, read `project.metaInfo`, change it, then assign it back to `project.metaInfo`, because reading it returns a copy.

## Notes

- Vibration is requested from a paired phone through `MotionController.invokeHaptic`. Glasses have no vibration motor.
## License

The code, tests, sounds, icon and documents written for this project are released under the [MIT License](LICENSE).

The Lens Studio packages (`Learn AR with SPECS/Packages/`), the LEAF plugin (`Learn AR with SPECS/Plugins/`) and the template assets (for example `Echopark.hdr`) come from Snap and Lens Studio. They are not covered by this project's MIT license and keep their own licenses and terms. Check those terms before reusing or redistributing them.
