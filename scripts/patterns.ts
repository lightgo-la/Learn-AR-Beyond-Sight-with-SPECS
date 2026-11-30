// Builds the pulse patterns of the pulse trainer page from the Lens's own planning code,
// so the page and the Lens cannot drift apart. Run `npm run patterns` after changing them.
import {
  HAPTIC_ARRIVAL_DURATION,
  HAPTIC_SCAN_LOST_DURATION,
  HAPTIC_SPACING,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideConfig"
import {FEEDBACK_NAME} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideHaptics"
import {HapticPlan, planGuidanceHaptic, readObstacle} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePlan"

export interface TrainerPattern {
  id: string
  label: string
  group: "route" | "obstacle" | "event"
  direction: "ahead" | "left" | "right" | null
  band: "near" | "mid" | "far" | null
  preset: string
  count: number
  durationMs: number
  spacingMs: number
  intervalMs: number
}

const FWD = {x: 0, z: -1}
const SIDES: [TrainerPattern["direction"], number, number][] = [
  ["ahead", 0, -1],
  ["left", -1, 0],
  ["right", 1, 0],
]
const BANDS: [TrainerPattern["band"], number][] = [
  ["near", 40],
  ["mid", 80],
  ["far", 130],
]

function ms(seconds: number): number {
  return Math.round(seconds * 1000)
}

function fromPlan(
  id: string,
  label: string,
  group: TrainerPattern["group"],
  direction: TrainerPattern["direction"],
  band: TrainerPattern["band"],
  plan: HapticPlan,
): TrainerPattern {
  return {
    id,
    label,
    group,
    direction,
    band,
    preset: FEEDBACK_NAME[plan.kind],
    count: plan.count,
    durationMs: ms(plan.duration),
    spacingMs: ms(HAPTIC_SPACING),
    intervalMs: ms(plan.interval),
  }
}

export function buildPatterns(): TrainerPattern[] {
  const patterns: TrainerPattern[] = []
  patterns.push(
    fromPlan("on-course", "On course", "route", null, null, planGuidanceHaptic(FWD.x, FWD.z, null, true, 0, 0, -1)),
  )
  for (const [side, x, z] of SIDES) {
    if (side === "ahead") {
      continue
    }
    const plan = planGuidanceHaptic(FWD.x, FWD.z, null, false, 100, x, z)
    patterns.push(fromPlan("route-" + side, "Route on the " + side, "route", side, null, plan))
  }
  for (const [side, x, z] of SIDES) {
    for (const [band, distance] of BANDS) {
      const plan = planGuidanceHaptic(FWD.x, FWD.z, readObstacle(0, x * distance, z * distance), true, 0, 0, -1)
      const where = side === "ahead" ? "ahead" : "on the " + side
      patterns.push(fromPlan("obstacle-" + side + "-" + band, "Obstacle " + where + ", " + band, "obstacle", side, band, plan))
    }
  }
  patterns.push({
    id: "arrival",
    label: "Arrived",
    group: "event",
    direction: null,
    band: null,
    preset: FEEDBACK_NAME.success,
    count: 1,
    durationMs: ms(HAPTIC_ARRIVAL_DURATION),
    spacingMs: ms(HAPTIC_SPACING),
    intervalMs: 0,
  })
  patterns.push({
    id: "scan-lost",
    label: "Arm out of view",
    group: "event",
    direction: null,
    band: null,
    preset: FEEDBACK_NAME.error,
    count: 1,
    durationMs: ms(HAPTIC_SCAN_LOST_DURATION),
    spacingMs: ms(HAPTIC_SPACING),
    intervalMs: 0,
  })
  return patterns
}

export const PAGE = "docs/pulse-trainer/index.html"
const OPEN = '<script id="patterns" type="application/json">'
const CLOSE = "</script>"

export function embedded(html: string): string {
  const start = html.indexOf(OPEN)
  const end = html.indexOf(CLOSE, start)
  if (start < 0 || end < 0) {
    throw new Error("patterns block not found in " + PAGE)
  }
  return html.slice(start + OPEN.length, end).trim()
}

export function withPatterns(html: string, patterns: TrainerPattern[]): string {
  const start = html.indexOf(OPEN)
  const end = html.indexOf(CLOSE, start)
  if (start < 0 || end < 0) {
    throw new Error("patterns block not found in " + PAGE)
  }
  return html.slice(0, start + OPEN.length) + "\n" + JSON.stringify(patterns) + "\n" + html.slice(end)
}
