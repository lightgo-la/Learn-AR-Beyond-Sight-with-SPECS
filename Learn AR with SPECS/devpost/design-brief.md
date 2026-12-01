---
status: approved
---

# Design brief: Walk Guide

## The one spatial moment
A person is walking alone. The Lens works out roughly which road they are on and tells them whether they are following the route they want. Direction and distance are carried by vibration patterns to reduce auditory load, and sound is only a secondary channel. On course, a soft pulse fires once in a while. Off course, the number of pulses tells them which way to turn back. When an obstacle or hazard gets close, the pulse count gives its direction, and the strength and repeat rate give its distance. If the obstacle is where the user is looking, the status card also shows its distance.

## Why it belongs on glasses
- Uses: spatial sound is placed in the real direction (draws in the world). The user can walk with hands and eyes free (leaves your body free). The direction the user looks is itself an input (shares your view). (default)
- Why it's better than the phone or laptop version: a phone needs the screen, which ties up eyes and hands while walking. The glasses use the gaze direction as input and carry direction and distance by vibration, so the user does not have to keep attending to a screen or to sound. (default)
- Vibration comes from a paired phone (Mobile Controller), not from the glasses. The glasses have no vibration motor, so the Lens asks the phone through `MotionController.invokeHaptic`. We assume the phone is in a pocket or in hand. (default)

## Product or overlay
- Type: overlay. It responds to the real road and the real obstacles in front of the user.
- What the real version would sense: the current position and the road being walked, the destination direction, obstacles and hazards seen by the camera, and the direction the user is looking. (default)
- Stand-in for the preview:
  - Real road: pressing "Check road" shows a fixed road name (a hard-coded value). A virtual route (a line on the floor) is used. (default)
  - Obstacles and hazards: virtual objects (boxes) are placed along the route. Instead of recognizing real obstacles with the camera, an obstacle counts as "recognized" by its distance to the virtual object. (default)
  - Gaze sharing: the preview view (right-drag, or move while holding Shift) is treated as the user's gaze. (default)
  - Vibration: the preview has no phone controller, so no real vibration is sent. Instead the status card shows a "Haptic: ..." line with the pattern the Lens would send. That line is the preview stand-in. On a device the vibration is really sent. (default)
  - Everything after recognition (vibration patterns, sound, distance display, direction cues) is real behavior.

## Where things live
- Where the user is looking during the main task: the road at their feet and straight ahead. (default)
- Status card: about 100 cm in front of the user, slightly below eye level. While guiding it shows, line by line: "On course" or "Off course: return to the route", the road name (after "Check road"), the obstacle in the gaze direction, the haptic and scan lines (preview stand-in), and the alert mode (after it has been changed). We checked that it does not overlap even at 4 lines. (default)
- Demo notice: "Demo only. Do not use for real walking guidance." is always shown above the status card.
- Buttons: "Start/Stop" and "Check road" at the top left and right, "Alert mode" below them in the center. About 60 cm in front of the user, reachable with the arm low. (default)
- Sound direction: the sounds that remain (off course, obstacle, arrival) are spatialized so they come from the direction to turn back, from the obstacle, and from the destination. (default)

## Hands and input
- Pinch: one big "Start/Stop" button. (default)
- Pinch: one big "Check road" button (preview stand-in). (default)
- Pinch: one big "Alert mode" button. Each press cycles Both, Haptic only, Sound only, then Both again, and the status card shows "Alerts: ...". The default is Both. (default)
- Phone touch (an input that does not depend on sight, default): a short tap anywhere on the phone screen starts or stops guidance, and a press of 0.8 s or more changes the alert mode. Stopping is confirmed by one soft pulse. A mode change is confirmed by as many pulses as the mode number (Both 1, Haptic only 2, Sound only 3). The user never has to find a button in mid-air.
- Arm pointing scan (default): when the arm is extended 30 cm or more in front, the horizontal direction from the head to the index fingertip is read as "the direction the arm points". The user checks directions by moving the arm left and right like a cane sweep.
  - If an obstacle within 300 cm lies inside +/-15 degrees of the pointed direction, the Lens vibrates by distance: within 100 cm strong (0.25 s interval), within 200 cm medium (0.4 s), within 300 cm weak (0.6 s).
  - If there is no obstacle and the pointed direction matches the route direction (the point 150 cm ahead along the route from the current position) within +/-15 degrees, it sends one success-pattern pulse every second. This means "walking this way is right".
  - Every other direction is silent (this lowers auditory and tactile load). The urgent warning for an obstacle within 50 cm takes priority over the scan.
  - Arm out of view (added after the build): hand tracking only sees the hand inside the glasses camera view. If a scan that was held for at least 0.3 s loses the hand for 0.25 s, the Lens sends one Error pulse and the status card shows "Scan: arm out of view" for 1.5 s, so silence is not mistaken for "nothing there". In Sound only mode the scan sounds simply stop.
  - Confirmation cues (phone tap, long press, arm out of view) finish before guidance pulses resume. Only an urgent obstacle within 50 cm may cut them off.
  - In Sound only mode the same information is given by sound (the obstacle sound, and the on-course tone when the arm points along the route).
  - The status card shows "Scan: obstacle about N m (strong/medium/weak)", "Scan: route direction (confirm pulse)" or "Scan: clear" (preview stand-in).
  - Haptic only turns all sound off. Sound only turns all vibration off and brings back the on-course tone every 3 seconds (so a user without a phone can still confirm the route).
