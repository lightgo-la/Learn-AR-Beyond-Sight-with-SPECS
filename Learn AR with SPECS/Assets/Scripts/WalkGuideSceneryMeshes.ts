// Code-built scenery meshes. Kept apart from the component so tests can build them without the Lens runtime.
// Lighting, occlusion, contact shadows and surface wear are baked into vertex colors (see WalkGuideMeshKit).
//
// The street follows Korean practice for a signalised crossing: a line of guiding tactile blocks along the
// walk, a band of warning dot blocks 30 cm before the kerb, the pedestrian signal that the walker reads on the
// far side of the road facing them, and a pole on the near side, beside the crossing rather than on the
// tactile path, that carries the accessible push button and the signal head for people coming the other way.
import {mix, noise, Part, RGB, scale, seeded} from "./WalkGuideMeshKit"
import {SIGNAL_BARS} from "./WalkGuideSignal"

const ORANGE: RGB = [0.98, 0.34, 0.04]
const REFLECTIVE: RGB = [0.97, 0.97, 0.95]
const RUBBER: RGB = [0.08, 0.08, 0.09]
const POLE_METAL: RGB = [0.4, 0.42, 0.45]
const HOUSING: RGB = [0.11, 0.11, 0.12]
const VISOR: RGB = [0.06, 0.06, 0.07]
const SIGNAL_YELLOW: RGB = [0.95, 0.75, 0.08]
const TACTILE: RGB = [0.98, 0.8, 0.1]
const TACTILE_BASE: RGB = [0.86, 0.66, 0.06]
const PAINT: RGB = [0.86, 0.86, 0.82]
const CENTRE_LINE: RGB = [0.9, 0.7, 0.1]
const KERB: RGB = [0.68, 0.68, 0.66]
// Average paving stone albedo after stains and joint dirt, used where a contact shadow fades into the paving.
const PAVING: RGB = [0.585, 0.58, 0.55]

// Local z range of the sidewalk on RouteLine (at scene z -335). It runs from the route start (scene z 0)
// to the kerb of the crossing (scene z -500), so the course stands on paving both in the scene's own
// layout (cone at -140, bin at -170, target at -260) and in the scripted demo's layout (out to -500).
export const SIDEWALK_NEAR = 335
export const SIDEWALK_FAR = -165
// Half width of the paved walking surface. The granite curb and a grass verge lie outside it.
export const PAVING_HALF = 82
export const CURB_OUTER = 90
export const VERGE_OUTER = 146
const TILE = 55
const ROAD_DROP = 10
const KERB_DEPTH = 6
const CROSS_ROAD_START = SIDEWALK_FAR - KERB_DEPTH
// Two lanes of 2.8 m.
const CROSS_ROAD_WIDTH = 560
const CROSS_ROAD_END = CROSS_ROAD_START - CROSS_ROAD_WIDTH
const FAR_KERB = CROSS_ROAD_END - KERB_DEPTH
const FAR_PAVING_DEPTH = 165
const STREET_HALF = 420
const CROSSWALK_HALF = 150
const BLADES_PER_VERGE = 2200

// Tactile paving: 30 cm blocks. A guiding strip of raised bars along the walk, and a band of warning dots
// that starts 30 cm before the kerb of the crossing.
const BLOCK = 30
export const STRIP_HALF = 15
export const WARNING_HALF = 45
const WARNING_GAP = 30
const WARNING_DEPTH = 60
const DOME_STEP = 6

// Footprints of the course objects, for placement checks.
export const CONE_BASE_HALF = 19
export const BIN_RADIUS = 19.2
export const LAMP_BASE_RADIUS = 7
// The near-side signal pole stands beside the crossing, to the right of the tactile path, a little in front
// of the Target anchor so the anchor itself (the arrival point) stays on the path at the kerb.
export const SIGNAL_POLE_RADIUS = 14
export const SIGNAL_OFFSET_X = 64
export const SIGNAL_OFFSET_Z = 18
// Street lamps stand in the grass verge, this far outside their anchor posts (which sit on the curb line).
export const LAMP_VERGE_OFFSET = 14

