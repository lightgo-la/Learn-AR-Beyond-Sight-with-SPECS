import {HapticKind, HapticPlayer, SIDE_LABEL, pulseCount, sideOf} from "./WalkGuideHaptics"
import {
  HandPointer,
  SCAN_LOOKAHEAD_CM,
  ScanPoint,
  ScanResult,
  classifyScan,
  scanBand,
} from "./WalkGuideScan"
import {PhoneInput} from "./WalkGuideTouch"
import {WalkGuideUI} from "./WalkGuideUI"

type NoticeMode = "both" | "haptic" | "sound"

const MODE_ORDER: NoticeMode[] = ["both", "haptic", "sound"]
const MODE_LABEL: {[mode: string]: string} = {both: "둘 다", haptic: "진동만", sound: "소리만"}
const ON_COURSE_AUDIO_INTERVAL = 3.0

const ROAD_NAME = "테스트 보도 (프리뷰 흉내)"
const ROUTE_TOLERANCE_CM = 80
const ARRIVE_CM = 100
const OBSTACLE_WARN_CM = 150
const OBSTACLE_SHOW_CM = 300
const GAZE_CONE_COS = Math.cos((30 * Math.PI) / 180)
const ARRIVE_REARM_CM = 150
const SPATIAL_MIN_CM = 50
const SPATIAL_MAX_CM = 1500

const OFF_COURSE_INTERVAL = 1.2
const OBSTACLE_AUDIO_CM = 100
const OBSTACLE_INTERVAL = 0.8

