import { describe, expect, test } from 'vitest'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { cabOpenings } from '@/features/viewer3d/scene/cab-openings'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { Raycaster, Mesh, MeshBasicMaterial, Vector3, DoubleSide } from 'three'
import { eachTriangle, layoutOf, sample, trianglesOf } from './vehicle-fixtures'

/** Bốn cabin theo hạng; góc ngả kính, bán kính góc và độ cong mặt trước là số của bản thiết kế đợt 7. */
const CABS = [
  { ...sample('light', 'TRUCK_BOX', 430, 190, 190, 1900), kind: 'light', rakeDeg: 16, corner: 0.16, bow: 0.12 },
  { ...sample('medium', 'TRUCK_BOX', 600, 220, 210, 6000), kind: 'medium', rakeDeg: 12, corner: 0.14, bow: 0.1 },
  { ...sample('heavy', 'TRUCK_BOX', 760, 235, 235, 9000), kind: 'heavy', rakeDeg: 8, corner: 0.12, bow: 0.08 },
  { ...sample('tandem', 'TRUCK_BOX', 960, 240, 250, 15000), kind: 'heavy-tandem', rakeDeg: 7, corner: 0.12, bow: 0.08 },
] as const

describe.each(CABS)('$name cab', (item) => {
  const layout = layoutOf(item)
  const surface = cabSurface(layout)
  const { cab } = layout
  const skin = cabSkin(surface, sceneMaterials(), true)

  test('is the cab of its class and keeps the envelope the rest of the truck is built around', () => {
    expect(layout.cabKind).toBe(item.kind)
    skin.computeBoundingBox()
    const { min, max } = skin.boundingBox!
    expect(min.x).toBeCloseTo(cab.frontX, 2)
    expect(max.x).toBeCloseTo(cab.backX, 3)
    expect(max.x).toBeLessThan(0)
    expect(min.y).toBeCloseTo(cab.bottomY, 3)
    expect(max.y).toBeCloseTo(cab.topY, 3)
    expect(min.z).toBeCloseTo(cab.z[0], 3)
    expect(max.z).toBeCloseTo(cab.z[1], 3)
  })

  test('leans its windshield back by its own angle above an upright face', () => {
    const [low, high] = [cab.beltY + 0.16, surface.shoulderY - 0.02]
    const lean = Math.atan2(surface.at(0, high)[0] - surface.at(0, low)[0], high - low) * 180 / Math.PI
    expect(lean).toBeCloseTo(item.rakeDeg, 1)
    expect(Math.abs(surface.at(0, cab.beltY)[0] - surface.at(0, cab.beltY - 0.3)[0])).toBeLessThan(0.03)
  })

  test('has a bowed front and round corners instead of a flat board with sharp edges', () => {
    const [s1, s2] = surface.marks
    const centre = surface.at(0, cab.beltY), edge = surface.at(s1, cab.beltY), side = surface.at(s2, cab.beltY)
    expect(edge[0] - centre[0]).toBeCloseTo(item.bow, 3)
    // Góc bo: từ mép mặt trước tới hông lùi và rộng ra chừng một bán kính
    expect(side[2] - edge[2]).toBeGreaterThan(item.corner * 0.6)
    expect(side[2] - edge[2]).toBeLessThanOrEqual(item.corner + 1e-6)
    expect(side[2]).toBeCloseTo(cab.z[1], 3)
    // Pháp tuyến ở giữa hướng thẳng ra trước, ở hông hướng thẳng ra ngoài
    expect(surface.at(0, cab.beltY, 0.1)[0]).toBeCloseTo(centre[0] - 0.1, 6)
    expect(surface.at(s2, cab.beltY, 0.1)[2]).toBeCloseTo(side[2] + 0.1, 6)
    expect(surface.at(-s2, cab.beltY, 0.1)[2]).toBeCloseTo(cab.z[0] - 0.1, 3)
  })

  test('faces outwards everywhere', () => {
    const centre = new Vector3((cab.frontX + cab.backX) / 2, (cab.bottomY + cab.topY) / 2, (cab.z[0] + cab.z[1]) / 2)
    const normal = new Vector3(), at = new Vector3()
    let inwards = 0
    eachTriangle(skin, (triangle) => {
      triangle.getNormal(normal); triangle.getMidpoint(at)
      if (normal.dot(at.sub(centre)) <= 0) inwards++
    })
    expect(inwards).toBe(0)
  })

  test('is open at the windshield and both doors and solid everywhere else', () => {
    const solid = new Mesh(skin, new MeshBasicMaterial({ side: DoubleSide }))
    const ray = new Raycaster()
    const eye = new Vector3((cab.frontX + cab.backX) / 2, 0, (cab.z[0] + cab.z[1]) / 2)
    const blocked = (s: number, y: number) => {
      const target = new Vector3(...surface.at(s, y))
      const from = eye.clone().setY(y)
      ray.set(from, target.clone().sub(from).normalize())
      ray.far = from.distanceTo(target) + 0.05
      return ray.intersectObject(solid).length > 0
    }
    const { screen, doors } = cabOpenings(surface)
    for (const { corners } of [screen, ...doors]) {
      const s = corners.reduce((sum, [u]) => sum + u, 0) / 4, y = corners.reduce((sum, [, v]) => sum + v, 0) / 4
      expect(blocked(s, y)).toBe(false)
    }
    const [s1, s2, s3] = surface.marks
    expect(blocked(0, cab.beltY - 0.3)).toBe(true)
    expect(blocked(s3 - 0.08, cab.beltY + 0.2)).toBe(true)
    expect(blocked(-(s1 + s2) / 2 - (s2 - s1) * 0.3, cab.beltY + 0.2)).toBe(true)
    // Kính gió ôm quá góc bo, hai cửa đối xứng
    expect(Math.max(...screen.corners.map(([u]) => u))).toBeGreaterThan(s1)
    expect(doors[0].corners.map(([u]) => -u).sort()).toEqual(doors[1].corners.map(([u]) => u).sort())
  })

  test('the plain version is closed and far lighter', () => {
    const plain = cabSkin(surface, sceneMaterials(), false)
    expect(trianglesOf(plain)).toBeLessThanOrEqual(260)
    expect(trianglesOf(skin)).toBeLessThanOrEqual(1_800)
  })
})