- Gaze sharing works just by looking, with no hand input. (default)
- Targets are big and highlight when aimed at.
- Voice: none.

## When things show
- Status card: while guiding it shows the current state. When guidance stops, the state lines disappear and only the road and alert-mode lines remain. "Arrived" stays until the next action.
- Vibration patterns (primary channel, all default):
  - Direction is told by pulse count: ahead 1, left 2, right 3. "Ahead" means within +/-30 degrees of the walking direction.
  - Priority is obstacle > off course > on course. When the priority changes, the pattern in progress is cut off and the new pattern starts right away.
  - Obstacle (within 150 cm): distance sets strength and repeat interval. Within 50 cm strong (VibrationHigh, 0.7 s interval), within 100 cm medium (VibrationMedium, 1.0 s), within 150 cm weak (VibrationLow, 1.5 s). Direction follows the count rule above.
  - Off course: the side where the route lies is told with the count rule above, using a soft Tick pulse. The interval is 1.2 s when more than 150 cm off, otherwise 2.0 s.
  - On course: one Select pulse every 3 seconds.
  - Arrival: one Success pattern.
  - Obstacles outside the gaze are also announced by vibration.
  - Automatic fallback without a phone link: if the alert mode is "Both" but the phone controller cannot be used, the Lens switches to sound-first behavior. It plays the on-course tone every 3 seconds, widens the obstacle warning sound to 150 cm, and gives the arm-scan result by sound as well. The status card shows "No haptic link: using sound". The same rule applies if the phone drops out mid-session. Before this rule, a user without a phone received no on-course signal at all.
- Sound (secondary channel, kept to a minimum to reduce auditory load):
  - The on-course sound is removed. Quiet means on course.
  - Off-course sound: while off the route, it plays every 1.2 s from the direction to turn back. (slowed from 0.35 s)
  - Obstacle warning sound: it plays only when within 100 cm, from the obstacle's direction. (reduced from 150 cm to 100 cm)
  - Arrival sound: one short rising tone on arrival, and then guidance stops.
- When the user looks at an obstacle, one line "Obstacle ahead: about N m" appears on the status card. (default)
- If something needs attention out of view: vibration (obstacles outside the gaze are signaled by the pulse count for direction). (default)

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Clicking (pinching) "Start/Stop" shows the status card with "Haptic: on course (1x, weak)". No on-course sound plays.
2. Walking off the virtual route with WASD plays the off-course sound from the direction to turn back, and the status card shows "Haptic: route right (3x)" or "Haptic: route left (2x)".
3. Returning to the virtual route stops the off-course sound and goes back to "Haptic: on course".
4. With a virtual obstacle 40 cm ahead the card shows "Haptic: obstacle ahead (1x, strong)", at 80 cm to the left "Haptic: obstacle left (2x, medium)", and at 130 cm to the right "Haptic: obstacle right (3x, weak)". The obstacle warning sound plays only within 100 cm.
5. Turning the preview view toward an obstacle shows "Obstacle ahead: about N m" on the status card, and turning away removes it.
6. Arriving at the destination plays the arrival sound once and stops guidance.
7. Pressing "Check road" shows the current road name (virtual) on the status card.
8. Pressing "Start/Stop" while guiding stops the status lines, all sounds and any queued vibration.
9. (Device only) With a phone connected, the patterns above are really sent as vibration. This cannot be checked in the preview.
10. "Alert mode" changes the mode and the card shows "Alerts: Haptic only / Sound only / Both". In Haptic only no sound plays. In Sound only there is no "Haptic:" line, and the on-course tone and obstacle warning sound play.
11. With the hand extended straight ahead and a virtual obstacle 150 cm ahead, the card shows "Scan: obstacle about 1.5 m (medium)". With the obstacle 20 degrees to the side, a straight hand gives "Scan: route direction", and moving the hand toward it changes this to "Scan: obstacle". Lowering the hand removes the scan line.
12. (Device only) Phone tap, long press and arm-scan vibration really work.
13. With no phone vibration link (including in the preview), in alert mode "Both" the on-course tone plays by sound and the card shows "No haptic link: using sound". Switching to "Haptic only" removes that line.
14. With the arm scan active, hiding the hand shows "Scan: arm out of view" and sends exactly one Error pulse. The line goes away after about 1.5 s.

