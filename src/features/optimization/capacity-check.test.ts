import { describe, expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { capacityCheckOf, capacityRejectionOf } from './capacity-check'

describe('capacityCheckOf', () => {
  test('numbers may arrive as strings; negatives and junk are null; unknown codes are dropped, duplicates once', () => {
    const check = capacityCheckOf({
      vehicleName: '  Tải 5 tấn ', vehicleVolumeM3: '25.70', vehiclePayloadKg: -1, floorAreaM2: 'abc', cargoCount: 872,
      issues: [{ code: 'CARGO_VOLUME_EXCEEDS' }, { code: 'MUST_LOAD_VOLUME_EXCEEDS' }, { code: 'CARGO_VOLUME_EXCEEDS' }, { code: 'CARGO_WEIGHT_EXCEEDS' }, null],
    })!
    expect(check.vehicleName).toBe('Tải 5 tấn')
    expect(check.vehicleVolumeM3).toBe(25.7)
    expect(check.vehiclePayloadKg).toBeNull()
    expect(check.floorAreaM2).toBeNull()
    expect(check.nonStackableCount).toBeNull()
    expect(check.issues).toEqual(['CARGO_VOLUME_EXCEEDS', 'CARGO_WEIGHT_EXCEEDS'])
  })

  test('data warnings: known codes only; an older server without the field is no warning', () => {
    expect(capacityCheckOf({ dataWarnings: [{ code: 'PACKAGE_TYPE_MISSING', packageIds: [7, 8] }, { code: 'FUTURE', packageIds: [9] }] })?.dataWarnings)
      .toEqual([{ code: 'PACKAGE_TYPE_MISSING', packageIds: ['7', '8'] }])
    expect(capacityCheckOf({})?.dataWarnings).toEqual([])
  })

  test('not an object is null', () => {
    expect(capacityCheckOf(null)).toBeNull()
    expect(capacityCheckOf([])).toBeNull()
  })
})

describe('capacityRejectionOf', () => {
  const rejection = (params: Record<string, unknown>, status = 400, code = 'MUST_LOAD_EXCEEDS_VEHICLE') => new ApiError(code, { status, params })
  test('reads the figures of a 400 MUST_LOAD_EXCEEDS_VEHICLE', () => {
    expect(capacityRejectionOf(rejection({ cargoVolumeM3: 32.2, issues: [{ code: 'CARGO_VOLUME_EXCEEDS' }] }))?.cargoVolumeM3).toBe(32.2)
  })
  test('no known issue, another code or another status is null', () => {
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS' }] }))).toBeNull()
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'CARGO_VOLUME_EXCEEDS' }] }, 409))).toBeNull()
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'CARGO_VOLUME_EXCEEDS' }] }, 400, 'OTHER'))).toBeNull()
  })
})
