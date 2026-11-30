import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideRestartScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("Target", user.x + user.fx * 70, user.z + user.fz * 70)
    await sleep(500)
    expect(statusText().includes("Arrived")).toBe(true)

    await pressButton("StartButtonHost")
    await sleep(500)
    expect(statusText().includes("Arrived")).toBe(false)
  }
}
