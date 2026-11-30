import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {moveTo, pressButton, statusText, userFrame, walkGuideMain} from "./WalkGuideLeafHelpers"

// The preview has no phone, so "Both" falls back to sound first and the warning sound reaches 150 cm.
// The 100 cm limit with a phone is checked by the QC rule for obstacleSoundRangeCm.
@component
export class WalkGuideObstacleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    await pressButton("StartButtonHost")

    const user = userFrame()
    const sounds = (): number => walkGuideMain().debugCounts().obstacleSounds
    moveTo("ObstacleB", user.x - user.fx * 1000, user.z - user.fz * 1000)

    // 2 m to the side: outside the sound range and outside the gaze. No warning sound at all.
    moveTo("ObstacleA", user.x - user.fz * 200, user.z + user.fx * 200)
    await sleep(300)
    const before = sounds()
    await sleep(1600)
    expect(sounds()).toBe(before)
    expect(statusText().includes("Obstacle ahead")).toBe(false)

    // 80 cm ahead: inside the range and the gaze. The sound repeats and the card names the distance.
    moveTo("ObstacleA", user.x + user.fx * 80, user.z + user.fz * 80)
    await sleep(1800)
    expect(statusText().includes("Obstacle ahead")).toBe(true)
    expect(sounds() >= before + 2).toBe(true)

    // Back out to 2 m: the sound stops and the line goes away.
    moveTo("ObstacleA", user.x - user.fz * 200, user.z + user.fx * 200)
    await sleep(900)
    const after = sounds()
    await sleep(1600)
    expect(sounds()).toBe(after)
    expect(statusText().includes("Obstacle ahead")).toBe(false)
  }
}
