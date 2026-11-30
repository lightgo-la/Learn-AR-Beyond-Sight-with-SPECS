import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {TouchClassifier} from "../Scripts/WalkGuideTouch"
import {statusText, walkGuideMain} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideTouchScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const tap = new TouchClassifier()
    tap.feed("began", 1, 0.5, 0.5, 1000)
    expect(tap.feed("ended", 1, 0.5, 0.5, 1200)).toBe("tap")

    const longPress = new TouchClassifier()
    longPress.feed("began", 1, 0.5, 0.5, 1000)
    expect(longPress.feed("ended", 1, 0.5, 0.5, 1900)).toBe("longPress")

    const middle = new TouchClassifier()
    middle.feed("began", 1, 0.5, 0.5, 1000)
    expect(middle.feed("ended", 1, 0.5, 0.5, 1500)).toBe("none")

    const swipe = new TouchClassifier()
    swipe.feed("began", 1, 0.2, 0.5, 1000)
    swipe.feed("moved", 1, 0.6, 0.5, 1100)
    expect(swipe.feed("ended", 1, 0.6, 0.5, 1200)).toBe("none")

    const canceled = new TouchClassifier()
    canceled.feed("began", 1, 0.5, 0.5, 1000)
    expect(canceled.feed("canceled", 1, 0.5, 0.5, 1100)).toBe("none")

    const otherFinger = new TouchClassifier()
    otherFinger.feed("began", 1, 0.5, 0.5, 1000)
    expect(otherFinger.feed("ended", 2, 0.5, 0.5, 1100)).toBe("none")
    expect(otherFinger.feed("ended", 1, 0.5, 0.5, 1200)).toBe("tap")

    const main = walkGuideMain()
    main.onPhoneTap()
    await sleep(500)
    expect(statusText().includes("On course")).toBe(true)

    // While guiding, the 2-pulse confirmation for "Haptic only" holds off the guidance pattern until it is done.
    main.onPhoneLongPress()
    await sleep(100)
    expect(statusText().includes("Haptic: confirm (2x)")).toBe(true)
    await sleep(300)
    expect(statusText().includes("Alerts: Haptic only")).toBe(true)
    expect(statusText().includes("Haptic: confirm")).toBe(false)

    main.onPhoneTap()
    await sleep(300)
    expect(statusText().includes("On course")).toBe(false)
    expect(statusText().includes("Alerts: Haptic only")).toBe(true)
  }
}
