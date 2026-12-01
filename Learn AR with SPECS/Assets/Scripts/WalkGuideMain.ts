import {
  ARRIVE_CM,
  ARRIVE_REARM_CM,
  HAPTIC_ARRIVAL_DURATION,
  HAPTIC_OBSTACLE_DURATION,
  HAPTIC_SCAN_LOST_DURATION,
  HAPTIC_SPACING,
  OBSTACLE_INTERVAL,
  OBSTACLE_WARN_CM,
  OFF_COURSE_INTERVAL,
  ON_COURSE_AUDIO_INTERVAL,
  ROAD_NAME,
  ROUTE_TOLERANCE_CM,
  SPATIAL_MAX_CM,
  SPATIAL_MIN_CM,
} from "./WalkGuideConfig"
import {HapticKind, HapticPlayer} from "./WalkGuideHaptics"
import {
  MODE_LABEL,
  MODE_ORDER,
  NoticeMode,
  audioActive,
  hapticActive,
  nextMode,
  soundFirst,
} from "./WalkGuideMode"
import {
  ObstacleReading,
  gazedDistance,
  isEmergency,
  nearestWithin,
  obstacleSoundRangeCm,
  planGuidanceHaptic,
  readObstacle,
} from "./WalkGuidePlan"
import {PRACTICE_FEEDBACK_SECONDS, PracticeAnswer, PracticeSession} from "./WalkGuidePractice"
import {RouteState, computeRoute} from "./WalkGuideRoute"
import {HandPointer, SCAN_LOOKAHEAD_CM, ScanResult, ScanTracker, classifyScan, scanBand} from "./WalkGuideScan"
import {PhoneInput, TapCounter} from "./WalkGuideTouch"
import {WalkGuideUI} from "./WalkGuideUI"

@component
export class WalkGuideMain extends BaseScriptComponent {
  @input
  cameraObject: SceneObject

  @input
  routeStart: SceneObject

  @input
  targetObject: SceneObject

  @input
  routeHint: SceneObject

  @input
  obstacles: SceneObject[]

  @input
  ui: WalkGuideUI

  private started: boolean = false
  private guiding: boolean = false
  private roadChecked: boolean = false
  private arrivalArmed: boolean = false
  private mode: NoticeMode = "both"
  private modeTouched: boolean = false

  private nextOffCourse: number = 0
  private nextObstacle: number = 0
  private nextOnCourseAudio: number = 0
  private nextScanAudio: number = 0
  private audioPulses: number = 0
  private obstacleSounds: number = 0
  private scanTracker: ScanTracker = new ScanTracker()
  private cueLabel: string = ""

  private practice: PracticeSession | null = null
  private practiceTaps: TapCounter = new TapCounter()
  private practiceNextAt: number = 0
  private practiceLines: string[] = []
  private audioMuted: boolean = false

  private haptics: HapticPlayer | null = null
  private phoneInput: PhoneInput | null = null
  private pointer: HandPointer | null = null

  private targetAudio: AudioComponent | null = null
  private hintAudio: AudioComponent | null = null
  private obstacleAudios: (AudioComponent | null)[] = []

  private onCourseTrack: AudioTrackAsset | null = null
  private offCourseTrack: AudioTrackAsset | null = null
  private obstacleTrack: AudioTrackAsset | null = null
  private arriveTrack: AudioTrackAsset | null = null

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  onPhoneTap(): void {
    if (this.practice) {
      // In practice the taps are the answer: as many taps as pulses felt.
      this.practiceTaps.tap(getTime() * 1000)
      return
    }
    const wasGuiding = this.guiding
    this.toggleGuide()
    if (wasGuiding) {
      this.confirmHaptic("low", 1)
    }
  }

  onPhoneLongPress(): void {
    if (this.practice) {
      this.endPractice(["Practice stopped"])
      this.confirmHaptic("low", 1)
      return
    }
    this.toggleMode()
    if (hapticActive(this.mode)) {
      this.confirmHaptic("select", MODE_ORDER.indexOf(this.mode) + 1)
    } else {
      this.pulse(this.targetAudio, this.onCourseTrack)
    }
  }

