export type RGB = [number, number, number]

// The scenery material shows vertex colors unlit, so all shading is baked here: a warm key light from the
// upper right, a cool sky fill from above and a warm bounce from the ground.
const SUN_X = 0.42
const SUN_Y = 0.82
const SUN_Z = 0.4
const SUN_LENGTH = Math.hypot(SUN_X, SUN_Y, SUN_Z)
const SUN_COLOR: RGB = [1.0, 0.95, 0.86]
const SKY_COLOR: RGB = [0.6, 0.67, 0.78]
const BOUNCE_COLOR: RGB = [0.45, 0.41, 0.36]
const SUN_STRENGTH = 0.7
const AMBIENT_STRENGTH = 0.6
// Specs displays add light, so near-black colors vanish. Every channel keeps a floor so dark parts stay visible.
const LIFT = 0.2
// Objects darken over this height above their floor (contact occlusion).
const FLOOR_AO_CM = 22

// Direction a contact shadow falls, per cm of object height (away from the key light).
export const SHADOW_DX = -SUN_X / SUN_Y
export const SHADOW_DZ = -SUN_Z / SUN_Y

function hash(x: number, y: number, z: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, y: number, z: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const fx = smooth(x - ix)
  const fy = smooth(y - iy)
  const fz = smooth(z - iz)
  let result = 0
  for (let dz = 0; dz <= 1; dz++) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz)
        result += w * hash(ix + dx, iy + dy, iz + dz)
      }
    }
  }
  return result
}

// Two-octave value noise in 0..1, deterministic.
export function noise(x: number, y: number, z: number, scale: number): number {
  const a = valueNoise(x / scale, y / scale, z / scale)
  const b = valueNoise(x / (scale * 0.37) + 17.3, y / (scale * 0.37) + 4.1, z / (scale * 0.37) + 9.7)
  return 0.62 * a + 0.38 * b
}

export function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export function scale(c: RGB, k: number): RGB {
  return [c[0] * k, c[1] * k, c[2] * k]
}

export class Part {
  // Floor height for contact occlusion; NaN means the part is ground and gets none.
  floorY: number = NaN
  // Surface grain: albedo varies by +/- grain with noise of this feature size (cm).
  grain: number = 0
  grainScale: number = 10
  // Light sources (signal lamps): the color is written as is, with no lighting, occlusion or grain.
  emissive: boolean = false

  private builder: MeshBuilder
  private indices: number[] = []
  private count: number = 0

