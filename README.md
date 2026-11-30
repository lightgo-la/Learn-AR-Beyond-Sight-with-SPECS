# Walk Guide

A Spectacles (SPECS) Lens demo for **Learn AR with SPECS**: navigation cues for people with low vision that do not depend on looking at a screen.

> **This is a demo. It is not a real walking aid and must not be used for real walking guidance.**

<img width="1042" height="765" alt="Learn-AR-Beyond-Sight-with-SPECS" src="https://github.com/user-attachments/assets/8e2acba3-4506-4919-9ab3-d3654c361007" />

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
| Phone tap / long press | Start-stop / change mode (needs a paired phone) |
| Arm extended | Pointing scan (needs hand tracking) |

## What is real and what is not

| Part | Status |
|---|---|
| Direction, distance and mode logic | Verified in the preview by LEAF tests |
| Vibration | **Not runnable in the preview.** The status card shows the pattern that would be sent. Unverified on hardware |
| Phone touch input | Gesture logic is unit-tested. Real touch events are unverified |
| Sound direction | Spatial audio settings are verified. Listening was not done |
| Obstacle and road recognition | **Simulated** with virtual objects |
| Arm scan | Verified with a simulated hand over roughly ±12°. Wide real arm sweeps are unverified, and hand tracking only works inside the glasses camera view |

If no phone is connected, the default "both" mode falls back to sound so the on-course signal is not lost.

## Tests

**Node unit tests** (no Lens Studio needed, run in CI): `npm install` then `npm test`. They cover route, haptic plan, alert mode, scan and touch logic.

**LEAF scenarios** live in `Learn AR with SPECS/Assets/LeafTests/` (21 scenarios plus the demo, all passing in the preview when last run). To run them, open the LEAF panel, make sure the Preview panel is running with an Interactive input, list the scenarios first, then run them one at a time. The first run right after a refresh can be cancelled by a scene reset. That is not a failure, so run it again.

**Scripted demo:** run `walk-guide-demo` with `speed` = `1.3` (about 2:46) to play the whole story with captions for the video. The captions come from the demo only.

## Pulse light

The preview cannot vibrate, so a small light beside the status card flashes for each pulse that would be sent: blue weak, yellow medium, orange strong, green arrived. It is a visual echo for demos and not part of the non-visual experience.

## Project layout

```
Learn AR with SPECS/            Lens Studio project
  Assets/Scripts/               Lens scripts (guidance, haptics, scan, touch, config)
  Assets/LeafTests/             LEAF test scenarios
  Assets/GeneratedSFX/          Generated sound effects
  devpost/                      Design brief, submission text, video plan, lens icon
```

## Lens icon

The icon source is `Learn AR with SPECS/devpost/lens-icon.png`. Lens Studio keeps its working copy under `Cache/`, which is not committed. After a fresh clone, set the icon again. In the Editor API, read `project.metaInfo`, change it, then assign it back to `project.metaInfo`, because reading it returns a copy.

## Notes

- Vibration is requested from a paired phone through `MotionController.invokeHaptic`. Glasses have no vibration motor.
## License

The code, tests, sounds, icon and documents written for this project are released under the [MIT License](LICENSE).

The Lens Studio packages (`Learn AR with SPECS/Packages/`), the LEAF plugin (`Learn AR with SPECS/Plugins/`) and the template assets (for example `Echopark.hdr`) come from Snap and Lens Studio. They are not covered by this project's MIT license and keep their own licenses and terms. Check those terms before reusing or redistributing them.