  // Starts practice, or ends it if it is running (Practice button).
  togglePractice(): void {
    if (this.practice) {
      this.endPractice(["Practice stopped"])
      return
    }
    if (this.guiding) {
      this.stopGuide()
    }
    this.practice = new PracticeSession()
    this.practiceTaps.reset()
    this.practiceNextAt = 0
    this.practiceLines = ["Practice: feel a pattern, then answer"]
  }

  // expected: pulse count of the pattern waiting for an answer, or 0 between questions.
  debugPracticeScore(): {asked: number; correct: number; running: boolean; expected: number} {
    const practice = this.practice
    return {
      asked: practice ? practice.asked : 0,
      correct: practice ? practice.correct : 0,
      running: practice !== null,
      expected: practice && practice.current ? practice.current.count : 0,
    }
  }

  // For recording the preview: on some machines the Lens Studio preview freezes for seconds while it plays
  // sounds. Muted, the Lens still decides every sound as usual but logs it ("[WalkGuideAudio] <track>")
  // instead of playing it, so the sound can be mixed into the recording afterwards. It also logs each
  // vibration ("[WalkGuidePulse] <kind>") so the video can show and sound the pulses the preview cannot send.
  debugMuteAudio(muted: boolean): void {
    this.audioMuted = muted
  }

  debugCounts(): {
    audio: number
    obstacleSounds: number
    haptic: number
    flashes: number
    errorPulses: number
    selectPulses: number
  } {
    return {
      audio: this.audioPulses,
      obstacleSounds: this.obstacleSounds,
      haptic: this.haptics ? this.haptics.pulsesEmitted : 0,
      errorPulses: this.haptics ? this.haptics.pulsesOf("error") : 0,
      selectPulses: this.haptics ? this.haptics.pulsesOf("select") : 0,
      flashes: this.ui ? this.ui.debugFlashes() : 0,
    }
  }

  private onStart(): void {
    if (!this.obstacles || this.obstacles.length === 0) {
      console.error("[WalkGuideMain] obstacles is not wired")
    }
    this.targetAudio = this.audioOf(this.targetObject)
    this.hintAudio = this.audioOf(this.routeHint)
    this.obstacleAudios = (this.obstacles || []).map((object) => this.audioOf(object))

    this.onCourseTrack = requireAsset("../GeneratedSFX/guide_on_course.wav") as AudioTrackAsset
    this.offCourseTrack = requireAsset("../GeneratedSFX/guide_off_course.wav") as AudioTrackAsset
    this.obstacleTrack = requireAsset("../GeneratedSFX/guide_obstacle.wav") as AudioTrackAsset
    this.arriveTrack = requireAsset("../GeneratedSFX/guide_arrive.wav") as AudioTrackAsset

    this.haptics = new HapticPlayer()
    this.haptics.setPulseListener((kind) => {
      if (this.ui) {
        this.ui.flashPulse(kind)
      }
      if (this.audioMuted) {
        console.log("[WalkGuidePulse] " + kind)
      }
    })
    this.pointer = new HandPointer()
    this.phoneInput = new PhoneInput(
      this.haptics.getController(),
      () => this.onPhoneTap(),
      () => this.onPhoneLongPress(),
    )

    if (this.ui) {
      this.ui.setHandlers(
        () => this.toggleGuide(),
        () => this.checkRoad(),
        () => this.toggleMode(),
        () => this.togglePractice(),
      )
    } else {
      console.error("[WalkGuideMain] ui is not wired")
    }

    this.started = true
  }

  private audioOf(object: SceneObject): AudioComponent | null {
    const audio = object.getComponent("Component.AudioComponent") as AudioComponent | null
    if (!audio) {
      console.error("[WalkGuideMain] " + object.name + " has no AudioComponent")
      return null
    }
    audio.playbackMode = Audio.PlaybackMode.LowLatency
    const spatial = audio.spatialAudio
    spatial.enabled = true
    spatial.positionEffect.enabled = true
    spatial.distanceEffect.enabled = true
    spatial.distanceEffect.type = Audio.DistanceCurveType.Linear
    spatial.distanceEffect.minDistance = SPATIAL_MIN_CM
    spatial.distanceEffect.maxDistance = SPATIAL_MAX_CM
    return audio
  }

