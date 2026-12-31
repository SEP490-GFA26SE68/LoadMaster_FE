import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ApiError, connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { excluded, LIGHT, MEDIUM, suggested, suggestionsBody, VAN } from '@/test/vehicle-suggestions'
import { createBackendTrip } from './trips-backend-api'
import { cargoRefusalOf, fetchNewTripVehicleSuggestions, fetchTripVehicleSuggestions } from './vehicle-suggestions-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/** Gợi ý xe của máy chủ (Review 3 giai đoạn 5): gửi kho + yêu cầu giao theo thứ tự, đọc chặt phản hồi. */
beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchNewTripVehicleSuggestions', () => {
  test('an old server without the endpoint (404 without a business code, or 405) is NOT_SUPPORTED; a business refusal keeps its code', async () => {
    const input = { originWarehouseId: '3', requirementIds: ['11'] }
    stubBackend({})
    await expect(fetchNewTripVehicleSuggestions(input)).rejects.toMatchObject({ code: 'NOT_SUPPORTED' })
    stubBackend({ 'POST /api/trips/vehicle-suggestions': { status: 405, body: { success: false, message: 'Method not allowed' } } })
    await expect(fetchNewTripVehicleSuggestions(input)).rejects.toMatchObject({ code: 'NOT_SUPPORTED' })
    stubBackend({ 'POST /api/trips/vehicle-suggestions': { status: 404, body: { success: false, code: 'RESOURCE_NOT_FOUND', message: 'x' } } })
    await expect(fetchNewTripVehicleSuggestions(input)).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' })
  })

  test('waits longer than the server waits for the optimizer (30 seconds) before giving up', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      // Máy chủ không trả lời: chỉ có giới hạn thời gian của lượt gọi kết thúc nó
      vi.stubGlobal('fetch', (_url: string, init: RequestInit) => new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      }))
      let outcome: unknown = 'pending'
      void fetchNewTripVehicleSuggestions({ originWarehouseId: '3', requirementIds: ['11'] }).catch((error: unknown) => { outcome = error })
      await vi.advanceTimersByTimeAsync(35_000)
      expect(outcome).toBe('pending')
      await vi.advanceTimersByTimeAsync(6_000)
      expect(outcome).toMatchObject({ code: 'TIMEOUT' })
    } finally {
      vi.useRealTimers()
    }
  })

  test('sends the warehouse and the requirements in delivery order, and reads the vehicles in server order', async () => {
    const { calls } = stubBackend({
      'POST /api/trips/vehicle-suggestions': {
        body: envelope(suggestionsBody([
          suggested(LIGHT, { result: 'RECOMMENDED' }),
          suggested(MEDIUM),
          excluded(VAN, [
            { code: 'CARGO_WEIGHT_EXCEEDED', params: { totalKg: 1850, maxPayloadKg: 1000, overKg: 850 } },
            { code: 'SOMETHING_NEW', params: {} },
          ], { selectable: true }),
        ])),
      },
    })
    const result = await fetchNewTripVehicleSuggestions({ originWarehouseId: '101', requirementIds: ['9', '3', '14'] })
    expect(calls[0]?.body).toStrictEqual({ originWarehouseId: 101, requirementIds: [9, 3, 14] })
    expect(result.verdict).toBe('RECOMMENDED')
    expect(result.recommendedVehicleId).toBe('22')
    expect(result.cargo).toStrictEqual({ count: 24, totalKg: 1850, totalCm3: 9_600_000 })
    expect(result.vehicles.map((item) => [item.vehicle.name, item.result, item.selectable])).toStrictEqual([
      ['Isuzu QKR · 51D-200.02', 'RECOMMENDED', true],
      ['Hino 300 · 51D-300.03', 'FITS', true],
      // Xe bị loại không chọn được dù máy chủ gửi gì
      ['Suzuki Carry · 51D-100.01', 'EXCLUDED', false],
    ])
    // Mã lý do lạ thành đúng một câu chung ở cuối, không mã thô
    expect(result.vehicles[2]?.reasons).toStrictEqual([{ code: 'CARGO_WEIGHT_EXCEEDED', totalKg: 1850, maxPayloadKg: 1000, overKg: 850 }, { code: 'UNKNOWN' }])
  })

  test('sends the departure time as Vietnam local time only when one was entered', async () => {
    const { calls } = stubBackend({ 'POST /api/trips/vehicle-suggestions': { body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' })])) } })
    const input = { originWarehouseId: '101', requirementIds: ['9'] }
    await fetchNewTripVehicleSuggestions({ ...input, departureAt: '2027-01-12T01:30:00.000Z' })
    await fetchNewTripVehicleSuggestions(input)
    expect(calls.map((call) => call.body)).toStrictEqual([
      { originWarehouseId: 101, requirementIds: [9], departureTime: '2027-01-12T08:30:00' },
      { originWarehouseId: 101, requirementIds: [9] },
    ])
  })

  test('reads the schedule of each vehicle; an old server without the fields has none', async () => {
    stubBackend({
      'POST /api/trips/vehicle-suggestions': {
        body: envelope(suggestionsBody([
          suggested(LIGHT, { result: 'RECOMMENDED' }),
          suggested(MEDIUM, { scheduleConflicts: [{ tripCode: 'TRIP-77', departureTime: '2027-01-12T14:00:00' }, { tripCode: null }], scheduleUnknown: ['TRIP-80', 4] }),
        ])),
      },
    })
    const { vehicles } = await fetchNewTripVehicleSuggestions({ originWarehouseId: '101', requirementIds: ['9'] })
    expect(vehicles[0]?.schedule).toStrictEqual({ conflicts: [], unknown: [] })
    expect(vehicles[1]?.schedule.conflicts.map((conflict) => conflict.tripCode)).toStrictEqual(['TRIP-77'])
    expect(vehicles[1]?.schedule.unknown).toStrictEqual(['TRIP-80'])
    // Trùng lịch là cảnh báo: xe vẫn chọn được
    expect(vehicles[1]?.selectable).toBe(true)
  })

  test('PACKING_CANNOT_FIT (no parameters) is read as "certainly cannot carry everything", not as a short test-load', async () => {
    stubBackend({
      'POST /api/trips/vehicle-suggestions': {
        body: envelope(suggestionsBody([excluded(VAN, [{ code: 'PACKING_CANNOT_FIT' }], { placed: 0, total: 24 })], { verdict: 'CANNOT_FIT', recommendedVehicleId: null })),
      },
    })
    const result = await fetchNewTripVehicleSuggestions({ originWarehouseId: '101', requirementIds: ['9'] })
    expect(result.vehicles[0]).toMatchObject({ result: 'EXCLUDED', selectable: false, placed: 0, total: 24, reasons: [{ code: 'PACKING_CANNOT_FIT' }] })
  })

  test('a busy vehicle is shown as in use; the recommended vehicle must be a selectable one in the list', async () => {
    stubBackend({
      'POST /api/trips/vehicle-suggestions': {
        body: envelope(suggestionsBody([excluded(LIGHT, [{ code: 'VEHICLE_BUSY', params: { tripCode: 'TRIP-2026-0099' } }])], { verdict: 'NOT_FOUND' })),
      },
    })
    const result = await fetchNewTripVehicleSuggestions({ originWarehouseId: '101', requirementIds: ['9'] })
    expect(result.vehicles[0]?.status).toBe('in_use')
    expect(result.recommendedVehicleId).toBeNull()
  })

  test('a body that is not the new shape is a server error, not an empty list', async () => {
    stubBackend({ 'POST /api/trips/vehicle-suggestions': { body: envelope({ current: null, smaller: null, larger: null }) } })
    await expect(fetchNewTripVehicleSuggestions({ originWarehouseId: '101', requirementIds: ['9'] })).rejects.toMatchObject({ code: 'SERVER_ERROR' })
  })
})

describe('fetchTripVehicleSuggestions', () => {
  test('reads the suggestions of a trip, with the current vehicle marked', async () => {
    const { calls } = stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' }), suggested(MEDIUM, { current: true })])) },
    })
    const result = await fetchTripVehicleSuggestions('42')
    expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual(['GET /api/trips/42/vehicle-suggestions'])
    expect(result?.vehicles.find((item) => item.current)?.vehicle.id).toBe('23')
  })

  test('an old server (old body at the same path, or no path) gives null', async () => {
    stubBackend({ 'GET /api/trips/42/vehicle-suggestions': { body: envelope({ current: { name: 'Hino', maxPayloadKg: 5000 }, smaller: null, larger: null }) } })
    await expect(fetchTripVehicleSuggestions('42')).resolves.toBeNull()
    stubBackend({})
    await expect(fetchTripVehicleSuggestions('42')).resolves.toBeNull()
  })
})

