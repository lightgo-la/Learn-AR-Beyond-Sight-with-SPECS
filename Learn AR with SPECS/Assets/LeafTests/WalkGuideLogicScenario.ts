import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {nextMode, soundFirst} from "../Scripts/WalkGuideMode"
import {gazedDistance, nearestWithin, planGuidanceHaptic, readObstacle} from "../Scripts/WalkGuidePlan"
import {computeRoute} from "../Scripts/WalkGuideRoute"

@component
export class WalkGuideLogicScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(500)

    const onRoute = computeRoute(0, 0, 0, 0, 0, -500, 150)
    expect(onRoute.progress).toBe(0)
    expect(onRoute.deviation).toBe(0)
    expect(onRoute.toTarget).toBe(500)
    expect(onRoute.headingZ).toBe(-1)

    const side = computeRoute(100, -250, 0, 0, 0, -500, 150)
    expect(side.progress).toBe(0.5)
    expect(side.projX).toBe(0)
    expect(side.projZ).toBe(-250)
    expect(side.deviation).toBe(100)
    expect(side.headingX < 0 && side.headingZ < 0).toBe(true)

    const past = computeRoute(0, -700, 0, 0, 0, -500, 150)
    expect(past.progress).toBe(1)
    expect(past.projZ).toBe(-500)
    expect(past.toTarget).toBe(200)

    const flat = computeRoute(10, 10, 0, 0, 0, 0, 150)
    expect(isNaN(flat.deviation) || isNaN(flat.headingX) || isNaN(flat.headingZ)).toBe(false)

    const ahead = planGuidanceHaptic(0, -1, readObstacle(0, 0, -40), true, 0, 0, 0)
    expect(ahead.key).toBe("obstacle-ahead-strong")
    expect(ahead.label).toBe("Haptic: obstacle ahead (1x, strong)")
    const left = planGuidanceHaptic(0, -1, readObstacle(0, -80, 0), true, 0, 0, 0)
    expect(left.label).toBe("Haptic: obstacle left (2x, medium)")
    const right = planGuidanceHaptic(0, -1, readObstacle(0, 130, 0), true, 0, 0, 0)
    expect(right.label).toBe("Haptic: obstacle right (3x, weak)")

    const offNear = planGuidanceHaptic(0, -1, null, false, 120, 50, 0)
    expect(offNear.key).toBe("route-right-near")
    expect(offNear.count).toBe(3)
    const offFar = planGuidanceHaptic(0, -1, null, false, 200, -50, 0)
    expect(offFar.key).toBe("route-left-far")
    expect(planGuidanceHaptic(0, -1, null, true, 0, 0, 0).key).toBe("on-course")

    const readings = [readObstacle(0, 0, -250), readObstacle(1, 0, -120), readObstacle(2, 300, 0)]
    expect(nearestWithin(readings, 150)?.index).toBe(1)
    expect(nearestWithin(readings, 100) === null).toBe(true)
    expect(gazedDistance(readings, 0, -1)).toBe(120)
    expect(gazedDistance([readObstacle(0, -100, -100)], 0, -1) === null).toBe(true)

    expect(soundFirst("both", false)).toBe(true)
    expect(soundFirst("both", true)).toBe(false)
    expect(soundFirst("sound", true)).toBe(true)
    expect(soundFirst("haptic", false)).toBe(false)
    expect(nextMode("both")).toBe("haptic")
    expect(nextMode("haptic")).toBe("sound")
    expect(nextMode("sound")).toBe("both")
  }
}
