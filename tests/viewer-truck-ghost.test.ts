import { describe, expect, it } from 'vitest'
import { Vector3, type BufferGeometry } from 'three'
import type { TruckBodyStyle } from '../src/types/vehicle-body-style'
import { BEAM, boardHeight, evenCenters } from '../src/features/viewer3d/scene/body-pieces'
import { containerEdges, openTopEdges, type ContainerBox } from '../src/features/viewer3d/scene/container-structure'
import { sceneMaterials } from '../src/features/viewer3d/scene/materials'
import { truckGhost, truckGhostMesh, type GhostPart } from '../src/features/viewer3d/scene/truck-ghost'
import { sidePosts } from '../src/features/viewer3d/scene/truck-side-boards'
import { BOW_PITCH } from '../src/features/viewer3d/scene/truck-body-shells'
import { eachTriangle, trianglesOf } from './vehicle-fixtures'

/** Vỏ ngoài mờ của thân xe tải: nhìn thấy hình tôn sóng, bạt võng, vách phẳng quanh hàng — không chạm lòng thùng, không quay ngược. */
const BOXES: Record<string, ContainerBox> = {
  nhỏ: { length: 1.2, width: 0.9, height: 0.8 },
  vừa: { length: 3.57, width: 1.86, height: 1.9 },
  dài: { length: 9.6, width: 2.35, height: 2.4 },
}
const BODIES: TruckBodyStyle[] = ['TRUCK_BOX', 'TRUCK_CANVAS', 'TRUCK_FLATBED', 'TRUCK_REEFER']
const cases = BODIES.flatMap((body) => Object.entries(BOXES).flatMap(([size, box]) => [true, false].map((detail) => ({ body, size, box, detail }))))

/** Điểm nằm ngoài lòng thùng bao xa (âm là ở trong), và hướng từ mặt gần nhất của lòng thùng ra điểm đó. */
function outside(p: Vector3, { length: L, width: W, height: H }: ContainerBox) {
  const away = new Vector3(p.x < 0 ? p.x : Math.max(0, p.x - L), p.y < 0 ? p.y : Math.max(0, p.y - H), p.z < 0 ? p.z : Math.max(0, p.z - W))
  return { away, gap: Math.max(-p.x, p.x - L, -p.y, p.y - H, -p.z, p.z - W) }
}

function vertices(geometry: BufferGeometry): Vector3[] {
  const position = geometry.getAttribute('position')
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i))
}

/** Hình của đúng một phần vỏ (tôn, bạt, vách cách nhiệt hay thành thùng). */
function skin(body: TruckBodyStyle, box: ContainerBox, detail: boolean, tone?: GhostPart['tone']): BufferGeometry {
  const parts = truckGhost(body, box, detail)
  return (tone ? parts.find((part) => part.tone === tone) : parts[0])!.geometry
}

