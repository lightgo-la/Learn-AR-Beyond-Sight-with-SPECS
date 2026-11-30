import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, positionOf, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideOffCourseScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    const lateralX = -user.fz
    const lateralZ = user.fx

    const startX = user.x + lateralX * 150
    const startZ = user.z + lateralZ * 150
    moveTo("RouteStart", startX, startZ)
    moveTo("Target", startX + user.fx * 500, startZ + user.fz * 500)
    await sleep(500)
    expect(statusText().includes("Off course")).toBe(true)
    const hint = positionOf("RouteHint")
    expect(Math.abs(hint.x - startX) < 5).toBe(true)
    expect(Math.abs(hint.z - startZ) < 5).toBe(true)

    moveTo("RouteStart", user.x, user.z)
    moveTo("Target", user.x + user.fx * 500, user.z + user.fz * 500)
    await sleep(500)
    expect(statusText().includes("On course")).toBe(true)
  }
}
