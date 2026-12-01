import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"

// Stand-in for the Lens MeshBuilder: records vertex positions and index counts.
interface Built {
  vertices: number
  indices: number
  minZ: number
  maxZ: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  minNz: number
  maxNz: number
}
const built: Built[] = []
const g = globalThis as Record<string, unknown>
g.MeshTopology = {Triangles: 0}
g.MeshIndexType = {UInt16: 0}
g.MeshBuilder = class {
  topology = 0
  indexType = 0
  private s: Built = {vertices: 0, indices: 0, minZ: Infinity, maxZ: -Infinity, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minNz: Infinity, maxNz: -Infinity}
  constructor() {
    built.push(this.s)
  }
  appendVerticesInterleaved(values: number[]): void {
    for (let i = 0; i < values.length; i += 10) {
      this.s.vertices++
      this.s.minX = Math.min(this.s.minX, values[i])
      this.s.maxX = Math.max(this.s.maxX, values[i])
      this.s.minY = Math.min(this.s.minY, values[i + 1])
      this.s.maxY = Math.max(this.s.maxY, values[i + 1])
      this.s.minNz = Math.min(this.s.minNz, values[i + 5])
      this.s.maxNz = Math.max(this.s.maxNz, values[i + 5])
      this.s.minZ = Math.min(this.s.minZ, values[i + 2])
      this.s.maxZ = Math.max(this.s.maxZ, values[i + 2])
    }
  }
  appendIndices(indices: number[]): void {
    this.s.indices += indices.length
  }
  isValid(): boolean {
    return true
  }
  updateMesh(): void {}
  getMesh(): object {
    return {}
  }
}

const PROJECT = "Learn AR with SPECS/"
const UINT16_VERTICES = 65535

async function build(name: "sidewalk" | "cone" | "bin" | "signal" | "lamp"): Promise<Built> {
  const meshes = await import("../Learn AR with SPECS/Assets/Scripts/WalkGuideSceneryMeshes")
  const before = built.length
  meshes[name]()
  assert.equal(built.length, before + 1, name + " builds one mesh")
  return built[before]
}

// World x and z of named objects in the scene file (first Position after each Name).
function scenePositions(names: string[]): {[name: string]: {x: number; z: number}} {
  const out: {[name: string]: {x: number; z: number}} = {}
  let current = ""
  for (const line of readFileSync(PROJECT + "Assets/Scene.scene", "utf8").split(/\r?\n/)) {
    const name = line.match(/^\s*Name: (.+)$/)
    if (name) {
      current = name[1].trim()
      continue
    }
    const p = line.match(/Position: \{x: ([-\d.]+), y: [-\d.]+, z: ([-\d.]+)\}/)
    if (p && names.includes(current) && !out[current]) {
      out[current] = {x: Number(p[1]), z: Number(p[2])}
    }
  }
  return out
}

// The scripted demo's own course layout, read from the scenario source.
function demoLayout(): {[name: string]: {x: number; z: number}} {
  const src = readFileSync(PROJECT + "Assets/LeafTests/WalkGuideDemoScenario.ts", "utf8")
  const out: {[name: string]: {x: number; z: number}} = {}
  for (const m of src.matchAll(/\["(\w+)", (-?\d+), (-?\d+)\]/g)) {
    out[m[1]] = {x: Number(m[2]), z: Number(m[3])}
  }
  return out
}

test("every scenery mesh fits a 16-bit index buffer", async () => {
  for (const name of ["sidewalk", "cone", "bin", "signal", "lamp"] as const) {
    const mesh = await build(name)
    assert.ok(mesh.vertices > 0, name + " is empty")
    assert.ok(mesh.vertices <= UINT16_VERTICES, name + " has " + mesh.vertices + " vertices")
    assert.equal(mesh.indices % 3, 0, name + " is made of triangles")
  }
})

