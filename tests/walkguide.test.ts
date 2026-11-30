import assert from "node:assert/strict"
import {test} from "node:test"
import {pulseCount, sideOf} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideHaptics"
import {MODE_ORDER, audioActive, hapticActive, nextMode, soundFirst} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideMode"
import {
  gazedDistance,
  isEmergency,
  nearestWithin,
  planGuidanceHaptic,
  readObstacle,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePlan"
import {computeRoute} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideRoute"
import {classifyScan, scanBand} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideScanCore"
import {
  LONG_PRESS_MIN_MS,
  TAP_MAX_MS,
  TouchClassifier,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideTouch"

// The Lens looks down -z, so "forward" is (0, -1). Left of forward is -x.
const FWD = {x: 0, z: -1}

test("pulse counts encode direction: ahead 1, left 2, right 3", () => {
  assert.equal(pulseCount("ahead"), 1)
  assert.equal(pulseCount("left"), 2)
  assert.equal(pulseCount("right"), 3)
})

test("sideOf classifies ahead, left and right", () => {
  assert.equal(sideOf(FWD.x, FWD.z, 0, -100), "ahead")
  assert.equal(sideOf(FWD.x, FWD.z, -100, 0), "left")
  assert.equal(sideOf(FWD.x, FWD.z, 100, 0), "right")
  assert.equal(sideOf(FWD.x, FWD.z, 0, 0), "ahead")
})

test("alert modes cycle and gate haptic and audio", () => {
  assert.deepEqual(MODE_ORDER, ["both", "haptic", "sound"])
  assert.equal(nextMode("both"), "haptic")
  assert.equal(nextMode("haptic"), "sound")
  assert.equal(nextMode("sound"), "both")
  assert.equal(hapticActive("sound"), false)
  assert.equal(audioActive("haptic"), false)
  assert.equal(hapticActive("both") && audioActive("both"), true)
})

test("sound comes first without a phone link in Both mode", () => {
  assert.equal(soundFirst("both", false), true)
  assert.equal(soundFirst("both", true), false)
  assert.equal(soundFirst("haptic", false), false)
  assert.equal(soundFirst("sound", true), true)
})

test("computeRoute reports progress, deviation and arrival distance", () => {
  const onRoute = computeRoute(0, -250, 0, 0, 0, -500, 150)
  assert.ok(Math.abs(onRoute.progress - 0.5) < 1e-9)
  assert.ok(onRoute.deviation < 1e-9)
  assert.ok(Math.abs(onRoute.toTarget - 250) < 1e-9)

  const off = computeRoute(120, -250, 0, 0, 0, -500, 150)
  assert.ok(Math.abs(off.deviation - 120) < 1e-9)
  assert.ok(off.headingX < 0, "heading should point back toward the route")
})

test("computeRoute clamps progress and handles a degenerate route", () => {
  assert.equal(computeRoute(0, 300, 0, 0, 0, -500, 150).progress, 0)
  assert.equal(computeRoute(0, -900, 0, 0, 0, -500, 150).progress, 1)
  const flat = computeRoute(10, 10, 5, 5, 5, 5, 150)
  assert.equal(flat.progress, 0)
  assert.equal(flat.headingZ, -1)
})

test("obstacle readings: nearest within range and emergency threshold", () => {
  const near = readObstacle(0, 0, -40)
  const far = readObstacle(1, 0, -200)
  assert.equal(nearestWithin([far, near], 150)?.index, 0)
  assert.equal(nearestWithin([far], 150), null)
  assert.equal(isEmergency(near), true)
  assert.equal(isEmergency(far), false)
  assert.equal(isEmergency(null), false)
})

test("gazedDistance only counts obstacles inside the gaze cone", () => {
  const ahead = readObstacle(0, 0, -120)
  const side = readObstacle(1, -120, 0)
  assert.equal(gazedDistance([side], FWD.x, FWD.z), null)
  assert.equal(gazedDistance([side, ahead], FWD.x, FWD.z), 120)
  assert.equal(gazedDistance([ahead], 0, 0), null)
})

test("haptic plan: priority is obstacle > off course > on course", () => {
  const obstacle = readObstacle(0, 60, 0)
  const withObstacle = planGuidanceHaptic(FWD.x, FWD.z, obstacle, false, 200, -100, 0)
  assert.equal(withObstacle.label, "Haptic: obstacle right (3x, medium)")
  assert.equal(withObstacle.kind, "medium")

  const strong = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, 0, -30), true, 0, 0, -1)
  assert.equal(strong.label, "Haptic: obstacle ahead (1x, strong)")
  assert.equal(strong.kind, "high")

  const weak = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, -140, 0), true, 0, 0, -1)
  assert.equal(weak.label, "Haptic: obstacle left (2x, weak)")
  assert.equal(weak.kind, "low")

  const off = planGuidanceHaptic(FWD.x, FWD.z, null, false, 100, -50, 0)
  assert.equal(off.label, "Haptic: route left (2x)")

  const on = planGuidanceHaptic(FWD.x, FWD.z, null, true, 0, 0, -1)
  assert.equal(on.label, "Haptic: on course (1x, weak)")
  assert.equal(on.count, 1)
})

