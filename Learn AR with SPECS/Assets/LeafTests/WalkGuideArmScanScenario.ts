import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame, walkGuideMain} from "./WalkGuideLeafHelpers"

const OFFSET_DEGREES = 20

@component
export class WalkGuideArmScanScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    const rightX = -user.fz
    const rightZ = user.fx
    const cos = Math.cos((OFFSET_DEGREES * Math.PI) / 180)
    const sin = Math.sin((OFFSET_DEGREES * Math.PI) / 180)

    moveTo("RouteStart", user.x, user.z)
    moveTo("Target", user.x + user.fx * 500, user.z + user.fz * 500)
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)
    moveTo("ObstacleA", user.x + user.fx * 150, user.z + user.fz * 150)

    const right = LeafHandInteractor.get("right")
    await right.hand.makeGesture("neutral")
    await right.hand.setScreenPosition(new vec2(0.5, 0.5), 50)
    await sleep(800)
    expect(statusText().includes("Scan: obstacle")).toBe(true)
    expect(statusText().includes("(medium)")).toBe(true)

    moveTo(
      "ObstacleA",
      user.x + user.fx * 150 * cos + rightX * 150 * sin,
      user.z + user.fz * 150 * cos + rightZ * 150 * sin,
    )
    await sleep(700)
    expect(statusText().includes("Scan: route direction")).toBe(true)
    expect(statusText().includes("Scan: obstacle")).toBe(false)

    await right.hand.setScreenPosition(new vec2(0.97, 0.5), 50)
    await sleep(800)
    expect(statusText().includes("Scan: obstacle")).toBe(true)

    // The hand leaves the camera view: the scan line turns into "arm out of view" and one Error pulse is sent.
    const errorsBefore = walkGuideMain().debugCounts().errorPulses
    await right.hand.hide()
    await sleep(600)
    expect(statusText().includes("Scan: arm out of view")).toBe(true)
    expect(walkGuideMain().debugCounts().errorPulses).toBe(errorsBefore + 1)

    await sleep(1600)
    expect(statusText().includes("Scan:")).toBe(false)
    expect(walkGuideMain().debugCounts().errorPulses).toBe(errorsBefore + 1)
  }
}
