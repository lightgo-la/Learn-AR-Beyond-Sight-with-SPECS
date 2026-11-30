import {
  GAZE_CONE_COS,
  HAPTIC_FAR_DEVIATION_CM,
  HAPTIC_MID_CM,
  HAPTIC_NEAR_CM,
  HAPTIC_OBSTACLE_DURATION,
  HAPTIC_ON_COURSE_INTERVAL,
  HAPTIC_ROUTE_DURATION,
  OBSTACLE_AUDIO_CM,
  OBSTACLE_SHOW_CM,
  OBSTACLE_WARN_CM,
} from "./WalkGuideConfig"
import {HapticKind, SIDE_LABEL, pulseCount, sideOf} from "./WalkGuideHaptics"
import {NoticeMode, audioActive, soundFirst} from "./WalkGuideMode"

export interface ObstacleReading {
  index: number
  dx: number
  dz: number
  distance: number
}

export interface HapticPlan {
  key: string
  kind: HapticKind
  count: number
  duration: number
  interval: number
  label: string
}

export function readObstacle(index: number, dx: number, dz: number): ObstacleReading {
  return {index: index, dx: dx, dz: dz, distance: Math.hypot(dx, dz)}
}

export function nearestWithin(readings: ObstacleReading[], rangeCm: number): ObstacleReading | null {
  let best: ObstacleReading | null = null
  for (const reading of readings) {
    if (reading.distance <= 0 || reading.distance >= rangeCm) {
      continue
    }
    if (best === null || reading.distance < best.distance) {
      best = reading
    }
  }
  return best
}

export function gazedDistance(readings: ObstacleReading[], forwardX: number, forwardZ: number): number | null {
  const forwardLength = Math.hypot(forwardX, forwardZ)
  if (forwardLength <= 0) {
    return null
  }
  let best: number | null = null
  for (const reading of readings) {
    if (reading.distance <= 0 || reading.distance >= OBSTACLE_SHOW_CM) {
      continue
    }
    const cos = (reading.dx * forwardX + reading.dz * forwardZ) / (reading.distance * forwardLength)
    if (cos >= GAZE_CONE_COS && (best === null || reading.distance < best)) {
      best = reading.distance
    }
  }
  return best
}

// How close an obstacle must be for the warning sound. Sound is kept to 100 cm while vibration carries the
// warning; when sound is the main channel (Sound only, or Both without a phone) it widens to 150 cm.
// Haptic only plays no sound at all.
export function obstacleSoundRangeCm(mode: NoticeMode, hapticReachable: boolean): number {
  if (!audioActive(mode)) {
    return 0
  }
  return soundFirst(mode, hapticReachable) ? OBSTACLE_WARN_CM : OBSTACLE_AUDIO_CM
}

export function isEmergency(nearest: ObstacleReading | null): boolean {
  return nearest !== null && nearest.distance <= HAPTIC_NEAR_CM
}

export function planGuidanceHaptic(
  forwardX: number,
  forwardZ: number,
  nearest: ObstacleReading | null,
  onCourse: boolean,
  deviation: number,
  routeDx: number,
  routeDz: number,
): HapticPlan {
  if (nearest !== null) {
    const side = sideOf(forwardX, forwardZ, nearest.dx, nearest.dz)
    const count = pulseCount(side)
    let band = "weak"
    let kind: HapticKind = "low"
    let interval = 1.5
    if (nearest.distance <= HAPTIC_NEAR_CM) {
      band = "strong"
      kind = "high"
      interval = 0.7
    } else if (nearest.distance <= HAPTIC_MID_CM) {
      band = "medium"
      kind = "medium"
      interval = 1.0
    }
    return {
      key: "obstacle-" + side + "-" + band,
      kind: kind,
      count: count,
      duration: HAPTIC_OBSTACLE_DURATION,
      interval: interval,
      label: "Haptic: obstacle " + SIDE_LABEL[side] + " (" + count + "x, " + band + ")",
    }
  }
  if (!onCourse) {
    const side = sideOf(forwardX, forwardZ, routeDx, routeDz)
    const count = pulseCount(side)
    const far = deviation > HAPTIC_FAR_DEVIATION_CM
    return {
      key: "route-" + side + "-" + (far ? "far" : "near"),
      kind: "tick",
      count: count,
      duration: HAPTIC_ROUTE_DURATION,
      interval: far ? 1.2 : 2.0,
      label: "Haptic: route " + SIDE_LABEL[side] + " (" + count + "x)",
    }
  }
  return {
    key: "on-course",
    kind: "select",
    count: 1,
    duration: HAPTIC_ROUTE_DURATION,
    interval: HAPTIC_ON_COURSE_INTERVAL,
    label: "Haptic: on course (1x, weak)",
  }
}
