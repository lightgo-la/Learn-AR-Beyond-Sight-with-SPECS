import assert from "node:assert/strict"
import {test} from "node:test"
import {planGuidanceHaptic, readObstacle} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePlan"
import {
  PRACTICE_QUESTIONS,
  PracticeSession,
  allPracticeQuestions,
  practiceQuestion,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuidePractice"
import {
  SIGNAL_BARS,
  SIGNAL_BLINK_SECONDS,
  SIGNAL_CYCLE_SECONDS,
  SIGNAL_STOP_SECONDS,
  SIGNAL_WALK_SECONDS,
  signalState,
} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideSignal"
import {TAP_GROUP_MS, TapCounter} from "../Learn AR with SPECS/Assets/Scripts/WalkGuideTouch"

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

test("practice plays the same obstacle patterns as guidance", () => {
  const questions = allPracticeQuestions()
  assert.equal(questions.length, 9)
  const counts: {[side: string]: number} = {ahead: 1, left: 2, right: 3}
  const kinds: {[band: string]: string} = {near: "high", mid: "medium", far: "low"}
  for (const q of questions) {
    assert.equal(q.count, counts[q.side], q.label)
    assert.equal(q.kind, kinds[q.band], q.label)
  }
  // Spot check against the planner directly: an obstacle 80 cm to the left of a walker facing -z.
  const plan = planGuidanceHaptic(0, -1, readObstacle(0, -80, 0), true, 0, 0, 0)
  const q = practiceQuestion("left", "mid")
  assert.deepEqual([q.kind, q.count, q.duration, q.interval], [plan.kind, plan.count, plan.duration, plan.interval])
  assert.equal(q.key, "practice-" + plan.key)
})

test("a practice session asks a fixed number of questions, never the same twice in a row, and scores tap answers", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const session = new PracticeSession(seeded(seed))
    let previous = ""
    let expectedCorrect = 0
    for (let i = 0; i < PRACTICE_QUESTIONS; i++) {
      assert.equal(session.done(), false)
      const q = session.next()
      assert.ok(q, "question " + i)
      assert.notEqual(q.key, previous, "same pattern twice in a row")
      previous = q.key
      // Answer right on even questions, with a wrong count on odd ones.
      const taps = i % 2 === 0 ? q.count : (q.count % 3) + 1
      const result = session.answer(taps)
      assert.ok(result)
      assert.equal(result.correct, i % 2 === 0)
      assert.equal(result.taps, taps)
      if (result.correct) {
        expectedCorrect++
      }
      assert.equal(session.answer(1), null, "a question takes one answer")
    }
    assert.equal(session.next(), null)
    assert.equal(session.done(), true)
    assert.equal(session.asked, PRACTICE_QUESTIONS)
    assert.equal(session.correct, expectedCorrect)
  }
})

test("taps close together count as one answer; a pause ends it", () => {
  const taps = new TapCounter()
  assert.equal(taps.poll(0), 0)
  taps.tap(1000)
  taps.tap(1250)
  taps.tap(1500)
  assert.equal(taps.poll(1500 + TAP_GROUP_MS - 1), 0, "still waiting for more taps")
  assert.equal(taps.poll(1500 + TAP_GROUP_MS), 3)
  assert.equal(taps.poll(5000), 0, "a group is reported once")
  taps.tap(6000)
  assert.equal(taps.poll(6000 + TAP_GROUP_MS), 1)
  taps.tap(7000)
  taps.reset()
  assert.equal(taps.poll(9000), 0, "reset drops a group in progress")
})

test("signal cycle: stop, then walk with bars counting down and a blinking figure at the end", () => {
  assert.deepEqual(signalState(0), {stop: true, walk: false, bars: 0})
  assert.deepEqual(signalState(SIGNAL_STOP_SECONDS - 0.01), {stop: true, walk: false, bars: 0})
  assert.deepEqual(signalState(SIGNAL_STOP_SECONDS + 0.01), {stop: false, walk: true, bars: SIGNAL_BARS})
  let lastBars = SIGNAL_BARS
  let blinkedOff = false
  for (let t = SIGNAL_STOP_SECONDS; t < SIGNAL_CYCLE_SECONDS; t += 0.05) {
    const s = signalState(t)
    assert.equal(s.stop, false)
    assert.ok(s.bars <= lastBars && s.bars >= 1, "bars only go down and one stays lit until red, at " + t.toFixed(2))
    lastBars = s.bars
    const left = SIGNAL_CYCLE_SECONDS - t
    if (left > SIGNAL_BLINK_SECONDS) {
      assert.equal(s.walk, true, "steady walk figure before the blink, at " + t.toFixed(2))
    } else if (!s.walk) {
      blinkedOff = true
    }
  }
  assert.ok(blinkedOff, "the walk figure blinks near the end")
  assert.equal(SIGNAL_CYCLE_SECONDS, SIGNAL_STOP_SECONDS + SIGNAL_WALK_SECONDS)
  // Periodic, also for negative time.
  assert.deepEqual(signalState(3 + SIGNAL_CYCLE_SECONDS * 5), signalState(3))
  assert.deepEqual(signalState(-SIGNAL_CYCLE_SECONDS + 20), signalState(20))
})
