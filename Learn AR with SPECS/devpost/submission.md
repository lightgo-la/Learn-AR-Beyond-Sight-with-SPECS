# Walk Guide - Devpost submission text

## Tagline

Navigation cues for people with low vision that you feel instead of read: direction by vibration pulse count, distance by strength and speed.

> Demo only. Walk Guide is not a real walking aid and must not be used for real walking guidance.

## Inspiration

Most AR navigation is built to be looked at. People with low vision cannot rely on arrows and text floating in the world, and a constant stream of voice instructions hides the sounds they depend on to move safely. We asked: what if the Lens spoke mostly through touch, and stayed quiet when everything is fine?

## What it does

- **Direction by pulse count.** Ahead is 1 pulse, left is 2, right is 3. The count is the same for route corrections and for obstacles, so there is one code to learn.
- **Distance by strength and speed.** An obstacle within 50 cm gives a strong, fast pattern, within 100 cm a medium one, within 150 cm a weak one. An obstacle warning always wins over route guidance.
- **Quiet means fine.** On course gives one soft pulse every few seconds.
- **Pointing scan.** Point an arm like a cane. The Lens buzzes when the arm points at an obstacle and gives a success pulse when it points along the route. If the arm swings out of the glasses camera view, one Error pulse says the scan stopped, so silence is never mistaken for "nothing there".
- **Alert modes.** Both, Haptic only, or Sound only, switched with a button or a phone long press. With no phone linked, Both falls back to sound and says so on the status card.
- **Phone input.** Tap starts or stops guidance, long press changes the mode.
- **Check road.** Reads out the name of the current road (a hard-coded stand-in for real map data).
- **Practice inside the Lens.** The Practice button plays six real obstacle patterns, one at a time and repeating as they would on the street. The user answers the direction with as many phone taps as pulses felt (1 ahead, 2 left, 3 right) and gets a Success or Error pulse and the right answer. The patterns come from the same planning code as guidance, so what is practiced is exactly what is felt while walking.
- **No screen needed while walking.** With a paired phone in the pocket, starting, stopping, changing the alert mode and answering practice patterns are taps and long presses, and each is confirmed by a pulse. The on-screen buttons are there for the preview and for a sighted helper; starting practice and Check road still need a button press in this version.
- **Feel the code yourself.** `docs/pulse-trainer/index.html` plays the exact pulse timing of the Lens on an Android phone and quizzes you on direction and distance. Its patterns are generated from the Lens scripts, and a test fails if they drift apart.

## Why it needs glasses

The motor is in the phone, so it is fair to ask what the glasses add. The answer is that they decide *which* pulse to send:

- **Left and right follow your head.** The Lens works out every direction from the head pose. Turn your head toward the sound of traffic and "left" and "right" turn with you. A phone in a pocket does not know where you are facing.
- **The arm scan needs head and hand together.** The pointed direction is the line from the head to the index fingertip, read by the glasses' hand tracking. Nothing has to be held or aimed, and both hands stay free for a cane, a guide dog or a railing.
- **Sound sits in the world.** The few sounds that remain come from the obstacle, from the way back to the route, or from the destination, placed relative to the head.
- **No screen to look at.** Nothing in the experience has to be read. A phone app would need the user to hold and aim the phone, which is exactly what we want to avoid while walking.

So the split is deliberate: the glasses sense and aim, the phone in the pocket vibrates.

## How we built it

- Lens Studio 5.25, TypeScript, Specs Interaction Kit (hand data), UIKit (buttons), and the LEAF test framework. Vibration is requested from a paired phone through `MotionController.invokeHaptic`, because glasses have no vibration motor.
- The design brief (`devpost/design-brief.md`) came out of the **plan-lens** interview. The scene, scripts and tests were then built and checked through the **Lens Studio MCP** tools (scene edits, recompile, preview capture, preview interaction, LEAF runs). Not everything went through those tools: a few asset values, such as the status panel color, were edited directly in the asset files, and the signal lamps and the Practice button are created by script at runtime.
- Honest note on CLAD: we did **not** run the full multi-step build pipeline (generated meshes, music, UI generation steps). The 3D scenery is laid out like a Korean signalised crossing: guiding tactile blocks along the walk and a band of warning dot blocks 30 cm before a lowered kerb, the pedestrian signal across the road facing the walker, which cycles through stop, walk with a countdown bar display, and a blinking walk figure, a near-side pole beside the tactile path with an accessible push button box, a zebra crossing with stop lines and a double yellow centre line, concrete paving stones, granite curbs, grass verges with individual blades and the street lamps, a hedge, a side road, a traffic cone and a trash bin. It is built in code at runtime with MeshBuilder (`WalkGuideMeshKit.ts`, `WalkGuideSceneryMeshes.ts`, `WalkGuideScenery.ts`), because AI mesh generation needs a signed-in Lens Studio. The material shows vertex colors unlit, so the look is baked into them: a warm key light with a cool sky fill and ground bounce, contact occlusion, soft contact shadows under the obstacles, and deterministic noise for stains and wear. Every channel keeps a floor so dark parts stay visible on the additive Specs display. The four sound effects were synthesized locally by script, and the icon was drawn by script (`scripts/lens-icon.py`). No AI-generated image or 3D assets are used.
- Logic is split into small pure modules (route, haptic plan, alert mode, scan, touch gesture) so it can be tested without Lens Studio.

