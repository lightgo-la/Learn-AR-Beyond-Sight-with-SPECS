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

    expect(statusText().includes("진동 없음: 소리로 대체")).toBe(true)
    expect(audioTrackAssigned("Target")).toBe(true)

    await pressButton("ModeButtonHost")
    await sleep(500)
    expect(statusText().includes("알림: 진동만")).toBe(true)
    expect(statusText().includes("진동 없음")).toBe(false)
  }
}
