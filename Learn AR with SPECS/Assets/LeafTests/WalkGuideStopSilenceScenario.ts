import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame, walkGuideMain} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideStopSilenceScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)
    moveTo("ObstacleA", user.x + user.fx * 40, user.z + user.fz * 40)
    await sleep(2000)

    const running = walkGuideMain().debugCounts()
    expect(running.audio > 0).toBe(true)
    expect(running.haptic > 0).toBe(true)

    await pressButton("StartButtonHost")
    const stopped = walkGuideMain().debugCounts()
    await sleep(2500)
    const later = walkGuideMain().debugCounts()

    expect(statusText()).toBe("")
    expect(later.audio).toBe(stopped.audio)
    expect(later.haptic).toBe(stopped.haptic)
  }
}
