// Code-built scenery meshes. Kept apart from the component so tests can build them without the Lens runtime.
// Lighting, occlusion, contact shadows and surface wear are baked into vertex colors (see WalkGuideMeshKit).
import {mix, noise, Part, RGB, scale, seeded} from "./WalkGuideMeshKit"

const ORANGE: RGB = [0.98, 0.34, 0.04]
const REFLECTIVE: RGB = [0.97, 0.97, 0.95]
const RUBBER: RGB = [0.08, 0.08, 0.09]
const DARK_METAL: RGB = [0.22, 0.24, 0.28]
const YELLOW: RGB = [0.92, 0.72, 0.06]
// Average paving stone albedo after stains and joint dirt, used where a contact shadow fades into the paving.
const PAVING: RGB = [0.585, 0.58, 0.55]

// Local z range of the sidewalk on RouteLine (at scene z -335). It runs from the route start (scene z 0)
// to the far target position (scene z -500), so the course stands on paving both in the scene's own
// layout (cone at -140, bin at -170, target at -260) and in the scripted demo's layout (out to -500).
export const SIDEWALK_NEAR = 335
export const SIDEWALK_FAR = -165
// Half width of the paved walking surface. The granite curb and a grass verge lie outside it.
export const PAVING_HALF = 82
const CURB_OUTER = 90
const VERGE_OUTER = 146
const TILE = 55
const DOME_STEP = 6
const ROAD_DROP = 10
const CROSS_ROAD_START = SIDEWALK_FAR - 6
const CROSS_ROAD_WIDTH = 600
const SIDE_ROAD_OUTER = 420
const BLADES_PER_VERGE = 2200

// Footprints of the course objects, for placement checks.
export const CONE_BASE_HALF = 19
export const BIN_RADIUS = 19.2
export const SIGNAL_BASE_RADIUS = 15
export const LAMP_BASE_RADIUS = 7
// The signal stands this far in front of its anchor so its base stays on the paving at the sidewalk end.
export const SIGNAL_OFFSET_Z = 18

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

