import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"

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

  private statusText: Text | null = null
  private lastStatus: string = ""
  private onStartStop: (() => void) | null = null
  private onCheckRoad: (() => void) | null = null
  private onMode: (() => void) | null = null

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
  }

  setHandlers(onStartStop: () => void, onCheckRoad: () => void, onMode: () => void): void {
    this.onStartStop = onStartStop
    this.onCheckRoad = onCheckRoad
    this.onMode = onMode
  }

  setStatus(text: string): void {
    if (this.statusText && text !== this.lastStatus) {
      this.statusText.text = text
      this.lastStatus = text
    }
  }

  private onStart(): void {
    if (!this.startButtonHost || !this.checkButtonHost || !this.modeButtonHost || !this.statusHost || !this.noticeHost) {
      console.error("[WalkGuideUI] a host is not wired")
      return
    }

    const noticeText = this.noticeHost.createComponent("Component.Text") as Text
    noticeText.size = 36
    noticeText.text = "Demo only. Do not use for real walking guidance."

    this.statusText = this.statusHost.createComponent("Component.Text") as Text
    this.statusText.size = 64
    this.statusText.text = ""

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
