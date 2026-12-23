import { describe, expect, test } from 'vitest'
import { boardHeight, boxPiece, headboardHeight, offWall, pieceBounds, POST, rodPiece } from '@/features/viewer3d/scene/body-pieces'
import { POST_WIDTH, TOP_BAND, type ContainerBox, type ShellGeometry } from '@/features/viewer3d/scene/container-structure'
import { truckBodyExterior } from '@/features/viewer3d/scene/truck-body-exterior'
import { truckBodyShell, type BodyShellColors } from '@/features/viewer3d/scene/truck-body-shells'
import { clearanceLights } from '@/features/viewer3d/scene/truck-clearance-lights'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { hingePositions, ropePositions, sidePanels, sidePosts } from '@/features/viewer3d/scene/truck-side-boards'
import { sideDoor } from '@/features/viewer3d/scene/truck-side-door'
import { TRUCK_BODY_STYLES } from '@/types/vehicle-body-style'

const box = (length: number, width: number, height: number): ContainerBox => ({ length, width, height })
/** Thùng tải nhẹ, trung, nặng, một thùng ngắn và một thùng thấp hơn thành. */
const BOXES = [box(4.3, 1.85, 1.9), box(6.2, 2.1, 2.2), box(7.2, 2.35, 2.4), box(9.6, 2.45, 2.6), box(2, 1.4, 1.2), box(5, 2, 0.35)]
/** Mảnh ngoài phủ lên một vách phải cách vách hơn chừng này (m), không thì cạnh mảnh của nó lọt qua vách lúc vẽ. */
const CLEAR = 3e-3
const CASES = TRUCK_BODY_STYLES.flatMap((body) => BOXES.map((size) => ({ body, size })))
const COLORS: BodyShellColors = {
  floor: [0.5, 0.4, 0.3], wall: [0.8, 0.8, 0.8], trim: [0.3, 0.3, 0.3], tarp: [0, 0.4, 0.5], insulated: [1, 1, 0], metal: [0.9, 0, 0.6],
}
const gaps = (values: number[]) => values.slice(1).map((v, i) => v - values[i]!)
const distance = (values: number[], x: number) => Math.min(...values.map((v) => Math.abs(v - x)))