export function sidewalk(): RenderMesh {
  const part = new Part()
  const floor = -0.5
  const half = (SIDEWALK_NEAR - SIDEWALK_FAR) / 2
  const mid = (SIDEWALK_NEAR + SIDEWALK_FAR) / 2
  const z0 = SIDEWALK_FAR
  const z1 = SIDEWALK_NEAR
  const random = seeded(7)

  // Bedding under the stones; it shows in the joints.
  part.box(0, floor + 0.5, mid, PAVING_HALF, 0.5, half, [0.24, 0.23, 0.22])

  // Concrete paving stones: per-stone tone, fine grain, soft stains and dirt along the joints.
  const tileTop = floor + 1.6
  const rows = Math.floor((2 * half) / TILE)
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < rows; row++) {
      const tone = 0.58 + random() * 0.12
      const warm = (random() - 0.5) * 0.03
      const base: RGB = [tone + warm, tone - 0.005, tone - 0.03 - warm]
      const cx = -53.3 + column * 53.3
      const cz = z0 + TILE / 2 + row * TILE
      part.slab(
        cx,
        tileTop,
        cz,
        25.8,
        26.4,
        0.6,
        6,
        (x, z) => {
          const stain = 1 - 0.18 * clamp01((noise(x, 0, z, 22) - 0.52) / 0.3)
          const fine = 1 + 0.1 * (noise(x, 1, z, 4) - 0.5)
          return scale(base, stain * fine)
        },
        (x, z) => {
          const edge = Math.min(25.8 - Math.abs(x - cx), 26.4 - Math.abs(z - cz))
          return 0.84 + 0.16 * clamp01(edge / 6)
        },
      )
    }
  }

  // Tactile guide strip with raised domes.
  part.box(0, floor + 1.75, mid, 12, 0.15, half, [0.78, 0.6, 0.05])
  const dome: [number, number][] = [
    [2.6, 0],
    [2.45, 0.35],
    [1.9, 0.85],
    [1.0, 1.15],
    [0, 1.25],
  ]
  const domeRows = Math.floor((2 * half - DOME_STEP) / DOME_STEP) + 1
  for (let row = 0; row < domeRows; row++) {
    for (let column = -2; column <= 2; column++) {
      part.lathe(dome, [0.98, 0.8, 0.1], 8, column * 5, floor + 1.9, z0 + 3 + row * DOME_STEP, [0.8, 0.88, 1, 1, 1])
    }
  }

  // Granite curb stones with a chamfered inner edge, one metre long, with thin joints.
  const curb: [number, number][] = [
    [CURB_OUTER, floor],
    [CURB_OUTER, floor + 8.2],
    [PAVING_HALF + 1.4, floor + 8.2],
    [PAVING_HALF, floor + 6.8],
    [PAVING_HALF, floor],
  ]
  const mirrored = curb.map((p) => [-p[0], p[1]] as [number, number]).reverse()
  for (const profile of [curb, mirrored]) {
    for (let z = z0; z < z1 - 1; z += 100) {
      const tone = 0.7 + random() * 0.07
      part.extrudeZ(profile, z + 0.4, Math.min(z1, z + 100) - 0.4, [tone, tone, tone - 0.02])
    }
  }

  // Grass verges: patchy turf with dry spots, plus individual blades.
  const verge = floor + 1.85
  const lush: RGB = [0.2, 0.42, 0.13]
  const dry: RGB = [0.44, 0.45, 0.2]
  const cellsZ = Math.ceil((2 * half) / 12)
  for (const side of [-1, 1]) {
    const inner = side * CURB_OUTER
    const outer = side * VERGE_OUTER
    part.box(side * 118, floor + 0.9, mid, 28, 0.9, half, [0.2, 0.16, 0.11])
    part.grid(Math.min(inner, outer), Math.max(inner, outer), z0, z1, verge, 7, cellsZ, (x, z) => {
      const patch = clamp01((noise(x, 0, z, 45) - 0.35) / 0.4)
      return scale(mix(lush, dry, patch), 0.8 + 0.35 * noise(x, 5, z, 8))
    })
    for (let i = 0; i < BLADES_PER_VERGE; i++) {
      const x = side * (CURB_OUTER + 1 + random() * (VERGE_OUTER - CURB_OUTER - 2))
      const z = z0 + random() * (z1 - z0)
      const patch = clamp01((noise(x, 0, z, 45) - 0.35) / 0.4)
      const color = scale(mix([0.22, 0.5, 0.14], [0.5, 0.52, 0.22], patch), 0.8 + 0.4 * random())
      const height = 2.5 + random() * 5.5
      part.blade(x, verge, z, height, 0.7 + random() * 0.7, (random() - 0.5) * 3, (random() - 0.5) * 3, random() * Math.PI, color)
    }
  }

  // A trimmed hedge beyond the left verge, built from overlapping leafy clumps.
  part.grain = 0.22
  part.grainScale = 5
  const leaf: RGB = [0.13, 0.3, 0.12]
  const ball = (r: number): [number, number][] => [
    [0, -r],
    [0.71 * r, -0.71 * r],
    [r, 0],
    [0.71 * r, 0.71 * r],
    [0, r],
  ]
  for (let z = z0 + 10; z < z1; z += 18) {
    for (let level = 0; level < 3; level++) {
      const r = 16 + random() * 5
      const color = scale(leaf, 0.85 + 0.3 * random())
      part.lathe(ball(r), color, 7, -VERGE_OUTER - 16 + (random() - 0.5) * 6, floor + 14 + level * 20 + random() * 4, z + (random() - 0.5) * 8, [0.55, 0.7, 0.9, 1.05, 1.1])
    }
  }
  part.grain = 0

  // A side road to the right, below the verge, and a cross road beyond the far end of the sidewalk.
  const road = floor - ROAD_DROP
  const asphalt = (x: number, z: number): RGB => {
    const patch = 0.85 + 0.3 * noise(x, 3, z, 70)
    const fine = 1 + 0.25 * (noise(x, 7, z, 3) - 0.5)
    return scale([0.17, 0.17, 0.18], patch * fine)
  }
  const kerb: RGB = [0.68, 0.68, 0.66]
  part.box(VERGE_OUTER + 3, (road + verge + 0.2) / 2, mid, 3, (verge + 0.2 - road) / 2, half, kerb)
  part.grid(VERGE_OUTER + 6, SIDE_ROAD_OUTER, CROSS_ROAD_START, z1, road, 10, 40, asphalt)
  const paint: RGB = [0.86, 0.86, 0.82]
  part.box(VERGE_OUTER + 20, road + 0.15, (CROSS_ROAD_START + z1) / 2, 5, 0.15, (z1 - CROSS_ROAD_START) / 2, paint)
  for (let dash = z1; dash > CROSS_ROAD_START; dash -= 500) {
    const top = dash
    const bottom = Math.max(CROSS_ROAD_START, dash - 250)
    part.box(290, road + 0.15, (top + bottom) / 2, 5, 0.15, (top - bottom) / 2, paint)
  }

  const crossEnd = CROSS_ROAD_START - CROSS_ROAD_WIDTH
  const kerbLeft = -VERGE_OUTER - 34
  const kerbRight = VERGE_OUTER + 6
  part.box((kerbLeft + kerbRight) / 2, (road + floor + 1.6) / 2, (SIDEWALK_FAR + CROSS_ROAD_START) / 2, (kerbRight - kerbLeft) / 2, (floor + 1.6 - road) / 2, (SIDEWALK_FAR - CROSS_ROAD_START) / 2, kerb)
  part.grid(-SIDE_ROAD_OUTER, SIDE_ROAD_OUTER, crossEnd, CROSS_ROAD_START, road, 24, 16, asphalt)
  // Zebra crossing: bars run along the traffic, the walker steps across them.
  part.grain = 0.12
  part.grainScale = 6
  for (let bar = 0; bar < 6; bar++) {
    const cz = CROSS_ROAD_START - 50 - 22.5 - bar * 90
    part.box(0, road + 0.15, cz, 150, 0.15, 22.5, paint)
  }
  part.grain = 0
  const centre = CROSS_ROAD_START - CROSS_ROAD_WIDTH / 2
  for (const side of [-1, 1]) {
    for (const offset of [-5, 5]) {
      part.box(side * 295, road + 0.15, centre + offset, 125, 0.15, 2, [0.9, 0.7, 0.1])
    }
  }
  return part.build()
}

