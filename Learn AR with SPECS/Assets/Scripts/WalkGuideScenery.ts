import {bin, cone, lamp, signal, sidewalk} from "./WalkGuideSceneryMeshes"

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
      this.attach(post, "StreetLamp", lampMesh)
    }
  }

  private attach(anchor: SceneObject, name: string, mesh: RenderMesh): void {
    if (!anchor) {
      return
    }
    const old = anchor.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    if (old) {
      old.enabled = false
    }
    const child = global.scene.createSceneObject(name)
    child.setParent(anchor)
    child.getTransform().setLocalPosition(vec3.zero())
    const visual = child.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = mesh
    visual.mainMaterial = this.material
  }
}
