import assert from "node:assert/strict"
import {test} from "node:test"
import {HAPTIC_SPACING} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideConfig"
import {FEEDBACK_NAME, HapticKind, HapticPlayer, HapticSink} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideHaptics"
import {HapticPlan, planGuidanceHaptic, readObstacle} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePlan"
import {
  SCAN_LOST_GRACE_S,
  SCAN_LOST_SHOW_S,
  SCAN_MIN_HELD_S,
  ScanTracker,
  classifyScan,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideScanCore"

// These tests check the exact requests that would reach the paired phone (preset, duration, time),
// one level below the "Haptic: ..." line on the status card. They do not prove how a pulse feels.

interface Sent {
  at: number
  kind: HapticKind
  duration: number
}

class RecordingSink implements HapticSink {
  sent: Sent[] = []
  available: boolean = true
  now: number = 0

  isAvailable(): boolean {
    return this.available
  }

  send(kind: HapticKind, duration: number): void {
    this.sent.push({at: Math.round(this.now * 1000) / 1000, kind: kind, duration: duration})
  }
}

const FRAME = 1 / 120
const FWD = {x: 0, z: -1}

function rig(): {player: HapticPlayer; sink: RecordingSink; run: (from: number, to: number, each: (now: number) => void) => void} {
  const sink = new RecordingSink()
  const player = new HapticPlayer(sink)
  const run = (from: number, to: number, each: (now: number) => void): void => {
    const first = Math.round(from / FRAME)
    const last = Math.round(to / FRAME)
    for (let frame = first; frame < last; frame++) {
      const now = frame * FRAME
      sink.now = now
      player.update(now)
      each(now)
    }
  }
  return {player, sink, run}
}

function repeatPlan(player: HapticPlayer, plan: HapticPlan, now: number, urgent: boolean = false): void {
  player.repeat(plan.key, plan.kind, plan.count, plan.duration, HAPTIC_SPACING, plan.interval, now, urgent)
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= FRAME + 1e-9
}

test("each kind is sent as the preset the design brief names", () => {
  assert.deepEqual(FEEDBACK_NAME, {
    tick: "Tick",
    select: "Select",
    success: "Success",
    error: "Error",
    low: "VibrationLow",
    medium: "VibrationMedium",
    high: "VibrationHigh",
  })
})

test("obstacle on the left at 80 cm sends 2 VibrationMedium pulses 0.18 s apart, every 1.0 s", () => {
  const {player, sink, run} = rig()
  const plan = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, -80, 0), true, 0, 0, -1)
  run(0, 2.25, (now) => repeatPlan(player, plan, now))

  assert.deepEqual(
    sink.sent.map((s) => s.kind),
    ["medium", "medium", "medium", "medium", "medium", "medium"],
  )
  const starts = sink.sent.map((s) => s.at)
  for (const [i, expected] of [0, 0.18, 1.0, 1.18, 2.0, 2.18].entries()) {
    assert.ok(near(starts[i], expected), "pulse " + i + " at " + starts[i] + ", expected " + expected)
  }
  assert.ok(sink.sent.every((s) => s.duration === 0.12))
})

test("a higher priority cuts off the pattern in progress at once", () => {
  const {player, sink, run} = rig()
  const weakRight = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, 130, 0), true, 0, 0, -1)
  const strongAhead = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, 0, -40), true, 0, 0, -1)
  assert.equal(weakRight.count, 3)

  // The 3-pulse pattern starts at 0; the close obstacle appears at 0.25 s, after 2 of the 3 pulses.
  run(0, 0.25, (now) => repeatPlan(player, weakRight, now))
  run(0.25, 0.5, (now) => repeatPlan(player, strongAhead, now, true))

  assert.deepEqual(
    sink.sent.map((s) => s.kind),
    ["low", "low", "high"],
  )
  assert.ok(near(sink.sent[2].at, 0.25))
})

test("without a phone link nothing is sent, but every pulse still reaches the visual echo", () => {
  const {player, sink, run} = rig()
  sink.available = false
  const echoed: HapticKind[] = []
  player.setPulseListener((kind) => echoed.push(kind))
  const on = planGuidanceHaptic(FWD.x, FWD.z, null, true, 0, 0, -1)
  run(0, 6.05, (now) => repeatPlan(player, on, now))

  assert.equal(sink.sent.length, 0)
  assert.deepEqual(echoed, ["select", "select", "select"])
  assert.equal(player.isReachable(), false)
})

