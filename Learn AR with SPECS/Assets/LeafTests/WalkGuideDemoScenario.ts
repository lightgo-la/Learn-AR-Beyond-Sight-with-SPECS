import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {ScenarioConfig} from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {UserFrame, moveTo, positionOf, pressButton, statusText, userFrame, walkGuideMain} from "./WalkGuideLeafHelpers"

const MIN_SECONDS_AT_NORMAL_SPEED = 180
const COURSE_OBJECTS = ["RouteStart", "Target", "RouteLine", "ObstacleA", "ObstacleB", "RouteMarkers"]

// The demo's timing (glide distances, when the user arrives, which obstacle the arm points at) is built
// around this layout, which keeps every object on the paving of the sidewalk mesh on RouteLine (z 0 to -500,
// x within +/-82) and clear of the street lamps (tests/scenery.test.ts checks both). The demo sets
// it up itself, so moving objects in the scene for interactive use does not break the recording.
const DEMO_LAYOUT: [string, number, number][] = [
  ["ObstacleA", 55, -250],
  ["ObstacleB", -55, -380],
  ["Target", 0, -500],
]

interface CoursePose {
  forward: number
  lateral: number
}

class DemoCourse {
  private base: {name: string; x: number; z: number}[] = []
  private overridden: {[name: string]: boolean} = {}
  private forwardCm: number = 0
  private lateralCm: number = 0

  constructor(private user: UserFrame, names: string[]) {
    for (const name of names) {
      const position = positionOf(name)
      this.base.push({name: name, x: position.x, z: position.z})
    }
  }

  current(): CoursePose {
    return {forward: this.forwardCm, lateral: this.lateralCm}
  }

  pose(forwardCm: number, lateralCm: number): void {
    this.forwardCm = forwardCm
    this.lateralCm = lateralCm
    this.apply()
  }

  place(name: string, x: number, z: number): void {
    this.overridden[name] = true
    moveTo(name, x, z)
  }

  release(name: string): void {
    this.overridden[name] = false
    this.apply()
  }

  private apply(): void {
    const offsetX = -this.user.fx * this.forwardCm - this.user.fz * this.lateralCm
    const offsetZ = -this.user.fz * this.forwardCm + this.user.fx * this.lateralCm
    for (const item of this.base) {
      if (!this.overridden[item.name]) {
        moveTo(item.name, item.x + offsetX, item.z + offsetZ)
      }
    }
  }
}

@component
export class WalkGuideDemoScenario extends Scenario {
  private speed: number = 1
  private failures: number = 0