  private toggleGuide(): void {
    if (this.practice) {
      this.endPractice([])
    }
    if (this.guiding) {
      this.stopGuide()
      return
    }
    this.guiding = true
    this.arrivalArmed = false
    this.nextOffCourse = 0
    this.nextObstacle = 0
    this.nextOnCourseAudio = 0
    this.nextScanAudio = 0
    this.scanTracker.reset()
    if (this.haptics) {
      this.haptics.resetPattern()
    }
  }

  private toggleMode(): void {
    this.mode = nextMode(this.mode)
    this.modeTouched = true
    if (this.haptics) {
      this.haptics.resetPattern()
      if (!hapticActive(this.mode)) {
        this.haptics.cancel()
      }
    }
    if (!audioActive(this.mode)) {
      this.stopAllAudio()
    }
    if (!this.guiding) {
      this.showStatus(this.idleLines())
    }
  }

  private stopGuide(): void {
    this.guiding = false
    this.stopAllAudio()
    if (this.haptics) {
      this.haptics.cancel()
    }
    this.showStatus(this.idleLines())
  }

  private checkRoad(): void {
    this.roadChecked = true
    if (!this.guiding) {
      this.showStatus(this.idleLines())
    }
  }

  private arrive(): void {
    this.guiding = false
    this.stopAllAudio()
    const lines = ["Arrived"]
    if (audioActive(this.mode)) {
      this.pulse(this.targetAudio, this.arriveTrack)
    }
    if (hapticActive(this.mode) && this.haptics) {
      this.haptics.cancel()
      this.haptics.play("success", 1, getTime(), HAPTIC_ARRIVAL_DURATION, HAPTIC_SPACING)
      lines.push("Haptic: arrival (success pattern)")
    }
    this.showStatus(lines)
  }

  private confirmHaptic(kind: HapticKind, count: number): void {
    if (this.haptics) {
      this.cueLabel = "Haptic: confirm (" + count + "x)"
      this.haptics.cue(kind, count, getTime(), 0.1, HAPTIC_SPACING)
    }
  }

  private idleLines(): string[] {
    const lines: string[] = []
    if (this.roadChecked) {
      lines.push("Road: " + ROAD_NAME)
    }
    if (this.modeTouched) {
      lines.push(this.modeLine())
    }
    return lines
  }

  private modeLine(): string {
    return "Alerts: " + MODE_LABEL[this.mode]
  }

  private showStatus(lines: string[]): void {
    if (this.ui) {
      this.ui.setStatus(lines.join("\n"))
    }
  }

  private stopAllAudio(): void {
    const audios = [this.targetAudio, this.hintAudio].concat(this.obstacleAudios)
    for (const audio of audios) {
      if (audio && audio.audioTrack && audio.isPlaying()) {
        audio.stop(false)
      }
    }
  }

  private pulse(audio: AudioComponent | null | undefined, track: AudioTrackAsset | null): void {
    if (!audio || !track) {
      return
    }
    if (this.audioMuted) {
      console.log("[WalkGuideAudio] " + track.name)
    } else {
      audio.audioTrack = track
      audio.play(1)
    }
    this.audioPulses++
    if (track === this.obstacleTrack) {
      this.obstacleSounds++
    }
  }

