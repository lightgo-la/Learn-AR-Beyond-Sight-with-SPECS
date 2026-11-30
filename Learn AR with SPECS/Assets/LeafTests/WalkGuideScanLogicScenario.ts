import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {classifyScan, scanBand} from "../Scripts/WalkGuideScan"

@component
export class WalkGuideScanLogicScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(500)

    const ahead = classifyScan(0, -1, 0, 0, [{x: 0, z: -200}], 0, -1)
    expect(ahead.kind).toBe("obstacle")
    if (ahead.kind === "obstacle") {
      expect(ahead.index).toBe(0)
      expect(Math.round(ahead.distance)).toBe(200)
    }

    expect(classifyScan(0, -1, 0, 0, [{x: 100, z: -100}], 0, -1).kind).toBe("route")
    expect(classifyScan(1, 0, 0, 0, [], 0, -1).kind).toBe("none")
    expect(classifyScan(0, -1, 0, 0, [{x: 0, z: -400}], 0, -1).kind).toBe("route")

    const nearest = classifyScan(0, -1, 0, 0, [{x: 0, z: -250}, {x: 0, z: -120}], 0, -1)
    expect(nearest.kind).toBe("obstacle")
    if (nearest.kind === "obstacle") {
      expect(nearest.index).toBe(1)
    }

    const edgeIn = classifyScan(Math.sin((14 * Math.PI) / 180), -Math.cos((14 * Math.PI) / 180), 0, 0, [{x: 0, z: -200}], 0, -1)
    expect(edgeIn.kind).toBe("obstacle")
    const edgeOut = classifyScan(Math.sin((17 * Math.PI) / 180), -Math.cos((17 * Math.PI) / 180), 0, 0, [{x: 0, z: -200}], 0, -1)
    expect(edgeOut.kind).toBe("none")

    expect(scanBand(80).label).toBe("strong")
    expect(scanBand(150).label).toBe("medium")
    expect(scanBand(280).label).toBe("weak")
  }
}