const POLE_HEIGHT = 300
const HEAD_HEIGHT = 250
const APS_HEIGHT = 110
// The signal across the road stands on the far paving; the near pole's anchor (Target) is 40 cm above the ground.
const FAR_SIGNAL_Z = FAR_KERB - 45
const NEAR_SIGNAL_FLOOR = -40

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

// Concrete paving stones: per-stone tone, fine grain, soft stains and dirt along the joints.
function pavingStone(part: Part, random: () => number, cx: number, top: number, cz: number, hw: number, hd: number, cells: number): void {
  const tone = 0.58 + random() * 0.12
  const warm = (random() - 0.5) * 0.03
  const base: RGB = [tone + warm, tone - 0.005, tone - 0.03 - warm]
  part.slab(
    cx,
    top,
    cz,
    hw,
    hd,
    0.6,
    cells,
    (x, z) => {
      const stain = 1 - 0.18 * clamp01((noise(x, 0, z, 22) - 0.52) / 0.3)
      const fine = 1 + 0.1 * (noise(x, 1, z, 4) - 0.5)
      return scale(base, stain * fine)
    },
    (x, z) => {
      const edge = Math.min(hw - Math.abs(x - cx), hd - Math.abs(z - cz))
      return 0.84 + 0.16 * clamp01(edge / 6)
    },
  )
}

const DOME: [number, number][] = [
  [2.6, 0],
  [2.45, 0.35],
  [1.9, 0.85],
  [1.0, 1.15],
  [0, 1.25],
]

// A band of warning dot blocks centred on (0, cz).
function warningBand(part: Part, top: number, cz: number): void {
  part.box(0, top + 0.15, cz, WARNING_HALF, 0.15, WARNING_DEPTH / 2, TACTILE_BASE)
  for (let z = cz - WARNING_DEPTH / 2 + DOME_STEP / 2; z < cz + WARNING_DEPTH / 2; z += DOME_STEP) {
    for (let x = -WARNING_HALF + DOME_STEP / 2; x < WARNING_HALF; x += DOME_STEP) {
      part.lathe(DOME, TACTILE, 8, x, top + 0.3, z, [0.8, 0.88, 1, 1, 1])
    }
  }
}

// Guiding blocks with four raised bars along the walk, from z0 up to z1.
function guideStrip(part: Part, top: number, z0: number, z1: number): void {
  for (let z = z0; z < z1 - 1; z += BLOCK) {
    const za = z + 0.3
    const zb = Math.min(z1, z + BLOCK) - 0.3
    part.box(0, top + 0.15, (za + zb) / 2, STRIP_HALF - 0.2, 0.15, (zb - za) / 2, TACTILE_BASE)
    for (const bx of [-10.5, -3.5, 3.5, 10.5]) {
      const y = top + 0.3
      const bar: [number, number][] = [
        [bx - 1.8, y],
        [bx + 1.8, y],
        [bx + 1.4, y + 0.5],
        [bx + 0.8, y + 0.75],
        [bx - 0.8, y + 0.75],
        [bx - 1.4, y + 0.5],
      ]
      part.extrudeZ(bar, za + 1, zb - 1, TACTILE)
    }
  }
}

// Pedestrian signal pictograms, 7 x 9 pixels, top row first.
const WALKING = ["...##..", "...##..", "..####.", ".#.##.#", "#..##..", "...##..", "..#..#.", ".#....#", "#......"]
const STANDING = ["..###..", "..###..", ".#####.", "#.###.#", "#.###.#", "..###..", "..#.#..", "..#.#..", "..#.#.."]

function pictogram(part: Part, pattern: string[], cx: number, cy: number, z: number, pixel: number, color: RGB, facing: number): void {
  const rows = pattern.length
  const columns = pattern[0].length
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (pattern[r][c] === "#") {
        // Seen from behind (facing -z) the columns run the other way, so the figure still reads correctly.
        const x = cx + facing * (c - (columns - 1) / 2) * pixel
        const y = cy + ((rows - 1) / 2 - r) * pixel
        part.panel(x, y, z, pixel / 2, pixel / 2, color, facing)
      }
    }
  }
}

