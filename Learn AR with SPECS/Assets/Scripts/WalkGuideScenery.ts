import {
  bin,
  cone,
  farSignalLights,
  lamp,
  LAMP_VERGE_OFFSET,
  nearSignalLights,
  signal,
  SignalLights,
  sidewalk,
} from "./WalkGuideSceneryMeshes"
import {SignalState, signalState} from "./WalkGuideSignal"

interface LightObjects {
  stop: SceneObject
  walk: SceneObject
  bars: SceneObject[]
}

@component
export class WalkGuideScenery extends BaseScriptComponent {
  @input
  material: Material

  @input
  routeLine: SceneObject

  @input
  target: SceneObject

  @input
  obstacleA: SceneObject

  @input
  obstacleB: SceneObject

  @input
  posts: SceneObject[]

  private lights: LightObjects[] = []
  private shown: string = ""

  onAwake(): void {
    if (!this.material) {
      console.error("[WalkGuideScenery] material is not wired")
      return
    }
    this.attach(this.routeLine, "Sidewalk", sidewalk())
    this.attach(this.obstacleA, "TrafficCone", cone())
    this.attach(this.obstacleB, "TrashBin", bin())
    this.attach(this.target, "CrossingSignal", signal())
    const lampMesh = lamp()
    for (const post of this.posts) {
      // The posts sit on the curb line; the lamps stand a little further out, in the grass verge.
      const side = post && post.getTransform().getWorldPosition().x < 0 ? -1 : 1
      this.attach(post, "StreetLamp", lampMesh, new vec3(side * LAMP_VERGE_OFFSET, 0, 0))
    }
    this.addLights(this.routeLine, farSignalLights())
    this.addLights(this.target, nearSignalLights())
    this.createEvent("UpdateEvent").bind(() => this.updateSignals())
  }

  private addLights(anchor: SceneObject, meshes: SignalLights): void {
    if (!anchor) {
      return
    }
    this.lights.push({
      stop: this.attach(anchor, "SignalStopLamp", meshes.stop),
      walk: this.attach(anchor, "SignalWalkLamp", meshes.walk),
      bars: meshes.bars.map((mesh, i) => this.attach(anchor, "SignalBar" + i, mesh)),
    })
  }

  // Both signals show the same phase, as the two heads of one crossing do.
  private updateSignals(): void {
    const state = signalState(getTime())
    const key = state.stop + "/" + state.walk + "/" + state.bars
    if (key === this.shown) {
      return
    }
    this.shown = key
    for (const light of this.lights) {
      this.show(light, state)
    }
  }

  private show(light: LightObjects, state: SignalState): void {
    light.stop.enabled = state.stop
    light.walk.enabled = state.walk
    light.bars.forEach((bar, i) => {
      bar.enabled = i < state.bars
    })
  }

  private attach(anchor: SceneObject, name: string, mesh: RenderMesh, offset: vec3 = vec3.zero()): SceneObject | null {
    if (!anchor) {
      return null
    }
    const old = anchor.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    if (old) {
      old.enabled = false
    }
    const child = global.scene.createSceneObject(name)
    child.setParent(anchor)
    child.getTransform().setLocalPosition(offset)
    const visual = child.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = mesh
    visual.mainMaterial = this.material
    return child
  }
}
