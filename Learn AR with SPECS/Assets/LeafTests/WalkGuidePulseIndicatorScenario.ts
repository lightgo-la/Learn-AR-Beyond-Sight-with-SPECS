import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, userFrame, walkGuideMain} from "./WalkGuideLeafHelpers"

@component
export class WalkGuidePulseIndicatorScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const main = walkGuideMain()
    const ui = main.ui
    const hidden = (): boolean =>
      !ui.pulseWeak.enabled && !ui.pulseMedium.enabled && !ui.pulseStrong.enabled && !ui.pulseSuccess.enabled
    expect(hidden()).toBe(true)

    await pressButton("StartButtonHost")
    const user = userFrame()
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)

    const watch = async (seconds: number): Promise<{[name: string]: boolean}> => {
      const seen = {weak: false, medium: false, strong: false}
      const until = getTime() + seconds
      while (getTime() < until) {
        seen.weak = seen.weak || ui.pulseWeak.enabled
        seen.medium = seen.medium || ui.pulseMedium.enabled
        seen.strong = seen.strong || ui.pulseStrong.enabled
        await nextFrame()
      }
      return seen
    }

    moveTo("ObstacleA", user.x - user.fz * 130, user.z + user.fx * 130)
    const weak = await watch(3)
    expect(weak.weak).toBe(true)
    expect(weak.strong).toBe(false)

    moveTo("ObstacleA", user.x + user.fz * 80, user.z - user.fx * 80)
    const medium = await watch(3)
    expect(medium.medium).toBe(true)

    moveTo("ObstacleA", user.x + user.fx * 40, user.z + user.fz * 40)
    const strong = await watch(3)
    expect(strong.strong).toBe(true)

    moveTo("ObstacleA", user.x - user.fx * 1000, user.z - user.fz * 1000)
    await sleep(500)
    const counts = main.debugCounts()
    expect(counts.flashes).toBe(counts.haptic)
    expect(counts.flashes > 5).toBe(true)

    const before = main.debugCounts().flashes
    await pressButton("StartButtonHost")
    await sleep(1500)
    expect(main.debugCounts().flashes).toBe(before)
    expect(hidden()).toBe(true)
  }
}