describe('vỏ mờ của thân xe tải', () => {
  it('mỗi thân một chất liệu; thân lửng chỉ có thành thùng, mui bạt có bạt trên thành', () => {
    const tones = (body: TruckBodyStyle) => truckGhost(body, BOXES.vừa!, true).map((part) => part.tone)
    expect(tones('TRUCK_BOX')).toEqual(['panel'])
    expect(tones('TRUCK_CANVAS')).toEqual(['tarp', 'skirt'])
    expect(tones('TRUCK_FLATBED')).toEqual(['skirt'])
    expect(tones('TRUCK_REEFER')).toEqual(['insulated'])
  })

  it.each(cases)('$body thùng $size (đủ chi tiết: $detail) đứng ngoài lòng thùng, quay mặt ra ngoài, không mảnh hỏng', ({ body, box, detail }) => {
    for (const { geometry: ghost } of truckGhost(body, box, detail)) {
    const centre = new Vector3(), normal = new Vector3(), point = new Vector3()
    let worst = Infinity, inward = 0, empty = 0, count = 0
    eachTriangle(ghost, (triangle) => {
      count++
      if (triangle.getArea() < 1e-8) empty++
      triangle.getMidpoint(centre)
      triangle.getNormal(normal)
      if (normal.dot(outside(centre, box).away) <= 0) inward++
      for (let i = 0; i <= 4; i++) {
        for (let j = 0; i + j <= 4; j++) {
          point.copy(triangle.a).multiplyScalar(i / 4).addScaledVector(triangle.b, j / 4).addScaledVector(triangle.c, 1 - (i + j) / 4)
          worst = Math.min(worst, outside(point, box).gap)
        }
      }
    })
    expect({ inward, empty }).toEqual({ inward: 0, empty: 0 })
    expect(worst).toBeGreaterThanOrEqual(0.005)
    expect(count).toBeGreaterThanOrEqual(16)
    const normals = ghost.getAttribute('normal')
    for (let i = 0; i < normals.count; i++) expect(Math.abs(new Vector3().fromBufferAttribute(normals, i).length() - 1)).toBeLessThan(1e-3)
    }
  })

  it('không thò quá khung ngoài của thùng: tối đa 9 cm quanh lòng thùng, hai đầu không lấn cửa sau', () => {
    for (const { body, box, detail } of cases) {
      for (const p of truckGhost(body, box, detail).flatMap((part) => vertices(part.geometry))) {
        expect(outside(p, box).gap).toBeLessThan(0.09)
        expect(p.x).toBeLessThanOrEqual(box.length + 1e-6)
      }
    }
  })

  it('thùng kín là tôn sóng: gân hình thang đều nhau, sâu 1,8 cm, cách nhau chừng 12 cm', () => {
    const box = BOXES.vừa!
    const wall = vertices(skin('TRUCK_BOX', box, true)).filter((p) => p.z > box.width + 0.001 && p.y < box.height * 0.5)
    const outs = [...new Set(wall.map((p) => (p.z - box.width).toFixed(4)))].map(Number).sort((a, b) => a - b)
    expect(outs).toHaveLength(2)
    expect(outs[1]! - outs[0]!).toBeCloseTo(0.018, 4)
    const crests = [...new Set(wall.filter((p) => p.z - box.width > outs[0]! + 0.01).map((p) => p.x.toFixed(4)))].map(Number).sort((a, b) => a - b)
    const pitch = crests[2]! - crests[0]!
    expect(pitch).toBeGreaterThan(0.105)
    expect(pitch).toBeLessThan(0.135)
  })

  it('bạt căng ở khung mui, võng vào giữa hai khung, và bắt đầu từ mép trên của thành', () => {
    const box = BOXES.vừa!, board = boardHeight(box.height)
    const cloth = vertices(skin('TRUCK_CANVAS', box, true, 'tarp'))
    expect(Math.min(...cloth.map((p) => p.y))).toBeGreaterThanOrEqual(board - 0.08)
    const bows = evenCenters(box.length, BOW_PITCH)
    const reach = (x: number) => Math.max(...cloth.filter((p) => Math.abs(p.x - x) < 0.02 && p.y > box.height * 0.6 && p.y < box.height).map((p) => p.z - box.width))
    const onBow = reach(bows[0]!), between = reach((bows[0]! + bows[1]!) / 2)
    expect(onBow - between).toBeGreaterThan(0.015)
    // Khung mui là thanh tròn sát mép ngoài lòng thùng 4 cm: bạt phủ ra ngoài thanh đó
    expect(onBow).toBeGreaterThan(0.04)
  })

  it('đông lạnh là vách phẳng bo góc: hai bên phẳng tuyệt đối, cạnh đứng phía trước lượn tròn', () => {
    const box = BOXES.vừa!, ghost = skin('TRUCK_REEFER', box, true)
    const flat = vertices(ghost).filter((p) => p.z > box.width + 0.001 && p.x > 0.2 && p.y < box.height * 0.8)
    expect(new Set(flat.map((p) => p.z.toFixed(5))).size).toBe(1)
    const normals = ghost.getAttribute('normal')
    let rounded = 0
    for (let i = 0; i < normals.count; i++) if (normals.getX(i) < -0.35 && normals.getZ(i) > 0.35) rounded++
    expect(rounded).toBeGreaterThan(1)
  })

  it('thành thùng là tấm dập gân ngang nằm giữa hai trụ, thấp hơn nẹp mép trên', () => {
    for (const body of ['TRUCK_CANVAS', 'TRUCK_FLATBED'] as const) {
      for (const box of Object.values(BOXES)) {
        const board = vertices(skin(body, box, true, 'skirt')), top = boardHeight(box.height)
        expect(Math.min(...board.map((p) => p.y))).toBeGreaterThanOrEqual(0)
        expect(Math.max(...board.map((p) => p.y))).toBeLessThanOrEqual(top - 0.02)
        for (const p of board) {
          expect(outside(p, box).gap).toBeLessThan(BEAM)
          for (const post of sidePosts(box.length)) expect(Math.abs(p.x - post)).toBeGreaterThanOrEqual(0.03 - 1e-6)
        }
        // Có cả đáy lẫn đỉnh gân: hai độ nhô khác nhau ở cùng một vách
        expect(new Set(board.filter((p) => p.z < 0).map((p) => p.z.toFixed(4))).size).toBe(2)
      }
    }
  })

  it('gộp thành một lưới, mỗi phần giữ màu và độ đậm riêng: thành mui bạt đậm hơn bạt', () => {
    const m = sceneMaterials()
    for (const body of BODIES) {
      const parts = truckGhost(body, BOXES.vừa!, true), mesh = truckGhostMesh(body, BOXES.vừa!, true, m)
      expect(trianglesOf(mesh)).toBe(parts.reduce((sum, part) => sum + trianglesOf(part.geometry), 0))
      const color = mesh.getAttribute('color')
      expect(color.itemSize).toBe(4)
      const weights = new Set(Array.from({ length: color.count }, (_, i) => color.getW(i).toFixed(2)))
      expect(weights).toEqual(new Set(parts.map((part) => part.weight.toFixed(2))))
    }
    const [tarp, board] = truckGhost('TRUCK_CANVAS', BOXES.vừa!, true)
    expect(board!.weight).toBeGreaterThan(tarp!.weight * 1.5)
  })

  it('nhẹ: thùng dài nhất không quá 3.200 tam giác, bản gọn không quá một nửa', () => {
    const m = sceneMaterials()
    for (const body of BODIES) {
      const full = trianglesOf(truckGhostMesh(body, BOXES.dài!, true, m)), simple = trianglesOf(truckGhostMesh(body, BOXES.dài!, false, m))
      expect(full).toBeLessThanOrEqual(3_200)
      expect(simple).toBeLessThanOrEqual(1_600)
    }
  })
})