test("far deviation pulses faster than near deviation", () => {
  const near = planGuidanceHaptic(FWD.x, FWD.z, null, false, 100, 50, 0)
  const far = planGuidanceHaptic(FWD.x, FWD.z, null, false, 300, 50, 0)
  assert.ok(far.interval < near.interval)
})

test("scanBand maps distance to strength", () => {
  assert.equal(scanBand(80).label, "strong")
  assert.equal(scanBand(150).label, "medium")
  assert.equal(scanBand(250).label, "weak")
})

test("classifyScan: obstacle in cone, route direction, or none", () => {
  const obstacles = [{x: 0, z: -150}]
  const hit = classifyScan(0, -1, 0, 0, obstacles, 0, -1)
  assert.deepEqual(hit, {kind: "obstacle", index: 0, distance: 150})

  const route = classifyScan(0, -1, 0, 0, [{x: 150, z: 0}], 0, -1)
  assert.deepEqual(route, {kind: "route"})

  const none = classifyScan(1, 0, 0, 0, [], 0, -1)
  assert.deepEqual(none, {kind: "none"})
})

test("classifyScan ignores obstacles outside the 15 degree cone", () => {
  const angle = (20 * Math.PI) / 180
  const obstacle = [{x: Math.sin(angle) * 150, z: -Math.cos(angle) * 150}]
  assert.deepEqual(classifyScan(0, -1, 0, 0, obstacle, 0, -1), {kind: "route"})
})

test("TouchClassifier: tap, long press, drag and cancel", () => {
  const c = new TouchClassifier()
  assert.equal(c.feed("began", 1, 0.5, 0.5, 0), "none")
  assert.equal(c.feed("ended", 1, 0.5, 0.5, TAP_MAX_MS - 50), "tap")

  assert.equal(c.feed("began", 2, 0.5, 0.5, 1000), "none")
  assert.equal(c.feed("ended", 2, 0.5, 0.5, 1000 + LONG_PRESS_MIN_MS + 10), "longPress")

  assert.equal(c.feed("began", 3, 0.2, 0.2, 5000), "none")
  assert.equal(c.feed("moved", 3, 0.8, 0.8, 5100), "none")
  assert.equal(c.feed("ended", 3, 0.8, 0.8, 5200), "none")

  assert.equal(c.feed("began", 4, 0.5, 0.5, 9000), "none")
  assert.equal(c.feed("canceled", 4, 0.5, 0.5, 9100), "none")

  assert.equal(c.feed("began", 5, 0.5, 0.5, 12000), "none")
  assert.equal(c.feed("ended", 5, 0.5, 0.5, 12000 + 500), "none")
})

test("TouchClassifier ignores a second finger", () => {
  const c = new TouchClassifier()
  c.feed("began", 1, 0.5, 0.5, 0)
  assert.equal(c.feed("began", 2, 0.5, 0.5, 10), "none")
  assert.equal(c.feed("ended", 2, 0.5, 0.5, 100), "none")
  assert.equal(c.feed("ended", 1, 0.5, 0.5, 100), "tap")
})