interface HeadLayout {
  y: number
  z: number
  front: number
  countdownX: number
}

function headLayout(x: number, floorY: number, z: number, facing: number): HeadLayout {
  const hz = z + facing * 15
  return {y: floorY + HEAD_HEIGHT, z: hz, front: hz + facing * 10, countdownX: x - 27}
}

// Bar 0 is the bottom one, the last to go out.
function barY(head: HeadLayout, bar: number): number {
  return head.y + 25 - (SIGNAL_BARS - 1 - bar) * 5.6
}

const LAMPS: {dy: number; back: RGB; dim: RGB; lit: RGB; figure: string[]}[] = [
  {dy: 15, back: [0.16, 0.04, 0.04], dim: [0.3, 0.07, 0.05], lit: [1, 0.24, 0.14], figure: STANDING},
  {dy: -15, back: [0.05, 0.16, 0.09], dim: [0.08, 0.24, 0.13], lit: [0.55, 1, 0.65], figure: WALKING},
]
const BAR_LIT: RGB = [0.5, 1, 0.6]

export interface SignalLights {
  stop: RenderMesh
  walk: RenderMesh
  bars: RenderMesh[]
}

// The lit parts of a signal head as separate meshes, so a script can switch them (see WalkGuideSignal).
// They sit just in front of the unlit figure and bars of signalPole() and cover them when shown.
function signalLights(x: number, floorY: number, z: number, facing: number): SignalLights {
  const head = headLayout(x, floorY, z, facing)
  const lamp = (index: number): RenderMesh => {
    const part = new Part()
    part.emissive = true
    const l = LAMPS[index]
    pictogram(part, l.figure, x, head.y + l.dy, head.front + facing * 1.15, 2.4, l.lit, facing)
    return part.build()
  }
  const stop = lamp(0)
  const walk = lamp(1)
  const bars: RenderMesh[] = []
  for (let i = 0; i < SIGNAL_BARS; i++) {
    const part = new Part()
    part.emissive = true
    part.panel(head.countdownX, barY(head, i), head.front + facing * 0.15, 7, 1.7, BAR_LIT, facing)
    bars.push(part.build())
  }
  return {stop: stop, walk: walk, bars: bars}
}