describe('cạnh lòng thùng của thân lửng', () => {
  const pairs = (edges: Float32Array) => Array.from({ length: edges.length / 6 }, (_, i) => [
    new Vector3(...edges.subarray(i * 6, i * 6 + 3)), new Vector3(...edges.subarray(i * 6 + 3, i * 6 + 6))] as const)

  it('liền nét tới mép thành, phía trên chỉ là vạch đứt thưa dọc đúng cạnh lòng thùng', () => {
    for (const box of Object.values(BOXES)) {
      const board = boardHeight(box.height), open = pairs(openTopEdges(box, board)), closed = pairs(containerEdges(box))
      const solid = open.filter(([a, b]) => Math.max(a.y, b.y) <= board + 1e-6), dashes = open.filter(([a, b]) => Math.max(a.y, b.y) > board + 1e-6)
      // Bốn cạnh đáy và bốn chân cạnh đứng
      expect(solid).toHaveLength(8)
      const length = (list: typeof open) => list.reduce((sum, [a, b]) => sum + a.distanceTo(b), 0)
      const above = length(closed) - length(solid)
      expect(length(dashes) / above).toBeGreaterThan(0.2)
      expect(length(dashes) / above).toBeLessThan(0.4)
      for (const [a, b] of dashes) {
        expect(a.distanceTo(b)).toBeLessThan(0.12)
        // Mỗi vạch nằm trên một cạnh thật của lòng thùng
        expect(closed.some(([p, q]) => [a, b].every((v) => p.distanceTo(v) + v.distanceTo(q) - p.distanceTo(q) < 1e-5))).toBe(true)
      }
    }
  })
})