  constructor() {
    this.builder = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3, normalized: true},
      {name: "color", components: 4},
    ])
    this.builder.topology = MeshTopology.Triangles
    this.builder.indexType = MeshIndexType.UInt16
  }

  get vertexCount(): number {
    return this.count
  }

  box(cx: number, cy: number, cz: number, hw: number, hh: number, hd: number, color: RGB, ao: number = 1): void {
    const x0 = cx - hw
    const x1 = cx + hw
    const y0 = cy - hh
    const y1 = cy + hh
    const z0 = cz - hd
    const z1 = cz + hd
    this.face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], color, ao)
    this.face([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], color, ao)
    this.face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], color, ao)
    this.face([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], color, ao)
    this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], color, ao)
    this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], color, ao)
  }

  // A flat rectangle facing +z, or -z when facing is -1 (signs, lamp lenses, pictogram pixels).
  panel(cx: number, cy: number, z: number, hw: number, hh: number, color: RGB, facing: number = 1): void {
    if (facing > 0) {
      this.face([cx - hw, cy - hh, z], [cx + hw, cy - hh, z], [cx + hw, cy + hh, z], [cx - hw, cy + hh, z], [0, 0, 1], color, 1)
    } else {
      this.face([cx + hw, cy - hh, z], [cx - hw, cy - hh, z], [cx - hw, cy + hh, z], [cx + hw, cy + hh, z], [0, 0, -1], color, 1)
    }
  }

  // An upward-facing surface split into cells so color and occlusion can vary across it.
  grid(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    nx: number,
    nz: number,
    colorAt: (x: number, z: number) => RGB,
    aoAt: (x: number, z: number) => number = () => 1,
  ): void {
    const start = this.count
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx
        const z = z0 + ((z1 - z0) * j) / nz
        this.vertex(x, y, z, 0, 1, 0, colorAt(x, z), aoAt(x, z))
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = start + j * (nx + 1) + i
        const b = a + 1
        const c = a + nx + 1
        const d = c + 1
        this.indices.push(a, c, d, a, d, b)
      }
    }
  }

  // A raised slab whose top is a grid (paving stones), with plain sides.
  slab(cx: number, top: number, cz: number, hw: number, hd: number, thickness: number, cells: number, colorAt: (x: number, z: number) => RGB, aoAt: (x: number, z: number) => number): void {
    const x0 = cx - hw
    const x1 = cx + hw
    const z0 = cz - hd
    const z1 = cz + hd
    const y0 = top - thickness
    this.grid(x0, x1, z0, z1, top, cells, cells, colorAt, aoAt)
    const side = colorAt(cx, cz)
    this.face([x1, y0, z0], [x1, top, z0], [x1, top, z1], [x1, y0, z1], [1, 0, 0], side, 0.85)
    this.face([x0, y0, z1], [x0, top, z1], [x0, top, z0], [x0, y0, z0], [-1, 0, 0], side, 0.85)
    this.face([x0, y0, z1], [x1, y0, z1], [x1, top, z1], [x0, top, z1], [0, 0, 1], side, 0.85)
    this.face([x1, y0, z0], [x0, y0, z0], [x0, top, z0], [x1, top, z0], [0, 0, -1], side, 0.85)
  }

  // Extrudes a closed profile (x, y), listed counter-clockwise, along z with flat-shaded sides and end caps.
  extrudeZ(profile: [number, number][], z0: number, z1: number, color: RGB, ao: number = 1): void {
    const n = profile.length
    for (let i = 0; i < n; i++) {
      const p = profile[i]
      const q = profile[(i + 1) % n]
      const dx = q[0] - p[0]
      const dy = q[1] - p[1]
      const length = Math.hypot(dx, dy) || 1
      this.face([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], [dy / length, -dx / length, 0], color, ao)
    }
    for (const [z, normal] of [[z1, 1], [z0, -1]] as [number, number][]) {
      const base = this.count
      for (const p of profile) {
        this.vertex(p[0], p[1], z, 0, 0, normal, color, ao)
      }
      for (let i = 1; i < n - 1; i++) {
        if (normal > 0) {
          this.indices.push(base, base + i, base + i + 1)
        } else {
          this.indices.push(base, base + i + 1, base + i)
        }
      }
    }
  }

  lathe(profile: [number, number][], colors: RGB[] | RGB, segments: number, cx: number = 0, cy: number = 0, cz: number = 0, ao: number[] | null = null): void {
    const points = profile.length
    const start = this.count
    const colorAt = (j: number): RGB => (Array.isArray(colors[0]) ? (colors as RGB[])[j] : (colors as RGB))
    const aoAt = (j: number): number => (ao ? ao[j] : 1)

    const normals: [number, number][] = []
    for (let j = 0; j < points; j++) {
      const prev = profile[Math.max(0, j - 1)]
      const next = profile[Math.min(points - 1, j + 1)]
      const dx = next[0] - prev[0]
      const dy = next[1] - prev[1]
      const length = Math.hypot(dy, -dx) || 1
      normals.push([dy / length, -dx / length])
    }

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      for (let j = 0; j < points; j++) {
        const nx = normals[j][0] * c
        const ny = normals[j][1]
        const nz = normals[j][0] * s
        const y = cy + profile[j][1]
        this.vertex(cx + profile[j][0] * c, y, cz + profile[j][0] * s, nx, ny, nz, colorAt(j), aoAt(j))
      }
    }
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < points - 1; j++) {
        const bl = start + i * points + j
        const br = start + i * points + j + 1
        const tl = start + (i + 1) * points + j
        const tr = start + (i + 1) * points + j + 1
        this.indices.push(bl, br, tr, bl, tr, tl)
      }
    }

    if (profile[0][0] > 1e-6) {
      this.cap(profile[0][0], cy + profile[0][1], cx, cz, segments, -1, colorAt(0), aoAt(0))
    }
    if (profile[points - 1][0] > 1e-6) {
      this.cap(profile[points - 1][0], cy + profile[points - 1][1], cx, cz, segments, 1, colorAt(points - 1), aoAt(points - 1))
    }
  }

  // Soft contact shadow on an upward surface of the given albedo: dark in the middle, fading to no shadow at
  // the rim. It is stretched away from the key light by the object's height.
  shadow(cx: number, y: number, cz: number, radius: number, height: number, ground: RGB, darkness: number): void {
    const ox = SHADOW_DX * height * 0.22
    const oz = SHADOW_DZ * height * 0.22
    const rings: [number, number][] = [
      [0, 1 - darkness],
      [0.7, 1 - darkness * 0.8],
      [1, 1 - darkness * 0.35],
      [1.22, 1],
    ]
    const segments = 24
    const along = Math.hypot(ox, oz) || 1
    const ux = ox / along
    const uz = oz / along
    const start = this.count
    for (let r = 0; r < rings.length; r++) {
      for (let i = 0; i < segments; i++) {
        const theta = (i / segments) * Math.PI * 2
        const a = Math.cos(theta)
        const b = Math.sin(theta)
        // Ellipse: radius across the shadow, radius + stretch along it.
        const k = rings[r][0]
        const lx = a * (radius + along) * k
        const ly = b * radius * k
        const x = cx + ox + lx * ux - ly * uz
        const z = cz + oz + lx * uz + ly * ux
        this.vertex(x, y, z, 0, 1, 0, ground, rings[r][1])
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < segments; i++) {
        const a = start + r * segments + i
        const b = start + r * segments + ((i + 1) % segments)
        const c = a + segments
        const d = b + segments
        this.indices.push(a, d, c, a, b, d)
      }
    }
  }

  // A grass blade: a thin triangle seen from both sides, dark at the root and lit at the tip.
  blade(x: number, y: number, z: number, height: number, width: number, leanX: number, leanZ: number, angle: number, color: RGB): void {
    const ax = (Math.cos(angle) * width) / 2
    const az = (Math.sin(angle) * width) / 2
    const base = this.count
    this.vertex(x - ax, y, z - az, 0, 1, 0, color, 0.55)
    this.vertex(x + ax, y, z + az, 0, 1, 0, color, 0.55)
    this.vertex(x + leanX, y + height, z + leanZ, 0, 1, 0, color, 1.05)
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 1)
  }

  build(): RenderMesh {
    this.builder.appendIndices(this.indices)
    this.builder.updateMesh()
    return this.builder.getMesh()
  }

  private cap(radius: number, y: number, cx: number, cz: number, segments: number, direction: number, color: RGB, ao: number): void {
    const center = this.count
    this.vertex(cx, y, cz, 0, direction, 0, color, ao)
    const ring = this.count
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2
      this.vertex(cx + radius * Math.cos(theta), y, cz + radius * Math.sin(theta), 0, direction, 0, color, ao)
    }
    for (let i = 0; i < segments; i++) {
      if (direction < 0) {
        this.indices.push(center, ring + i, ring + i + 1)
      } else {
        this.indices.push(center, ring + i + 1, ring + i)
      }
    }
  }

  private face(
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    color: RGB,
    ao: number,
  ): void {
    const base = this.count
    for (const p of [p0, p1, p2, p3]) {
      this.vertex(p[0], p[1], p[2], n[0], n[1], n[2], color, ao)
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, albedo: RGB, ao: number): void {
    if (this.emissive) {
      this.builder.appendVerticesInterleaved([x, y, z, nx, ny, nz, albedo[0], albedo[1], albedo[2], 1])
      this.count++
      return
    }
    let occlusion = ao
    if (!isNaN(this.floorY)) {
      const t = Math.min(1, Math.max(0, (y - this.floorY) / FLOOR_AO_CM))
      occlusion *= 0.7 + 0.3 * smooth(t)
    }
    let grain = 1
    if (this.grain > 0) {
      grain = 1 + this.grain * (noise(x, y, z, this.grainScale) - 0.5) * 2
    }
    const sun = Math.max(0, (nx * SUN_X + ny * SUN_Y + nz * SUN_Z) / SUN_LENGTH)
    const up = 0.5 + 0.5 * ny
    const out: number[] = []
    for (let c = 0; c < 3; c++) {
      const ambient = (BOUNCE_COLOR[c] + (SKY_COLOR[c] - BOUNCE_COLOR[c]) * up) * AMBIENT_STRENGTH * occlusion
      const direct = SUN_COLOR[c] * SUN_STRENGTH * sun * (0.4 + 0.6 * Math.min(1, occlusion))
      const lit = Math.max(0, albedo[c] * grain) * (ambient + direct)
      out.push(Math.min(1, LIFT * (0.6 + 0.4 * Math.min(1, occlusion)) + (1 - LIFT) * lit))
    }
    this.builder.appendVerticesInterleaved([x, y, z, nx, ny, nz, out[0], out[1], out[2], 1])
    this.count++
  }
}
