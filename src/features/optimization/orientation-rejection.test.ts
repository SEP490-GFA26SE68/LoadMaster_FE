import { describe, expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { isDefinitiveRejection } from './initial-optimization-action'
import { orientationRejectionOf } from './orientation-rejection'

const rejection = (params: Record<string, unknown>, status = 400, code = 'PACKAGE_ORIENTATION_INVALID') =>
  new ApiError(code, { status, params })
const VALID = { tripId: 7, packageIds: [11, 12], packageCodes: ['PK-11', 'PK-12'], invalidCount: 60 }

describe('orientationRejectionOf', () => {
  test('reads the listed codes in server order and the total', () => {
    expect(orientationRejectionOf(rejection(VALID))).toEqual({ packageCodes: ['PK-11', 'PK-12'], invalidCount: 60 })
  })

  test.each([
    ['missing tripId', { ...VALID, tripId: undefined }],
    ['string ids', { ...VALID, packageIds: ['11', '12'] }],
    ['lists of different length', { ...VALID, packageCodes: ['PK-11'] }],
    ['empty code', { ...VALID, packageCodes: ['PK-11', '  '] }],
    ['code is not a string', { ...VALID, packageCodes: ['PK-11', 12] }],
    ['total below the listed count', { ...VALID, invalidCount: 1 }],
    ['total not an integer', { ...VALID, invalidCount: 2.5 }],
    ['more than 50 listed', { ...VALID, packageIds: Array.from({ length: 51 }, (_, i) => i + 1), packageCodes: Array.from({ length: 51 }, (_, i) => `C${i}`), invalidCount: 51 }],
    ['nothing listed', { ...VALID, packageIds: [], packageCodes: [] }],
  ])('wrong shape (%s) is null so the screen says the generic sentence', (_, params) => {
    expect(orientationRejectionOf(rejection(params))).toBeNull()
  })

  test('another code or status is not this rejection', () => {
    expect(orientationRejectionOf(rejection(VALID, 409))).toBeNull()
    expect(orientationRejectionOf(rejection(VALID, 400, 'PACKING_PROFILE_ORIENTATION_INVALID'))).toBeNull()
    expect(orientationRejectionOf(new Error('PACKAGE_ORIENTATION_INVALID'))).toBeNull()
  })
})

test('the orientation rejection is definitive: no job and no key are kept, so the next click is a new action', () => {
  expect(isDefinitiveRejection(rejection(VALID))).toBe(true)
  expect(isDefinitiveRejection(rejection({}))).toBe(true)
  expect(isDefinitiveRejection(rejection(VALID, 400, 'PACKING_PROFILE_ORIENTATION_INVALID'))).toBe(false)
})
