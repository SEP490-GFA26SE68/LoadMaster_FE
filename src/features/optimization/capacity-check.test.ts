import { describe, expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { capacityCheckOf, capacityRejectionOf, issuesOf } from './capacity-check'

describe('capacityCheckOf', () => {
  test('numbers may arrive as strings; negatives and junk are null; unknown codes are dropped, duplicates once', () => {
    const check = capacityCheckOf({
      vehicleName: '  Tải 5 tấn ', vehicleVolumeM3: '25.70', vehiclePayloadKg: -1, floorAreaM2: 'abc', cargoCount: 872,
      issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS' }, { code: 'NEW_CODE' }, { code: 'MUST_LOAD_VOLUME_EXCEEDS' }, { code: 'CARGO_WEIGHT_EXCEEDS' }, null],
    })!
    expect(check.vehicleName).toBe('Tải 5 tấn')
    expect(check.vehicleVolumeM3).toBe(25.7)
    expect(check.vehiclePayloadKg).toBeNull()
    expect(check.floorAreaM2).toBeNull()
    expect(check.mustLoadCount).toBeNull()
    expect(check.issues).toEqual(['MUST_LOAD_VOLUME_EXCEEDS', 'CARGO_WEIGHT_EXCEEDS'])
    expect(issuesOf(check, 'BLOCKING')).toEqual(['MUST_LOAD_VOLUME_EXCEEDS'])
    expect(issuesOf(check, 'WARNING')).toEqual(['CARGO_WEIGHT_EXCEEDS'])
  })

  test('not an object is null', () => {
    expect(capacityCheckOf(null)).toBeNull()
    expect(capacityCheckOf([])).toBeNull()
  })
})

describe('capacityRejectionOf', () => {
  const rejection = (params: Record<string, unknown>, status = 400, code = 'MUST_LOAD_EXCEEDS_VEHICLE') => new ApiError(code, { status, params })
  test('reads the figures of a 400 MUST_LOAD_EXCEEDS_VEHICLE with a blocking issue', () => {
    expect(capacityRejectionOf(rejection({ mustLoadVolumeM3: 32.2, issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS' }] }))?.mustLoadVolumeM3).toBe(32.2)
  })
  test('no blocking issue, another code or another status is null', () => {
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'CARGO_VOLUME_EXCEEDS' }] }))).toBeNull()
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS' }] }, 409))).toBeNull()
    expect(capacityRejectionOf(rejection({ issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS' }] }, 400, 'OTHER'))).toBeNull()
  })
})


test('must-load floor excess is a warning; must-load volume and weight remain blocking', () => {
  const check = capacityCheckOf({ issues: ['MUST_LOAD_FLOOR_EXCEEDS', 'MUST_LOAD_VOLUME_EXCEEDS', 'MUST_LOAD_WEIGHT_EXCEEDS'].map(code => ({ code })) })!
  expect(issuesOf(check, 'WARNING')).toEqual(['MUST_LOAD_FLOOR_EXCEEDS'])
  expect(issuesOf(check, 'BLOCKING')).toEqual(['MUST_LOAD_VOLUME_EXCEEDS', 'MUST_LOAD_WEIGHT_EXCEEDS'])
})
