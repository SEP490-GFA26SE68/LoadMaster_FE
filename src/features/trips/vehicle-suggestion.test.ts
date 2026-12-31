import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { optimizationJobOf } from '@/features/optimization/load-plan-dto'
import { NO_SCHEDULE, type VehicleSchedule } from './vehicle-schedule'
import {
  nextLargerVehicle, nextVehiclePick, preselectedVehicleId, recommendedVehicle, smallestSkipsConflicts, trialFill, type VehicleSuggestion, type VehicleSuggestions,
} from './vehicle-suggestion'

/** Luật thuần của gợi ý xe (Review 3 giai đoạn 5): chọn sẵn, giữ / bỏ xe người dùng đã chọn, xe lớn hơn kế tiếp (G11, G12). */
const vehicle = (id: string, size: readonly [number, number, number], maxPayloadKg: number): VehicleConfig => ({
  id, name: `Xe ${id}`, innerLengthCm: size[0], innerWidthCm: size[1], innerHeightCm: size[2], doorWidthCm: size[1], doorHeightCm: size[2],
  maxPayloadKg, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
})

const item = (id: string, size: readonly [number, number, number], extra: Partial<VehicleSuggestion> = {}): VehicleSuggestion => ({
  vehicle: vehicle(id, size, 2000), status: 'available', current: false, result: 'FITS', selectable: true, placed: null, total: null, reasons: [],
  schedule: NO_SCHEDULE, ...extra,
})

/** Xe trùng lịch với một chuyến khác, và xe chỉ có chuyến chưa rõ giờ. */
const CLASH: VehicleSchedule = { conflicts: [{ tripCode: 'TRIP-77', departureAt: '2027-01-12T07:00:00.000Z' }], unknown: [] }
const UNKNOWN: VehicleSchedule = { conflicts: [], unknown: ['TRIP-80'] }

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

  test('a vehicle with a schedule conflict is not preselected while another vehicle without one also fits', () => {
    const suggestions = list([item('2', [400, 200, 200], { result: 'RECOMMENDED', schedule: CLASH }), item('3', [500, 200, 200])], { recommendedVehicleId: '2' })
    expect(recommendedVehicle(suggestions)?.vehicle.id).toBe('3')
    expect(preselectedVehicleId(suggestions)).toBe('3')
  })

  test('every vehicle that fits has a conflict: the recommended one is still preselected', () => {
    const vehicles = [item('2', [400, 200, 200], { result: 'RECOMMENDED', schedule: CLASH }), item('3', [500, 200, 200], { schedule: CLASH })]
    expect(preselectedVehicleId(list(vehicles, { recommendedVehicleId: '2' }))).toBe('2')
  })

  test('a free vehicle that was not packed in full does not replace the recommended one', () => {
    const vehicles = [item('2', [400, 200, 200], { result: 'RECOMMENDED', schedule: CLASH }), item('3', [500, 200, 200], { result: 'NOT_TRIED' })]
    expect(preselectedVehicleId(list(vehicles, { recommendedVehicleId: '2' }))).toBe('2')
  })

  test('UNCHECKED: the first vehicle without a conflict, or the first one when all have a conflict', () => {
    const unchecked = { verdict: 'UNCHECKED', packingChecked: false } as const
    const small = item('5', [300, 180, 180], { result: 'NOT_TRIED', schedule: CLASH })
    expect(preselectedVehicleId(list([small, item('6', [400, 200, 200], { result: 'NOT_TRIED' })], unchecked))).toBe('6')
    expect(preselectedVehicleId(list([small, item('6', [400, 200, 200], { result: 'NOT_TRIED', schedule: CLASH })], unchecked))).toBe('5')
  })

  test('a trip without a departure time does not count as a conflict', () => {
    const vehicles = [item('2', [400, 200, 200], { result: 'RECOMMENDED', schedule: UNKNOWN }), item('3', [500, 200, 200])]
    expect(preselectedVehicleId(list(vehicles, { recommendedVehicleId: '2' }))).toBe('2')
  })
})

