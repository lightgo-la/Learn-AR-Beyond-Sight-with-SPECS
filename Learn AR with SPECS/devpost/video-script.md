# Demo video plan (under 3 minutes)

Record Lens Studio's Interactive Preview (SPECS 27, Sunlit Room). Nobody needs glasses or a phone for this. Be upfront in the video that vibration and phone input cannot run in the preview, and that obstacle and road recognition are stood in by virtual objects.

## What the mouse and keyboard can show

WASD / Q / E to walk, right-drag to look, click acts as a pinch.

| Time | Show | Say |
|---|---|---|
| 0:00-0:15 | Title card with `lens-icon.png`, then the room with the cyan route, green target, orange obstacles | "Walk Guide: a demo of non-visual navigation cues for people with low vision. It is not a real walking aid." Point at the demo notice on the card. |
| 0:15-0:40 | Click "Check road", then "Start/Stop". Status card shows the road name and "On course" with "Haptic: on course (1x, weak)" | "The Lens knows which road this is, here faked with a button, and tells you you are on course with one soft pulse every few seconds. Silence means fine." |
| 0:40-1:10 | Walk off the route sideways | "Drift off the route and the pulse count tells you which way to turn: two for left, three for right. The off-course sound comes from the direction of the route." |
| 1:10-1:45 | Walk toward an orange obstacle | "Obstacles use strength and speed for distance, and the same count for direction. Under 50 cm the warning takes priority over everything." Show the "Haptic: obstacle ..." lines. |
| 1:45-2:05 | Click "Alert mode" through all three modes | "Sound only for people without a phone, vibration only to keep audio quiet. In sound-only mode the on-course tone returns." |
| 2:05-2:25 | Walk into the green target | "Arrival is one success pattern and one short rising tone." |

## What must be shown another way

These need a hand or phone, which the mouse cannot drive. Show them from the LEAF panel instead: run `walk-guide-arm-scan`, `walk-guide-touch`, and `walk-guide-scan-logic` and show them passing.

| Time | Show | Say |
|---|---|---|
| 2:25-2:50 | LEAF panel: all scenarios passing, then `walk-guide-arm-scan` | "Pointing the arm works like a cane sweep: a buzz when the arm points at an obstacle, a success pulse when it points along the route. A simulated hand drives this test. Phone tap to start, long press to switch mode, is covered by unit tests because the preview has no phone." |
| 2:50-3:00 | Closing card | "Vibration runs on a paired phone and is not proven in the preview. Next step is testing on real hardware." |

## Do not claim

- Real vibration was felt. It was not.
- Real obstacle or road recognition. Both are virtual stand-ins.
- That spatial sound direction was heard. Settings are verified, listening is not.
- That the Lens helps blind users walk safely.
