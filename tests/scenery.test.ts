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
}
const built: Built[] = []
const g = globalThis as Record<string, unknown>
g.MeshTopology = {Triangles: 0}
g.MeshIndexType = {UInt16: 0}
g.MeshBuilder = class {
  topology = 0
  indexType = 0
  private s: Built = {vertices: 0, indices: 0, minZ: Infinity, maxZ: -Infinity, minX: Infinity, maxX: -Infinity}
  constructor() {
    built.push(this.s)
  }
  appendVerticesInterleaved(values: number[]): void {
    for (let i = 0; i < values.length; i += 10) {
      this.s.vertices++
      this.s.minX = Math.min(this.s.minX, values[i])
      this.s.maxX = Math.max(this.s.maxX, values[i])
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

test("the cone, bin and target stand on the sidewalk, in the scene layout and in the demo layout", async () => {
  const sidewalk = await build("sidewalk")
  const scene = scenePositions(["RouteLine", "RouteStart", "ObstacleA", "ObstacleB", "Target"])
  for (const name of ["RouteLine", "RouteStart", "ObstacleA", "ObstacleB", "Target"]) {
    assert.ok(scene[name], name + " found in the scene")
  }
  const line = scene.RouteLine
  // Sidewalk extent in world space. Obstacles keep a margin for their own footprint (the cone base is 38 cm
  // wide); the crossing signal on Target may stand right at the end of the paving, where the crossing starts.
  const margin: {[name: string]: number} = {ObstacleA: 20, ObstacleB: 20, Target: 0}
  const halfWidth = Math.min(-sidewalk.minX, sidewalk.maxX)

  const demo = demoLayout()
  assert.deepEqual(Object.keys(demo).sort(), ["ObstacleA", "ObstacleB", "Target"], "demo layout parsed")
  const layouts = {scene: scene, demo: {...scene, ...demo}}
  for (const [layout, at] of Object.entries(layouts)) {
    for (const name of ["ObstacleA", "ObstacleB", "Target"]) {
      const p = at[name]
      const nearZ = line.z + sidewalk.maxZ - margin[name]
      const farZ = line.z + sidewalk.minZ + margin[name]
      assert.ok(p.z <= nearZ && p.z >= farZ, layout + " " + name + " at z " + p.z + " is off the sidewalk (" + farZ + " to " + nearZ + ")")
      assert.ok(Math.abs(p.x - line.x) <= halfWidth, layout + " " + name + " at x " + p.x + " is off the sidewalk")
    }
  }
  // The walk starts on the paving too.
  assert.ok(scene.RouteStart.z <= line.z + sidewalk.maxZ + 1e-6, "route start is on the sidewalk")
})
