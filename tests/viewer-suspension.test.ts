import { Group, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { axleLoadsOf } from '@/domain/metrics'
import { driveMotion, driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import { axleSag, bodyPivot, sagAt, tripSags, writeBodyPose } from '@/features/viewer3d/drive/suspension'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import type { ScenePlacement } from '@/features/viewer3d/scene-types'

const axles = [
  { positionXCm: -100, emptyLoadKg: 1500, maxLoadKg: 3000 },
  { positionXCm: 400, emptyLoadKg: 1000, maxLoadKg: 6000 },
]
const vehicle = { innerLengthCm: 520, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 3500, axles, frontAxleLimitKg: 3000, rearAxleLimitKg: 6000 }
const still = { pitch: 0, roll: 0, bounce: 0 }
const layout = truckLayout(vehicle)
const pivot = bodyPivot(layout)
/** Điểm (x, y, z) của thân xe nằm ở đâu sau khi đặt tư thế. */
function moved(sag: { front: number; rear: number }, motion: typeof still, point: [number, number, number]) {
  const body = new Group()
  writeBodyPose(body, pivot, sag, motion)
  body.updateMatrixWorld()
  return body.localToWorld(new Vector3(...point))
}
const box = (id: string, stop: number, x: number, weightKg: number) => ({
  id, stop, weightKg, lengthCm: 100, widthCm: 100, heightCm: 100, position: { x, y: 50, z: 0 },
}) as ScenePlacement

describe('độ lún của hai cầu', () => {
  test('cầu chở đúng giới hạn lún 5 cm, nửa giới hạn lún 2,5 cm', () => {
    const loads = axleLoadsOf(vehicle, { totalKg: 3500, centerXCm: 400 })
    expect(loads).toMatchObject({ front: { loadKg: 1500 }, rear: { loadKg: 4500 } })
    const sag = axleSag(loads)
    expect(sag.front).toBeCloseTo(0.025, 6)
    expect(sag.rear).toBeCloseTo(0.0375, 6)
  })

  test('chở quá giới hạn thì vẫn chỉ lún thêm một chút', () => {
    expect(axleSag(axleLoadsOf(vehicle, { totalKg: 90_000, centerXCm: 400 })).rear).toBeCloseTo(0.06, 6)
  })

  test('xe chưa khai trục, hay một cầu chưa có giới hạn, thì thân nằm ngang', () => {
    const level = { front: 0, rear: 0 }
    expect(axleSag(axleLoadsOf({ axles: undefined }, { totalKg: 900, centerXCm: 200 }))).toEqual(level)
    const noLimit = [{ ...axles[0]!, maxLoadKg: 0 }, axles[1]!]
    expect(axleSag(axleLoadsOf({ axles: noLimit, rearAxleLimitKg: 6000 }, { totalKg: 900, centerXCm: 200 }))).toEqual(level)
  })
})

describe('độ lún qua cả chuyến', () => {
  // Điểm 1 sát cửa sau, nặng; điểm 2 sát cabin
  const placements = [box('a', 1, 400, 2000), box('b', 2, 0, 800)]
  const stops = [{ order: ['a'] }, { order: ['b'] }]
  const sags = tripSags(vehicle, placements, stops)
  const timeline = driveTimeline([{ packages: 1, hasBlockers: false }, { packages: 1, hasBlockers: false }])

  test('mỗi chặng tính trên hàng còn lại, chặng cuối là xe rỗng', () => {
    expect(sags).toHaveLength(3)
    expect(sags[0]).toEqual(axleSag(axleLoadsOf(vehicle, { totalKg: 2800, centerXCm: (450 * 2000 + 50 * 800) / 2800 })))
    expect(sags[1]).toEqual(axleSag(axleLoadsOf(vehicle, { totalKg: 800, centerXCm: 50 })))
    expect(sags[2]).toEqual(axleSag(axleLoadsOf(vehicle, { totalKg: 0 })))
    expect(sags[1]!.rear).toBeLessThan(sags[0]!.rear)
  })

  test('xe chìm dần trong lúc đóng cửa, đuôi nổi lên sau mỗi điểm, không lúc nào nhảy', () => {
    expect(sagAt(timeline, 0, sags)).toEqual({ front: 0, rear: 0 })
    const at = (phase: string, stop: number) => timeline.spans.find((span) => span.phase === phase && span.stopIndex === stop)!
    expect(sagAt(timeline, at('cruise', 0).from, sags)).toEqual(sags[0])
    expect(sagAt(timeline, at('settle', 0).from, sags)).toEqual(sags[0])
    expect(sagAt(timeline, at('shut', 1).from, sags)).toEqual(sags[1])
    expect(sagAt(timeline, timeline.durationMs, sags)).toEqual(sags[2])
    let last = sagAt(timeline, 0, sags)
    for (let ms = 10; ms <= timeline.durationMs; ms += 10) {
      const next = sagAt(timeline, ms, sags)
      expect(Math.abs(next.rear - last.rear)).toBeLessThan(0.0015)
      last = next
    }
  })
})

describe('tư thế thân xe', () => {
  test('đứng yên và không lún thì thân ở đúng chỗ cũ', () => {
    const body = new Group()
    writeBodyPose(body, pivot, { front: 0, rear: 0 }, still)
    for (const value of [...body.position.toArray(), body.rotation.x, body.rotation.y, body.rotation.z]) expect(value).toBeCloseTo(0, 12)
  })

  test('mỗi cầu lún đúng độ lún của nó', () => {
    const sag = { front: 0.02, rear: 0.045 }
    const [front, rear] = [layout.axles[0]!.x, layout.axles.at(-1)!.x]
    expect(moved(sag, still, [front, layout.groundY, 1]).y - layout.groundY).toBeCloseTo(-0.02, 4)
    expect(moved(sag, still, [rear, layout.groundY, 1]).y - layout.groundY).toBeCloseTo(-0.045, 4)
  })

  test('phanh thì đầu xe chúi, vào cua trái thì nóc ngả sang phải, chỗ chạm đất giữa hai cầu không trôi', () => {
    const roof: [number, number, number] = [pivot.x, 2, 1]
    const nose: [number, number, number] = [layout.cab.frontX, 0, 1]
    const timeline = driveTimeline([{ packages: 1, hasBlockers: false }])
    const at = (phase: string, share: number) => {
      const span = timeline.spans.find((item) => item.phase === phase)!
      return driveMotion(timeline, span.from + (span.to - span.from) * share)
    }
    const level = { front: 0, rear: 0 }
    expect(moved(level, { ...at('brake', 0.6), bounce: 0 }, nose).y).toBeLessThan(-0.02)
    const corner = at('corner', 0.5)
    expect(corner.bend).toBeGreaterThan(0)
    expect(moved(level, { ...corner, bounce: 0 }, roof).z).toBeLessThan(1 - 0.05)
    const ground = moved(level, { ...corner, bounce: 0 }, [pivot.x, layout.groundY, pivot.z])
    expect(ground.distanceTo(new Vector3(pivot.x, layout.groundY, pivot.z))).toBeLessThan(1e-9)
  })
})