// A pedestrian signal pole: base plate, 3 m shaft, a two-lamp signal head with visors and a countdown bar
// display facing headFacing (+1 = +z), and optionally an accessible push button box facing apsFacing.
function signalPole(part: Part, x: number, floorY: number, z: number, headFacing: number, apsFacing: number): void {
  const savedFloor = part.floorY
  part.floorY = floorY
  part.grain = 0.05
  part.grainScale = 8
  const shaft: [number, number][] = [
    [SIGNAL_POLE_RADIUS, 0],
    [SIGNAL_POLE_RADIUS, 2.5],
    [10, 4],
    [6.5, 7],
    [5.2, 14],
    [5, POLE_HEIGHT],
    [5.6, POLE_HEIGHT + 1],
    [0, POLE_HEIGHT + 2.5],
  ]
  part.lathe(shaft.map((p) => [p[0], floorY + p[1]] as [number, number]), POLE_METAL, 20, x, 0, z, [0.75, 0.8, 0.85, 0.95, 1, 1, 1, 1])

  const f = headFacing
  const head = headLayout(x, floorY, z, f)
  // Mounting bracket and housing.
  part.box(x, head.y, z + f * 4, 3, 20, 3, POLE_METAL)
  part.box(x, head.y, head.z, 16, 32, 10, HOUSING)
  part.grain = 0
  for (const lamp of LAMPS) {
    part.box(x, head.y + lamp.dy, head.front + f * 0.5, 12, 12, 0.5, lamp.back)
    // The unlit figure stays faintly visible behind the lens, as on a real signal.
    pictogram(part, lamp.figure, x, head.y + lamp.dy, head.front + f * 1.05, 2.4, lamp.dim, f)
    // Visor over each lamp.
    part.box(x, head.y + lamp.dy + 13, head.front + f * 5, 13, 0.6, 5, VISOR)
    for (const side of [-1, 1]) {
      part.box(x + side * 12.6, head.y + lamp.dy + 6.5, head.front + f * 5, 0.6, 6.5, 5, VISOR)
    }
  }
  // Countdown display beside the head: ten bars, drawn unlit here; signalLights() makes the lit ones.
  part.box(head.countdownX, head.y, head.z, 10, 32, 10, HOUSING)
  for (let i = 0; i < SIGNAL_BARS; i++) {
    part.panel(head.countdownX, barY(head, i), head.front + f * 0.05, 7, 1.7, [0.05, 0.14, 0.08], f)
  }

  if (apsFacing !== 0) {
    // Accessible pedestrian signal: push button box with a tactile arrow, speaker and braille plate.
    const a = apsFacing
    const by = floorY + APS_HEIGHT
    const bz = z + a * 9
    part.grain = 0.05
    part.box(x, by, bz, 7.5, 12, 4, SIGNAL_YELLOW)
    part.grain = 0
    const face = bz + a * 4.05
    part.panel(x, by + 3, face, 4, 4, [0.15, 0.15, 0.17], a)
    part.box(x, by + 3, face + a * 0.6, 2.6, 2.6, 0.6, [0.88, 0.88, 0.85])
    part.panel(x, by + 3, face + a * 1.25, 0.6, 1.8, [0.2, 0.2, 0.22], a)
    for (let s = 0; s < 3; s++) {
      part.panel(x, by - 4 - s * 1.6, face, 4.5, 0.4, [0.12, 0.12, 0.13], a)
    }
    part.panel(x, by + 9.5, face, 4, 1.2, [0.8, 0.8, 0.78], a)
  }
  part.floorY = savedFloor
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
  const tileTop = floor + 1.6
  const rows = Math.floor((2 * half) / TILE)
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < rows; row++) {
      pavingStone(part, random, -53.3 + column * 53.3, tileTop, z0 + TILE / 2 + row * TILE, 25.8, 26.4, 6)
    }
  }

  // Tactile paving: warning band before the kerb, guiding strip from there back to the route start.
  const bandNear = z0 + WARNING_GAP + WARNING_DEPTH
  warningBand(part, tileTop, z0 + WARNING_GAP + WARNING_DEPTH / 2)
  guideStrip(part, tileTop, bandNear, z1)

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

  // Roads: a two-way side road to the right running along the walk, and the cross road at the far end.
  const road = floor - ROAD_DROP
  const mark = road + 0.15
  const asphalt = (x: number, z: number): RGB => {
    const patch = 0.85 + 0.3 * noise(x, 3, z, 70)
    const fine = 1 + 0.25 * (noise(x, 7, z, 3) - 0.5)
    return scale([0.17, 0.17, 0.18], patch * fine)
  }
  const sideInner = VERGE_OUTER + KERB_DEPTH
  part.box(VERGE_OUTER + KERB_DEPTH / 2, (road + verge + 0.2) / 2, mid, KERB_DEPTH / 2, (verge + 0.2 - road) / 2, half, KERB)
  part.grid(sideInner, STREET_HALF, CROSS_ROAD_START, z1, road, 10, 40, asphalt)
  // Side road markings (right-hand traffic): white edge line, double yellow centre line, and a stop line
  // across the lane that heads for the junction.
  const sideCentre = (sideInner + STREET_HALF) / 2
  const sideLength = z1 - CROSS_ROAD_START
  part.box(sideInner + 12, mark, (CROSS_ROAD_START + z1) / 2, 5, 0.15, sideLength / 2, PAINT)
  for (const offset of [-5, 5]) {
    part.box(sideCentre + offset, mark, (CROSS_ROAD_START + 60 + z1) / 2, 2, 0.15, (z1 - CROSS_ROAD_START - 60) / 2, CENTRE_LINE)
  }
  part.box((sideCentre + 8 + STREET_HALF - 6) / 2, mark, CROSS_ROAD_START + 60 + 22.5, (STREET_HALF - 6 - sideCentre - 8) / 2, 0.15, 22.5, PAINT)

  // Kerb at the crossing: lowered flush with the paving, as at a Korean crossing.
  const kerbLeft = -VERGE_OUTER - 34
  part.box((kerbLeft + sideInner) / 2, (road + tileTop) / 2, (SIDEWALK_FAR + CROSS_ROAD_START) / 2, (sideInner - kerbLeft) / 2, (tileTop - road) / 2, KERB_DEPTH / 2, KERB)
  part.grid(-STREET_HALF, STREET_HALF, CROSS_ROAD_END, CROSS_ROAD_START, road, 24, 16, asphalt)

  // Zebra crossing: bars run along the traffic, the walker steps across them.
  part.grain = 0.12
  part.grainScale = 6
  const bars = Math.floor((CROSS_ROAD_WIDTH - 80 + 45) / 90)
  const span = bars * 90 - 45
  const first = CROSS_ROAD_START - (CROSS_ROAD_WIDTH - span) / 2 - 22.5
  for (let bar = 0; bar < bars; bar++) {
    part.box(0, mark, first - bar * 90, CROSSWALK_HALF, 0.15, 22.5, PAINT)
  }
  part.grain = 0
  // Double yellow centre line and stop lines: traffic in the near lane runs to +x, in the far lane to -x,
  // and each stops 1.5 m before the crosswalk.
  const centre = CROSS_ROAD_START - CROSS_ROAD_WIDTH / 2
  const stopX = CROSSWALK_HALF + 150
  for (const side of [-1, 1]) {
    for (const offset of [-5, 5]) {
      part.box(side * (stopX + STREET_HALF) / 2, mark, centre + offset, (STREET_HALF - stopX) / 2, 0.15, 2, CENTRE_LINE)
    }
  }
  part.box(-stopX, mark, (CROSS_ROAD_START + centre + 8) / 2, 22.5, 0.15, (CROSS_ROAD_START - centre - 8) / 2 - 10, PAINT)
  part.box(stopX, mark, (centre - 8 + CROSS_ROAD_END) / 2, 22.5, 0.15, (centre - 8 - CROSS_ROAD_END) / 2 - 10, PAINT)

  // Far side: kerb, a strip of paving with its own warning band, and the pedestrian signal the walker
  // reads across the road, facing them.
  part.box(0, (road + tileTop) / 2, (CROSS_ROAD_END + FAR_KERB) / 2, STREET_HALF, (tileTop - road) / 2, KERB_DEPTH / 2, KERB)
  part.box(0, floor + 0.5, FAR_KERB - FAR_PAVING_DEPTH / 2, STREET_HALF, 0.5, FAR_PAVING_DEPTH / 2, [0.24, 0.23, 0.22])
  for (let x = -STREET_HALF + TILE / 2; x < STREET_HALF; x += TILE) {
    for (let row = 0; row < 3; row++) {
      pavingStone(part, random, x, tileTop, FAR_KERB - TILE / 2 - row * TILE, 25.8, 26.4, 2)
    }
  }
  warningBand(part, tileTop, FAR_KERB - WARNING_GAP - WARNING_DEPTH / 2)
  signalPole(part, SIGNAL_OFFSET_X, floor, FAR_SIGNAL_Z, 1, 0)
  return part.build()
}


// Lit parts of the signal across the road (part of the sidewalk mesh on RouteLine).
export function farSignalLights(): SignalLights {
  return signalLights(SIGNAL_OFFSET_X, -0.5, FAR_SIGNAL_Z, 1)
}

// Lit parts of the near-side signal on the Target anchor.
export function nearSignalLights(): SignalLights {
  return signalLights(SIGNAL_OFFSET_X, NEAR_SIGNAL_FLOOR, SIGNAL_OFFSET_Z, -1)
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

// The near-side signal pole on the Target anchor: its head faces across the road (away from the walker),
// and its accessible push button box faces the walker as they arrive.

export function signal(): RenderMesh {
  const part = new Part()
  signalPole(part, SIGNAL_OFFSET_X, NEAR_SIGNAL_FLOOR, SIGNAL_OFFSET_Z, -1, 1)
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
