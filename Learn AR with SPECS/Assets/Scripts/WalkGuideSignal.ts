// Timing of the pedestrian signals in the scenery. This is set dressing, not guidance: the Lens does not
// read the signal. Like a Korean signal, the walking figure lights with a bar display of the remaining
// crossing time; the bars go out one by one and the figure blinks in the last part of the green.
export const SIGNAL_STOP_SECONDS = 14
export const SIGNAL_WALK_SECONDS = 16
export const SIGNAL_BLINK_SECONDS = 8
export const SIGNAL_BARS = 10
export const SIGNAL_CYCLE_SECONDS = SIGNAL_STOP_SECONDS + SIGNAL_WALK_SECONDS

export interface SignalState {
  stop: boolean
  walk: boolean
  bars: number
}

export function signalState(seconds: number): SignalState {
  const t = ((seconds % SIGNAL_CYCLE_SECONDS) + SIGNAL_CYCLE_SECONDS) % SIGNAL_CYCLE_SECONDS
  if (t < SIGNAL_STOP_SECONDS) {
    return {stop: true, walk: false, bars: 0}
  }
  const left = SIGNAL_WALK_SECONDS - (t - SIGNAL_STOP_SECONDS)
  const bars = Math.min(SIGNAL_BARS, Math.ceil((left / SIGNAL_WALK_SECONDS) * SIGNAL_BARS))
  // Blink at 1 Hz, lit for the first half of each second.
  const blinking = left <= SIGNAL_BLINK_SECONDS
  const walk = !blinking || left % 1 > 0.5
  return {stop: false, walk: walk, bars: bars}
}
