import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {audioTrackAssigned, pressButton, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideNoPhoneFallbackScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")
    await sleep(800)

    expect(statusText().includes("No haptic link: using sound")).toBe(true)
    expect(audioTrackAssigned("Target")).toBe(true)

    await pressButton("ModeButtonHost")
    await sleep(500)
    expect(statusText().includes("Alerts: Haptic only")).toBe(true)
    expect(statusText().includes("No haptic link")).toBe(false)
  }
}