test("a confirmation cue is not cut off by guidance, but an urgent obstacle still wins", () => {
  // Regression: a long press while guiding confirms "Haptic only" with 2 pulses. Guidance used to
  // clear the queue on the next frame, so only 1 pulse went out and it read as "Both".
  const {player, sink, run} = rig()
  const on = planGuidanceHaptic(FWD.x, FWD.z, null, true, 0, 0, -1)
  run(0, 0.5, (now) => repeatPlan(player, on, now))
  sink.sent = []

  player.cue("select", 2, 0.5, 0.1, HAPTIC_SPACING)
  run(0.5, 1.2, (now) => repeatPlan(player, on, now))
  assert.deepEqual(
    sink.sent.slice(0, 2).map((s) => s.kind),
    ["select", "select"],
  )
  assert.ok(near(sink.sent[1].at, 0.68))

  sink.sent = []
  const strongAhead = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, 0, -40), true, 0, 0, -1)
  player.cue("select", 3, 2.0, 0.1, HAPTIC_SPACING)
  run(2.0, 2.3, (now) => repeatPlan(player, strongAhead, now, true))
  // The first confirmation pulse is already out on that frame; the other two are dropped for the warning.
  assert.deepEqual(
    sink.sent.map((s) => s.kind),
    ["select", "high"],
  )
  assert.ok(near(sink.sent[1].at, 2.0))
})

test("every guidance pattern stays countable: the pause between repeats is at least twice the gap inside a group", () => {
  const cases: HapticPlan[] = []
  for (const [dx, dz] of [
    [0, -1],
    [-1, 0],
    [1, 0],
  ]) {
    for (const distance of [40, 80, 130]) {
      cases.push(planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, dx * distance, dz * distance), true, 0, 0, -1))
    }
    for (const deviation of [100, 300]) {
      cases.push(planGuidanceHaptic(FWD.x, FWD.z, null, false, deviation, dx, dz))
    }
  }
  cases.push(planGuidanceHaptic(FWD.x, FWD.z, null, true, 0, 0, -1))

  for (const plan of cases) {
    const {player, sink, run} = rig()
    run(0, plan.interval * 2 + 0.01, (now) => repeatPlan(player, plan, now))
    assert.equal(sink.sent.length, plan.count * 2, plan.key)
    const group = sink.sent.slice(0, plan.count)
    const next = sink.sent[plan.count]
    const groupEnd = group[group.length - 1].at + plan.duration
    const pause = next.at - groupEnd
    const gap = plan.count > 1 ? group[1].at - (group[0].at + plan.duration) : 0
    assert.ok(gap >= 0, plan.key + ": pulses overlap")
    assert.ok(pause >= 2 * gap, plan.key + ": pause " + pause.toFixed(3) + " s vs gap " + gap.toFixed(3) + " s")
  }
})

test("ScanTracker reports a lost hand once, after the grace time, only for a scan that was held", () => {
  const tracker = new ScanTracker()
  let lost = 0
  let t = 0
  const step = (seen: boolean, seconds: number): void => {
    const end = t + seconds
    for (; t < end - 1e-9; t += FRAME) {
      if (tracker.update(seen, t)) {
        lost++
      }
    }
  }

  step(true, SCAN_MIN_HELD_S + 0.2)
  step(false, SCAN_LOST_GRACE_S / 2)
  step(true, 0.2)
  assert.equal(lost, 0, "a short tracking flicker is not a lost hand")

  step(false, SCAN_LOST_GRACE_S + 0.05)
  assert.equal(lost, 1)
  assert.ok(tracker.showingLost(t))
  step(false, SCAN_LOST_SHOW_S)
  assert.equal(lost, 1, "reported once")
  assert.equal(tracker.showingLost(t), false)

  step(true, SCAN_MIN_HELD_S / 3)
  step(false, SCAN_LOST_GRACE_S + 0.05)
  assert.equal(lost, 1, "a hand that only brushed into view is not a scan")

  step(true, 1)
  tracker.reset()
  step(false, 1)
  assert.equal(lost, 1, "reset forgets the scan")
})

test("classifyScan over a full sweep: the obstacle is found exactly inside +/-15 degrees", () => {
  const obstacleDeg = 40
  const rad = (deg: number): number => (deg * Math.PI) / 180
  const obstacle = [{x: Math.sin(rad(obstacleDeg)) * 200, z: -Math.cos(rad(obstacleDeg)) * 200}]
  for (let heading = -90; heading <= 90; heading++) {
    // Exactly 15 degrees is the cone edge, where rounding may go either way; it is not checked.
    const off = Math.abs(heading - obstacleDeg)
    if (off === 15 || Math.abs(heading) === 15) {
      continue
    }
    const result = classifyScan(Math.sin(rad(heading)), -Math.cos(rad(heading)), 0, 0, obstacle, 0, -1)
    assert.equal(result.kind === "obstacle", off < 15, "heading " + heading)
    if (off > 15) {
      assert.equal(result.kind, Math.abs(heading) < 15 ? "route" : "none", "heading " + heading)
    }
  }
})
