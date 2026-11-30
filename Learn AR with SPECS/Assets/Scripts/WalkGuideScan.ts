import {IK} from "InteractionKit.lspkg/IK"
import {HapticKind} from "./WalkGuideHaptics"

export const SCAN_MIN_REACH_CM = 30
export const SCAN_CONE_COS = Math.cos((15 * Math.PI) / 180)
export const SCAN_OBSTACLE_MAX_CM = 300
export const SCAN_LOOKAHEAD_CM = 150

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

export class HandPointer {
  read(headX: number, headZ: number): ScanHeading | null {
    for (const side of ["right", "left"] as const) {
      try {
        const hand = IK.HandInputData.getHand(side)
        if (!hand.isTracked()) {
          continue
        }
        const tip = hand.indexTip.position
        const dx = tip.x - headX
        const dz = tip.z - headZ
        const reach = Math.hypot(dx, dz)
        if (reach >= SCAN_MIN_REACH_CM) {
          return {x: dx / reach, z: dz / reach}
        }
      } catch (error) {
        continue
      }
    }
    return null
  }
}