## How it is tested

- 23 LEAF scenarios run in the Lens Studio preview (route, obstacles, alert modes, no-phone fallback, arm scan with a simulated hand, arm out of view, pulse indicator, practice mode, the signal cycle, and more).
- 49 Node tests run in GitHub Actions on every push, including 17 property-based rules checked against reference models on random cases. Beyond the pure logic, they record the exact requests that would reach the phone (preset, length and start time of every pulse) and check that a higher priority cuts off the pattern in progress, that confirmation pulses are not cut off, and that every pattern stays countable (the pause between repeats is at least twice the gap inside a group).
- We checked that these tests can fail: 8 deliberate faults (wrong preset, no cut-off, no grace time for a lost hand, and others) were each caught by the unit tests, and the property-based rules caught 23 of 24 injected faults (the one missed only changes behavior at exactly 150 cm). The new practice test found a real bug on its first run (the "never the same pattern twice in a row" rule did not work), and the signal scenario fails when one countdown bar too many is lit.
- A scripted demo scenario (`walk-guide-demo`) plays the whole story with captions. It runs in 165.6 s (measured 2026-12-01, 0 failed checks), which leaves room in a 3-minute video for an opening card and an end card.

## Challenges

- Vibration cannot run in the preview. We added a **pulse light** next to the status card that flashes in a color for each pulse that would be sent (light blue weak, yellow medium, orange strong, green arrived) so the haptic signal is visible in the video. It is a visual echo for demonstration, not part of the non-visual experience. For the video, the Lens also logs every pulse, and the side panel draws each one on a vibration track and plays it as a short synthetic buzz, so viewers can count the pulses.
- Specs displays add light, so near-black shapes are invisible. A dark backing panel did nothing, and a saturated blue panel made the status card readable but covered the middle of the street. It is now a muted slate, light enough to show on the display (checked in offline renders of the additive display, not yet on a device).
- On our machine the Lens Studio preview froze for 9 to 50 s at a time while playing the guidance sounds, long enough for Lens Studio to stop the script. We could not find the cause, so the video was recorded with the demo's `muteAudio` switch: the Lens decides every sound as usual and logs it, and the Lens's own sound files were mixed into the video at those moments.
- Hand tracking works only inside the glasses camera view, so a wide arm sweep cannot be tested in the preview, and on a device the hand can be lost mid-sweep. Instead of letting the scan go quiet, the Lens now sends one Error pulse when a held scan loses the hand for a quarter of a second.
- Writing the haptic timeline tests found a real bug: during guidance, the 2-pulse confirmation for "Haptic only" was cut to 1 pulse by the next guidance pattern, which reads as "Both". Confirmation cues now finish before guidance resumes, and only an urgent obstacle may interrupt them.

## What is real and what is not

| Part | Status |
|---|---|
| Direction, distance, mode logic | Verified in the preview by LEAF tests and by Node unit tests |
| Vibration requests | Preset, length and timing of every pulse checked by unit tests with a recording stand-in for the phone |
| Vibration feel | Not felt on Spectacles. The same timing can be felt on an Android phone with the pulse trainer, without the strength presets |
| Phone touch | Gesture logic is unit-tested. Real touch events are unverified |
| Sound direction | Settings verified, listening not done |
| Obstacle and road recognition | Simulated with virtual objects |
| Arm scan | Pipeline verified with a simulated hand over roughly +/-12 degrees. The angle logic is checked over a full +/-90 degree sweep in unit tests. Real wide sweeps are unverified |

The on-screen captions in the demo are produced by the demo scenario only. In normal use the Lens shows no captions.

## What we learned

Making a signal quiet is harder than making it loud. Deciding when the Lens stays silent mattered as much as deciding what each pulse means.

## What's next

- Collect pulse trainer results from several people (it compares the Lens gap of 180 ms with 250 and 350 ms) and pick the gap from data.
- Test on real Spectacles with a paired phone and tune the pulse timing by feel.
- Decide whether direction should be pulse count or pulse length after feeling both.
- Replace the stand-in road and obstacles with real world queries.
- Test with people with low vision.

## Disclosure of pre-existing code and assets

- Started from a Lens Studio Spectacles project template. Template assets such as `Echopark.hdr` and the Snap packages in `Packages/` (Interaction Kit, UIKit, LEAF, Bitmoji and others) and `Plugins/` are from Snap and keep their own licenses.
- All Walk Guide scripts, tests, sound effects, icon and documents were written for this contest and are MIT licensed.
- The video narration is a synthetic voice (Microsoft en-US-AndrewNeural, generated with edge-tts) reading our own script.
- No third-party trademarks or copyrighted music are used.
