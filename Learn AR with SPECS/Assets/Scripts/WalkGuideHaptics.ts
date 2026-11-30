export type HapticKind = "tick" | "select" | "success" | "error" | "low" | "medium" | "high"
export type Side = "ahead" | "left" | "right"

export const SIDE_LABEL: {[side: string]: string} = {ahead: "ahead", left: "left", right: "right"}

// The MotionController.HapticFeedback preset each kind is sent as. Kept as names so tests can check it without the Lens runtime.
export const FEEDBACK_NAME: {[kind in HapticKind]: string} = {
  tick: "Tick",
  select: "Select",
  success: "Success",
  error: "Error",
  low: "VibrationLow",
  medium: "VibrationMedium",
  high: "VibrationHigh",
}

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

// Where a pulse finally goes. On a device this is the paired phone; tests pass a recorder.
export interface HapticSink {
  isAvailable(): boolean
  send(kind: HapticKind, duration: number): void
}

export class MotionControllerSink implements HapticSink {
  readonly controller: MotionController

  constructor(controller: MotionController) {
    this.controller = controller
  }

  isAvailable(): boolean {
    try {
      return this.controller.isControllerAvailable()
    } catch (error) {
      return false
    }
  }

  send(kind: HapticKind, duration: number): void {
    const request = MotionController.HapticRequest.create()
    request.hapticFeedback = this.feedbackFor(kind)
    request.duration = duration
    this.controller.invokeHaptic(request)
  }

  private feedbackFor(kind: HapticKind): MotionController.HapticFeedback {
    switch (kind) {
      case "tick":
        return MotionController.HapticFeedback.Tick
      case "select":
        return MotionController.HapticFeedback.Select
      case "success":
        return MotionController.HapticFeedback.Success
      case "error":
        return MotionController.HapticFeedback.Error
      case "low":
        return MotionController.HapticFeedback.VibrationLow
      case "medium":
        return MotionController.HapticFeedback.VibrationMedium
      default:
        return MotionController.HapticFeedback.VibrationHigh
    }
  }
}

function phoneSink(): MotionControllerSink | null {
  try {
    const module = require("LensStudio:MotionControllerModule") as MotionControllerModule
    const controller = module.getController(MotionController.MotionControllerOptions.create())
    console.log("[Haptics] controller object created; availability is checked on each pulse")
    return new MotionControllerSink(controller)
  } catch (error) {
    console.log("[Haptics] phone controller unavailable here (" + error + "); pulses are shown on the status card only")
    return null
  }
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
  private sink: HapticSink | null
  private patternKey: string = ""
  private nextPattern: number = 0
  private holdUntil: number = -1
  private kindCounts: {[kind: string]: number} = {}

  // Pass a sink to replace the paired phone (tests). Without one the Lens asks for the phone controller.
  constructor(sink?: HapticSink | null) {
    this.sink = sink === undefined ? phoneSink() : sink
  }

  setPulseListener(listener: ((kind: HapticKind) => void) | null): void {
    this.pulseListener = listener
  }

  getController(): MotionController | null {
    return this.sink instanceof MotionControllerSink ? this.sink.controller : null
  }

  isReachable(): boolean {
    return this.sink !== null && this.sink.isAvailable()
  }

  play(kind: HapticKind, count: number, now: number, duration: number, spacing: number): void {
    for (let i = 0; i < count; i++) {
      this.queue.push({at: now + i * spacing, kind: kind, duration: duration})
    }
  }

  // Plays a one-off cue (a confirmation or a warning) and keeps repeating patterns from cutting it off
  // until it has finished. Only an urgent repeat may interrupt it.
  cue(kind: HapticKind, count: number, now: number, duration: number, spacing: number): void {
    this.cancel()
    this.play(kind, count, now, duration, spacing)
    this.holdUntil = now + (count - 1) * spacing + duration
    this.resetPattern()
  }

  isHolding(now: number): boolean {
    return now < this.holdUntil
  }

  // Plays a pattern every `interval` seconds while the same key keeps being asked for.
  // A new key cuts off whatever is still queued and starts the new pattern at once.
  repeat(
    key: string,
    kind: HapticKind,
    count: number,
    duration: number,
    spacing: number,
    interval: number,
    now: number,
    urgent: boolean = false,
  ): void {
    if (!urgent && this.isHolding(now)) {
      return
    }
    if (key !== this.patternKey) {
      this.patternKey = key
      this.nextPattern = 0
      this.cancel()
    }
    if (now >= this.nextPattern) {
      this.play(kind, count, now, duration, spacing)
      this.nextPattern = now + interval
    }
  }

  // Stops the repeating pattern and remembers `key`, so asking for silence again does nothing.
  silence(key: string, now: number): void {
    if (this.isHolding(now)) {
      return
    }
    if (key !== this.patternKey) {
      this.patternKey = key
      this.nextPattern = 0
      this.cancel()
    }
  }

  // Forgets the current pattern so the next repeat() starts immediately.
  resetPattern(): void {
    this.patternKey = ""
    this.nextPattern = 0
  }

  cancel(): void {
    this.queue = []
    this.holdUntil = -1
  }

  update(now: number): void {
    while (this.queue.length > 0 && this.queue[0].at <= now) {
      this.emit(this.queue.shift() as PendingPulse)
    }
  }

  pulsesOf(kind: HapticKind): number {
    return this.kindCounts[kind] || 0
  }

  private emit(pulse: PendingPulse): void {
    this.pulsesEmitted++
    this.kindCounts[pulse.kind] = this.pulsesOf(pulse.kind) + 1
    if (this.pulseListener) {
      this.pulseListener(pulse.kind)
    }
    if (!this.sink) {
      return
    }
    try {
      const available = this.sink.isAvailable()
      if (!this.loggedAvailability) {
        this.loggedAvailability = true
        console.log("[Haptics] first pulse: controller available = " + available)
      }
      if (!available) {
        return
      }
      this.sink.send(pulse.kind, pulse.duration)
    } catch (error) {
      console.error("[Haptics] invokeHaptic failed: " + error)
    }
  }
}
