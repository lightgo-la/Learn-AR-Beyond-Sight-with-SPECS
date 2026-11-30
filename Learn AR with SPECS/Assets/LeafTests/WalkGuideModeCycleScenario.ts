import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {pressButton, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideModeCycleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("알림: 진동만")).toBe(true)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("알림: 소리만")).toBe(true)

    await pressButton("ModeButtonHost")
    expect(statusText().includes("알림: 둘 다")).toBe(true)
  }
}