export function cone(): RenderMesh {
  const part = new Part()
  const floor = -30
  part.floorY = floor
  part.shadow(0, floor + 1.7, 0, 17, 58, PAVING, 0.5)

  part.grain = 0.25
  part.grainScale = 4
  part.box(0, floor + 1.5, 0, CONE_BASE_HALF, 1.5, CONE_BASE_HALF, RUBBER)
  part.box(0, floor + 3.3, 0, 16, 0.4, 16, scale(RUBBER, 1.2))

  part.grain = 0.06
  part.grainScale = 8
  const radiusAt = (y: number): number => 14 - ((y - 3) * 11.5) / 55
  const bands: [number, RGB][] = [
    [3, ORANGE],
    [16, ORANGE],
    [16, REFLECTIVE],
    [25, REFLECTIVE],
    [25, ORANGE],
    [33, ORANGE],
    [33, REFLECTIVE],
    [40, REFLECTIVE],
    [40, ORANGE],
    [57, ORANGE],
  ]
  const profile: [number, number][] = bands.map((b) => [radiusAt(b[0]), floor + b[0]])
  profile[0][0] = 14
  // A rounded lip at the top instead of a flat cut.
  profile.push([1.8, floor + 58.2])
  const colors = bands.map((b) => b[1])
  colors.push(ORANGE)
  part.lathe(profile, colors, 40)
  return part.build()
}

export function bin(): RenderMesh {
  const part = new Part()
  const floor = -30
  part.floorY = floor
  part.shadow(0, floor + 1.7, 0, BIN_RADIUS, 54, PAVING, 0.6)

  part.grain = 0.08
  part.grainScale = 7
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
  part.lathe(body.map((b) => [b[0], floor + b[1]] as [number, number]), body.map((b) => b[2]), 28)

  const lid: [number, number, RGB][] = [
    [BIN_RADIUS, 44, [0.2, 0.21, 0.24]],
    [BIN_RADIUS, 47, [0.24, 0.25, 0.28]],
    [16, 49.5, [0.26, 0.27, 0.3]],
    [7, 51.5, [0.26, 0.27, 0.3]],
    [6, 53.5, [0.3, 0.31, 0.34]],
    [0, 53.8, [0.3, 0.31, 0.34]],
  ]
  part.lathe(lid.map((b) => [b[0], floor + b[1]] as [number, number]), lid.map((b) => b[2]), 28)
  part.box(0, floor + 56.2, 0, 5, 0.9, 1.1, [0.3, 0.31, 0.34])
  part.grain = 0
  part.box(0, floor + 27, 17.8, 8, 7, 0.35, [0.88, 0.9, 0.86])
  part.box(0, floor + 27, 18.2, 4.5, 0.9, 0.2, [0.12, 0.45, 0.25])
  part.box(0, floor + 30.2, 18.2, 4.5, 0.9, 0.2, [0.12, 0.45, 0.25])
  return part.build()
}

