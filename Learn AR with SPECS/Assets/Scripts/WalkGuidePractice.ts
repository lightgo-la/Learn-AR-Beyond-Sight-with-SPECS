// Practice mode: learn the code inside the Lens before walking. The Lens plays a real obstacle pattern
// and the user answers the direction with the same number of phone taps they felt (1 ahead, 2 left,
// 3 right). The patterns come from planGuidanceHaptic, so practice and guidance cannot drift apart.
import {HapticKind, SIDE_LABEL, Side} from "./WalkGuideHaptics"
import {planGuidanceHaptic, readObstacle} from "./WalkGuidePlan"

export const PRACTICE_QUESTIONS = 6
// Pause after an answer, so the success or error cue is felt on its own before the next pattern.
export const PRACTICE_FEEDBACK_SECONDS = 2.5

export type PracticeBand = "near" | "mid" | "far"

export interface PracticeQuestion {
  side: Side
  band: PracticeBand
  key: string
  kind: HapticKind
  count: number
  duration: number
  interval: number
  label: string
}

export interface PracticeAnswer {
  correct: boolean
  taps: number
  question: PracticeQuestion
}

const SIDES: [Side, number, number][] = [
  ["ahead", 0, -1],
  ["left", -1, 0],
  ["right", 1, 0],
]
const BANDS: [PracticeBand, number][] = [
  ["near", 40],
  ["mid", 80],
  ["far", 130],
]

// The obstacle pattern for one side and distance band, as the user facing -z would feel it.
export function practiceQuestion(side: Side, band: PracticeBand): PracticeQuestion {
  const direction = SIDES.filter((s) => s[0] === side)[0]
  const distance = BANDS.filter((b) => b[0] === band)[0][1]
  const plan = planGuidanceHaptic(0, -1, readObstacle(0, direction[1] * distance, direction[2] * distance), true, 0, 0, 0)
  return {
    side: side,
    band: band,
    key: "practice-" + plan.key,
    kind: plan.kind,
    count: plan.count,
    duration: plan.duration,
    interval: plan.interval,
    label: "obstacle " + SIDE_LABEL[side] + ", " + band + " (" + plan.count + "x)",
  }
}

export function allPracticeQuestions(): PracticeQuestion[] {
  const all: PracticeQuestion[] = []
  for (const side of SIDES) {
    for (const band of BANDS) {
      all.push(practiceQuestion(side[0], band[0]))
    }
  }
  return all
}

export class PracticeSession {
  asked: number = 0
  correct: number = 0
  current: PracticeQuestion | null = null

  private pool: PracticeQuestion[] = allPracticeQuestions()
  private lastKey: string = ""
  private random: () => number

  constructor(random: () => number = Math.random, readonly total: number = PRACTICE_QUESTIONS) {
    this.random = random
  }

  done(): boolean {
    return this.current === null && this.asked >= this.total
  }

  // Picks the next pattern at random, never the same one twice in a row.
  next(): PracticeQuestion | null {
    if (this.asked >= this.total) {
      this.current = null
      return null
    }
    const choices = this.pool.filter((q) => q.key !== this.lastKey)
    this.current = choices[Math.min(choices.length - 1, Math.floor(this.random() * choices.length))]
    this.lastKey = this.current.key
    this.asked++
    return this.current
  }

  answer(taps: number): PracticeAnswer | null {
    const question = this.current
    if (question === null) {
      return null
    }
    const correct = taps === question.count
    if (correct) {
      this.correct++
    }
    this.current = null
    return {correct: correct, taps: taps, question: question}
  }
}
