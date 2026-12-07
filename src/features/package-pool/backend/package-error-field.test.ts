import { expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { packageErrorField } from './package-error-field'
test('only explicit known errors and field metadata are trusted', () => {
  expect(packageErrorField(new ApiError('PACKAGE_CODE_ALREADY_EXISTS'))).toBe('packageCode')
  expect(packageErrorField(new ApiError('VALIDATION_ERROR', { params: { field: 'actualWeightKg' } }))).toBe('weightKg')
  for (const field of ['constructor', '__proto__', 'otherCompanyId', 'notAField']) {
    expect(packageErrorField(new ApiError('VALIDATION_ERROR', { params: { field } }))).toBeUndefined()
    expect(packageErrorField(new ApiError(field))).toBeUndefined()
  }
})
