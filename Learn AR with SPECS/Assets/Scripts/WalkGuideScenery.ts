import {Part, RGB} from "./WalkGuideMeshKit"

const ORANGE: RGB = [0.96, 0.36, 0.05]
const WHITE: RGB = [0.93, 0.93, 0.9]
const DARK_METAL: RGB = [0.22, 0.24, 0.28]
const YELLOW: RGB = [0.92, 0.72, 0.06]

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function sidewalk(): RenderMesh {
  const part = new Part()
  const floor = -0.5
  part.floorY = floor
  const half = 165
  const random = seeded(7)

  part.box(0, floor + 0.5, 0, 82, 0.5, half, [0.26, 0.26, 0.27])
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < 6; row++) {
      const tone = 0.6 + random() * 0.1
      part.box(
        -53.3 + column * 53.3,
        floor + 1.3,
        -half + 27.5 + row * 55,
        25.8,
        0.3,
        26.4,
        [tone, tone - 0.01, tone - 0.04],
      )
    }
  }

  part.box(0, floor + 1.75, 0, 12, 0.15, half, [0.78, 0.6, 0.05])
  const dome: [number, number][] = [
    [2.6, 0],
    [2.45, 0.35],
    [1.9, 0.85],
    [1.0, 1.15],
    [0, 1.25],
  ]
  for (let row = 0; row < 55; row++) {
    for (let column = -2; column <= 2; column++) {
      part.lathe(dome, [0.98, 0.8, 0.1], 8, column * 5, floor + 1.9, -half + 3 + row * 6)
    }
  }

  for (const side of [-1, 1]) {
    part.box(side * 86, floor + 4, 0, 4, 4, half, [0.74, 0.74, 0.72])
    part.box(side * 86, floor + 8.1, 0, 4.2, 0.12, half, [0.86, 0.86, 0.84])
    part.box(side * 118, floor + 0.9, 0, 28, 0.9, half, [0.2, 0.42, 0.16])
    for (let tuft = 0; tuft < 30; tuft++) {
      const x = side * (96 + random() * 44)
      const z = -half + random() * half * 2
      const height = 3 + random() * 3
      part.box(x, floor + 1.8 + height / 2, z, 0.5, height / 2, 0.5, [0.26, 0.5 + random() * 0.12, 0.17])
    }
  }
  return part.build()
}

function cone(): RenderMesh {
  const part = new Part()
  const floor = -30
  part.floorY = floor
  part.box(0, floor + 1.5, 0, 19, 1.5, 19, [0.07, 0.07, 0.08])
  part.box(0, floor + 3.3, 0, 16, 0.4, 16, [0.1, 0.1, 0.11])

  const radiusAt = (y: number): number => 14 - ((y - 3) * 11.5) / 55
  const bands: [number, RGB][] = [
    [3, ORANGE],
    [16, ORANGE],
    [16, WHITE],
    [25, WHITE],
    [25, ORANGE],
    [33, ORANGE],
    [33, WHITE],
    [40, WHITE],
    [40, ORANGE],
    [58, ORANGE],
  ]
  const profile: [number, number][] = bands.map((b) => [radiusAt(b[0]), floor + b[0]])
  profile[0][0] = 14
  part.lathe(profile, bands.map((b) => b[1]), 28)
  return part.build()
}