/** Các ô của vỏ trong nằm đúng trên vách bên `z`, kèm màu. */
function wallQuads(shell: ShellGeometry, z: number) {
  const quads: { x0: number; x1: number; y0: number; y1: number; color: string }[] = []
  for (let i = 0; i < shell.positions.length; i += 18) {
    const at = (axis: number) => [0, 3, 6, 9, 12, 15].map((k) => shell.positions[i + k + axis]!)
    if (!at(2).every((v) => Math.abs(v - z) < 1e-6)) continue
    const xs = at(0), ys = at(1)
    quads.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), color: [...shell.colors.slice(i, i + 3)].map((c) => c.toFixed(3)).join() })
  }
  return quads
}
const toneKey = (tone: readonly number[]) => tone.map((c) => c.toFixed(3)).join()
const colorAt = (quads: ReturnType<typeof wallQuads>, x: number, y: number) => quads.find((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1)?.color

describe('side boards come in equal sections', () => {
  test.each([[2.4, 2], [3.1, 2], [4.3, 3], [5.2, 3], [6.2, 4], [7.2, 5], [9.6, 6]])('a %s m body has %s sections of 1.2–2 m', (length, count) => {
    const panels = sidePanels(length)
    expect(panels).toHaveLength(count)
    expect(panels[0]!.from).toBe(0)
    expect(panels.at(-1)!.to).toBeCloseTo(length, 9)
    panels.forEach(({ from, to }, i) => {
      expect(to - from).toBeCloseTo(length / count, 9)
      expect(to - from).toBeGreaterThanOrEqual(1.2 - 1e-9)
      expect(to - from).toBeLessThanOrEqual(2 + 1e-9)
      if (i) expect(from).toBeCloseTo(panels[i - 1]!.to, 9)
    })
    // Trụ đứng ở đúng chỗ hai tấm gặp nhau
    expect(sidePosts(length)).toStrictEqual(panels.slice(1).map((p) => p.from))
  })

  test('a mini truck keeps one board and no post', () => {
    expect(sidePanels(2)).toStrictEqual([{ from: 0, to: 2 }])
    expect(sidePosts(2)).toStrictEqual([])
  })

  test.each([2, 2.4, 4.3, 5, 6.2, 7.2, 9.6])('hinges and tie ropes of a %s m body are even and clear of the posts', (length) => {
    const ropes = ropePositions(length), hinges = hingePositions(length), posts = [0, ...sidePosts(length), length]
    expect(ropes.length).toBeGreaterThanOrEqual(sidePanels(length).length * 2)
    const steps = gaps(ropes)
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(1e-9)
    expect(steps[0]).toBeGreaterThan(0.35)
    expect(steps[0]).toBeLessThan(0.7)
    for (const x of ropes) {
      expect(distance(posts, x)).toBeGreaterThan(0.15)
      expect(distance(hinges, x)).toBeGreaterThan(0.06)
    }
    expect(hinges).toHaveLength(sidePanels(length).length * 2)
    for (const x of hinges) expect(distance(posts, x)).toBeGreaterThan(0.3)
  })
})

describe('kerb-side door of the box body', () => {
  test.each([[4.3, 1.9], [6.2, 2.2], [7.2, 2.4], [9.6, 2.6], [2.8, 1.6]])('stands inside the wall of a %s × %s m side, close to the front', (length, height) => {
    const door = sideDoor(box(length, 2, height))!
    expect(door.u0).toBeGreaterThan(POST_WIDTH)
    expect(door.u1).toBeLessThan(length - POST_WIDTH)
    expect((door.u0 + door.u1) / 2).toBeLessThan(length / 2)
    expect(door.v0).toBeGreaterThan(0)
    expect(door.v1).toBeLessThan(height - TOP_BAND)
    // Cửa hẹp: cao hơn rộng, một người bước vào
    expect(door.u1 - door.u0).toBeLessThanOrEqual(0.9)
    expect(door.v1 - door.v0).toBeGreaterThan((door.u1 - door.u0) * 1.5)
    expect(door.v1 - door.v0).toBeLessThanOrEqual(1.9)
  })

  test('a body too short or too low has none', () => {
    expect(sideDoor(box(2, 1.4, 1.9))).toBeNull()
    expect(sideDoor(box(6.2, 2.1, 1.3))).toBeNull()
    expect(sideDoor(box(5, 2, 0.35))).toBeNull()
  })

  test('is painted on the kerb-side wall only (z = 0) and leaves no hole in it', () => {
    const size = box(6.2, 2.1, 2.2), door = sideDoor(size)!, metal = toneKey(COLORS.metal)
    const shell = truckBodyShell('TRUCK_BOX', size, COLORS, true)
    const kerb = wallQuads(shell, 0), road = wallQuads(shell, size.width)
    for (const wall of [kerb, road]) expect(wall.reduce((sum, q) => sum + (q.x1 - q.x0) * (q.y1 - q.y0), 0)).toBeCloseTo(size.length * size.height, 4)
    const hardware = kerb.filter((q) => q.color === metal)
    expect(hardware.length).toBeGreaterThanOrEqual(4)
    for (const q of hardware) {
      expect(q.x0).toBeGreaterThan(door.u0 - 1e-6)
      expect(q.x1).toBeLessThan(door.u1 + 1e-6)
    }
    expect(road.some((q) => q.color === metal)).toBe(false)
    expect(wallQuads(truckBodyShell('TRUCK_BOX', size, COLORS, false), 0)).toHaveLength(1)
    expect(wallQuads(truckBodyShell('TRUCK_BOX', box(2, 1.4, 1.2), COLORS, true), 0).some((q) => q.color === metal)).toBe(false)
  })
})

describe('boards and ropes on the inner side walls', () => {
  test.each(['TRUCK_CANVAS', 'TRUCK_FLATBED'] as const)('%s shows its posts on both walls, ropes only under a tarp', (body) => {
    const size = box(7.2, 2.35, 2.4), board = boardHeight(size.height), mid = board * 0.4
    const shell = truckBodyShell(body, size, COLORS, true)
    const rope = toneKey(COLORS.insulated)
    for (const z of [0, size.width]) {
      const wall = wallQuads(shell, z)
      expect(wall.reduce((sum, q) => sum + (q.x1 - q.x0) * (q.y1 - q.y0), 0)).toBeCloseTo(size.length * (body === 'TRUCK_CANVAS' ? size.height : board), 4)
      const plank = colorAt(wall, 0.1, mid)
      for (const x of sidePosts(size.length)) expect(colorAt(wall, x + 0.001, mid)).not.toBe(plank)
      for (const x of ropePositions(size.length)) {
        if (body === 'TRUCK_CANVAS') expect(colorAt(wall, x + 0.001, mid)).toBe(rope)
        else expect(colorAt(wall, x + 0.001, mid)).toBe(plank)
      }
    }
  })
})

describe('inner shell at every size', () => {
  test.each(CASES)('$body $size.length × $size.height m: every painted cell is inside the box and has an area', ({ body, size }) => {
    for (const detail of [true, false]) {
      const { positions } = truckBodyShell(body, size, COLORS, detail)
      const limits = [size.length, size.height, size.width]
      for (let i = 0; i < positions.length; i += 18) {
        const spans = [0, 1, 2].map((axis) => {
          const values = [0, 3, 6, 9, 12, 15].map((k) => positions[i + k + axis]!)
          expect(Math.min(...values)).toBeGreaterThanOrEqual(-1e-6)
          expect(Math.max(...values)).toBeLessThanOrEqual(limits[axis]! + 1e-6)
          return Math.max(...values) - Math.min(...values)
        })
        // Một ô nằm trên đúng một mặt: một chiều bằng 0, hai chiều kia có bề rộng thật
        expect(spans.filter((span) => span > 1e-6)).toHaveLength(2)
      }
    }
  })
})

describe('clearance lights at the upper corners', () => {
  test.each(CASES)('$body $size.length × $size.height m: two amber lights in front, two red ones behind them', ({ body, size }) => {
    const top = body === 'TRUCK_FLATBED' ? headboardHeight(size.height) : size.height
    const lights = clearanceLights(body, size).map((piece) => ({ tone: piece.tone, ...pieceBounds(piece) }))
    const front = lights.filter((l) => l.tone === 'marker' || l.tone === 'light'), rear = lights.filter((l) => l.tone === 'tailLight')
    expect([front.length, rear.length, lights.length]).toStrictEqual([2, 2, 4])
    for (const l of lights) {
      expect(l.max[1]).toBeGreaterThan(top - 0.12)
      expect(l.max[1]).toBeLessThan(top + 0.12)
      // Ngoài hai vách bên nên không đứng trước hàng; mỗi đèn có một đèn đối xứng qua giữa thùng
      expect(l.max[2] <= 1e-9 || l.min[2] >= size.width - 1e-9).toBe(true)
      expect(lights.some((m) => m.tone === l.tone && Math.abs(m.min[2] + l.max[2] - size.width) < 1e-9 && Math.abs(m.min[0] - l.min[0]) < 1e-9)).toBe(true)
    }
    for (const l of front) expect(l.max[0]).toBeLessThanOrEqual(1e-9)
    if (body === 'TRUCK_FLATBED') for (const l of rear) expect(l.max[0]).toBeLessThanOrEqual(1e-9)
    else for (const l of rear) expect(l.min[0]).toBeGreaterThan(size.length - 0.12)
    for (const l of rear) for (const m of front) expect(l.max[0]).toBeGreaterThan(m.max[0])
  })

  test('open rear doors swing below the rear lights, a falling tailgate between them', () => {
    for (const size of BOXES) {
      for (const body of ['TRUCK_BOX', 'TRUCK_REEFER'] as const) {
        for (const l of clearanceLights(body, size)) if (l.tone === 'tailLight') expect(pieceBounds(l).min[1]).toBeGreaterThan(size.height)
      }
      for (const body of ['TRUCK_CANVAS', 'TRUCK_FLATBED'] as const) {
        for (const piece of truckBodyExterior(body, size, true)) {
          const { min, max } = pieceBounds(piece)
          // Bửng sau quét vùng sau thùng giữa hai vách, từ gầm tới chiều cao bửng; chỉ bạt cuộn treo phía trên vùng đó
          if (max[0] <= size.length + 1e-9 || max[2] <= 1e-9 || min[2] >= size.width - 1e-9) continue
          expect([body, piece.tone === 'tarp' || piece.tone === 'chassis']).toStrictEqual(['TRUCK_CANVAS', true])
        }
      }
    }
  })

  test('never cover the cooling unit', () => {
    const vehicle = { innerLengthCm: 620, innerWidthCm: 210, innerHeightCm: 220, maxPayloadKg: 5000, obstacles: [{
      id: 'OBS-1', type: 'COOLING_UNIT' as const, xCm: 0, yCm: 40, zCm: 150, lengthCm: 30, widthCm: 150, heightCm: 80, loadBearing: false, maxTopLoadKg: null,
    }] }
    const unit = truckLayout(vehicle, 'TRUCK_REEFER').reefer!
    for (const light of clearanceLights('TRUCK_REEFER', box(6.2, 2.1, 2.2)).map(pieceBounds)) {
      expect(light.max[2] <= unit.z[0] || light.min[2] >= unit.z[1]).toBe(true)
    }
  })
})

describe('exterior pieces of the detailed bodies', () => {
  test.each(CASES)('$body $size.length × $size.height m: nothing wider than a post stands in front of the cargo', ({ body, size: { length: L, width: W, height: H } }) => {
    for (const piece of truckBodyExterior(body, { length: L, width: W, height: H }, true)) {
      const { min, max } = pieceBounds(piece)
      const beside = max[2] <= 1e-9 || min[2] >= W - 1e-9
      const w = Math.min(max[0], L) - Math.max(min[0], 0), h = Math.min(max[1], H) - Math.max(min[1], 0)
      if (!beside || w <= 1e-9 || h <= 1e-9) continue
      // Gờ thấp của thùng kín, khung cửa sau và ray chân của xe đông lạnh có từ trước
      const known = body === 'TRUCK_BOX' ? max[1] <= 0.28 + 1e-9 : body === 'TRUCK_REEFER' && (min[0] >= L - 0.1 - 1e-9 || max[1] <= 0.1 + 1e-9)
      expect(known || Math.min(w, h) <= 0.06 + 1e-9).toBe(true)
    }
  })

  test.each(CASES)('$body $size.length × $size.height m: no exterior piece touches an inner wall it covers', ({ body, size }) => {
    const { length: L, width: W, height: H } = size
    for (const detail of [true, false]) for (const piece of truckBodyExterior(body, size, detail)) {
      const { min, max } = pieceBounds(piece)
      const over = (axis: 0 | 1 | 2, limit: number) => max[axis] > 1e-6 && min[axis] < limit - 1e-6
      if (over(0, L) && over(1, H)) { expect(Math.abs(max[2])).toBeGreaterThan(CLEAR); expect(Math.abs(min[2] - W)).toBeGreaterThan(CLEAR) }
      if (over(1, H) && over(2, W)) expect(Math.abs(max[0])).toBeGreaterThan(CLEAR)
      if (over(0, L) && over(2, W)) { expect(Math.abs(max[1])).toBeGreaterThan(CLEAR); expect(Math.abs(min[1] - H)).toBeGreaterThan(CLEAR) }
    }
  })

  test('tie ropes belong to the canvas body and hang below the deck only', () => {
    for (const size of BOXES) {
      expect(truckBodyExterior('TRUCK_FLATBED', size, true).some((p) => p.tone === 'insulated')).toBe(false)
      const ropes = truckBodyExterior('TRUCK_CANVAS', size, true).filter((p) => p.tone === 'insulated').map(pieceBounds)
      expect(ropes).toHaveLength(ropePositions(size.length).length * 2)
      for (const rope of ropes) expect(rope.max[1]).toBeLessThanOrEqual(1e-9)
    }
  })

  test('a piece is moved only when it covers the wall it touches', () => {
    const size = box(6, 2, 2.2)
    const skirt = pieceBounds(offWall(boxPiece([0, 0, -0.03], [6, 0.28, 0], 'skirt'), size))
    expect([skirt.max[2] < -CLEAR, skirt.min]).toStrictEqual([true, [0, 0, -0.03]])
    // Thanh tròn tựa vào vách hay nóc: cả thanh lùi ra, bán kính giữ nguyên
    const rail = offWall(rodPiece('x', [3, 0.6, -0.025], 0.025, 6, 'metal'), size)
    expect(rail).toMatchObject({ kind: 'rod', radius: 0.025, span: 6, center: [3, 0.6, expect.any(Number)] })
    expect(pieceBounds(rail).max[2]).toBeLessThan(-CLEAR)
    expect(pieceBounds(offWall(rodPiece('z', [1, 2.22, 1], 0.02, 2, 'metal'), size)).min[1]).toBeGreaterThan(2.2 + CLEAR)
    // Trụ và thanh ở góc chỉ chạm cạnh vách: giữ nguyên
    for (const corner of [boxPiece([-POST, 0, -POST], [0, 2.2, 0], 'skirt'), rodPiece('y', [-0.045, 1.1, -0.045], 0.045, 2.2, 'metal')])
      expect(offWall(corner, size)).toStrictEqual(corner)
  })

  test.each([['TRUCK_BOX', 3, 4], ['TRUCK_CANVAS', 7, 8], ['TRUCK_FLATBED', 7, 5], ['TRUCK_REEFER', 5, 4]] as const)(
    'the simple %s keeps its %s pieces and %s faces, without the new details', (body, pieces, faces) => {
      const size = box(7.2, 2.35, 2.4)
      const exterior = truckBodyExterior(body, size, false)
      expect(exterior).toHaveLength(pieces)
      expect(exterior.some((p) => p.tone === 'marker' || p.tone === 'tailLight' || p.tone === 'light')).toBe(false)
      expect(truckBodyShell(body, size, COLORS, false).positions.length).toBe(faces * 18)
    })
})
