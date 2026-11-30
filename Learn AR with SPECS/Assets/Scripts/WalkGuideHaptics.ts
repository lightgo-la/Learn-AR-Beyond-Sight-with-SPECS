export type HapticKind = "tick" | "select" | "success" | "low" | "medium" | "high"
export type Side = "ahead" | "left" | "right"

export const SIDE_LABEL: {[side: string]: string} = {ahead: "ahead", left: "left", right: "right"}

const AHEAD_COS = Math.cos((30 * Math.PI) / 180)

export function sideOf(forwardX: number, forwardZ: number, relX: number, relZ: number): Side {
  const length = Math.hypot(forwardX, forwardZ) * Math.hypot(relX, relZ)
  if (length <= 0) {
    return "ahead"
  }
  const cos = (relX * forwardX + relZ * forwardZ) / length
  if (cos >= AHEAD_COS) {
    return "ahead"
  }
  return forwardZ * relX - forwardX * relZ > 0 ? "left" : "right"
}

export function pulseCount(side: Side): number {
  if (side === "left") {
    return 2
  }
  return side === "right" ? 3 : 1
}

interface PendingPulse {
  at: number
  kind: HapticKind
  duration: number
}

export class HapticPlayer {
  pulsesEmitted: number = 0

  private pulseListener: ((kind: HapticKind) => void) | null = null
  private loggedAvailability: boolean = false
  private queue: PendingPulse[] = []
  private controller: MotionController | null = null

  constructor() {
    try {
      const module = require("LensStudio:MotionControllerModule") as MotionControllerModule
      this.controller = module.getController(MotionController.MotionControllerOptions.create())
      console.log("[Haptics] controller object created; availability is checked on each pulse")
    } catch (error) {
      this.controller = null
      console.log("[Haptics] phone controller unavailable here (" + error + "); pulses are shown on the status card only")
    }
  }

  setPulseListener(listener: ((kind: HapticKind) => void) | null): void {
    this.pulseListener = listener
  }

  getController(): MotionController | null {
    return this.controller
  }

  isReachable(): boolean {
    if (!this.controller) {
      return false
    }
    try {
      return this.controller.isControllerAvailable()
    } catch (error) {
      return false
    }
  }

  play(kind: HapticKind, count: number, now: number, duration: number, spacing: number): void {
    for (let i = 0; i < count; i++) {
      this.queue.push({at: now + i * spacing, kind: kind, duration: duration})
    }
  }

  cancel(): void {
    this.queue = []
  }

  update(now: number): void {
    while (this.queue.length > 0 && this.queue[0].at <= now) {
      this.emit(this.queue.shift() as PendingPulse)
    }
  }

  private emit(pulse: PendingPulse): void {
    this.pulsesEmitted++
    if (this.pulseListener) {
      this.pulseListener(pulse.kind)
    }
    if (!this.controller) {
      return
    }
    try {
      const available = this.controller.isControllerAvailable()
      if (!this.loggedAvailability) {
        this.loggedAvailability = true
        console.log("[Haptics] first pulse: controller available = " + available)
      }
      if (!available) {
        return
      }
      const request = MotionController.HapticRequest.create()
      request.hapticFeedback = this.feedbackFor(pulse.kind)
      request.duration = pulse.duration
      this.controller.invokeHaptic(request)
    } catch (error) {
      console.error("[Haptics] invokeHaptic failed: " + error)
    }
  }

  private feedbackFor(kind: HapticKind): MotionController.HapticFeedback {
    switch (kind) {
      case "tick":
        return MotionController.HapticFeedback.Tick
      case "select":
        return MotionController.HapticFeedback.Select
      case "success":
        return MotionController.HapticFeedback.Success
      case "low":
        return MotionController.HapticFeedback.VibrationLow
      case "medium":
        return MotionController.HapticFeedback.VibrationMedium
      default:
        return MotionController.HapticFeedback.VibrationHigh
    }
  }
}
