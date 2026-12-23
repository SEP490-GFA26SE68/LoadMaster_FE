import { Vector3, type BufferGeometry, type Triangle } from 'three'
import { describe, expect, test } from 'vitest'
import { bumperArea } from '@/features/viewer3d/scene/cab-bumper'
import { addCabDetails } from '@/features/viewer3d/scene/cab-details'
import { grilleArea } from '@/features/viewer3d/scene/cab-front'
import { cabGlass } from '@/features/viewer3d/scene/cab-glass'
import { cabLampAreas } from '@/features/viewer3d/scene/cab-lamps'
import { cabLining } from '@/features/viewer3d/scene/cab-lining'
import { mirrorHeads } from '@/features/viewer3d/scene/cab-mirror'
import { cabOpenings, insideOpening } from '@/features/viewer3d/scene/cab-openings'
import { cabPen } from '@/features/viewer3d/scene/cab-pen'
import { cabSteps } from '@/features/viewer3d/scene/cab-sides'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { cabSurface, type CabSurface } from '@/features/viewer3d/scene/cab-surface'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { distanceTo, eachTriangle, layoutOf, sample, trianglesOf } from './vehicle-fixtures'

const CABS = [
  { ...sample('light', 'TRUCK_BOX', 430, 190, 190, 1900), slats: 1, mirrors: 1, steps: 1 },
  { ...sample('medium', 'TRUCK_BOX', 600, 220, 210, 6000), slats: 2, mirrors: 2, steps: 1 },
  { ...sample('heavy', 'TRUCK_BOX', 760, 235, 235, 9000), slats: 5, mirrors: 2, steps: 2 },
  { ...sample('tandem', 'TRUCK_BOX', 960, 240, 250, 15000), slats: 6, mirrors: 3, steps: 2 },
] as const
const m = sceneMaterials()

type Point = [number, number, number]
const facts = (triangle: Triangle) => ({
  points: [triangle.a, triangle.b, triangle.c].map((v) => v.toArray() as Point),
  normal: triangle.getNormal(new Vector3()).toArray() as Point,
  area: triangle.getArea(),
})

/** Hướng ra ngoài của mặt cabin tại chỗ gần `x, z` nhất, và điểm đó nhô khỏi vỏ bao nhiêu: dò dọc chu vi ở đúng cao độ. */
function outwardAt(surface: CabSurface, [x, y, z]: Point) {
  const [, , back] = surface.marks
  const level = Math.min(Math.max(y, surface.bottomY), surface.shoulderY)
  let best = Infinity, s = 0
  for (let i = -120; i <= 120; i += 1) {
    const at = (i / 120) * back, [px, , pz] = surface.at(at, level)
    const gap = Math.hypot(px - x, pz - z)
    if (gap < best) { best = gap; s = at }
  }
  const from = surface.at(s, level), to = surface.at(s, level, 0.1)
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]].map((value) => value / 0.1) as Point
  return { way, s, gap: (x - from[0]) * way[0] + (z - from[2]) * way[2] }
}