## Out of scope
- Recognizing real obstacles from camera video (cannot be checked in the preview; stood in by virtual objects)
- A real location-based route and real road recognition (not possible in the preview; shown by stand-ins only)
- Indoor guidance
- Voice commands
- Recognizing, identifying, recording or following people, including faces (default)
- Saving several destinations, remembering earlier routes
- Telling obstacle and hazard types apart (default: the same warning is used)
- Vibration on the glasses themselves, continuous control of vibration strength, a phone-only mode without glasses (default)

## Risks and open questions
- Safety: this Lens is a demo, not a safety tool for real walking. The notice that it must not be used on a real road is shown in the Lens and in this document. (default)
- Chosen by the learner: obstacle recognition and camera gaze sharing are in this version. In the preview they are stood in by virtual objects and the preview view.
- Feel unproven: how accurately real camera recognition would find obstacles, whether sound can be heard in outdoor noise, and whether the spatial sound direction feels right can only be checked on a real device.
- Scope risk: features grew all at once. Finish the flow first (start, on course, off course, arrival) and add obstacles after that.
- Sound values (interval, pitch, timbre) and distance values (150 cm, status card position) are defaults and can be tuned.
- Vibration (design change, requested by the learner): direction and distance are now carried by vibration to reduce auditory load. The limits are:
  - No vibration is sent in the preview. In the preview log the controller object is created but `controller available = false`. So done criterion 9 cannot be checked in the preview, and the tests only check "which pattern the Lens decided to send" (the haptic line on the status card).
  - Vibration comes from the paired phone. The glasses themselves do not vibrate, and without a phone the vibration guidance does not work.
  - The vibration API only lets us pick a preset (Tick, Select, Success, Error, VibrationLow/Medium/High) and a duration. Strength cannot vary continuously, so distance is approximated by three strength levels and the repeat interval.
  - Whether the count rule (1, 2 or 3 pulses) can be told apart while walking, and whether a 0.18 s pulse gap feels separate on a phone, can only be learned by feeling it. Feel unproven.
  - The problem that quieter sound leaves a user without a phone with no on-course signal is solved by the "Alert mode" button, and in Sound only mode the on-course tone comes back. A phone long press now changes the mode too (added after the build), so it no longer needs the button. Changing it by voice is out of scope for this version.
  - Arm scan limit: hand tracking on the glasses only works inside the glasses' camera view, so the hand is lost when the arm swings far outside it. A cane-like wide sweep may exceed the field of view. A phone orientation sensor would not have this limit, but we could not confirm which axis of the phone points forward, so it was not added.
  - Arm scan verification range: the simulated hand in the preview only moves about 12 degrees sideways. The angle test is therefore covered by pure-function unit tests, and hand input was only verified for a change between "straight ahead" and "slightly to the side" in simulation. Real wide arm sweeps and tracking loss were not verified.
  - Phone touch input does not work in the preview because there is no controller. Only the tap and long-press classification (unit tests) and the handler flow after it were verified. Receiving real touch events can only be checked on a device.
  - Whether the direction code should use counts (1, 2, 3 pulses) or lengths will be decided after it has been felt for real. For now it uses counts.
  - Pulse trainer (added after the build): `docs/pulse-trainer/index.html` plays the same timing on an Android phone, generated from the Lens scripts, and quizzes direction and distance at the Lens gap (180 ms) or at 250 and 350 ms. It cannot reproduce the strength presets, so it informs the count and gap questions only.
  - Practice mode (added after the build): a Practice button starts six obstacle patterns taken from the same planning code as guidance. The user answers the direction with the number of phone taps they felt (1 ahead, 2 left, 3 right) and feels a Success or Error pulse. A phone long press leaves practice. The tap answers can only be simulated in the preview.
  - Signal animation (added after the build): the two pedestrian signal heads in the scenery cycle through stop, walk with a countdown bar display, and a blinking walk figure. It is set dressing; the Lens does not read the signal.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
