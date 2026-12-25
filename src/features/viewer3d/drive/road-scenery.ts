import { ROAD, ROAD_EDGE, ROAD_LENGTH } from './road-geometry'

/**
 * Cảnh bên đường của "Chạy giả định", thuần: cọc tiêu, cột đèn, cây, nhà — khối đơn giản, không chữ, không biển hiệu, chỉ để mắt thấy xe
 * đang đi. Tất cả nằm trong một lưới; mỗi đỉnh mang mốc (`anchor`) của vật nó thuộc về, nên vật quay vòng nguyên cả khối. Bóng khối đã
 * nhân sẵn vào màu: không cần đèn. `position` là (dọc đường, cao, ngang) tính từ mốc của vật.
 */
export type Scenery = { position: number[]; anchor: number[]; tone: number[]; shade: number[]; halfVertices: number }

/** Mã màu của một đỉnh; màu thật lấy từ token ở `RoadWorld`. */
export const TONES = { post: 0, band: 1, pole: 2, glow: 3, trunk: 4, leaf: 5, leafDark: 6, wall: 7, roof: 8, window: 9 } as const
type Tone = keyof typeof TONES
type P = readonly [number, number, number]

const minus = (p: P, q: P): P => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]

/** Độ sáng của từng mặt: nắng chếch từ trên xuống, phía sau bên phải xe. */
const shadeOf = ([nx, ny, nz]: P) => 0.5 + 0.42 * Math.max(0, ny) + 0.1 * Math.max(0, -nx) + 0.08 * Math.max(0, -nz)

function builder() {
  const out: Scenery = { position: [], anchor: [], tone: [], shade: [], halfVertices: 0 }
  let anchor = 0
  const triangle = (a: P, b: P, c: P, tone: Tone) => {
    const u = minus(b, a), v = minus(c, a)
    const n: P = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const length = Math.hypot(...n) || 1
    const shade = shadeOf([n[0] / length, n[1] / length, n[2] / length])
    for (const p of [a, b, c]) {
      out.position.push(...p)
      out.anchor.push(anchor)
      out.tone.push(TONES[tone])
      out.shade.push(shade)
    }
  }
  const quad = (a: P, b: P, c: P, d: P, tone: Tone) => { triangle(a, b, c, tone); triangle(a, c, d, tone) }
  /** Khối hộp không có mặt đáy. */
  const box = (x: number, y: number, z: number, length: number, height: number, width: number, tone: Tone) => {
    const [x0, x1, y1, z0, z1] = [x - length / 2, x + length / 2, y + height, z - width / 2, z + width / 2]
    quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], tone)
    quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], tone)
    quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], tone)
    quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], tone)
    quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], tone)
  }
  const cone = (z: number, y: number, radius: number, height: number, tone: Tone, turn: number) => {
    const rim = (i: number): P => [Math.cos((i * Math.PI) / 3 + turn) * radius, y, z + Math.sin((i * Math.PI) / 3 + turn) * radius]
    for (let i = 0; i < 6; i += 1) triangle([0, y + height, z], rim(i + 1), rim(i), tone)
  }
  return { out, box, cone, triangle, quad, at: (s: number) => { anchor = s } }
}

type Build = ReturnType<typeof builder>

function post({ box }: Build, z: number) {
  box(0, 0, z, 0.1, 0.72, 0.1, 'post')
  box(0, 0.72, z, 0.11, 0.16, 0.11, 'band')
}

function lamp({ box }: Build, z: number) {
  const inward = -Math.sign(z)
  box(0, 0, z, 0.13, 6.3, 0.13, 'pole')
  box(0, 6.3, z + inward * 0.75, 0.09, 0.08, 1.6, 'pole')
  box(0, 6.22, z + inward * 1.45, 0.24, 0.08, 0.5, 'glow')
}

function tree({ box, cone }: Build, z: number, height: number, turn: number) {
  box(0, 0, z, 0.2, height * 0.3, 0.2, 'trunk')
  cone(z, height * 0.22, height * 0.3, height * 0.42, 'leafDark', turn)
  cone(z, height * 0.44, height * 0.24, height * 0.36, 'leaf', turn + 0.5)
  cone(z, height * 0.66, height * 0.17, height * 0.34, 'leaf', turn)
}

function house({ box, quad, triangle }: Build, z: number, length: number, depth: number, height: number) {
  box(0, 0, z, length, height, depth, 'wall')
  const [l, d, top, ridge] = [length / 2 + 0.25, depth / 2 + 0.3, height, height + depth * 0.32]
  quad([-l, top, z + d], [l, top, z + d], [l, ridge, z], [-l, ridge, z], 'roof')
  quad([l, top, z - d], [-l, top, z - d], [-l, ridge, z], [l, ridge, z], 'roof')
  triangle([-l, top, z - d], [-l, top, z + d], [-l, ridge, z], 'roof')
  triangle([l, top, z + d], [l, top, z - d], [l, ridge, z], 'roof')
  const face = z - Math.sign(z) * (depth / 2 + 0.03)
  for (const x of [-length * 0.28, length * 0.28]) box(x, height * 0.42, face, 0.9, 0.95, 0.06, 'window')
}

/** Bộ số tất định: mỗi lần mở ra đúng một con đường, ảnh chụp và test so được. */
function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

const POSTS = 12, LAMPS = 4, TREES = 14, HOUSES = 3

/** Vật xếp xen kẽ: nửa đầu của lưới (`halfVertices`) đã là một cảnh thưa rải suốt đường, tier vừa chỉ vẽ tới đó. */
export function roadsideScenery(): Scenery {
  const build = builder()
  const random = randomFrom(20261228)
  const place = (count: number, i: number, jitter: number) => -ROAD.behind + (ROAD_LENGTH * (i + 0.5 + (random() - 0.5) * jitter)) / count
  const pass = (half: 0 | 1) => {
    for (const side of [-1, 1]) {
      const edge = side < 0 ? ROAD_EDGE.right : ROAD_EDGE.left
      const each = (count: number, jitter: number, make: (z: number) => void, from: () => number) => {
        for (let i = 0; i < count; i += 1) {
          if (i % 2 !== half) continue
          build.at(place(count, i, jitter))
          make(edge + side * from())
        }
      }
      each(POSTS, 0, (z) => post(build, z), () => 0.55)
      each(LAMPS, 0, (z) => lamp(build, z), () => 1.15)
      each(TREES, 0.7, (z) => tree(build, z, 3.6 + random() * 2.6, random() * 2), () => 4 + random() * 6)
      each(HOUSES, 0.4, (z) => house(build, z, 6 + random() * 3, 5, 3 + random() * 1.6), () => 14 + random() * 2)
    }
  }
  pass(0)
  build.out.halfVertices = build.out.anchor.length
  pass(1)
  return build.out
}