  private onUpdate(): void {
    if (!this.started) {
      return
    }
    const now = getTime()
    if (this.haptics) {
      this.haptics.update(now)
    }
    if (this.practice) {
      this.updatePractice(this.practice, now)
      return
    }
    if (!this.guiding) {
      return
    }

    const user = this.cameraObject.getTransform().getWorldPosition()
    const start = this.routeStart.getTransform().getWorldPosition()
    const target = this.targetObject.getTransform().getWorldPosition()
    const route = computeRoute(user.x, user.z, start.x, start.z, target.x, target.z, SCAN_LOOKAHEAD_CM)

    if (route.toTarget > ARRIVE_REARM_CM) {
      this.arrivalArmed = true
    }
    if (this.arrivalArmed && route.toTarget < ARRIVE_CM) {
      this.arrive()
      return
    }

    const onCourse = route.deviation <= ROUTE_TOLERANCE_CM
    const reachable = this.haptics !== null && this.haptics.isReachable()
    const sound = soundFirst(this.mode, reachable)

    const lines: string[] = [onCourse ? "On course" : "Off course: return to the route"]
    if (this.roadChecked) {
      lines.push("Road: " + ROAD_NAME)
    }

    this.updateRouteAudio(onCourse, route, start.y, sound, now)

    const forward = this.cameraObject.getTransform().getWorldRotation().multiplyVec3(vec3.back())
    const readings = this.obstacles.map((object, index) => {
      const position = object.getTransform().getWorldPosition()
      return readObstacle(index, position.x - user.x, position.z - user.z)
    })
    this.updateObstacleAudio(readings, reachable, now)

    const gazed = gazedDistance(readings, forward.x, forward.z)
    if (gazed !== null) {
      lines.push("Obstacle ahead: about " + Math.round(gazed / 10) / 10 + " m")
    }

    const scan = this.updateScan(readings, user, route, sound, now, lines)
    this.updateHaptic(scan, readings, forward, onCourse, route, user, now, lines)

    if (this.modeTouched) {
      lines.push(this.modeLine())
    }
    if (this.mode === "both" && !reachable) {
      lines.push("No haptic link: using sound")
    }
    this.showStatus(lines)
  }

  // Practice plays one obstacle pattern, repeating as it would on the street, until the phone taps answer it.
  // Practice always uses vibration (the pulse light echoes it), whatever the alert mode, because it teaches the vibration code.
  private updatePractice(practice: PracticeSession, now: number): void {
    const taps = this.practiceTaps.poll(now * 1000)
    const question = practice.current
    if (question) {
      if (taps > 0) {
        this.onPracticeAnswer(practice.answer(taps) as PracticeAnswer, now)
      } else if (this.haptics) {
        this.haptics.repeat(question.key, question.kind, question.count, question.duration, HAPTIC_SPACING, question.interval, now)
      }
    } else if (now >= this.practiceNextAt) {
      if (practice.asked >= practice.total) {
        this.endPractice(["Practice done: " + practice.correct + " of " + practice.total + " correct"])
        return
      }
      if (practice.next() === null) {
        this.endPractice([])
        return
      }
      if (this.haptics) {
        this.haptics.resetPattern()
      }
      this.practiceLines = [
        "Practice " + practice.asked + " of " + practice.total + ": which way is the obstacle?",
        "Answer with phone taps: 1 ahead, 2 left, 3 right",
      ]
    }
    const lines = this.practiceLines.slice()
    if (this.haptics && !this.haptics.isReachable()) {
      lines.push("No phone linked: the pulse light shows the pattern")
    }
    this.showStatus(lines)
  }

  private onPracticeAnswer(result: PracticeAnswer, now: number): void {
    const label = result.question.label
    if (this.haptics) {
      this.haptics.cancel()
      this.haptics.cue(result.correct ? "success" : "error", 1, now, HAPTIC_ARRIVAL_DURATION, HAPTIC_SPACING)
    }
    this.practiceLines = result.correct
      ? ["Correct: " + label]
      : ["Not quite: it was " + label, "You tapped " + result.taps + " time" + (result.taps === 1 ? "" : "s")]
    this.practiceNextAt = now + PRACTICE_FEEDBACK_SECONDS
  }

  private endPractice(lines: string[]): void {
    this.practice = null
    this.practiceTaps.reset()
    if (this.haptics) {
      this.haptics.cancel()
      this.haptics.resetPattern()
    }
    this.showStatus(lines.concat(this.idleLines()))
  }

  private updateRouteAudio(onCourse: boolean, route: RouteState, startY: number, sound: boolean, now: number): void {
    if (!onCourse) {
      this.routeHint.getTransform().setWorldPosition(new vec3(route.projX, startY, route.projZ))
      if (audioActive(this.mode) && now >= this.nextOffCourse) {
        this.pulse(this.hintAudio, this.offCourseTrack)
        this.nextOffCourse = now + OFF_COURSE_INTERVAL
      }
    } else if (sound && now >= this.nextOnCourseAudio) {
      this.pulse(this.targetAudio, this.onCourseTrack)
      this.nextOnCourseAudio = now + ON_COURSE_AUDIO_INTERVAL
    }
  }