const HAPTIC_NEAR_CM = 50
const HAPTIC_MID_CM = 100
const HAPTIC_FAR_DEVIATION_CM = 150
const HAPTIC_SPACING = 0.18
const HAPTIC_ROUTE_DURATION = 0.08
const HAPTIC_OBSTACLE_DURATION = 0.12
const HAPTIC_ON_COURSE_INTERVAL = 3.0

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
  obstacleA: SceneObject

  @input
  obstacleB: SceneObject

  @input
  ui: WalkGuideUI

  private started: boolean = false
  private guiding: boolean = false
  private roadChecked: boolean = false
  private arrivalArmed: boolean = false
  private nextOffCourse: number = 0
  private nextObstacle: number = 0
  private nextHaptic: number = 0
  private nextOnCourseAudio: number = 0
  private hapticKey: string = ""
  private mode: NoticeMode = "both"
  private modeTouched: boolean = false

  private haptics: HapticPlayer | null = null
  private phoneInput: PhoneInput | null = null
  private pointer: HandPointer | null = null
  private nextScanAudio: number = 0
  private audioPulses: number = 0

  private targetAudio: AudioComponent | null = null
  private hintAudio: AudioComponent | null = null
  private obstacleAudioA: AudioComponent | null = null
  private obstacleAudioB: AudioComponent | null = null

  private onCourseTrack: AudioTrackAsset | null = null
  private offCourseTrack: AudioTrackAsset | null = null
  private obstacleTrack: AudioTrackAsset | null = null
  private arriveTrack: AudioTrackAsset | null = null

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    this.targetAudio = this.audioOf(this.targetObject)
    this.hintAudio = this.audioOf(this.routeHint)
    this.obstacleAudioA = this.audioOf(this.obstacleA)
    this.obstacleAudioB = this.audioOf(this.obstacleB)

    this.onCourseTrack = requireAsset("../GeneratedSFX/guide_on_course.wav") as AudioTrackAsset
    this.offCourseTrack = requireAsset("../GeneratedSFX/guide_off_course.wav") as AudioTrackAsset
    this.obstacleTrack = requireAsset("../GeneratedSFX/guide_obstacle.wav") as AudioTrackAsset
    this.arriveTrack = requireAsset("../GeneratedSFX/guide_arrive.wav") as AudioTrackAsset

    this.haptics = new HapticPlayer()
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
    if (this.guiding) {
      this.stopGuide()
    } else {
      this.guiding = true
      this.arrivalArmed = false
      this.nextOffCourse = 0
      this.nextObstacle = 0
      this.nextHaptic = 0
      this.nextOnCourseAudio = 0
      this.nextScanAudio = 0
      this.hapticKey = ""
    }
  }

  onPhoneTap(): void {
    const wasGuiding = this.guiding
    this.toggleGuide()
    if (wasGuiding) {
      this.confirmHaptic("low", 1)
    }
  }

  onPhoneLongPress(): void {
    this.toggleMode()
    if (this.hapticOn()) {
      this.confirmHaptic("select", MODE_ORDER.indexOf(this.mode) + 1)
    } else {
      this.pulse(this.targetAudio, this.onCourseTrack)
    }
  }

  debugCounts(): {audio: number; haptic: number} {
    return {audio: this.audioPulses, haptic: this.haptics ? this.haptics.pulsesEmitted : 0}
  }

  private confirmHaptic(kind: HapticKind, count: number): void {
    if (this.haptics) {
      this.haptics.cancel()
      this.haptics.play(kind, count, getTime(), 0.1, HAPTIC_SPACING)
    }
  }

  private hapticOn(): boolean {
    return this.mode !== "sound"
  }

  private audioOn(): boolean {
    return this.mode !== "haptic"
  }

  private modeLine(): string {
    return "알림: " + MODE_LABEL[this.mode]
  }

  private idleLines(): string[] {
    const lines: string[] = []
    if (this.roadChecked) {
      lines.push("현재 길: " + ROAD_NAME)
    }
    if (this.modeTouched) {
      lines.push(this.modeLine())
    }
    return lines
  }

  private toggleMode(): void {
    this.mode = MODE_ORDER[(MODE_ORDER.indexOf(this.mode) + 1) % MODE_ORDER.length]
    this.modeTouched = true
    this.hapticKey = ""
    this.nextHaptic = 0
    if (!this.hapticOn() && this.haptics) {
      this.haptics.cancel()
    }
    if (!this.audioOn()) {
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
    const lines = ["도착했습니다"]
    if (this.audioOn()) {
      this.pulse(this.targetAudio, this.arriveTrack)
    }
    if (this.hapticOn() && this.haptics) {
      this.haptics.cancel()
      this.haptics.play("success", 1, getTime(), 0.3, HAPTIC_SPACING)
      lines.push("진동: 도착 (성공 패턴)")
    }
    this.showStatus(lines)
  }

  private stopAllAudio(): void {
    const audios = [this.targetAudio, this.hintAudio, this.obstacleAudioA, this.obstacleAudioB]
    for (const audio of audios) {
      if (audio && audio.audioTrack && audio.isPlaying()) {
        audio.stop(false)
      }
    }
  }

  private pulse(audio: AudioComponent | null, track: AudioTrackAsset | null): void {
    if (!audio || !track) {
      return
    }
    audio.audioTrack = track
    audio.play(1)
    this.audioPulses++
  }

  private showStatus(lines: string[]): void {
    if (this.ui) {
      this.ui.setStatus(lines.join("\n"))
    }
  }

  private scanLine(scan: ScanResult): string {
    if (scan.kind === "obstacle") {
      return "스캔: 장애물 약 " + Math.round(scan.distance / 10) / 10 + " m (" + scanBand(scan.distance).label + ")"
    }
    return scan.kind === "route" ? "스캔: 길 방향 (확인 진동)" : "스캔: 없음"
  }

  private scanHaptic(scan: ScanResult, now: number): void {
    if (scan.kind === "obstacle") {
      const band = scanBand(scan.distance)
      this.emitHaptic("scan-obstacle-" + band.label, band.kind, 1, HAPTIC_OBSTACLE_DURATION, band.interval, now)
    } else if (scan.kind === "route") {
      this.emitHaptic("scan-route", "success", 1, 0.2, 1.0, now)
    } else if (this.hapticKey !== "scan-none" && this.haptics) {
      this.hapticKey = "scan-none"
      this.haptics.cancel()
    }
  }

  private emitHaptic(
    key: string,
    kind: HapticKind,
    count: number,
    duration: number,
    interval: number,
    now: number,
  ): void {
    if (!this.haptics) {
      return
    }
    if (key !== this.hapticKey) {
      this.hapticKey = key
      this.nextHaptic = 0
      this.haptics.cancel()
    }
    if (now >= this.nextHaptic) {
      this.haptics.play(kind, count, now, duration, HAPTIC_SPACING)
      this.nextHaptic = now + interval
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
    if (!this.guiding) {
      return
    }

    const user = this.cameraObject.getTransform().getWorldPosition()
    const start = this.routeStart.getTransform().getWorldPosition()
    const target = this.targetObject.getTransform().getWorldPosition()

    const routeX = target.x - start.x
    const routeZ = target.z - start.z
    const routeLength2 = routeX * routeX + routeZ * routeZ
    let progress = 0
    if (routeLength2 > 1) {
      progress = ((user.x - start.x) * routeX + (user.z - start.z) * routeZ) / routeLength2
      progress = Math.min(1, Math.max(0, progress))
    }
    const projX = start.x + progress * routeX
    const projZ = start.z + progress * routeZ
    const deviation = Math.hypot(user.x - projX, user.z - projZ)
    const toTarget = Math.hypot(user.x - target.x, user.z - target.z)

    let routeHeadingX = 0
    let routeHeadingZ = -1
    const routeLength = Math.sqrt(routeLength2)
    if (routeLength > 1) {
      const unitX = routeX / routeLength
      const unitZ = routeZ / routeLength
      const aheadAlong = Math.min(routeLength, progress * routeLength + SCAN_LOOKAHEAD_CM)
      const toLookX = start.x + unitX * aheadAlong - user.x
      const toLookZ = start.z + unitZ * aheadAlong - user.z
      const toLook = Math.hypot(toLookX, toLookZ)
      routeHeadingX = toLook > 1 ? toLookX / toLook : unitX
      routeHeadingZ = toLook > 1 ? toLookZ / toLook : unitZ
    }

    if (toTarget > ARRIVE_REARM_CM) {
      this.arrivalArmed = true
    }
    if (this.arrivalArmed && toTarget < ARRIVE_CM) {
      this.arrive()
      return
    }

    const onCourse = deviation <= ROUTE_TOLERANCE_CM
    const lines: string[] = [onCourse ? "맞는 길" : "벗어남: 길로 되돌아오세요"]
    if (this.roadChecked) {
      lines.push("현재 길: " + ROAD_NAME)
    }

    if (!onCourse) {
      this.routeHint.getTransform().setWorldPosition(new vec3(projX, start.y, projZ))
      if (this.audioOn() && now >= this.nextOffCourse) {
        this.pulse(this.hintAudio, this.offCourseTrack)
        this.nextOffCourse = now + OFF_COURSE_INTERVAL
      }
    } else if (this.mode === "sound" && now >= this.nextOnCourseAudio) {
      this.pulse(this.targetAudio, this.onCourseTrack)
      this.nextOnCourseAudio = now + ON_COURSE_AUDIO_INTERVAL
    }

    const forward = this.cameraObject.getTransform().getWorldRotation().multiplyVec3(vec3.back())
    const forwardLength = Math.hypot(forward.x, forward.z)
    const obstacles: [SceneObject, AudioComponent | null][] = [
      [this.obstacleA, this.obstacleAudioA],
      [this.obstacleB, this.obstacleAudioB],
    ]

    let nearestAudio: AudioComponent | null = null
    let nearestAudioDistance = OBSTACLE_AUDIO_CM
    let hapticDistance = OBSTACLE_WARN_CM
    let hapticDx = 0
    let hapticDz = 0
    let hapticFound = false
    let gazedDistance: number | null = null
    const obstaclePoints: ScanPoint[] = []
    const obstacleAudios: (AudioComponent | null)[] = []

    for (const [object, audio] of obstacles) {
      const position = object.getTransform().getWorldPosition()
      obstaclePoints.push({x: position.x, z: position.z})
      obstacleAudios.push(audio)
      const dx = position.x - user.x
      const dz = position.z - user.z
      const distance = Math.hypot(dx, dz)
      if (distance <= 0) {
        continue
      }
      if (distance < nearestAudioDistance) {
        nearestAudioDistance = distance
        nearestAudio = audio
      }
      if (distance < hapticDistance) {
        hapticDistance = distance
        hapticDx = dx
        hapticDz = dz
        hapticFound = true
      }
      if (distance < OBSTACLE_SHOW_CM && forwardLength > 0) {
        const cos = (dx * forward.x + dz * forward.z) / (distance * forwardLength)
        if (cos >= GAZE_CONE_COS && (gazedDistance === null || distance < gazedDistance)) {
          gazedDistance = distance
        }
      }
    }

    if (this.audioOn() && nearestAudio && now >= this.nextObstacle) {
      this.pulse(nearestAudio, this.obstacleTrack)
      this.nextObstacle = now + OBSTACLE_INTERVAL
    }
    if (gazedDistance !== null) {
      lines.push("앞에 장애물: 약 " + Math.round(gazedDistance / 10) / 10 + " m")
    }

    const heading = this.pointer ? this.pointer.read(user.x, user.z) : null
    let scan: ScanResult | null = null
    if (heading) {
      scan = classifyScan(heading.x, heading.z, user.x, user.z, obstaclePoints, routeHeadingX, routeHeadingZ)
      lines.push(this.scanLine(scan))
      if (this.mode === "sound" && now >= this.nextScanAudio) {
        if (scan.kind === "obstacle") {
          this.pulse(obstacleAudios[scan.index], this.obstacleTrack)
          this.nextScanAudio = now + scanBand(scan.distance).interval
        } else if (scan.kind === "route") {
          this.pulse(this.targetAudio, this.onCourseTrack)
          this.nextScanAudio = now + 1.0
        }
      }
    }

    const hapticOn = this.hapticOn()
    const emergency = hapticFound && hapticDistance <= HAPTIC_NEAR_CM
    if (hapticOn && scan && !emergency) {
      this.scanHaptic(scan, now)
    } else if (hapticOn && hapticFound) {
      const side = sideOf(forward.x, forward.z, hapticDx, hapticDz)
      const count = pulseCount(side)
      let band = "약"
      let kind: HapticKind = "low"
      let interval = 1.5
      if (hapticDistance <= HAPTIC_NEAR_CM) {
        band = "강"
        kind = "high"
        interval = 0.7
      } else if (hapticDistance <= HAPTIC_MID_CM) {
        band = "중"
        kind = "medium"
        interval = 1.0
      }
      this.emitHaptic("obstacle-" + side + "-" + band, kind, count, HAPTIC_OBSTACLE_DURATION, interval, now)
      lines.push("진동: 장애물 " + SIDE_LABEL[side] + " (" + count + "회·" + band + ")")
    } else if (hapticOn && !onCourse) {
      const side = sideOf(forward.x, forward.z, projX - user.x, projZ - user.z)
      const count = pulseCount(side)
      const far = deviation > HAPTIC_FAR_DEVIATION_CM
      this.emitHaptic("route-" + side + "-" + (far ? "far" : "near"), "tick", count, HAPTIC_ROUTE_DURATION, far ? 1.2 : 2.0, now)
      lines.push("진동: 길은 " + SIDE_LABEL[side] + " (" + count + "회)")
    } else if (hapticOn) {
      this.emitHaptic("on-course", "select", 1, HAPTIC_ROUTE_DURATION, HAPTIC_ON_COURSE_INTERVAL, now)
      lines.push("진동: 맞는 길 (1회·약)")
    }

    if (this.modeTouched) {
      lines.push(this.modeLine())
    }
    this.showStatus(lines)
  }
}
