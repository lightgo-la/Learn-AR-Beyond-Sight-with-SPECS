import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PRACTICE_QUESTIONS} from "../Scripts/WalkGuidePractice"
import {positionOf, pressButton, statusText, walkGuideMain} from "./WalkGuideLeafHelpers"

// Practice mode: the Practice button starts it, each pattern is answered by phone taps (simulated here),
// a wrong count is scored as wrong, the session ends with a score, and a long press or Start/Stop leaves it.
@component
export class WalkGuidePracticeScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const main = walkGuideMain()

    // The Practice button sits beside Alert mode, one button width apart.
    const gap = positionOf("PracticeButtonHost").x - positionOf("ModeButtonHost").x
    expect(Math.abs(gap - 24) < 0.01).toBe(true)

    await pressButton("PracticeButtonHost")
    await sleep(300)
    expect(main.debugPracticeScore().running).toBe(true)
    expect(statusText().includes("Practice 1 of " + PRACTICE_QUESTIONS)).toBe(true)
    expect(statusText().includes("Answer with phone taps")).toBe(true)

    for (let i = 0; i < PRACTICE_QUESTIONS; i++) {
      const score = main.debugPracticeScore()
      expect(score.asked).toBe(i + 1)
      const expected = score.expected
      expect(expected >= 1 && expected <= 3).toBe(true)
      // The pattern repeats until answered: within the longest repeat interval (1.5 s) at least one more
      // full group of pulses arrives.
      const before = main.debugCounts().haptic
      await sleep(1700)
      expect(main.debugCounts().haptic - before >= expected).toBe(true)

      // Question 2 is answered with a wrong count.
      const wrong = i === 1
      const taps = wrong ? (expected % 3) + 1 : expected
      for (let t = 0; t < taps; t++) {
        main.onPhoneTap()
        await sleep(150)
      }
      await sleep(900)
      expect(statusText().includes(wrong ? "Not quite: it was" : "Correct: obstacle")).toBe(true)
      expect(main.debugPracticeScore().expected).toBe(0)
      await sleep(2700)
    }
    expect(statusText().includes("Practice done: " + (PRACTICE_QUESTIONS - 1) + " of " + PRACTICE_QUESTIONS + " correct")).toBe(true)
    expect(main.debugPracticeScore().running).toBe(false)

    // A long press leaves practice.
    await pressButton("PracticeButtonHost")
    await sleep(300)
    expect(main.debugPracticeScore().running).toBe(true)
    main.onPhoneLongPress()
    await sleep(300)
    expect(main.debugPracticeScore().running).toBe(false)
    expect(statusText().includes("Practice stopped")).toBe(true)

    // Start/Stop leaves practice and starts guidance.
    await pressButton("PracticeButtonHost")
    await sleep(300)
    await pressButton("StartButtonHost")
    await sleep(500)
    expect(main.debugPracticeScore().running).toBe(false)
    expect(statusText().includes("On course")).toBe(true)
    await pressButton("StartButtonHost")
  }
}