describe('smallestSkipsConflicts', () => {
  test('true only when a smaller usable vehicle was passed over because of its schedule', () => {
    const free = item('3', [500, 200, 200], { result: 'RECOMMENDED' })
    const smaller = item('2', [400, 200, 200], { schedule: CLASH })
    expect(smallestSkipsConflicts(list([free, smaller], { recommendedVehicleId: '3' }))).toBe(true)
    // Xe trùng lịch lớn hơn, hay xếp thử thiếu kiện: "nhỏ nhất" vẫn đúng nguyên nghĩa
    expect(smallestSkipsConflicts(list([free, item('4', [600, 200, 200], { schedule: CLASH })], { recommendedVehicleId: '3' }))).toBe(false)
    expect(smallestSkipsConflicts(list([free, { ...smaller, result: 'SHORT' }], { recommendedVehicleId: '3' }))).toBe(false)
    expect(smallestSkipsConflicts(list([free, { ...smaller, schedule: UNKNOWN }], { recommendedVehicleId: '3' }))).toBe(false)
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

  test("a schedule conflict never drops the user's own pick", () => {
    const clashing = list([item('2', [400, 200, 200], { result: 'RECOMMENDED' }), item('3', [500, 200, 200], { schedule: CLASH })], { recommendedVehicleId: '2' })
    expect(nextVehiclePick({ vehicleId: '3', auto: false }, clashing)).toStrictEqual({ vehicleId: '3', auto: false, dropped: false })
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

  test('a larger vehicle without a schedule conflict comes first; with none, the smallest larger one stays', () => {
    const current = item('1', [400, 200, 200], { current: true })
    const next = item('3', [500, 200, 200], { schedule: CLASH })
    expect(nextLargerVehicle(list([current, next, item('2', [600, 220, 220])]))?.vehicle.id).toBe('2')
    expect(nextLargerVehicle(list([current, next, item('2', [600, 220, 220], { schedule: CLASH })]))?.vehicle.id).toBe('3')
    expect(nextLargerVehicle(list([current, next, item('2', [600, 220, 220], { result: 'SHORT' })]))?.vehicle.id).toBe('3')
  })

  test('no current vehicle in the list, or nothing larger, gives null', () => {
    expect(nextLargerVehicle(list([item('2', [600, 220, 220])]))).toBeNull()
    expect(nextLargerVehicle(list([item('1', [600, 220, 220], { current: true }), item('2', [400, 200, 200])]))).toBeNull()
  })
})

describe('trialFill', () => {
  /** Lòng thùng 400 × 200 × 100 cm = 8 m³; hàng 5,04 m³. */
  const cargo = { count: 100, totalKg: 800, totalCm3: 5_040_000 }
  const packed = (placed: number | null, total: number | null, extra: Partial<VehicleSuggestion> = {}) => item('1', [400, 200, 100], { placed, total, ...extra })

  test('all packages loaded: counts and the share of the cargo space of that very vehicle', () => {
    expect(trialFill(packed(100, 100), cargo)).toStrictEqual({ placed: 100, total: 100, percent: 63 })
    expect(trialFill(packed(100, 100, { result: 'RECOMMENDED' }), cargo)?.percent).toBe(63)
  })

  test('packages missing: counts only, never a share', () => {
    expect(trialFill(packed(86, 100, { result: 'SHORT' }), cargo)).toStrictEqual({ placed: 86, total: 100, percent: null })
  })

  test('no cargo volume, or more than the space holds: the share is dropped', () => {
    expect(trialFill(packed(100, 100), { ...cargo, totalCm3: 0 })?.percent).toBeNull()
    expect(trialFill(packed(100, 100), { ...cargo, totalCm3: 8_000_001 })?.percent).toBeNull()
  })

  test('not tried, excluded or no counts from the server: nothing to say', () => {
    expect(trialFill(packed(null, null, { result: 'NOT_TRIED' }), cargo)).toBeNull()
    expect(trialFill(packed(86, 100, { result: 'EXCLUDED', selectable: false }), cargo)).toBeNull()
    expect(trialFill(packed(null, 100), cargo)).toBeNull()
    expect(trialFill(packed(0, 0), cargo)).toBeNull()
  })
})

describe('smallerVehicle of an optimization job', () => {
  const job = { jobId: 'J-1', status: 'COMPLETED' }

  test('is read strictly: name "Tên · biển số", placed / total', () => {
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, vehicleName: 'Suzuki Carry', licensePlate: '51D-100.01', placed: 24, total: 24 } }).smallerVehicle)
      .toStrictEqual({ vehicleId: '21', name: 'Suzuki Carry · 51D-100.01', placed: 24, total: 24, schedule: { conflicts: [], unknown: [] } })
  })

  test('carries the schedule of that vehicle', () => {
    const smallerVehicle = {
      vehicleId: 21, vehicleName: 'Suzuki Carry', licensePlate: '51D-100.01', placed: 24, total: 24,
      scheduleConflicts: [{ tripCode: 'TRIP-77', departureTime: '2027-01-12T14:00:00' }], scheduleUnknown: ['TRIP-80'],
    }
    const schedule = optimizationJobOf({ ...job, smallerVehicle }).smallerVehicle?.schedule
    expect(schedule?.conflicts.map((conflict) => conflict.tripCode)).toStrictEqual(['TRIP-77'])
    expect(schedule?.unknown).toStrictEqual(['TRIP-80'])
  })

  test('missing or malformed gives null — no block on the screen', () => {
    expect(optimizationJobOf(job).smallerVehicle).toBeNull()
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, vehicleName: 'Suzuki Carry', placed: 25, total: 24 } }).smallerVehicle).toBeNull()
    expect(optimizationJobOf({ ...job, smallerVehicle: { vehicleId: 21, placed: 24, total: 24 } }).smallerVehicle).toBeNull()
  })
})
