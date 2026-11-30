import {IK} from "InteractionKit.lspkg/IK"
import {SCAN_MIN_REACH_CM, ScanHeading} from "./WalkGuideScanCore"

export * from "./WalkGuideScanCore"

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
