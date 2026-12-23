import { describe, expect, it } from 'vitest'
import { SPEC_TRUCK_6M } from '@/domain/fixtures/spec-samples'
import { LAMP } from '@/features/viewer3d/drive/drive-lamps'
import { BEAM_LENGTH, lightGeometry } from '@/features/viewer3d/drive/light-geometry'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { vehicleAnchors } from '@/features/viewer3d/scene/vehicle-anchors'

const VEHICLES = [
  ['thùng 6 m', truckLayout(SPEC_TRUCK_6M)],
  ['van nhỏ', truckLayout({ ...SPEC_TRUCK_6M, innerLengthCm: 210, innerWidthCm: 140, innerHeightCm: 125, maxPayloadKg: 700 })],
] as const

type Vertex = { x: number; y: number; z: number; group: number; size: number }

function verticesOf(layout: (typeof VEHICLES)[number][1]) {
  const { position, lamp, index, glowIndices } = lightGeometry(layout)
  const read = (i: number): Vertex => ({ x: position[i * 3]!, y: position[i * 3 + 1]!, z: position[i * 3 + 2]!, group: lamp[i * 4]!, size: lamp[i * 4 + 2]! })
  return { glows: index.slice(0, glowIndices).map(read), beams: index.slice(glowIndices).map(read) }
}

describe.each(VEHICLES)('đèn xe — %s', (_name, layout) => {
  const anchors = vehicleAnchors(layout)
  const { glows, beams } = verticesOf(layout)
  const of = (group: number) => glows.filter((vertex) => vertex.group === group)

  it('mỗi đèn một quầng đúng chỗ; đèn hậu và đèn phanh chung chỗ', () => {
    const pairs = [[LAMP.head, anchors.headlamps], [LAMP.tail, anchors.tailLamps], [LAMP.brake, anchors.brakeLamps]] as const
    for (const [group, lamps] of pairs) {
      const centers = new Set(of(group).map(({ y, z }) => `${y.toFixed(3)},${z.toFixed(3)}`))
      expect(centers).toEqual(new Set(lamps.map(({ center }) => `${center[1].toFixed(3)},${center[2].toFixed(3)}`)))
    }
  })

  it('xi-nhan trái ở phía z lớn, xi-nhan phải ở phía z nhỏ, trước và sau', () => {
    const middle = layout.box.width / 2
    expect(of(LAMP.left).every(({ z }) => z > middle)).toBe(true)
    expect(of(LAMP.right).every(({ z }) => z < middle)).toBe(true)
    expect(new Set(of(LAMP.left).map(({ x }) => x.toFixed(2))).size).toBe(2)
  })

  it('luồng đèn pha chỉ ra phía trước, không chạm mặt đất', () => {
    const nose = Math.min(...anchors.headlamps.map(({ center }) => center[0]))
    expect(beams.length).toBeGreaterThan(0)
    expect(beams.every(({ group, size }) => group === LAMP.head && size === 0)).toBe(true)
    expect(Math.min(...beams.map(({ x }) => x))).toBeGreaterThanOrEqual(nose - BEAM_LENGTH - 0.05)
    expect(Math.max(...beams.map(({ x }) => x))).toBeLessThanOrEqual(Math.max(...anchors.headlamps.map(({ center }) => center[0])))
    expect(Math.min(...beams.map(({ y }) => y))).toBeGreaterThan(layout.groundY)
  })
})