function bin(): RenderMesh {
  const part = new Part()
  const floor = -30
  part.floorY = floor
  const green: RGB = [0.12, 0.3, 0.2]
  const rib: RGB = [0.08, 0.2, 0.14]
  const body: [number, number, RGB][] = [
    [12, 2, rib],
    [13.5, 3, green],
    [15, 16, green],
    [15.9, 17, rib],
    [16.1, 19, rib],
    [16, 20, green],
    [16.9, 34, green],
    [17.4, 35, rib],
    [17.6, 37, rib],
    [17.4, 38, green],
    [17.8, 44, green],
  ]
  part.lathe(body.map((b) => [b[0], floor + b[1]] as [number, number]), body.map((b) => b[2]), 24)

  const lid: [number, number, RGB][] = [
    [19.2, 44, [0.2, 0.21, 0.24]],
    [19.2, 47, [0.24, 0.25, 0.28]],
    [16, 49.5, [0.26, 0.27, 0.3]],
    [7, 51.5, [0.26, 0.27, 0.3]],
    [6, 53.5, [0.3, 0.31, 0.34]],
    [0, 53.8, [0.3, 0.31, 0.34]],
  ]
  part.lathe(lid.map((b) => [b[0], floor + b[1]] as [number, number]), lid.map((b) => b[2]), 24)
  part.box(0, floor + 56.2, 0, 5, 0.9, 1.1, [0.3, 0.31, 0.34])
  part.box(0, floor + 27, 17.8, 8, 7, 0.35, [0.88, 0.9, 0.86])
  part.box(0, floor + 27, 18.2, 4.5, 0.9, 0.2, [0.12, 0.45, 0.25])
  part.box(0, floor + 30.2, 18.2, 4.5, 0.9, 0.2, [0.12, 0.45, 0.25])
  return part.build()
}

function signal(): RenderMesh {
  const part = new Part()
  const floor = -40
  part.floorY = floor
  for (const x of [-42, -21, 0, 21, 42]) {
    part.box(x, floor + 0.25, 4, 6.5, 0.25, 26, [0.92, 0.92, 0.9])
  }
  const base: [number, number, RGB][] = [
    [15, 0, DARK_METAL],
    [15, 2.2, DARK_METAL],
    [11, 3.4, DARK_METAL],
    [4.6, 6, DARK_METAL],
    [3.4, 12, DARK_METAL],
    [3.2, 70, DARK_METAL],
    [3.8, 71, [0.3, 0.32, 0.36]],
    [0, 71.6, [0.3, 0.32, 0.36]],
  ]
  part.lathe(base.map((b) => [b[0], floor + b[1]] as [number, number]), base.map((b) => b[2]), 20)

  part.box(0, floor + 60, 2, 9.5, 17, 6, [0.1, 0.1, 0.12])
  part.box(0, floor + 67, 8.1, 5.6, 5.6, 0.4, [0.38, 0.05, 0.05])
  part.box(0, floor + 53, 8.1, 5.6, 5.6, 0.4, [0.25, 1, 0.45])
  part.box(0, floor + 73.2, 9, 7.4, 0.8, 3.2, [0.06, 0.06, 0.07])
  part.box(0, floor + 59.2, 9, 7.4, 0.8, 3.2, [0.06, 0.06, 0.07])
  part.box(0, floor + 38, 6.4, 3.4, 4.2, 2.2, [0.9, 0.72, 0.08])
  part.box(0, floor + 38, 8.7, 2, 2, 0.5, [0.15, 0.15, 0.17])
  return part.build()
}

function lamp(): RenderMesh {
  const part = new Part()
  const floor = -15
  part.floorY = floor
  const metal: RGB = [0.2, 0.22, 0.26]
  const pole: [number, number, RGB][] = [
    [7, 0, metal],
    [7, 2, metal],
    [4, 5, metal],
    [2.4, 12, metal],
    [2.1, 100, metal],
    [3, 102, [0.3, 0.32, 0.36]],
    [3, 106, [0.3, 0.32, 0.36]],
  ]
  part.lathe(pole.map((b) => [b[0], floor + b[1]] as [number, number]), pole.map((b) => b[2]), 16)

  const head: [number, number, RGB][] = [
    [9.5, 106, [0.16, 0.17, 0.2]],
    [10.5, 109, [0.2, 0.21, 0.24]],
    [10.5, 113, [1, 0.93, 0.68]],
    [8.5, 117, [1, 0.96, 0.78]],
    [4, 119.5, [1, 0.98, 0.86]],
    [0, 120, [1, 0.98, 0.86]],
  ]
  part.lathe(head.map((b) => [b[0], floor + b[1]] as [number, number]), head.map((b) => b[2]), 20)
  part.box(0, floor + 121.4, 0, 2, 1.4, 2, [0.2, 0.21, 0.24])
  return part.build()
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
