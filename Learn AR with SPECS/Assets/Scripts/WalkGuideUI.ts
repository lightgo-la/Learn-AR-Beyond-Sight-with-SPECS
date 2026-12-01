import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {HapticKind} from "./WalkGuideHaptics"

const STATUS_TEXT_SIZE = 90
const NOTICE_TEXT_SIZE = 72
const CAPTION_TEXT_SIZE = 64
const LEGEND_TEXT_SIZE = 60
const PULSE_FLASH_SECONDS = 0.12
const BUTTON_COLUMN_OFFSET = 12

@component
export class WalkGuideUI extends BaseScriptComponent {
  @input
  startButtonHost: SceneObject

  @input
  checkButtonHost: SceneObject

  @input
  modeButtonHost: SceneObject

  @input
  statusHost: SceneObject

  @input
  noticeHost: SceneObject

  @input
  legendHost: SceneObject

  @input
  captionHost: SceneObject

  @input
  captionPanel: SceneObject

  @input
  pulseWeak: SceneObject

  @input
  pulseMedium: SceneObject

  @input
  pulseStrong: SceneObject

  @input
  pulseSuccess: SceneObject

  private statusText: Text | null = null
  private captionText: Text | null = null
  private lastStatus: string = ""
  private flashes: number = 0
  private hideEvent: DelayedCallbackEvent | null = null
  private onStartStop: (() => void) | null = null
  private onCheckRoad: (() => void) | null = null
  private onMode: (() => void) | null = null
  private onPractice: (() => void) | null = null

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.hideEvent = this.createEvent("DelayedCallbackEvent")
    this.hideEvent.bind(() => this.hidePulses())
  }

  setHandlers(onStartStop: () => void, onCheckRoad: () => void, onMode: () => void, onPractice: () => void): void {
    this.onStartStop = onStartStop
    this.onCheckRoad = onCheckRoad
    this.onMode = onMode
    this.onPractice = onPractice
  }

  setStatus(text: string): void {
    if (this.statusText && text !== this.lastStatus) {
      this.statusText.text = text
      this.lastStatus = text
    }
  }

  setCaption(text: string): void {
    if (this.captionText) {
      this.captionText.text = text
    }
    if (this.captionPanel) {
      this.captionPanel.enabled = text !== ""
    }
  }

  flashPulse(kind: HapticKind): void {
    this.flashes++
    this.hidePulses()
    const target = this.pulseFor(kind)
    if (target) {
      target.enabled = true
    }
    if (this.hideEvent) {
      this.hideEvent.reset(PULSE_FLASH_SECONDS)
    }
  }

  debugFlashes(): number {
    return this.flashes
  }

  private pulseFor(kind: HapticKind): SceneObject | null {
    if (kind === "high") {
      return this.pulseStrong
    }
    if (kind === "medium") {
      return this.pulseMedium
    }
    return kind === "success" ? this.pulseSuccess : this.pulseWeak
  }

  private hidePulses(): void {
    for (const object of [this.pulseWeak, this.pulseMedium, this.pulseStrong, this.pulseSuccess]) {
      if (object) {
        object.enabled = false
      }
    }
  }

  private onStart(): void {
    if (!this.startButtonHost || !this.checkButtonHost || !this.modeButtonHost || !this.statusHost || !this.noticeHost) {
      console.error("[WalkGuideUI] a host is not wired")
      return
    }

    this.hidePulses()

    const noticeText = this.noticeHost.createComponent("Component.Text") as Text
    noticeText.size = NOTICE_TEXT_SIZE
    noticeText.text = "Demo only. Do not use for real walking guidance."

    this.statusText = this.statusHost.createComponent("Component.Text") as Text
    this.statusText.size = STATUS_TEXT_SIZE
    this.statusText.text = ""

    if (this.legendHost) {
      const legendText = this.legendHost.createComponent("Component.Text") as Text
      legendText.size = LEGEND_TEXT_SIZE
      legendText.text = "Pulse light: light blue weak, yellow medium,\norange strong, green arrived"
    }

    if (this.captionHost) {
      this.captionText = this.captionHost.createComponent("Component.Text") as Text
      this.captionText.size = CAPTION_TEXT_SIZE
    }
    this.setCaption("")

    const startButton = this.createButton(this.startButtonHost, "Start/Stop")
    startButton.onTriggerUp.add(() => {
      if (this.onStartStop) {
        this.onStartStop()
      }
    })

    const checkButton = this.createButton(this.checkButtonHost, "Check road")
    checkButton.onTriggerUp.add(() => {
      if (this.onCheckRoad) {
        this.onCheckRoad()
      }
    })

    const modeButton = this.createButton(this.modeButtonHost, "Alert mode")
    modeButton.onTriggerUp.add(() => {
      if (this.onMode) {
        this.onMode()
      }
    })

    const practiceButton = this.createButton(this.practiceHost(), "Practice")
    practiceButton.onTriggerUp.add(() => {
      if (this.onPractice) {
        this.onPractice()
      }
    })
  }

  // The Practice button is made here rather than in the scene: Alert mode moves left by one button
  // width and Practice takes the place beside it, so the four buttons form a 2 x 2 grid.
  private practiceHost(): SceneObject {
    const host = global.scene.createSceneObject("PracticeButtonHost")
    const parent = this.modeButtonHost.getParent()
    if (parent) {
      host.setParent(parent)
    }
    const mode = this.modeButtonHost.getTransform()
    const at = mode.getLocalPosition()
    mode.setLocalPosition(new vec3(at.x - BUTTON_COLUMN_OFFSET, at.y, at.z))
    host.getTransform().setLocalPosition(new vec3(at.x + BUTTON_COLUMN_OFFSET, at.y, at.z))
    host.getTransform().setLocalRotation(mode.getLocalRotation())
    host.layer = this.modeButtonHost.layer
    return host
  }

  private createButton(host: SceneObject, label: string): Button {
    const button = host.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
    button.size = new vec3(10, 4, 1)
    button.initialize()
    addContentToElement(host, {text: label})
    return button
  }
}
