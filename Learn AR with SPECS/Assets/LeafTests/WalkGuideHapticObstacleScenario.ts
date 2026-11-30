import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideHapticObstacleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)

    moveTo("ObstacleA", user.x + user.fx * 40, user.z + user.fz * 40)
    await sleep(500)
    expect(statusText().includes("Haptic: obstacle ahead (1x, strong)")).toBe(true)

    moveTo("ObstacleA", user.x + user.fz * 80, user.z - user.fx * 80)
    await sleep(500)
    expect(statusText().includes("Haptic: obstacle left (2x, medium)")).toBe(true)

    moveTo("ObstacleA", user.x - user.fz * 130, user.z + user.fx * 130)
    await sleep(500)
    expect(statusText().includes("Haptic: obstacle right (3x, weak)")).toBe(true)

    moveTo("ObstacleA", user.x - user.fx * 1000, user.z - user.fz * 1000)
    await sleep(500)
    expect(statusText().includes("Haptic: obstacle")).toBe(false)
    expect(statusText().includes("Haptic: on course")).toBe(true)
  }
}
