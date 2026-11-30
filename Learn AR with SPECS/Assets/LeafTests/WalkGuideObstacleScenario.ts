import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {audioTrackAssigned, moveTo, pressButton, statusText, userFrame} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideObstacleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)

    moveTo("ObstacleA", user.x + user.fx * 80, user.z + user.fz * 80)
    await sleep(500)
    expect(statusText().includes("Obstacle ahead")).toBe(true)
    expect(audioTrackAssigned("ObstacleA")).toBe(true)

    moveTo("ObstacleA", user.x - user.fz * 200, user.z + user.fx * 200)
    await sleep(500)
    expect(statusText().includes("Obstacle ahead")).toBe(false)
  }
}
