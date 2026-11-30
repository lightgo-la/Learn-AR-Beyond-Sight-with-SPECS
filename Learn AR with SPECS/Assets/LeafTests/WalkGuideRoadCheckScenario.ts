import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {pressButton, placeUser, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideRoadCheckScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    placeUser(0, 40)
    await pressButton("CheckButtonHost")
    await sleep(300)
    expect(statusText().includes("현재 길")).toBe(true)
  }
}
