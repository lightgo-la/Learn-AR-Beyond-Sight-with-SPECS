export type RGB = [number, number, number]

const LIGHT_X = 0.42
const LIGHT_Y = 0.82
const LIGHT_Z = 0.4
// Specs displays add light, so near-black colors vanish. Lift every channel so dark parts stay visible.
const LIFT = 0.3
const LIGHT_LENGTH = Math.hypot(LIGHT_X, LIGHT_Y, LIGHT_Z)

export class Part {
  floorY: number = 0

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

  box(cx: number, cy: number, cz: number, hw: number, hh: number, hd: number, color: RGB): void {
    const x0 = cx - hw
    const x1 = cx + hw
    const y0 = cy - hh
    const y1 = cy + hh
    const z0 = cz - hd
    const z1 = cz + hd
    this.face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], color)
    this.face([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], color)
    this.face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], color)
    this.face([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], color)
    this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], color)
    this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], color)
  }

  lathe(profile: [number, number][], colors: RGB[] | RGB, segments: number, cx: number = 0, cy: number = 0, cz: number = 0): void {
    const points = profile.length
    const start = this.count
    const colorAt = (j: number): RGB => (Array.isArray(colors[0]) ? (colors as RGB[])[j] : (colors as RGB))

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
        this.vertex(cx + profile[j][0] * c, y, cz + profile[j][0] * s, nx, ny, nz, colorAt(j))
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
      this.cap(profile[0][0], cy + profile[0][1], cx, cz, segments, -1, colorAt(0))
    }
    if (profile[points - 1][0] > 1e-6) {
      this.cap(profile[points - 1][0], cy + profile[points - 1][1], cx, cz, segments, 1, colorAt(points - 1))
    }
  }

  build(): RenderMesh {
    this.builder.appendIndices(this.indices)
    this.builder.updateMesh()
    return this.builder.getMesh()
  }

  private cap(radius: number, y: number, cx: number, cz: number, segments: number, direction: number, color: RGB): void {
    const center = this.count
    this.vertex(cx, y, cz, 0, direction, 0, color)
    const ring = this.count
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2
      this.vertex(cx + radius * Math.cos(theta), y, cz + radius * Math.sin(theta), 0, direction, 0, color)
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
  ): void {
    const base = this.count
    for (const p of [p0, p1, p2, p3]) {
      this.vertex(p[0], p[1], p[2], n[0], n[1], n[2], color)
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: RGB): void {
    const diffuse = Math.max(0, (nx * LIGHT_X + ny * LIGHT_Y + nz * LIGHT_Z) / LIGHT_LENGTH)
    const near = Math.min(1, Math.max(0, (y - this.floorY) / 22))
    const k = (0.6 + 0.5 * diffuse) * (0.8 + 0.2 * near)
    const lift = (c: number): number => Math.min(1, (LIFT + (1 - LIFT) * c) * k)
    this.builder.appendVerticesInterleaved([x, y, z, nx, ny, nz, lift(color[0]), lift(color[1]), lift(color[2]), 1])
    this.count++
  }
}
