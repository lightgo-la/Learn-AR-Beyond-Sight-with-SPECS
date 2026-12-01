import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {SIGNAL_BARS, SIGNAL_CYCLE_SECONDS, SignalState, signalState} from "../Scripts/WalkGuideSignal"

function same(a: SignalState, b: SignalState): boolean {
  return a.stop === b.stop && a.walk === b.walk && a.bars === b.bars
}

// Every SceneObject in the scene with this name, depth first.
function allNamed(name: string): SceneObject[] {
  const out: SceneObject[] = []
  const visit = (object: SceneObject): void => {
    if (object.name === name) {
      out.push(object)
    }
    for (let i = 0; i < object.getChildrenCount(); i++) {
      visit(object.getChild(i))
    }
  }
  for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
    visit(global.scene.getRootObject(i))
  }
  return out
}

// The two signal heads (across the road and on the near pole) follow the signal cycle: stop, walk with the
// countdown bars going out, a blinking walk figure, and both heads always show the same phase.
@component
export class WalkGuideSignalScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const stops = allNamed("SignalStopLamp")
    const walks = allNamed("SignalWalkLamp")
    expect(stops.length).toBe(2)
    expect(walks.length).toBe(2)
    const bars: SceneObject[][] = []
    for (let i = 0; i < SIGNAL_BARS; i++) {
      const found = allNamed("SignalBar" + i)
      expect(found.length).toBe(2)
      bars.push(found)
    }

    let sawStop = false
    let sawWalk = false
    let sawBlinkOff = false
    let mismatches = 0
    const samples = Math.ceil(SIGNAL_CYCLE_SECONDS / 0.4) + 3
    for (let n = 0; n < samples; n++) {
      await sleep(400)
      const now = getTime()
      for (let head = 0; head < 2; head++) {
        let lit = 0
        for (let i = 0; i < SIGNAL_BARS; i++) {
          if (bars[i][head].enabled) {
            lit++
          }
        }
        const shown: SignalState = {stop: stops[head].enabled, walk: walks[head].enabled, bars: lit}
        // The scenery switches lamps in its own update, which may run before or after this check in a frame.
        if (!same(shown, signalState(now)) && !same(shown, signalState(now - 0.1))) {
          mismatches++
          console.warn("[SignalScenario] head " + head + " shows " + JSON.stringify(shown) + " at " + now.toFixed(2))
        }
        sawStop = sawStop || shown.stop
        sawWalk = sawWalk || shown.walk
        sawBlinkOff = sawBlinkOff || (!shown.stop && !shown.walk && shown.bars > 0)
      }
    }
    expect(mismatches).toBe(0)
    expect(sawStop).toBe(true)
    expect(sawWalk).toBe(true)
    expect(sawBlinkOff).toBe(true)
  }
}
