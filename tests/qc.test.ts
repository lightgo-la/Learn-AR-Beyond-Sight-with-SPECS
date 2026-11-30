// Property-based QC: random cases checked against reference models written from the design brief,
// not from the code. QC_RUNS cases per property (default 1000 for CI; run with QC_RUNS=10000 for a full QC pass).
// QC_SEED makes a run reproducible; every failure message names the seed and the case number.
import assert from "node:assert/strict"
import {test} from "node:test"
import {buildPatterns} from "../scripts/patterns"
import {
  HAPTIC_OBSTACLE_DURATION,
  HAPTIC_ROUTE_DURATION,
  HAPTIC_SPACING,
  OBSTACLE_WARN_CM,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideConfig"
import {HapticKind, HapticPlayer, HapticSink, pulseCount, sideOf} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideHaptics"
import {MODE_ORDER, NoticeMode, audioActive, hapticActive, nextMode, soundFirst} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideMode"
import {
  gazedDistance,
  nearestWithin,
  obstacleSoundRangeCm,
  planGuidanceHaptic,
  readObstacle,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePlan"
import {computeRoute} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideRoute"
import {
  SCAN_LOST_GRACE_S,
  SCAN_LOST_SHOW_S,
  SCAN_MIN_HELD_S,
  ScanTracker,
  classifyScan,
  scanBand,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideScanCore"
import {LONG_PRESS_MIN_MS, TAP_MAX_MS, TOUCH_MOVE_MAX, TouchClassifier, TouchPhaseName} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideTouch"

const RUNS = Number(process.env.QC_RUNS ?? 1000)
const SEED = Number(process.env.QC_SEED ?? 20261201)
const DEG = Math.PI / 180

// mulberry32
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Gen {
  r: () => number
  num(lo: number, hi: number): number
  int(lo: number, hi: number): number
  pick<T>(items: T[]): T
  unit(): {x: number; z: number}
}

function gen(seed: number): Gen {
  const r = rng(seed)
  return {
    r,
    num: (lo, hi) => lo + (hi - lo) * r(),
    int: (lo, hi) => lo + Math.floor((hi - lo + 1) * r()),
    pick: (items) => items[Math.floor(items.length * r())],
    unit: () => {
      const a = r() * 2 * Math.PI
      return {x: Math.sin(a), z: -Math.cos(a)}
    },
  }
}

// Runs `body` RUNS times with its own generator; returns how many cases were skipped as boundary cases.
function property(name: string, offset: number, body: (g: Gen, i: number) => "skip" | void): void {
  test("QC " + name + " (" + RUNS + " random cases)", (t) => {
    const g = gen(SEED + offset)
    let skipped = 0
    for (let i = 0; i < RUNS; i++) {
      try {
        if (body(g, i) === "skip") {
          skipped++
        }
      } catch (error) {
        throw new Error("seed " + SEED + " case " + i + ": " + (error as Error).message)
      }
    }
    assert.ok(skipped < RUNS * 0.01, "too many boundary skips: " + skipped)
    t.diagnostic(name + ": " + (RUNS - skipped) + " checked, " + skipped + " boundary cases skipped")
  })
}

// --- Reference models, written from the design brief -----------------------------------------

// Signed angle of `rel` relative to `forward`, positive to the user's left.
// The Lens looks down -z with +x to the right, so "left of forward" is forward rotated to (fz, -fx).
function signedAngle(fx: number, fz: number, rx: number, rz: number): number {
  const along = rx * fx + rz * fz
  const left = rx * fz + rz * -fx
  return Math.atan2(left, along)
}

function refSide(fx: number, fz: number, rx: number, rz: number): "ahead" | "left" | "right" {
  const a = signedAngle(fx, fz, rx, rz)
  if (Math.abs(a) <= 30 * DEG) {
    return "ahead"
  }
  return a > 0 ? "left" : "right"
}

function nearBoundary(value: number, edges: number[], margin: number): boolean {
  return edges.some((e) => Math.abs(value - e) < margin)
}

const COUNT = {ahead: 1, left: 2, right: 3}

// --- Direction code -----------------------------------------------------------------------------

property("sideOf matches the brief: ahead within 30 degrees, then left or right", 1, (g) => {
  const f = g.unit()
  const d = g.num(1, 800)
  const rel = g.unit()
  const rx = rel.x * d
  const rz = rel.z * d
  const a = Math.abs(signedAngle(f.x, f.z, rx, rz)) / DEG
  if (nearBoundary(a, [30, 180], 1e-6)) {
    return "skip"
  }
  assert.equal(sideOf(f.x, f.z, rx, rz), refSide(f.x, f.z, rx, rz))
  assert.equal(pulseCount(sideOf(f.x, f.z, rx, rz)), COUNT[refSide(f.x, f.z, rx, rz)])
})

property("sideOf is rotation invariant and mirror symmetric", 2, (g) => {
  const f = g.unit()
  const rel = g.unit()
  const d = g.num(1, 800)
  const a = Math.abs(signedAngle(f.x, f.z, rel.x, rel.z)) / DEG
  if (nearBoundary(a, [30, 180], 1e-6)) {
    return "skip"
  }
  const turn = g.num(0, 2 * Math.PI)
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const rot = (x: number, z: number): [number, number] => [x * c - z * s, x * s + z * c]
  const [fx2, fz2] = rot(f.x, f.z)
  const [rx2, rz2] = rot(rel.x * d, rel.z * d)
  assert.equal(sideOf(fx2, fz2, rx2, rz2), sideOf(f.x, f.z, rel.x * d, rel.z * d), "rotation")
  // Mirror across the forward axis swaps left and right.
  const along = rel.x * f.x + rel.z * f.z
  const mx = 2 * along * f.x - rel.x
  const mz = 2 * along * f.z - rel.z
  const swap = {ahead: "ahead", left: "right", right: "left"}
  assert.equal(sideOf(f.x, f.z, mx * d, mz * d), swap[sideOf(f.x, f.z, rel.x * d, rel.z * d)], "mirror")
})

// --- Obstacle readings ---------------------------------------------------------------------------

function randomReadings(g: Gen, user: {x: number; z: number}): ReturnType<typeof readObstacle>[] {
  const n = g.int(0, 5)
  const out = []
  for (let i = 0; i < n; i++) {
    const u = g.unit()
    const d = g.pick([g.num(0, 60), g.num(40, 160), g.num(100, 400)])
    out.push(readObstacle(i, u.x * d, u.z * d))
  }
  void user
  return out
}

property("nearestWithin returns the closest obstacle strictly inside the range", 3, (g) => {
  const readings = randomReadings(g, {x: 0, z: 0})
  const range = g.pick([OBSTACLE_WARN_CM, 100, 300])
  if (readings.some((r) => nearBoundary(r.distance, [range, 0], 1e-6))) {
    return "skip"
  }
  const inside = readings.filter((r) => r.distance > 0 && r.distance < range)
  const got = nearestWithin(readings, range)
  if (inside.length === 0) {
    assert.equal(got, null)
  } else {
    assert.ok(got !== null)
    assert.equal(got!.distance, Math.min(...inside.map((r) => r.distance)))
  }
})

property("gazedDistance reports the nearest obstacle within 3 m and 30 degrees of the gaze", 4, (g) => {
  const f = g.unit()
  const readings = randomReadings(g, {x: 0, z: 0})
  const angles = readings.map((r) => Math.abs(signedAngle(f.x, f.z, r.dx, r.dz)) / DEG)
  if (angles.some((a) => nearBoundary(a, [30], 1e-6)) || readings.some((r) => nearBoundary(r.distance, [300], 1e-6))) {
    return "skip"
  }
  const seen = readings.filter((r, i) => r.distance > 0 && r.distance < 300 && angles[i] <= 30)
  const got = gazedDistance(readings, f.x, f.z)
  assert.equal(got, seen.length ? Math.min(...seen.map((r) => r.distance)) : null)
})

// --- Haptic plan -------------------------------------------------------------------------------

property("planGuidanceHaptic follows the brief: obstacle > off course > on course, count = direction", 5, (g) => {
  const f = g.unit()
  const readings = randomReadings(g, {x: 0, z: 0})
  const nearest = nearestWithin(readings, OBSTACLE_WARN_CM)
  const onCourse = g.r() < 0.4
  const deviation = onCourse ? g.num(0, 80) : g.num(80, 400)
  const route = g.unit()
  const edges = nearest ? [50, 100] : []
  if (nearest && nearBoundary(nearest.distance, edges, 1e-6)) {
    return "skip"
  }
  if (nearBoundary(deviation, [150], 1e-6)) {
    return "skip"
  }
  const toCheck = nearest ? [nearest.dx, nearest.dz] : [route.x, route.z]
  if (nearBoundary(Math.abs(signedAngle(f.x, f.z, toCheck[0], toCheck[1])) / DEG, [30, 180], 1e-6)) {
    return "skip"
  }
  const plan = planGuidanceHaptic(f.x, f.z, nearest, onCourse, deviation, route.x, route.z)

  if (nearest) {
    const side = refSide(f.x, f.z, nearest.dx, nearest.dz)
    const band = nearest.distance <= 50 ? "strong" : nearest.distance <= 100 ? "medium" : "weak"
    const kind = {strong: "high", medium: "medium", weak: "low"}[band]
    const interval = {strong: 0.7, medium: 1.0, weak: 1.5}[band]
    assert.equal(plan.kind, kind)
    assert.equal(plan.count, COUNT[side])
    assert.equal(plan.interval, interval)
    assert.equal(plan.duration, HAPTIC_OBSTACLE_DURATION)
    assert.equal(plan.label, "Haptic: obstacle " + side + " (" + COUNT[side] + "x, " + band + ")")
  } else if (!onCourse) {
    const side = refSide(f.x, f.z, route.x, route.z)
    assert.equal(plan.kind, "tick")
    assert.equal(plan.count, COUNT[side])
    assert.equal(plan.interval, deviation > 150 ? 1.2 : 2.0)
    assert.equal(plan.duration, HAPTIC_ROUTE_DURATION)
  } else {
    assert.deepEqual([plan.kind, plan.count, plan.interval], ["select", 1, 3.0])
    assert.equal(plan.label, "Haptic: on course (1x, weak)")
  }
})

property("every guidance pattern stays countable (pause >= 2x the gap inside a group)", 6, (g) => {
  const f = g.unit()
  const readings = randomReadings(g, {x: 0, z: 0})
  const route = g.unit()
  const plan = planGuidanceHaptic(f.x, f.z, nearestWithin(readings, OBSTACLE_WARN_CM), g.r() < 0.4, g.num(0, 400), route.x, route.z)
  const gap = HAPTIC_SPACING - plan.duration
  const group = (plan.count - 1) * HAPTIC_SPACING + plan.duration
  assert.ok(gap > 0, "pulses overlap")
  assert.ok(plan.interval - group >= 2 * gap, plan.key)
})

// --- Route ---------------------------------------------------------------------------------------

property("computeRoute: projection, deviation and target distance match plain geometry", 7, (g) => {
  const sx = g.num(-500, 500)
  const sz = g.num(-500, 500)
  const len = g.num(20, 1500)
  const dir = g.unit()
  const tx = sx + dir.x * len
  const tz = sz + dir.z * len
  const ux = g.num(-1500, 1500)
  const uz = g.num(-1500, 1500)
  const r = computeRoute(ux, uz, sx, sz, tx, tz, 150)

  // Distance from a point to a segment, by cases.
  const along = (ux - sx) * dir.x + (uz - sz) * dir.z
  let expected: number
  if (along <= 0) {
    expected = Math.hypot(ux - sx, uz - sz)
  } else if (along >= len) {
    expected = Math.hypot(ux - tx, uz - tz)
  } else {
    expected = Math.abs((ux - sx) * dir.z - (uz - sz) * dir.x)
  }
  assert.ok(Math.abs(r.deviation - expected) < 1e-6 * Math.max(1, expected), "deviation " + r.deviation + " vs " + expected)
  assert.ok(r.progress >= 0 && r.progress <= 1)
  assert.ok(Math.abs(r.toTarget - Math.hypot(ux - tx, uz - tz)) < 1e-9)
  assert.ok(Math.abs(Math.hypot(r.headingX, r.headingZ) - 1) < 1e-9, "heading is a unit vector")
})

property("computeRoute: a walker on the line is on course and heads toward the target", 8, (g) => {
  const sx = g.num(-500, 500)
  const sz = g.num(-500, 500)
  const len = g.num(200, 1500)
  const dir = g.unit()
  const at = g.num(0, len - 160)
  const r = computeRoute(sx + dir.x * at, sz + dir.z * at, sx, sz, sx + dir.x * len, sz + dir.z * len, 150)
  assert.ok(r.deviation < 1e-6)
  assert.ok(Math.abs(r.headingX - dir.x) < 1e-9 && Math.abs(r.headingZ - dir.z) < 1e-9)
})

property("computeRoute: the route direction points at the spot 150 cm further along the route", 16, (g) => {
  // Brief: the arm scan's "route direction" is toward the point 150 cm ahead along the route from the
  // walker's current position (clamped at the target).
  const sx = g.num(-500, 500)
  const sz = g.num(-500, 500)
  const len = g.num(50, 1500)
  const dir = g.unit()
  const tx = sx + dir.x * len
  const tz = sz + dir.z * len
  const ux = g.num(-800, 800)
  const uz = g.num(-800, 800)
  const along = Math.min(len, Math.max(0, (ux - sx) * dir.x + (uz - sz) * dir.z))
  const ahead = Math.min(len, along + 150)
  const lx = sx + dir.x * ahead - ux
  const lz = sz + dir.z * ahead - uz
  const d = Math.hypot(lx, lz)
  if (d < 2) {
    return "skip"
  }
  const r = computeRoute(ux, uz, sx, sz, tx, tz, 150)
  assert.ok(Math.abs(r.headingX - lx / d) < 1e-9 && Math.abs(r.headingZ - lz / d) < 1e-9, "heading")
})

// --- Arm scan ------------------------------------------------------------------------------------

property("classifyScan: nearest obstacle inside 15 degrees and 3 m, else route direction, else none", 9, (g) => {
  const heading = g.unit()
  const route = g.unit()
  const n = g.int(0, 4)
  const points = []
  for (let i = 0; i < n; i++) {
    // Bias half the obstacles toward the pointed direction so hits are common.
    const a = g.r() < 0.5 ? Math.atan2(heading.x, -heading.z) + g.num(-25, 25) * DEG : g.num(0, 2 * Math.PI)
    const d = g.num(10, 400)
    points.push({x: Math.sin(a) * d, z: -Math.cos(a) * d})
  }
  const angles = points.map((p) => Math.abs(signedAngle(heading.x, heading.z, p.x, p.z)) / DEG)
  const dists = points.map((p) => Math.hypot(p.x, p.z))
  const routeAngle = Math.abs(signedAngle(heading.x, heading.z, route.x, route.z)) / DEG
  if (angles.some((a) => nearBoundary(a, [15], 1e-6)) || dists.some((d) => nearBoundary(d, [300], 1e-6)) || nearBoundary(routeAngle, [15], 1e-6)) {
    return "skip"
  }
  const hits = points.map((p, i) => ({i, d: dists[i]})).filter((h) => h.d < 300 && angles[h.i] <= 15)
  const got = classifyScan(heading.x, heading.z, 0, 0, points, route.x, route.z)
  if (hits.length) {
    const best = hits.reduce((a, b) => (b.d < a.d ? b : a))
    assert.equal(got.kind, "obstacle")
    assert.equal((got as {distance: number}).distance, best.d)
  } else {
    assert.equal(got.kind, routeAngle <= 15 ? "route" : "none")
  }
})

property("scanBand: strong within 1 m, medium within 2 m, weak beyond", 10, (g) => {
  const d = g.num(0, 300)
  if (nearBoundary(d, [100, 200], 1e-9)) {
    return "skip"
  }
  const band = scanBand(d)
  assert.equal(band.label, d <= 100 ? "strong" : d <= 200 ? "medium" : "weak")
  assert.ok(band.interval === {strong: 0.25, medium: 0.4, weak: 0.6}[band.label])
})

property("ScanTracker matches its spec on random tracking streams", 11, (g) => {
  const tracker = new ScanTracker()
  // Reference model
  let heldSince = -1
  let lastSeen = -1
  let lostAt = -1
  let t = 0
  // Tracking comes in runs (an arm held out, then swung away), so the stream is built from segments
  // of 0 to 2.5 s. Per-frame coin flips would almost never leave the hand unseen for over 1.5 s.
  const frame = g.pick([1 / 120, 1 / 60, 1 / 30])
  const plan: boolean[] = []
  for (let segment = g.int(2, 8); segment > 0; segment--) {
    const seen = g.r() < 0.5
    for (let n = Math.floor(g.num(0, 2.5) / frame); n > 0; n--) plan.push(seen)
  }
  for (let s = 0; s < plan.length; s++) {
    // Real frame times jitter a little, which also keeps sums off the exact grace and hold edges.
    t += frame * g.num(0.97, 1.03)
    const seen = plan[s]
    let expectLost = false
    if (seen) {
      if (heldSince < 0) heldSince = t
      lastSeen = t
      lostAt = -1
    } else if (heldSince >= 0 && t - lastSeen >= SCAN_LOST_GRACE_S) {
      const held = lastSeen - heldSince
      heldSince = -1
      if (held >= SCAN_MIN_HELD_S) {
        lostAt = t
        expectLost = true
      }
    }
    if (nearBoundary(t - lastSeen, [SCAN_LOST_GRACE_S], 1e-9) || nearBoundary(lastSeen - heldSince, [SCAN_MIN_HELD_S], 1e-9)) {
      return "skip"
    }
    assert.equal(tracker.update(seen, t), expectLost, "step " + s)
    assert.equal(tracker.showingLost(t), lostAt >= 0 && t - lostAt < SCAN_LOST_SHOW_S, "showing at step " + s)
  }
})

// --- Phone touch ---------------------------------------------------------------------------------

property("TouchClassifier: random multi-finger streams give tap/long press only per the spec", 12, (g) => {
  const c = new TouchClassifier()
  let ms = 0
  // Reference: the first finger down owns the gesture until it ends or is canceled.
  let owner = -1
  let start = {ms: 0, x: 0, y: 0}
  let moved = false
  const down = new Set<number>()
  for (let s = 0; s < 40; s++) {
    ms += g.pick([10, 50, 120, 300, 500, 900])
    const id = g.int(1, 2)
    const phase: TouchPhaseName = down.has(id) ? g.pick(["moved", "ended", "canceled", "moved"]) : "began"
    const x = g.num(0, 1)
    const y = g.num(0, 1)
    let expected = "none"
    if (phase === "began") {
      down.add(id)
      if (owner < 0) {
        owner = id
        start = {ms, x, y}
        moved = false
      }
    } else {
      if (phase !== "moved") down.delete(id)
      if (id === owner) {
        if (Math.hypot(x - start.x, y - start.y) > TOUCH_MOVE_MAX) moved = true
        if (phase !== "moved") {
          owner = -1
          if (phase === "ended" && !moved) {
            const held = ms - start.ms
            expected = held <= TAP_MAX_MS ? "tap" : held >= LONG_PRESS_MIN_MS ? "longPress" : "none"
          }
        }
      }
    }
    assert.equal(c.feed(phase, id, x, y, ms), expected, "step " + s + " " + phase + " id " + id)
  }
})

// --- Alert modes ---------------------------------------------------------------------------------

property("alert modes: the cycle returns after 3 presses and gating follows the brief", 13, (g) => {
  let mode: NoticeMode = g.pick(MODE_ORDER)
  const presses = g.int(0, 20)
  const startMode = mode
  for (let i = 0; i < presses; i++) mode = nextMode(mode)
  assert.equal(mode, MODE_ORDER[(MODE_ORDER.indexOf(startMode) + presses) % 3])
  const reachable = g.r() < 0.5
  assert.equal(hapticActive(mode), mode !== "sound")
  assert.equal(audioActive(mode), mode !== "haptic")
  // Sound is the main channel in Sound only, or in Both when no phone can vibrate.
  assert.equal(soundFirst(mode, reachable), mode === "sound" || (mode === "both" && !reachable))
})

property("obstacle warning sound: 100 cm with a phone, 150 cm when sound leads, never in Haptic only", 17, (g) => {
  const mode: NoticeMode = g.pick(MODE_ORDER)
  const reachable = g.r() < 0.5
  const readings = randomReadings(g, {x: 0, z: 0})
  if (readings.some((r) => nearBoundary(r.distance, [100, 150], 1e-6))) {
    return "skip"
  }
  // Brief: sound only within 100 cm; Sound only and the no-phone fallback widen it to 150 cm.
  const range = mode === "haptic" ? 0 : mode === "sound" || !reachable ? 150 : 100
  assert.equal(obstacleSoundRangeCm(mode, reachable), range)
  const plays = readings.some((r) => r.distance > 0 && r.distance < range)
  const got = obstacleSoundRangeCm(mode, reachable) > 0 && nearestWithin(readings, obstacleSoundRangeCm(mode, reachable)) !== null
  assert.equal(got, plays)
})

// --- Haptic player timelines -----------------------------------------------------------------------

// A reference model of the player: what it should have queued, cancelled and sent for any command stream.
property("HapticPlayer: random command streams are sound, complete and on time", 14, (g) => {
  const FRAME = 1 / g.pick([30, 60, 120])
  const frames = Math.floor(g.num(2, 8) / FRAME)
  let now = 0
  let available = g.r() < 0.85

  // Each command gets a tag hidden in its pulse duration, so every send can be traced to its command.
  const sent: {tag: number; at: number}[] = []
  const sink: HapticSink = {
    isAvailable: () => available,
    send: (_kind: HapticKind, duration: number) => sent.push({tag: Math.round((duration - 0.05) * 1e6), at: now}),
  }
  const player = new HapticPlayer(sink)
  let echoed = 0
  player.setPulseListener(() => echoed++)
  let nextTag = 1
  const durationOf = (tag: number): number => 0.05 + tag / 1e6

  // Model state
  interface Pulse {
    tag: number
    at: number
    issuedFrame: number
  }
  let queue: Pulse[] = []
  let key = ""
  let nextPattern = 0
  let holdUntil = -1
  const expectedSends: {tag: number; at: number}[] = []
  let expectedEchoes = 0

  const modelCancel = (): void => {
    queue = []
    holdUntil = -1
  }
  const modelPlay = (tag: number, count: number, frame: number): void => {
    for (let i = 0; i < count; i++) queue.push({tag, at: now + i * HAPTIC_SPACING, issuedFrame: frame})
  }

  for (let frame = 0; frame < frames; frame++) {
    now = frame * FRAME
    if (g.r() < 0.01) available = !available

    // update(): emit everything due
    player.update(now)
    while (queue.length && queue[0].at <= now) {
      const p = queue.shift()!
      expectedEchoes++
      if (available) expectedSends.push({tag: p.tag, at: now})
    }

    const roll = g.r()
    const tag = nextTag++
    if (roll < 0.03) {
      const count = g.int(1, 3)
      player.cue("select", count, now, durationOf(tag), HAPTIC_SPACING)
      modelCancel()
      modelPlay(tag, count, frame)
      holdUntil = now + (count - 1) * HAPTIC_SPACING + durationOf(tag)
      key = ""
      nextPattern = 0
    } else if (roll < 0.04) {
      player.cancel()
      modelCancel()
    } else if (roll < 0.06) {
      player.silence("quiet", now)
      if (!(now < holdUntil) && key !== "quiet") {
        key = "quiet"
        nextPattern = 0
        modelCancel()
      }
    } else if (roll < 0.07) {
      player.resetPattern()
      key = ""
      nextPattern = 0
    } else {
      const k = g.r() < 0.97 && key ? key : g.pick(["a", "b", "c"])
      const urgent = g.r() < 0.05
      const count = g.int(1, 3)
      const interval = g.pick([0.7, 1.0, 1.5, 3.0])
      player.repeat(k, "medium", count, durationOf(tag), HAPTIC_SPACING, interval, now, urgent)
      if (urgent || !(now < holdUntil)) {
        if (k !== key) {
          key = k
          nextPattern = 0
          modelCancel()
        }
        if (now >= nextPattern) {
          modelPlay(tag, count, frame)
          nextPattern = now + interval
        }
      }
    }
    assert.equal(player.isHolding(now), now < holdUntil, "hold state at frame " + frame)
  }

  assert.deepEqual(sent, expectedSends, "sent pulses (tag, time) differ from the model")
  assert.equal(echoed, expectedEchoes, "the visual echo sees every emitted pulse, phone or not")
  assert.ok(sent.every((s) => s.at <= frames * FRAME), "nothing is sent after the run")
})


// --- Pulse trainer -------------------------------------------------------------------------------

property("pulse trainer rows match the Lens plan for any obstacle in that band and direction", 15, (g) => {
  const rows = buildPatterns().filter((p) => p.group === "obstacle")
  const row = g.pick(rows)
  const band = {near: [1, 50], mid: [50.001, 100], far: [100.001, 149.999]}[row.band!]
  const d = g.num(band[0], band[1])
  const spread = {ahead: [-29.9, 29.9], left: [30.1, 179.9], right: [-179.9, -30.1]}[row.direction!]
  const a = g.num(spread[0], spread[1]) * DEG
  // forward (0,-1); positive angle = left = -x
  const plan = planGuidanceHaptic(0, -1, readObstacle(0, -Math.sin(a) * d, -Math.cos(a) * d), true, 0, 0, -1)
  assert.equal(plan.count, row.count, row.id)
  assert.equal(Math.round(plan.interval * 1000), row.intervalMs, row.id)
  assert.equal(Math.round(plan.duration * 1000), row.durationMs, row.id)
})
