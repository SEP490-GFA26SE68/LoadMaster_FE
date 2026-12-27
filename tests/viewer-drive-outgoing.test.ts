import { describe, expect, it } from 'vitest'
import { SPEC_TRUCK_6M } from '@/domain/fixtures/spec-samples'
import { UNLOAD_FLIGHT_MS, driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import type { DriveStop } from '@/features/viewer3d/drive/drive-types'
import { createFlights, movedShare, outgoingCapacity, outgoingStop } from '@/features/viewer3d/drive/outgoing'
import { sceneBox } from '@/test/scene'

const vehicle = SPEC_TRUCK_6M
const near = sceneBox('near', 500, 0, 0, { lengthCm: 60, widthCm: 40, heightCm: 40 })
const deep = sceneBox('deep', 100, 0, 0, { lengthCm: 80, widthCm: 40, heightCm: 40 })
const top = sceneBox('top', 100, 0, vehicle.innerHeightCm - 43, { lengthCm: 80, widthCm: 40, heightCm: 40 })
const byId = new Map([near, deep, top].map((placement) => [placement.id, placement]))
const stop = (extra: Partial<DriveStop> = {}): DriveStop => ({
  stopIndex: 0, stopNumber: 1, stopName: 'Kho A', order: ['near', 'deep', 'top'], movedIds: [], stuckIds: [], ...extra,
})

describe('kiện rời thùng ở một điểm', () => {
  it('mọi kiện đi cùng một quãng, đủ để kiện sâu nhất ra hẳn khỏi cửa', () => {
    const { boxes, distance } = outgoingStop(stop(), byId, vehicle).order
    expect(boxes.map(({ id }) => id)).toEqual(['near', 'deep', 'top'])
    // Tâm kiện sâu nhất ở 1,4 m: qua hết thùng rồi thêm trọn chiều dài của nó
    expect(distance).toBeCloseTo(vehicle.innerLengthCm / 100 + 0.8 - 1.4, 6)
  })

  it('cả điểm nhấc cùng một nấc, vừa với khoảng hở nhỏ nhất dưới nóc', () => {
    expect(outgoingStop(stop(), byId, vehicle).order.lift).toBeCloseTo(0.03, 6)
    expect(outgoingStop(stop({ order: ['near', 'deep'] }), byId, vehicle).order.lift).toBeCloseTo(0.08, 6)
  })

  it('kiện kẹt không có quãng nào để đi, và không kéo dài quãng của kiện khác', () => {
    const { boxes, distance } = outgoingStop(stop({ order: ['near', 'deep'], stuckIds: ['deep'] }), byId, vehicle).order
    expect(boxes.map(({ stuck }) => stuck)).toEqual([false, true])
    expect(distance).toBeCloseTo(vehicle.innerLengthCm / 100 + 0.6 - 5.3, 6)
  })

  it('kiện phải dời tạm là một nhóm riêng; mã không còn trong phương án thì bỏ', () => {
    const { order, moved } = outgoingStop(stop({ order: ['near', 'gone'], movedIds: ['deep'] }), byId, vehicle)
    expect(order.boxes.map(({ id }) => id)).toEqual(['near'])
    expect(moved.boxes.map(({ id }) => id)).toEqual(['deep'])
    expect(moved.distance).toBeCloseTo(vehicle.innerLengthCm / 100 + 0.8 - 1.4, 6)
  })

  it('không có kiện nào thì không quãng nào, không NaN hay vô cực', () => {
    expect(outgoingStop(stop({ order: [] }), byId, vehicle).order).toEqual({ boxes: [], distance: 0, lift: 0 })
  })
})

describe('kiện nào đang bay', () => {
  const at = (stopIndex: number, unloaded: number) => ({ stopIndex, unloaded })
  const seen = (flights: ReturnType<typeof createFlights>, ms: number, snapshot: ReturnType<typeof at>) =>
    flights.step(ms, snapshot).map(({ index, t }) => ({ index, t }))

  it('số kiện đã dỡ tăng thì đúng các kiện mới ra bắt đầu bay, bay xong thì thôi', () => {
    const flights = createFlights()
    seen(flights, 1000, at(0, 0))
    expect(seen(flights, 1016, at(0, 2))).toEqual([{ index: 0, t: 0 }, { index: 1, t: 0 }])
    expect(seen(flights, 1016 + UNLOAD_FLIGHT_MS / 2, at(0, 3))).toEqual([{ index: 0, t: 0.5 }, { index: 1, t: 0.5 }, { index: 2, t: 0 }])
    expect(seen(flights, 1016 + UNLOAD_FLIGHT_MS, at(0, 3))).toEqual([{ index: 2, t: 0.5 }])
  })

  it('tạm dừng: mốc không đổi thì kiện đứng giữa đường', () => {
    const flights = createFlights()
    seen(flights, 1000, at(0, 0))
    seen(flights, 1010, at(0, 1))
    const middle = seen(flights, 1100, at(0, 1))
    expect(middle).toEqual([{ index: 0, t: 90 / UNLOAD_FLIGHT_MS }])
    expect(seen(flights, 1100, at(0, 1))).toEqual(middle)
  })

  it('nhảy tới một điểm đã dỡ, hay tua lùi: không kiện nào bay', () => {
    const flights = createFlights()
    expect(seen(flights, 9000, at(2, 5))).toEqual([])
    expect(seen(flights, 9010, at(2, 6))).toEqual([{ index: 5, t: 0 }])
    expect(seen(flights, 20_000, at(2, 9))).toEqual([])
    expect(seen(flights, 20_010, at(2, 10))).toEqual([{ index: 9, t: 0 }])
    expect(seen(flights, 19_000, at(2, 3))).toEqual([])
    expect(seen(flights, 19_010, at(3, 0))).toEqual([])
  })
})

describe('kiện dời tạm và sức chứa của lưới', () => {
  const timeline = driveTimeline([{ packages: 5, moved: 2 }, { packages: 3, moved: 0 }])
  const span = (phase: string) => timeline.spans.find((item) => item.phase === phase)!

  it('ra ở đoạn đầu, nằm ngoài lúc dỡ, vào lại ở đoạn cuối', () => {
    expect(movedShare(span('open'), span('open').from)).toBeNull()
    expect(movedShare(span('clear'), span('clear').from)).toBe(0)
    expect(movedShare(span('clear'), (span('clear').from + span('clear').to) / 2)).toBeCloseTo(0.5, 6)
    expect(movedShare(span('unload'), span('unload').from + 1)).toBeNull()
    expect(movedShare(span('restore'), span('restore').from)).toBe(1)
    expect(movedShare(span('settle'), span('settle').from)).toBeNull()
  })

  it('đủ chỗ cho năm nhịp dỡ chồng nhau cộng cả nhóm dời tạm: ở tốc độ ×4 kiện cuối còn bay khi nhóm dời tạm quay vào', () => {
    const ids = (count: number) => Array.from({ length: count }, (_, index) => `p-${index}`)
    expect(outgoingCapacity([])).toBe(1)
    expect(outgoingCapacity([stop({ order: ids(240) })])).toBe(50)
    expect(outgoingCapacity([stop({ order: ids(10), movedIds: ids(30) })])).toBe(35)
  })
})
