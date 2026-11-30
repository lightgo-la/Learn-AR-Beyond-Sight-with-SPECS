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