describe('createBackendTrip and VEHICLE_CANNOT_CARRY_CARGO', () => {
  test('creating a trip sends the requirement IDs in order; the refusal reasons are read without raw codes', async () => {
    const { calls } = stubBackend({
      'POST /api/trips': {
        status: 409,
        body: {
          success: false, code: 'VEHICLE_CANNOT_CARRY_CARGO', message: 'x',
          errors: { issues: [{ code: 'CARGO_VOLUME_EXCEEDED', params: { totalCm3: 6_000_000, cargoCm3: 9_600_000 } }, { code: 'NEW_RULE', params: {} }] },
        },
      },
    })
    const error = await createBackendTrip({
      name: 'Chuyến sáng', vehicleId: '21', departureAt: '2027-01-12T01:00:00Z', originWarehouseId: '101', destinationWarehouseId: '202',
      requirementIds: ['9', '3'],
    }).catch((caught: unknown) => caught)
    expect(calls[0]?.body).toMatchObject({ vehicleId: 21, originWarehouseId: 101, requirementIds: [9, 3] })
    expect(cargoRefusalOf(error)).toStrictEqual([{ code: 'CARGO_VOLUME_EXCEEDED', totalCm3: 6_000_000, cargoCm3: 9_600_000 }, { code: 'UNKNOWN' }])
    expect(cargoRefusalOf(new ApiError('CONFLICT', { status: 409 }))).toBeNull()
    // Không đọc được dòng nào: màn nói câu chung của apiErrors
    expect(cargoRefusalOf(new ApiError('VEHICLE_CANNOT_CARRY_CARGO', { status: 409, params: { issues: [{ code: 'NEW_RULE' }] } }))).toBeNull()
  })

  test('a trip created without requirements keeps the old body', async () => {
    const { calls } = stubBackend({ 'POST /api/trips': { body: envelope({ id: 42, tripCode: 'TRIP-2026-0042', tripName: 'x', status: 'DRAFT' }) } })
    await createBackendTrip({ name: 'x', vehicleId: '21', departureAt: '2027-01-12T01:00:00Z', originWarehouseId: '101', destinationWarehouseId: '202' })
    expect(calls[0]?.body).not.toHaveProperty('requirementIds')
  })
})
