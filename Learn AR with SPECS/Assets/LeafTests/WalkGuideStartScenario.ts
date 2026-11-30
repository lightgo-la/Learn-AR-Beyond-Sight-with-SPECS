import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {pressButton, placeUser, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideStartScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    placeUser(0, 40)
    await pressButton("StartButtonHost")
    await sleep(500)
    expect(statusText().includes("맞는 길")).toBe(true)
    expect(statusText().includes("진동: 맞는 길 (1회·약)")).toBe(true)
  }
}