// Pedestrian signal pictograms, 7 x 9 pixels, top row first.
const WALKING = ["...##..", "...##..", "..####.", ".#.##.#", "#..##..", "...##..", "..#..#.", ".#....#", "#......"]
const STANDING = ["..###..", "..###..", ".#####.", "#.###.#", "#.###.#", "..###..", "..#.#..", "..#.#..", "..#.#.."]

function pictogram(part: Part, pattern: string[], cx: number, cy: number, z: number, pixel: number, color: RGB): void {
  const rows = pattern.length
  const columns = pattern[0].length
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (pattern[r][c] === "#") {
        const x = cx + (c - (columns - 1) / 2) * pixel
        const y = cy + ((rows - 1) / 2 - r) * pixel
        part.panel(x, y, z, pixel / 2, pixel / 2, color)
      }
    }
  }
}

export function signal(): RenderMesh {
  const part = new Part()
  const floor = -40
  const oz = SIGNAL_OFFSET_Z
  part.floorY = floor
  const base: [number, number, RGB][] = [
    [SIGNAL_BASE_RADIUS, 0, DARK_METAL],
    [SIGNAL_BASE_RADIUS, 3.6, DARK_METAL],
    [11, 4.8, DARK_METAL],
    [4.6, 7.4, DARK_METAL],
    [3.4, 13, DARK_METAL],
    [3.2, 70, DARK_METAL],
    [3.8, 71, [0.3, 0.32, 0.36]],
    [0, 71.6, [0.3, 0.32, 0.36]],
  ]
  part.grain = 0.06
  part.grainScale = 6
  part.lathe(base.map((b) => [b[0], floor + b[1]] as [number, number]), base.map((b) => b[2]), 24, 0, 0, oz)

  const housing: RGB = [0.11, 0.11, 0.12]
  part.box(0, floor + 60, oz + 2, 9.5, 17, 6, housing)
  // Visors over both lamps.
  for (const y of [73.2, 59.2]) {
    part.box(0, floor + y, oz + 9, 7.4, 0.8, 3.2, [0.06, 0.06, 0.07])
    for (const side of [-1, 1]) {
      part.box(side * 7, floor + y - 3.4, oz + 9, 0.4, 3.4, 3.2, [0.06, 0.06, 0.07])
    }
  }
  part.grain = 0
  // Upper lamp off: a dim red standing figure. Lower lamp on: a bright green walking figure.
  part.box(0, floor + 67, oz + 8.1, 5.6, 5.6, 0.4, [0.16, 0.04, 0.04])
  pictogram(part, STANDING, 0, floor + 67, oz + 8.55, 1.2, [0.42, 0.08, 0.06])
  part.box(0, floor + 53, oz + 8.1, 5.6, 5.6, 0.4, [0.05, 0.16, 0.09])
  pictogram(part, WALKING, 0, floor + 53, oz + 8.55, 1.2, [0.55, 1, 0.65])

  // Push button box with a tactile arrow plate.
  part.box(0, floor + 38, oz + 6.4, 3.4, 4.2, 2.2, YELLOW)
  part.box(0, floor + 38, oz + 8.7, 2, 2, 0.5, [0.15, 0.15, 0.17])
  part.box(0, floor + 41, oz + 8.7, 1.4, 0.5, 0.3, [0.9, 0.9, 0.88])
  return part.build()
}

export function lamp(): RenderMesh {
  const part = new Part()
  const floor = -15
  part.floorY = floor
  part.grain = 0.05
  part.grainScale = 9
  const metal: RGB = [0.2, 0.22, 0.26]
  const pole: [number, number, RGB][] = [
    [LAMP_BASE_RADIUS, 0, metal],
    [LAMP_BASE_RADIUS, 2, metal],
    [4, 5, metal],
    [2.4, 12, metal],
    [2.1, 100, metal],
    [3, 102, [0.3, 0.32, 0.36]],
    [3, 106, [0.3, 0.32, 0.36]],
  ]
  part.lathe(pole.map((b) => [b[0], floor + b[1]] as [number, number]), pole.map((b) => b[2]), 16)
  part.grain = 0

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