test("the cone, bin and target stand on the paving, clear of the lamps, in the scene and demo layouts", async () => {
  const meshes = await import("../Learn AR with SPECS/Assets/Scripts/WalkGuideSceneryMeshes")
  const posts = ["Post_200L", "Post_200R", "Post_300L", "Post_300R", "Post_400L", "Post_400R"]
  const names = ["RouteLine", "RouteStart", "ObstacleA", "ObstacleB", "Target", ...posts]
  const scene = scenePositions(names)
  for (const name of names) {
    assert.ok(scene[name], name + " found in the scene")
  }
  const line = scene.RouteLine
  // Paved walking surface in world space. The curb, grass verge and roads around it are part of the same
  // mesh, so the mesh bounds are not the paving: use the exported paving half width.
  const pavingNear = line.z + meshes.SIDEWALK_NEAR
  const pavingFar = line.z + meshes.SIDEWALK_FAR
  // Footprint half size of each object. The near-side signal pole stands beside the crossing, offset from
  // its anchor (the arrival point), so its base stays on the paving when the anchor sits at the kerb.
  const footprint: {[name: string]: number} = {ObstacleA: meshes.CONE_BASE_HALF, ObstacleB: meshes.BIN_RADIUS, Target: meshes.SIGNAL_POLE_RADIUS}
  const offset: {[name: string]: [number, number]} = {ObstacleA: [0, 0], ObstacleB: [0, 0], Target: [meshes.SIGNAL_OFFSET_X, meshes.SIGNAL_OFFSET_Z]}
  // Lamps stand in the grass verge, outside their posts on the curb line.
  const lamps = posts.map((post) => ({name: post, x: scene[post].x + Math.sign(scene[post].x - line.x) * meshes.LAMP_VERGE_OFFSET, z: scene[post].z}))
  for (const lamp of lamps) {
    const x = Math.abs(lamp.x - line.x)
    assert.ok(x - meshes.LAMP_BASE_RADIUS >= meshes.CURB_OUTER && x + meshes.LAMP_BASE_RADIUS <= meshes.VERGE_OUTER, lamp.name + " lamp at x " + lamp.x + " is not in the grass verge")
  }

  const demo = demoLayout()
  assert.deepEqual(Object.keys(demo).sort(), ["ObstacleA", "ObstacleB", "Target"], "demo layout parsed")
  const layouts = {scene: scene, demo: {...scene, ...demo}}
  for (const [layout, at] of Object.entries(layouts)) {
    for (const name of ["ObstacleA", "ObstacleB", "Target"]) {
      const x = at[name].x - line.x + offset[name][0]
      const z = at[name].z + offset[name][1]
      const r = footprint[name]
      assert.ok(z + r <= pavingNear && z - r >= pavingFar, layout + " " + name + " at z " + z + " (footprint " + r + ") is off the paving (" + pavingFar + " to " + pavingNear + ")")
      assert.ok(Math.abs(x) + r <= meshes.PAVING_HALF, layout + " " + name + " at x " + x + " (footprint " + r + ") is off the paving (+/-" + meshes.PAVING_HALF + ")")
      for (const lamp of lamps) {
        const gap = Math.hypot(x + line.x - lamp.x, z - lamp.z) - r - meshes.LAMP_BASE_RADIUS
        assert.ok(gap >= 2, layout + " " + name + " overlaps the lamp " + lamp.name + " (gap " + gap.toFixed(1) + " cm)")
      }
    }
    // The arrival point is on the tactile path, and the signal pole stands beside it, not on the path or on
    // the warning band in front of the kerb.
    assert.ok(Math.abs(at.Target.x - line.x) <= meshes.STRIP_HALF, layout + " Target is off the tactile path")
    const poleX = Math.abs(at.Target.x - line.x + meshes.SIGNAL_OFFSET_X)
    assert.ok(poleX - meshes.SIGNAL_POLE_RADIUS >= meshes.WARNING_HALF + 2, layout + " signal pole stands on the tactile paving")
  }
  // The walk starts on the paving too.
  assert.ok(scene.RouteStart.z <= pavingNear + 1e-6, "route start is on the sidewalk")
})

test("signal lamps are separate meshes in front of the signal heads, with the countdown bars stacked upward", async () => {
  const meshes = await import("../Learn AR with SPECS/Assets/Scripts/WalkGuideSceneryMeshes")
  const {SIGNAL_BARS} = await import("../Learn AR with SPECS/Assets/Scripts/WalkGuideSignal")
  const cases = [
    {name: "far", host: "sidewalk" as const, make: meshes.farSignalLights, facing: 1},
    {name: "near", host: "signal" as const, make: meshes.nearSignalLights, facing: -1},
  ]
  for (const c of cases) {
    const host = await build(c.host)
    const before = built.length
    const lights = c.make()
    assert.equal(lights.bars.length, SIGNAL_BARS)
    const parts = built.slice(before)
    assert.equal(parts.length, 2 + SIGNAL_BARS, c.name + " builds one mesh per lamp and bar")
    for (const part of parts) {
      assert.ok(part.vertices > 0, c.name + " light is empty")
      // Lit parts sit on the face of the head that the walker reads, inside the host mesh's extent.
      assert.ok(part.minZ >= host.minZ && part.maxZ <= host.maxZ, c.name + " light lies outside its signal")
      assert.ok(part.minX >= host.minX && part.maxX <= host.maxX, c.name + " light lies outside its signal")
      // Flat lamps face the reader of the head (back faces are culled, so a reversed lamp is invisible).
      assert.ok(part.minNz === c.facing && part.maxNz === c.facing, c.name + " light does not face the reader")
    }
    const bars = parts.slice(2)
    for (let i = 1; i < bars.length; i++) {
      assert.ok(bars[i].minY > bars[i - 1].maxY, c.name + " bar " + i + " is not above bar " + (i - 1))
    }
    // The stop figure is above the walk figure.
    assert.ok(parts[0].minY > parts[1].maxY, c.name + " stop lamp is not above the walk lamp")
  }
})