describe.each(CABS)('$name cab parts', (item) => {
  const layout = layoutOf(item), surface = cabSurface(layout), { cab } = layout
  const steer = layout.axles.find(({ kind }) => kind === 'steer')!
  const build = (detail: boolean) => { const parts: BufferGeometry[] = []; addCabDetails(parts, layout, m, detail); return parts }

  test('fits the grille between the bumper and the windscreen, clear of the lamps', () => {
    const { foot, head } = grilleArea(surface), bumper = bumperArea(surface, layout)
    expect(foot[1]).toBeGreaterThan(bumper.top)
    expect(head[1]).toBeGreaterThan(foot[1] + 0.05)
    expect(head[1]).toBeLessThan(cab.beltY)
    const half = (y: number) => foot[0] + (head[0] - foot[0]) * Math.min(1, Math.max(0, (y - foot[1]) / (head[1] - foot[1])))
    const facing = cabLampAreas(surface, layout).head.flat().filter(([, y]) => y > foot[1] - 0.02 && y < head[1] + 0.02)
    for (const [s, y] of facing) expect(s - half(y)).toBeGreaterThan(0.02)
  })

  test('hangs the mirrors outside both doors, no wider than a real pair', () => {
    for (const side of [-1, 1] as const) {
      const heads = mirrorHeads(surface, side)
      expect(heads).toHaveLength(item.mirrors)
      for (const { at: [x, y, z], width, height } of heads.filter(({ front }) => !front)) {
        const outside = (z - surface.mid) * side - surface.half
        expect(outside - width / 2).toBeGreaterThan(0.05)
        expect(outside + width / 2).toBeLessThan(0.36)
        expect(x).toBeGreaterThan(cab.frontX - 0.2)
        expect(x).toBeLessThan(steer.x)
        expect(y - height / 2).toBeGreaterThan(cab.beltY - 0.25)
        expect(y + height / 2).toBeLessThan(cab.topY)
      }
    }
  })

  test('puts the steps between the bumper corner and the front wheel', () => {
    const steps = cabSteps(surface, layout), end = surface.at(bumperArea(surface, layout).reach, cab.bottomY)[0]
    expect(steps).toHaveLength(item.steps)
    for (const { x, y } of steps) {
      expect(x[0]).toBeGreaterThan(end - 0.005)
      expect(x[1]).toBeLessThan(steer.x - layout.wheelRadius - 0.03)
      expect(x[1] - x[0]).toBeGreaterThan(0.2)
      expect(y - layout.groundY).toBeGreaterThan(0.24)
      expect(y).toBeLessThan(cab.bottomY)
    }
  })

  test('glazes the windscreen and both doors inside their openings', () => {
    const glass = cabGlass(surface, m, true), { screen } = cabOpenings(surface)
    expect(glass.getAttribute('color').itemSize).toBe(4)
    glass.computeBoundingBox()
    const box = glass.boundingBox!
    expect(box.min.y).toBeGreaterThan(cab.beltY - 0.05)
    expect(box.max.y).toBeLessThan(surface.shoulderY + 0.01)
    expect(box.min.x).toBeLessThan(surface.at(0, screen.corners[0][1])[0] + 0.05)
    expect(box.max.z - box.min.z).toBeGreaterThan(surface.half * 2 - 0.05)
  })

  test.each([true, false])('draws clean triangles that never reach the cargo wall (detail %s)', (detail) => {
    for (const [index, part] of build(detail).entries()) {
      if (!part.getAttribute('normal')) part.computeVertexNormals()
      const normals = part.getAttribute('normal')
      for (let i = 0; i < normals.count; i += 1)
        expect(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)), `part ${index} normal ${i}`).toBeCloseTo(1, 2)
      eachTriangle(part, (triangle) => {
        const { points, area } = facts(triangle)
        expect(area, `part ${index}`).toBeGreaterThan(1e-8)
        for (const [x, y] of points) {
          expect(x).toBeLessThan(-0.005)
          expect(y).toBeGreaterThan(layout.groundY + 0.15)
        }
      })
    }
  })

  test('lines pillars and doors from inside, so the skin is drawn on one side only', () => {
    const openings = cabOpenings(surface), lining = cabLining(surface), [, corner, back] = surface.marks
    let lined = 0, seen = 0
    for (let i = -40; i <= 40; i += 1) {
      for (const y of [surface.beltY - 0.3, surface.beltY + 0.02, (surface.beltY + surface.shoulderY) / 2, surface.shoulderY - 0.01]) {
        const at = (i / 40) * (back - 0.02)
        // Dưới bệ kính ở mặt trước là bảng điều khiển che rồi
        if (insideOpening(openings, at, y) || (Math.abs(at) < corner && y < surface.beltY)) continue
        seen += 1
        if (distanceTo(lining, surface.at(at, y)) < 0.04) lined += 1
      }
    }
    expect(lined / seen).toBeGreaterThan(0.97)

    eachTriangle(lining, (triangle) => {
      const { normal, points: [a, b, c] } = facts(triangle)
      const centre: Point = [(a![0] + b![0] + c![0]) / 3, (a![1] + b![1] + c![1]) / 3, (a![2] + b![2] + c![2]) / 3]
      const { way, s } = outwardAt(surface, centre)
      expect(normal[0] * way[0] + normal[2] * way[2], 'quay vào trong').toBeLessThan(-0.5)
      expect(insideOpening(openings, s, centre[1]), 'không che ô kính').toBe(false)
    })
    expect(trianglesOf(lining)).toBeLessThan(170)
  })

  test('turns the face of the cab outward, whatever part covers it', () => {
    const parts: BufferGeometry[] = []
    addCabDetails(parts, layout, m, true)
    const placed = (part: BufferGeometry) => part.getAttribute('position').array.join()
    const lining = placed(cabLining(surface))
    for (const [index, part] of parts.entries()) {
      // Lớp lót quay vào trong là đúng việc của nó
      if (placed(part) === lining) continue
      part.computeBoundingBox()
      // Chỉ xét mảnh bám mặt cabin; ống tròn, gương vươn ra ngoài có mặt quay mọi phía
      if (part.type === 'CylinderGeometry') continue
      const { min, max } = part.boundingBox!
      if (min.z < surface.mid - surface.half - 0.1 || max.z > surface.mid + surface.half + 0.1 || min.x < cab.frontX - 0.3) continue
      eachTriangle(part, (triangle) => {
        const { normal, area } = facts(triangle)
        if (area < 4e-4) return
        const centre = triangle.getMidpoint(new Vector3()).toArray() as Point
        if (centre[1] > surface.shoulderY || Math.abs(normal[1]) > 0.8) return
        const { way: [nx, , nz], gap } = outwardAt(surface, centre)
        if (gap < -0.012 || gap > 0.12) return
        expect(normal[0] * nx + normal[2] * nz, `part ${index} at ${centre.map((v) => v.toFixed(2)).join(' ')}`).toBeGreaterThan(-0.45)
      })
    }
  })

  test('closes both ends of a raised strip, each facing away from the strip', () => {
    const parts: BufferGeometry[] = []
    cabPen(parts, surface, true).sweep([[cab.bottomY + 0.2, 0], [cab.bottomY + 0.2, 0.05], [cab.bottomY + 0.3, 0.05], [cab.bottomY + 0.3, 0]], -0.3, 0.3, m.trim)
    expect(parts).toHaveLength(3)
    for (const [part, way] of [[parts[1]!, -1], [parts[2]!, 1]] as const) {
      expect(trianglesOf(part)).toBe(2)
      eachTriangle(part, (triangle) => expect(facts(triangle).normal[2] * way).toBeGreaterThan(0.8))
    }
  })
  test('spends its triangles on what the eye can see', () => {
    const count = (parts: BufferGeometry[]) => parts.reduce((sum, part) => sum + trianglesOf(part), 0)
    const full = count(build(true)) + trianglesOf(cabSkin(surface, m, true)) + trianglesOf(cabGlass(surface, m, true))
    expect(full).toBeLessThan(4700)
    expect(count(build(false)) + trianglesOf(cabSkin(surface, m, false)) + trianglesOf(cabGlass(surface, m, false))).toBeLessThan(1500)
  })
})
