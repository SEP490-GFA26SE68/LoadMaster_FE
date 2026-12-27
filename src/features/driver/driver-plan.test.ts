import { expect, test } from 'vitest'
import type { PackagePlacement } from '@/domain/models'
import { adaptResult } from '@/features/viewer3d/scene-input'
import type { DeliveryStop } from '@/lib/mock-db'
import { twoCartonRequest, twoCartonResult, twoCartonTrip } from '@/test/mock-db-samples'
import { stopDeliveries } from './driver-plan'

test('điểm giao lấy tên, địa chỉ từ chuyến (số = vị trí + 1); kiện của điểm theo unloadingOrder của kết quả', () => {
  const result = twoCartonResult()
  // Ba kiện điểm 1 với unloadingOrder không trùng thứ tự placement lẫn thứ tự mã
  const extra = (id: string, xCm: number, zCm: number, unloadingOrder: number): PackagePlacement =>
    ({ ...result.placements[1]!, packageInstanceId: id, xCm, zCm, unloadingOrder })
  const request = twoCartonRequest()
  request.packages = [request.packages[0]!, { ...request.packages[1]!, quantity: 3 }]
  result.placements = [
    result.placements[0]!,
    extra('PKG-002-01', 240, 0, 3),
    extra('PKG-002-02', 480, 0, 1),
    extra('PKG-002-03', 240, 200, 2),
  ]
  const source = twoCartonTrip()
  const model = adaptResult({ trip: { id: 'TRIP-001', stops: source.stops }, revision: { request, result, ordersRecomputed: true } })

  const stops = stopDeliveries(source.stops, model)

  expect(stops.map(({ number, name, address }) => ({ number, name, address }))).toStrictEqual(
    source.stops.map(({ name, address }, index) => ({ number: index + 1, name, address })),
  )
  expect(stops[0]!.items.map((item) => [item.id, item.unloadingOrder])).toStrictEqual([
    ['PKG-002-02', 1], ['PKG-002-03', 2], ['PKG-002-01', 3],
  ])
  expect(stops[1]!.items).toStrictEqual([])
  expect(stops[2]!.items.map((item) => item.id)).toStrictEqual(['PKG-001-01'])
  // Carton A 120 × 60 × 45 cm, 30 kg; thùng 600 × 250 cm: tâm x 540 gần cửa, 300 giữa, 180 sát vách trước
  expect(stops[0]!.items.map(({ area, layer }) => [area, layer])).toStrictEqual([['door', 'floor'], ['middle', 'upper'], ['middle', 'floor']])
  expect(stops[2]!.items[0]).toMatchObject({ packageId: 'PKG-001', name: 'Carton A', weightKg: 30, area: 'front', layer: 'floor' })
})

test('kiện mang loại hàng và bao bì của phương án; trường nguồn không nói thì vắng', () => {
  const source = twoCartonTrip()
  const model = adaptResult({ trip: { id: 'TRIP-001', stops: source.stops }, revision: { request: twoCartonRequest(), result: twoCartonResult(), ordersRecomputed: true } })
  const placements = model.placements.map((p) => (p.packageId === 'PKG-001'
    ? { ...p, handlingClass: 'HAZARDOUS' as const, packaging: 'WOOD_CRATE' as const }
    : { ...p, handlingClass: undefined, packaging: undefined }))
  const items = new Map(stopDeliveries(source.stops, { ...model, placements }).flatMap((stop) => stop.items).map((item) => [item.packageId, item]))
  expect(items.get('PKG-001')).toMatchObject({ handlingClass: 'HAZARDOUS', packagingKind: 'WOOD_CRATE' })
  expect(items.get('PKG-002')).not.toHaveProperty('handlingClass')
  expect(items.get('PKG-002')).not.toHaveProperty('packagingKind')
})

test('lớp: trên sàn, lớp dưới khi tâm thấp hơn nửa chiều cao thùng, còn lại lớp trên', () => {
  const request = twoCartonRequest()
  const result = twoCartonResult()
  result.placements = [{ ...result.placements[0]!, zCm: 45 }, { ...result.placements[1]!, zCm: 102.5 }]
  const source = twoCartonTrip()
  const model = adaptResult({ trip: { id: 'TRIP-001', stops: source.stops }, revision: { request, result, ordersRecomputed: true } })
  const stops = stopDeliveries(source.stops, model)
  // Tâm z: 45 + 22,5 = 67,5 < 125 → lớp dưới; 102,5 + 22,5 = 125 = nửa chiều cao → lớp trên
  expect(stops[2]!.items[0]!.layer).toBe('lower')
  expect(stops[0]!.items[0]!.layer).toBe('upper')
})

test('chuyến đã đổi thứ tự điểm lúc xe đang chạy: kiện của phương án nằm ở đúng điểm theo số điểm hiện tại', () => {
  const source = twoCartonTrip()
  const [first, second, third] = source.stops as [DeliveryStop, DeliveryStop, DeliveryStop]
  // Điểm 3 của phương án lên đầu: điểm 1 và 2 của phương án thành điểm 2 và 3
  const stops: DeliveryStop[] = [
    { ...third, planNumber: 3 },
    { ...first, planNumber: 1 },
    { ...second, planNumber: 2 },
  ]
  const model = adaptResult({ trip: { id: 'TRIP-001', stops }, revision: { request: twoCartonRequest(), result: twoCartonResult(), ordersRecomputed: true } })
  const byStop = stopDeliveries(stops, model).map((stop) => stop.items.map((item) => item.id))
  const before = stopDeliveries(source.stops, adaptResult({ trip: { id: 'TRIP-001', stops: source.stops }, revision: { request: twoCartonRequest(), result: twoCartonResult(), ordersRecomputed: true } })).map((stop) => stop.items.map((item) => item.id))
  expect(byStop).toStrictEqual([before[2], before[0], before[1]])
  expect(model.stops.map((stop) => stop.number)).toStrictEqual([1, 2, 3])
})
