import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {pressButton, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideModeCycleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("Alerts: Haptic only")).toBe(true)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("Alerts: Sound only")).toBe(true)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("Alerts: Both")).toBe(true)
  }
}
