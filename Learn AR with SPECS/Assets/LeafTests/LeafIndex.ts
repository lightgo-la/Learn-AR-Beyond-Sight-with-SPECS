import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {WalkGuideArmScanScenario} from "./WalkGuideArmScanScenario"
import {WalkGuideArrivalScenario} from "./WalkGuideArrivalScenario"
import {WalkGuidePracticeScenario} from "./WalkGuidePracticeScenario"
import {WalkGuidePulseIndicatorScenario} from "./WalkGuidePulseIndicatorScenario"
import {WalkGuideDemoScenario} from "./WalkGuideDemoScenario"
import {WalkGuideHapticObstacleScenario} from "./WalkGuideHapticObstacleScenario"
import {WalkGuideHapticRouteScenario} from "./WalkGuideHapticRouteScenario"
import {WalkGuideHapticOnlyScenario} from "./WalkGuideHapticOnlyScenario"
import {WalkGuideLogicScenario} from "./WalkGuideLogicScenario"
import {WalkGuideModeCycleScenario} from "./WalkGuideModeCycleScenario"
import {WalkGuideNoPhoneFallbackScenario} from "./WalkGuideNoPhoneFallbackScenario"
import {WalkGuideObstacleScenario} from "./WalkGuideObstacleScenario"
import {WalkGuideSignalScenario} from "./WalkGuideSignalScenario"
import {WalkGuideScanLogicScenario} from "./WalkGuideScanLogicScenario"
import {WalkGuideSoundOnlyScenario} from "./WalkGuideSoundOnlyScenario"
import {WalkGuideStopSilenceScenario} from "./WalkGuideStopSilenceScenario"
import {WalkGuideTouchScenario} from "./WalkGuideTouchScenario"
import {WalkGuideOffCourseScenario} from "./WalkGuideOffCourseScenario"
import {WalkGuideRoadCheckScenario} from "./WalkGuideRoadCheckScenario"
import {WalkGuideRestartScenario} from "./WalkGuideRestartScenario"
import {WalkGuideSpatialAudioScenario} from "./WalkGuideSpatialAudioScenario"
import {WalkGuideStartIKScenario} from "./WalkGuideStartIKScenario"
import {WalkGuideStartScenario} from "./WalkGuideStartScenario"
import {WalkGuideStopScenario} from "./WalkGuideStopScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "walk-guide-start", typename: WalkGuideStartScenario.getTypeName()},
    {id: "walk-guide-start-ik", typename: WalkGuideStartIKScenario.getTypeName()},
    {id: "walk-guide-off-course", typename: WalkGuideOffCourseScenario.getTypeName()},
    {id: "walk-guide-arrival", typename: WalkGuideArrivalScenario.getTypeName()},
    {id: "walk-guide-obstacle", typename: WalkGuideObstacleScenario.getTypeName()},
    {id: "walk-guide-road-check", typename: WalkGuideRoadCheckScenario.getTypeName()},
    {id: "walk-guide-stop", typename: WalkGuideStopScenario.getTypeName()},
    {id: "walk-guide-spatial-audio", typename: WalkGuideSpatialAudioScenario.getTypeName()},
    {id: "walk-guide-restart", typename: WalkGuideRestartScenario.getTypeName()},
    {id: "walk-guide-haptic-obstacle", typename: WalkGuideHapticObstacleScenario.getTypeName()},
    {id: "walk-guide-haptic-route", typename: WalkGuideHapticRouteScenario.getTypeName()},
    {id: "walk-guide-mode-cycle", typename: WalkGuideModeCycleScenario.getTypeName()},
    {id: "walk-guide-haptic-only", typename: WalkGuideHapticOnlyScenario.getTypeName()},
    {id: "walk-guide-sound-only", typename: WalkGuideSoundOnlyScenario.getTypeName()},
    {id: "walk-guide-touch", typename: WalkGuideTouchScenario.getTypeName()},
    {id: "walk-guide-stop-silence", typename: WalkGuideStopSilenceScenario.getTypeName()},
    {id: "walk-guide-scan-logic", typename: WalkGuideScanLogicScenario.getTypeName()},
    {id: "walk-guide-arm-scan", typename: WalkGuideArmScanScenario.getTypeName()},
    {id: "walk-guide-logic", typename: WalkGuideLogicScenario.getTypeName()},
    {id: "walk-guide-no-phone-fallback", typename: WalkGuideNoPhoneFallbackScenario.getTypeName()},
    {id: "walk-guide-pulse-indicator", typename: WalkGuidePulseIndicatorScenario.getTypeName()},
    {id: "walk-guide-practice", typename: WalkGuidePracticeScenario.getTypeName()},
    {id: "walk-guide-signal", typename: WalkGuideSignalScenario.getTypeName()},
    {id: "walk-guide-demo", typename: WalkGuideDemoScenario.getTypeName(), parameters: {speed: "1", muteAudio: "0"}},
  ]
}
