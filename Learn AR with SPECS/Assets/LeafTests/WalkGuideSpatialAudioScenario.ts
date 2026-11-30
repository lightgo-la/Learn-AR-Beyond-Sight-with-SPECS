import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"

@component
export class WalkGuideSpatialAudioScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    for (const name of ["Target", "RouteHint", "ObstacleA", "ObstacleB"]) {
      const audio = findSceneObjectByName(name).getComponent("Component.AudioComponent") as AudioComponent
      const spatial = audio.spatialAudio
      expect(spatial.enabled).toBe(true)
      expect(spatial.positionEffect.enabled).toBe(true)
      expect(spatial.distanceEffect.enabled).toBe(true)
      expect(spatial.distanceEffect.maxDistance >= 600).toBe(true)
    }

    const listener = findSceneObjectByName("Camera Object").getComponent("Component.AudioListenerComponent")
    expect(isNull(listener)).toBe(false)
  }
}
