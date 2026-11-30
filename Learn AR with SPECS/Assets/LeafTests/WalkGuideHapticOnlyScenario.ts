import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {audioTrackAssigned, moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideHapticOnlyScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("ModeButtonHost")
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)
    moveTo("ObstacleA", user.x + user.fx * 40, user.z + user.fz * 40)
    await sleep(1500)

    expect(statusText().includes("Alerts: Haptic only")).toBe(true)
    expect(statusText().includes("Haptic: obstacle ahead (1x, strong)")).toBe(true)
    expect(audioTrackAssigned("ObstacleA")).toBe(false)
    expect(audioTrackAssigned("Target")).toBe(false)
  }
}
