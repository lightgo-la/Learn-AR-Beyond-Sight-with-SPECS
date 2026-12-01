export type TouchGesture = "tap" | "longPress" | "none"
export type TouchPhaseName = "began" | "moved" | "ended" | "canceled"

export const TAP_MAX_MS = 350
export const LONG_PRESS_MIN_MS = 800
export const TOUCH_MOVE_MAX = 0.1

export class TouchClassifier {
  private active: boolean = false
  private touchId: number = -1
  private startMs: number = 0
  private startX: number = 0
  private startY: number = 0
  private moved: boolean = false

  feed(phase: TouchPhaseName, touchId: number, x: number, y: number, ms: number): TouchGesture {
    if (phase === "began") {
      if (!this.active) {
        this.active = true
        this.touchId = touchId
        this.startMs = ms
        this.startX = x
        this.startY = y
        this.moved = false
      }
      return "none"
    }
    if (!this.active || touchId !== this.touchId) {
      return "none"
    }
    if (Math.hypot(x - this.startX, y - this.startY) > TOUCH_MOVE_MAX) {
      this.moved = true
    }
    if (phase === "moved") {
      return "none"
    }
    this.active = false
    if (phase === "canceled" || this.moved) {
      return "none"
    }
    const held = ms - this.startMs
    if (held <= TAP_MAX_MS) {
      return "tap"
    }
    return held >= LONG_PRESS_MIN_MS ? "longPress" : "none"
  }
}

// Groups taps that follow each other closely into one count (practice answers: 1, 2 or 3 taps).
// A group ends when no tap has come for TAP_GROUP_MS.
export const TAP_GROUP_MS = 700

export class TapCounter {
  private count: number = 0
  private lastMs: number = 0

  tap(ms: number): void {
    this.count++
    this.lastMs = ms
  }

  // Returns the finished group's tap count once, or 0 while there is none or it may still grow.
  poll(ms: number): number {
    if (this.count === 0 || ms - this.lastMs < TAP_GROUP_MS) {
      return 0
    }
    const count = this.count
    this.count = 0
    return count
  }

  reset(): void {
    this.count = 0
  }
}

export class PhoneInput {
  private classifier: TouchClassifier = new TouchClassifier()

  constructor(controller: MotionController | null, onTap: () => void, onLongPress: () => void) {
    if (!controller) {
      return
    }
    try {
      controller.onTouchEvent.add((position, touchId, timestampMs, phase) => {
        const gesture = this.classifier.feed(this.nameOf(phase), touchId, position.x, position.y, timestampMs)
        if (gesture === "tap") {
          onTap()
        } else if (gesture === "longPress") {
          onLongPress()
        }
      })
    } catch (error) {
      console.error("[PhoneInput] could not subscribe to touch events: " + error)
    }
  }

  private nameOf(phase: MotionController.TouchPhase): TouchPhaseName {
    if (phase === MotionController.TouchPhase.Began) {
      return "began"
    }
    if (phase === MotionController.TouchPhase.Moved) {
      return "moved"
    }
    return phase === MotionController.TouchPhase.Ended ? "ended" : "canceled"
  }
}
