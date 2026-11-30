import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {audioTrackAssigned, moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideSoundOnlyScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("ModeButtonHost")
    await pressButton("ModeButtonHost")
    await pressButton("StartButtonHost")
    await sleep(1000)

    expect(statusText().includes("Alerts: Sound only")).toBe(true)
    expect(statusText().includes("Haptic:")).toBe(false)
    expect(audioTrackAssigned("Target")).toBe(true)

    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)
    moveTo("ObstacleA", user.x + user.fx * 80, user.z + user.fz * 80)
    await sleep(1000)

    expect(statusText().includes("Haptic:")).toBe(false)
    expect(audioTrackAssigned("ObstacleA")).toBe(true)
  }
}
