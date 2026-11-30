import {HapticKind} from "./WalkGuideHaptics"

export const SCAN_MIN_REACH_CM = 30
export const SCAN_CONE_COS = Math.cos((15 * Math.PI) / 180)
export const SCAN_OBSTACLE_MAX_CM = 300
export const SCAN_LOOKAHEAD_CM = 150

// Hand tracking only sees the hand inside the glasses camera view, so a wide sweep can lose it.
// A scan that was held for SCAN_MIN_HELD_S and then stays unseen for SCAN_LOST_GRACE_S counts as lost,
// and the "arm out of view" cue lasts SCAN_LOST_SHOW_S.
export const SCAN_MIN_HELD_S = 0.3
export const SCAN_LOST_GRACE_S = 0.25
export const SCAN_LOST_SHOW_S = 1.5

export class ScanTracker {
  private heldSince: number = -1
  private lastSeen: number = -1
  private lostAt: number = -1

  // Returns true once, on the frame the scanning hand is judged lost.
  update(seen: boolean, now: number): boolean {
    if (seen) {
      if (this.heldSince < 0) {
        this.heldSince = now
      }
      this.lastSeen = now
      this.lostAt = -1
      return false
    }
    if (this.heldSince < 0 || now - this.lastSeen < SCAN_LOST_GRACE_S) {
      return false
    }
    const held = this.lastSeen - this.heldSince
    this.heldSince = -1
    if (held < SCAN_MIN_HELD_S) {
      return false
    }
    this.lostAt = now
    return true
  }

  showingLost(now: number): boolean {
    return this.lostAt >= 0 && now - this.lostAt < SCAN_LOST_SHOW_S
  }

  reset(): void {
    this.heldSince = -1
    this.lastSeen = -1
    this.lostAt = -1
  }
}

export interface ScanPoint {
  x: number
  z: number
}

export interface ScanHeading {
  x: number
  z: number
}

export type ScanResult =
  | {kind: "none"}
  | {kind: "obstacle"; index: number; distance: number}
  | {kind: "route"}

export interface ScanBand {
  label: string
  kind: HapticKind
  interval: number
}

export function scanBand(distance: number): ScanBand {
  if (distance <= 100) {
    return {label: "strong", kind: "high", interval: 0.25}
  }
  if (distance <= 200) {
    return {label: "medium", kind: "medium", interval: 0.4}
  }
  return {label: "weak", kind: "low", interval: 0.6}
}

export function classifyScan(
  headingX: number,
  headingZ: number,
  userX: number,
  userZ: number,
  obstacles: ScanPoint[],
  routeX: number,
  routeZ: number,
): ScanResult {
  let best = -1
  let bestDistance = SCAN_OBSTACLE_MAX_CM
  for (let i = 0; i < obstacles.length; i++) {
    const dx = obstacles[i].x - userX
    const dz = obstacles[i].z - userZ
    const distance = Math.hypot(dx, dz)
    if (distance <= 0 || distance >= bestDistance) {
      continue
    }
    if ((dx * headingX + dz * headingZ) / distance >= SCAN_CONE_COS) {
      best = i
      bestDistance = distance
    }
  }
  if (best >= 0) {
    return {kind: "obstacle", index: best, distance: bestDistance}
  }
  return headingX * routeX + headingZ * routeZ >= SCAN_CONE_COS ? {kind: "route"} : {kind: "none"}
}