  private updateObstacleAudio(readings: ObstacleReading[], reachable: boolean, now: number): void {
    const range = obstacleSoundRangeCm(this.mode, reachable)
    const nearest = range > 0 ? nearestWithin(readings, range) : null
    if (nearest && now >= this.nextObstacle) {
      this.pulse(this.obstacleAudios[nearest.index], this.obstacleTrack)
      this.nextObstacle = now + OBSTACLE_INTERVAL
    }
  }

  private updateScan(
    readings: ObstacleReading[],
    user: vec3,
    route: RouteState,
    sound: boolean,
    now: number,
    lines: string[],
  ): ScanResult | null {
    const heading = this.pointer ? this.pointer.read(user.x, user.z) : null
    if (this.scanTracker.update(heading !== null, now)) {
      this.onScanLost(now)
    }
    if (!heading) {
      if (this.scanTracker.showingLost(now)) {
        lines.push("Scan: arm out of view")
      }
      return null
    }
    const points = readings.map((reading) => ({x: user.x + reading.dx, z: user.z + reading.dz}))
    const scan = classifyScan(heading.x, heading.z, user.x, user.z, points, route.headingX, route.headingZ)
    lines.push(this.scanLine(scan))
    if (sound && now >= this.nextScanAudio) {
      if (scan.kind === "obstacle") {
        this.pulse(this.obstacleAudios[scan.index], this.obstacleTrack)
        this.nextScanAudio = now + scanBand(scan.distance).interval
      } else if (scan.kind === "route") {
        this.pulse(this.targetAudio, this.onCourseTrack)
        this.nextScanAudio = now + 1.0
      }
    }
    return scan
  }

  private updateHaptic(
    scan: ScanResult | null,
    readings: ObstacleReading[],
    forward: vec3,
    onCourse: boolean,
    route: RouteState,
    user: vec3,
    now: number,
    lines: string[],
  ): void {
    if (!hapticActive(this.mode)) {
      return
    }
    const nearest = nearestWithin(readings, OBSTACLE_WARN_CM)
    if (scan && !isEmergency(nearest)) {
      this.scanHaptic(scan, now)
      return
    }
    const urgent = isEmergency(nearest)
    if (!urgent && this.haptics && this.haptics.isHolding(now)) {
      lines.push(this.cueLabel)
      return
    }
    const plan = planGuidanceHaptic(
      forward.x,
      forward.z,
      nearest,
      onCourse,
      route.deviation,
      route.projX - user.x,
      route.projZ - user.z,
    )
    this.emitHaptic(plan.key, plan.kind, plan.count, plan.duration, plan.interval, now, urgent)
    lines.push(plan.label)
  }

  private scanLine(scan: ScanResult): string {
    if (scan.kind === "obstacle") {
      return "Scan: obstacle about " + Math.round(scan.distance / 10) / 10 + " m (" + scanBand(scan.distance).label + ")"
    }
    return scan.kind === "route" ? "Scan: route direction (confirm pulse)" : "Scan: clear"
  }

  private scanHaptic(scan: ScanResult, now: number): void {
    if (scan.kind === "obstacle") {
      const band = scanBand(scan.distance)
      this.emitHaptic("scan-obstacle-" + band.label, band.kind, 1, HAPTIC_OBSTACLE_DURATION, band.interval, now)
    } else if (scan.kind === "route") {
      this.emitHaptic("scan-route", "success", 1, 0.2, 1.0, now)
    } else if (this.haptics) {
      this.haptics.silence("scan-none", now)
    }
  }

  // The scanning hand left the camera view. One Error pulse tells the user the scan stopped,
  // so silence is not mistaken for "nothing there". Guidance pulses resume after the cue.
  private onScanLost(now: number): void {
    if (!hapticActive(this.mode) || !this.haptics) {
      return
    }
    this.cueLabel = "Haptic: arm out of view (error pattern)"
    this.haptics.cue("error", 1, now, HAPTIC_SCAN_LOST_DURATION, HAPTIC_SPACING)
  }

  private emitHaptic(
    key: string,
    kind: HapticKind,
    count: number,
    duration: number,
    interval: number,
    now: number,
    urgent: boolean = false,
  ): void {
    if (this.haptics) {
      this.haptics.repeat(key, kind, count, duration, HAPTIC_SPACING, interval, now, urgent)
    }
  }
}
