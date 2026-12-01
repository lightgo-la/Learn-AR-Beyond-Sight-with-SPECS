# Demo video plan (under 3 minutes)

Record Lens Studio's Interactive Preview (SPECS 27, Sunlit Room) from a **landscape** window, not the tall default panel. Nobody needs glasses or a phone. Say up front that vibration and phone input cannot run in the preview, and that obstacle and road recognition are virtual stand-ins.

## Recorded video

`video/walk-guide-demo.mp4` (2:57, 1920 x 1080, not committed) is ready to upload. It is the real preview running the scripted demo on the left and a side panel with the chapter, the pulse code and the disclosures on the right, with a synthetic English male voice (Microsoft en-US-AndrewNeural) reading the narration points below. The Lens sounds were mixed in from the Lens's own sound files at the moments the Lens played them, because the preview froze while playing sound; the side panel says so. How to rebuild it: README, "Recording the video".

## Easiest way: the scripted demo

1. Refresh the Preview panel (Interactive, Sunlit Room source).
2. Open the LEAF panel, list scenarios, run `walk-guide-demo` with parameter `speed` = `1.3`. It took 2:48 before the practice chapter was added (measured 167.7 s on 2026-12-01) and about 2:51 with it (estimated; see the README note on preview freezes during sound). The demo sets up its own course layout, so moving objects in the scene does not change it.
3. Start screen recording just before pressing run. Captions on screen name each chapter, so narration can be short.

The demo moves the course around a standing user, so the camera never moves. Hand and phone inputs are simulated inside the scenario and the captions say so.

| Chapter (caption) | What the viewer sees |
|---|---|
| Intro | Demo notice, status card, pulse light legend |
| 1. Practice | Practice button, one obstacle pattern, the right number of simulated phone taps, "Correct", long press leaves |
| 2. Check road, start | "On course", one weak pulse every 3 s |
| 3. Drift off course | "Haptic: route right (3x)", then "route left (2x)", then back |
| 4. Alert mode | Both, Haptic only, Sound only on the status card |
| 5. Arm scan | Simulated hand: "Scan: obstacle", "Scan: route direction", then the hand leaves the view: "Scan: arm out of view" and one Error pulse |
| 6. Phone | Tap stops and starts, long press changes mode (simulated call) |
| 7. Obstacles | Pulse count is direction, strength is distance. Dead ahead becomes strong |
| 8. Arrival | Green pulse light, "Arrived" |
| Limits, license | Vibration needs a paired phone, recognition is simulated, MIT |

## Pulse light

Because the preview cannot vibrate, a small light beside the status card flashes for every pulse that would be sent: light blue weak, yellow medium, orange strong, green arrived. A legend line under the status card says so. Mention in the narration that this is a visual echo for the video.

## Let viewers hear the real code (optional, about 10 s)

The light is still something to look at. To show the signal the way a user gets it, film a phone lying on a table running the pulse trainer (`docs/pulse-trainer/index.html`, Android with Chrome). The motor buzz is audible, so the viewer hears one, two and three pulses and the faster repeat of a near obstacle. Play "Obstacle on the left, mid" and then "Obstacle on the right, near". Keep the room quiet and the phone on a hard surface.

Say what it is: "This is the same pulse timing on a phone, the device that vibrates in Walk Guide. It is not the Spectacles app, so the strength presets are not reproduced." The demo alone is about 2:51, so adding this segment leaves almost no room: trim the limits and license captions, or record the demo segment without the intro, to stay under 3:00.

## Narration points

- "Walk Guide is a demo of non-visual navigation cues for people with low vision. It is not a real walking aid."
- "Direction is the number of pulses: one ahead, two left, three right. Distance is strength and speed. Quiet means fine."
- "Before walking, practice mode plays the real patterns and you answer with the same number of taps you felt. That is how the code is learned."
- "Pointing an arm works like a cane sweep. If the arm leaves the camera view, one error pulse says the scan stopped."
- "The light next to the card is only for this video. A real user feels the pulses and never needs to see it."
- "The glasses decide which pulse to send: left and right follow your head, and the arm scan reads head and hand together. The phone in your pocket only vibrates."
- "Vibration goes through a paired phone and is not proven in the preview. Next step is real hardware."

## Do not claim

- Real vibration was felt on Spectacles. It was not. Feeling the timing on a phone with the pulse trainer is fine to show, if you say it is a phone.
- Real obstacle or road recognition. Both are virtual stand-ins.
- That spatial sound direction was heard. Settings are verified, listening is not.
- That the Lens helps blind users walk safely.
- That the captions are part of the Lens. They come from the demo scenario only.

## Before upload

- Under 3:00, public on YouTube, English narration or captions, no third-party trademarks, no copyrighted music.
