import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideHapticRouteScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("ObstacleA", user.x - user.fx * 1000, user.z - user.fz * 1000)
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)

    this.layRoute(user.x - user.fz * 150, user.z + user.fx * 150, user.fx, user.fz)
    await sleep(500)
    expect(statusText().includes("Haptic: route right (3x)")).toBe(true)

    this.layRoute(user.x + user.fz * 200, user.z - user.fx * 200, user.fx, user.fz)
    await sleep(500)
    expect(statusText().includes("Haptic: route left (2x)")).toBe(true)

    this.layRoute(user.x, user.z, user.fx, user.fz)
    await sleep(500)
    expect(statusText().includes("Haptic: on course (1x, weak)")).toBe(true)
  }

  private layRoute(startX: number, startZ: number, forwardX: number, forwardZ: number): void {
    moveTo("RouteStart", startX, startZ)
    moveTo("Target", startX + forwardX * 500, startZ + forwardZ * 500)
  }
}
