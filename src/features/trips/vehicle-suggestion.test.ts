import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { optimizationJobOf } from '@/features/optimization/load-plan-dto'
import { nextLargerVehicle, nextVehiclePick, preselectedVehicleId, type VehicleSuggestion, type VehicleSuggestions } from './vehicle-suggestion'

/** Luật thuần của gợi ý xe (Review 3 giai đoạn 5): chọn sẵn, giữ / bỏ xe người dùng đã chọn, xe lớn hơn kế tiếp (G11, G12). */
const vehicle = (id: string, size: readonly [number, number, number], maxPayloadKg: number): VehicleConfig => ({
  id, name: `Xe ${id}`, innerLengthCm: size[0], innerWidthCm: size[1], innerHeightCm: size[2], doorWidthCm: size[1], doorHeightCm: size[2],
  maxPayloadKg, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
})

const item = (id: string, size: readonly [number, number, number], extra: Partial<VehicleSuggestion> = {}): VehicleSuggestion => ({
  vehicle: vehicle(id, size, 2000), status: 'available', current: false, result: 'FITS', selectable: true, placed: null, total: null, reasons: [], ...extra,
})

const list = (vehicles: readonly VehicleSuggestion[], extra: Partial<VehicleSuggestions> = {}): VehicleSuggestions => ({
  verdict: 'RECOMMENDED', packingChecked: true, cargo: { count: 10, totalKg: 800, totalCm3: 2_000_000 }, recommendedVehicleId: null, vehicles, ...extra,
})

describe('preselectedVehicleId', () => {
  test('RECOMMENDED picks the smallest vehicle that fits; UNCHECKED picks the first selectable one (G6); other verdicts pick nothing', () => {
    const vehicles = [item('2', [400, 200, 200], { result: 'RECOMMENDED' }), item('3', [500, 200, 200])]
    expect(preselectedVehicleId(list(vehicles, { recommendedVehicleId: '2' }))).toBe('2')
    expect(preselectedVehicleId(list([item('5', [300, 180, 180], { result: 'NOT_TRIED' })], { verdict: 'UNCHECKED', packingChecked: false }))).toBe('5')
    expect(preselectedVehicleId(list(vehicles, { verdict: 'NOT_FOUND' }))).toBeNull()
    expect(preselectedVehicleId(list([], { verdict: 'CANNOT_FIT' }))).toBeNull()
  })
})

describe('nextVehiclePick', () => {
  const fits = list([item('2', [400, 200, 200], { result: 'RECOMMENDED' }), item('3', [500, 200, 200])], { recommendedVehicleId: '2' })

  test('a vehicle the app picked follows the new list', () => {
    expect(nextVehiclePick({ vehicleId: '', auto: true }, fits)).toStrictEqual({ vehicleId: '2', auto: true, dropped: false })
    expect(nextVehiclePick({ vehicleId: '3', auto: true }, fits)).toStrictEqual({ vehicleId: '2', auto: true, dropped: false })
  })

  test("the user's own pick is kept while selectable, dropped (not replaced) once it is not", () => {
    expect(nextVehiclePick({ vehicleId: '3', auto: false }, fits)).toStrictEqual({ vehicleId: '3', auto: false, dropped: false })
    const excluded = list([item('2', [400, 200, 200], { result: 'RECOMMENDED' }), item('3', [500, 200, 200], { result: 'EXCLUDED', selectable: false })], { recommendedVehicleId: '2' })
    expect(nextVehiclePick({ vehicleId: '3', auto: false }, excluded)).toStrictEqual({ vehicleId: '', auto: false, dropped: true })
  })
})

describe('nextLargerVehicle', () => {
  test('the smallest selectable vehicle larger than the current one (volume, then payload, then name)', () => {
    const suggestions = list([
      item('1', [400, 200, 200], { current: true }),
      item('2', [600, 220, 220]),
      item('3', [500, 200, 200]),
      item('4', [300, 200, 200]),
      item('5', [450, 200, 200], { result: 'EXCLUDED', selectable: false }),
    ])
    expect(nextLargerVehicle(suggestions)?.vehicle.id).toBe('3')
  })

  test('no current vehicle in the list, or nothing larger, gives null', () => {
    expect(nextLargerVehicle(list([item('2', [600, 220, 220])]))).toBeNull()
    expect(nextLargerVehicle(list([item('1', [600, 220, 220], { current: true }), item('2', [400, 200, 200])]))).toBeNull()
  })
})

describe('smallerVehicle of an optimization job', () => {
  const job = { jobId: 'J-1', status: 'COMPLETED' }

  test('is read strictly: name "Tên · biển số", placed / total', () => {
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, vehicleName: 'Suzuki Carry', licensePlate: '51D-100.01', placed: 24, total: 24 } }).smallerVehicle)
      .toStrictEqual({ vehicleId: '21', name: 'Suzuki Carry · 51D-100.01', placed: 24, total: 24 })
  })

  test('missing or malformed gives null — no block on the screen', () => {
    expect(optimizationJobOf(job).smallerVehicle).toBeNull()
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, vehicleName: 'Suzuki Carry', placed: 25, total: 24 } }).smallerVehicle).toBeNull()
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, placed: 24, total: 24 } }).smallerVehicle).toBeNull()
  })
})
