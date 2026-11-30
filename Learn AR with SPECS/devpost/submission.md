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
- **Pointing scan.** Point an arm like a cane. The Lens buzzes when the arm points at an obstacle and gives a success pulse when it points along the route.
- **Alert modes.** Both, Haptic only, or Sound only, switched with a button or a phone long press. With no phone linked, Both falls back to sound and says so on the status card.
- **Phone input.** Tap starts or stops guidance, long press changes the mode.
- **Check road.** Reads out the name of the current road (a hard-coded stand-in for real map data).

## How we built it

- Lens Studio 5.25, TypeScript, Specs Interaction Kit (hand data), UIKit (buttons), and the LEAF test framework. Vibration is requested from a paired phone through `MotionController.invokeHaptic`, because glasses have no vibration motor.
- The design brief (`devpost/design-brief.md`) came out of the **plan-lens** interview. The scene, scripts and tests were then built and checked through the **Lens Studio MCP** tools (scene edits, recompile, preview capture, preview interaction, LEAF runs).
- Honest note on CLAD: we did **not** run the full multi-step build pipeline (generated meshes, music, UI generation steps). The 3D scenery (tactile-paving guide strip, tiled sidewalk, curbs, grass, street lamps, traffic cone, trash bin, crossing signal) is built in code at runtime with MeshBuilder (`WalkGuideMeshKit.ts`, `WalkGuideScenery.ts`) using baked vertex-color lighting, because AI mesh generation needs a signed-in Lens Studio. The four sound effects were synthesized locally by script, and the icon was drawn by script. No AI-generated image or 3D assets are used.
- Logic is split into small pure modules (route, haptic plan, alert mode, scan, touch gesture) so it can be tested without Lens Studio.

## How it is tested

- 21 LEAF scenarios run in the Lens Studio preview (route, obstacles, alert modes, no-phone fallback, arm scan with a simulated hand, pulse indicator, and more).
- 15 Node unit tests for the pure modules run in GitHub Actions on every push.
- A scripted demo scenario (`walk-guide-demo`) plays the whole story with captions. Set its `speed` parameter to 1.3 to fit the video under 3 minutes (about 2:46 measured). At normal speed it runs about 3:36.

## Challenges

- Vibration cannot run in the preview. We added a **pulse light** next to the status card that flashes in a color for each pulse that would be sent (blue weak, yellow medium, orange strong, green arrived) so the haptic signal is visible in the video. It is a visual echo for demonstration, not part of the non-visual experience.
- Specs displays add light, so near-black shapes are invisible. A dark backing panel did nothing, and a saturated blue panel was needed for the status card to be readable.
- Hand tracking works only inside the glasses camera view, so a wide arm sweep cannot be tested in the preview.

## What is real and what is not

| Part | Status |
|---|---|
| Direction, distance, mode logic | Verified in the preview by LEAF tests and by Node unit tests |
| Vibration | Not runnable in the preview. Unverified on hardware |
| Phone touch | Gesture logic is unit-tested. Real touch events are unverified |
| Sound direction | Settings verified, listening not done |
| Obstacle and road recognition | Simulated with virtual objects |
| Arm scan | Verified with a simulated hand over roughly +/-12 degrees only |

The on-screen captions in the demo are produced by the demo scenario only. In normal use the Lens shows no captions.

## What we learned

Making a signal quiet is harder than making it loud. Deciding when the Lens stays silent mattered as much as deciding what each pulse means.

## What's next

- Test on real Spectacles with a paired phone and tune the pulse timing by feel.
- Decide whether direction should be pulse count or pulse length after feeling both.
- Replace the stand-in road and obstacles with real world queries.
- Test with people with low vision.

## Disclosure of pre-existing code and assets

- Started from a Lens Studio Spectacles project template. Template assets such as `Echopark.hdr` and the Snap packages in `Packages/` (Interaction Kit, UIKit, LEAF, Bitmoji and others) and `Plugins/` are from Snap and keep their own licenses.
- All Walk Guide scripts, tests, sound effects, icon and documents were written for this contest and are MIT licensed.
- No third-party trademarks or copyrighted music are used.