  async run(config?: ScenarioConfig): Promise<void> {
    const requested = config ? config.getNumber("speed") : undefined
    this.speed = requested !== undefined && requested > 0 ? requested : 1
    const startedAt = getTime()

    await sleep(1500)
    const user = userFrame()
    for (const [name, x, z] of DEMO_LAYOUT) {
      moveTo(name, x, z)
    }
    const course = new DemoCourse(user, COURSE_OBJECTS)
    const main = walkGuideMain()
    // muteAudio = 1 logs the sounds instead of playing them (see WalkGuideMain.debugMuteAudio).
    const muteAudio = config ? config.getNumber("muteAudio") === 1 : false
    main.debugMuteAudio(muteAudio)
    const caption = (text: string): void => {
      main.ui.setCaption(text)
      console.log("[Demo] " + text)
    }

    caption("Walk Guide: non-visual navigation cues (preview demo)")
    await this.beat(6)
    caption("No phone in the preview: the pulse indicator shows each vibration")
    await this.beat(6)

    caption("1. Practice first: feel a pattern, answer with phone taps")
    await pressButton("PracticeButtonHost")
    await this.beat(4)
    this.check("practice asks", statusText().includes("Practice 1 of"))
    caption("Answer with the pulse count you felt (taps simulated)")
    const expected = main.debugPracticeScore().expected
    for (let t = 0; t < expected; t++) {
      main.onPhoneTap()
      await sleep(150)
    }
    await this.beat(3)
    this.check("practice answer", statusText().includes("Correct: obstacle"))
    main.onPhoneLongPress()
    caption("Long press leaves practice")
    await this.beat(2)
    this.check("practice left", !main.debugPracticeScore().running)

    caption("2. Check the road, then start guidance")
    await pressButton("CheckButtonHost")
    await this.beat(2)
    await pressButton("StartButtonHost")
    await this.beat(2)
    caption("On course: one soft pulse every 3 s. Quiet means fine")
    await this.beat(16)
    this.check("on course", statusText().includes("On course"))

    caption("3. Drift off course: the pulse count says which way to turn")
    await this.glide(course, 0, 150, 5)
    caption("Route on the right: 3 pulses")
    await this.beat(8)
    this.check("route right", statusText().includes("Haptic: route right (3x)"))
    await this.glide(course, 0, -160, 6)
    caption("Route on the left: 2 pulses")
    await this.beat(8)
    this.check("route left", statusText().includes("Haptic: route left (2x)"))
    await this.glide(course, 0, 0, 5)
    caption("Back on course")
    await this.beat(3)

    caption("4. Alert mode: Both, Haptic only or Sound only")
    await pressButton("ModeButtonHost")
    caption("Haptic only: silent, vibration carries everything")
    await this.beat(6)
    this.check("haptic only", statusText().includes("Alerts: Haptic only"))
    await pressButton("ModeButtonHost")
    caption("Sound only: for people without a phone")
    await this.beat(6)
    this.check("sound only", statusText().includes("Alerts: Sound only"))
    await pressButton("ModeButtonHost")
    caption("Both: vibration first, sound as backup")
    await this.beat(4)
    this.check("both", statusText().includes("Alerts: Both"))

    caption("5. Arm scan: point like a cane to probe a direction")
    const hand = LeafHandInteractor.get("right")
    const sideX = -user.fz
    const sideZ = user.fx
    const cos = Math.cos((20 * Math.PI) / 180)
    const sin = Math.sin((20 * Math.PI) / 180)
    course.place("ObstacleA", user.x + user.fx * 150, user.z + user.fz * 150)
    await hand.hand.makeGesture("neutral")
    await hand.hand.setScreenPosition(new vec2(0.5, 0.5), 50)
    await this.beat(4)
    caption("Arm points at an obstacle: it buzzes")
    await this.beat(5)
    this.check("scan obstacle", statusText().includes("Scan: obstacle"))
    course.place(
      "ObstacleA",
      user.x + user.fx * 150 * cos + sideX * 150 * sin,
      user.z + user.fz * 150 * cos + sideZ * 150 * sin,
    )
    caption("Arm points along the route: success pulse")
    await this.beat(6)
    this.check("scan route", statusText().includes("Scan: route direction"))
    await hand.hand.setScreenPosition(new vec2(0.97, 0.5), 50)
    caption("Sweep the arm toward the obstacle: it buzzes again")
    await this.beat(6)
    this.check("scan sweep", statusText().includes("Scan: obstacle"))
    await hand.hand.hide()
    caption("Arm leaves the camera view: one Error pulse says the scan stopped")
    await this.beat(1)
    this.check("scan lost", statusText().includes("Scan: arm out of view"))
    course.release("ObstacleA")
    await this.beat(3)

    caption("6. Phone: tap stops or starts, long press changes mode")
    main.onPhoneTap()
    await this.beat(4)
    this.check("phone stop", !statusText().includes("On course"))
    main.onPhoneTap()
    await this.beat(3)
    this.check("phone start", statusText().includes("On course"))
    main.onPhoneLongPress()
    await this.beat(3)
    main.onPhoneLongPress()
    await this.beat(2)
    main.onPhoneLongPress()
    await this.beat(2)

    caption("7. Obstacles: pulse count is direction, strength is distance")
    await this.beat(3)
    await this.glide(course, 210, 0, 20)
    caption("Obstacle on the right: 3 pulses, faster as it gets close")
    await this.beat(4)
    caption("An obstacle dead ahead gets stronger and faster")
    const ahead = (distance: number): void => {
      course.place("ObstacleB", user.x + user.fx * distance, user.z + user.fz * distance)
    }
    for (let step = 0; step <= 40; step++) {
      ahead(150 - (115 * step) / 40)
      await sleep(200 / this.speed)
    }
    this.check("obstacle strong", statusText().includes("Haptic: obstacle ahead (1x, strong)"))
    await this.beat(3)
    course.release("ObstacleB")
    await this.glide(course, 330, 0, 12)

    caption("8. Arrival: a success pulse and a short rising tone")
    await this.glide(course, 450, 0, 14)
    await this.beat(8)
    this.check("arrived", statusText().includes("Arrived"))

    caption("Limits: vibration needs a paired phone, recognition is simulated")
    await this.beat(6)
    caption("Walk Guide - MIT licensed demo for Learn AR with SPECS")
    await this.beat(4)
    caption("")

    main.debugMuteAudio(false)
    const counts = main.debugCounts()
    this.check("pulse indicator matches pulses", counts.flashes === counts.haptic && counts.haptic > 20)
    const elapsed = getTime() - startedAt
    console.log("[Demo] elapsed " + elapsed.toFixed(1) + " s at speed " + this.speed + ", failed checks " + this.failures)
    expect(elapsed * this.speed >= MIN_SECONDS_AT_NORMAL_SPEED).toBe(true)
    expect(this.failures).toBe(0)
  }

  private async beat(seconds: number): Promise<void> {
    await sleep((seconds * 1000) / this.speed)
  }

  private async glide(course: DemoCourse, toForward: number, toLateral: number, seconds: number): Promise<void> {
    const from = course.current()
    const duration = seconds / this.speed
    const startedAt = getTime()
    while (true) {
      const t = Math.min(1, (getTime() - startedAt) / duration)
      const eased = t * t * (3 - 2 * t)
      course.pose(from.forward + (toForward - from.forward) * eased, from.lateral + (toLateral - from.lateral) * eased)
      if (t >= 1) {
        return
      }
      await nextFrame()
    }
  }

  private check(label: string, condition: boolean): void {
    if (!condition) {
      this.failures++
      console.warn("[Demo][check failed] " + label + " | status: " + statusText().replace(/\n/g, " | "))
    }
  }
}
