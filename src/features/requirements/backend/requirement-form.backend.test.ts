import { expect, test } from 'vitest'
import { EMPTY_COORDINATES } from '@/components/map'
import { emptyExcelStops, initialValues, isExcelStopComplete, requirementDestinationsOf, toInput, validateExcelStop, validateRequirement } from './requirement-form'
const valid = () => ({
  ...initialValues(), customerId: '12', expectedPackageCount: '3', destinationName: ' Kho A ',
  address: ' 12 Đường A ', deadlineDate: '2099-12-31', deadlineTime: '17:00',
})
const now = new Date('2026-11-11T00:00:00Z')
test('valid server form needs customer/count, not existing packages', () => {
  expect(validateRequirement(valid(), now)).toEqual({})
  expect(toInput(valid())).toMatchObject({ customerId: '12', expectedPackageCount: 3, address: '12 Đường A', packageIds: [] })
})
test.each(['', '0', '-1', '1.5', '9007199254740992'])('reject invalid expected count %s', count => {
  expect(validateRequirement({ ...valid(), expectedPackageCount: count }, now).expectedPackageCount).toBe('invalidCount')
})
test('excel stops require a future deadline each and reject partial coordinates', () => {
  const [stop] = emptyExcelStops(1, '', '17:00')
  const dated = { coordinates: EMPTY_COORDINATES, deadlineDate: '2099-12-31', deadlineTime: '17:00' }
  const halfPinned = { ...dated, coordinates: { lat: '16', lng: '' } }
  expect(validateExcelStop(stop!, now).deadlineDate).toBe('required')
  expect(validateExcelStop(dated, now)).toEqual({})
  expect(validateExcelStop(halfPinned, now).coordinates).toBe('coordinatesInvalid')
  expect([stop!, dated, halfPinned].map((values) => isExcelStopComplete(values, now))).toEqual([false, true, false])
})
test('reject missing customer, past deadline and partial coordinates', () => {
  const errors = validateRequirement({ ...valid(), customerId: '', deadlineDate: '2020-01-01', coordinates: { lat: '10', lng: '' } }, now)
  expect(errors).toMatchObject({ customerId: 'required', deadlineDate: 'deadlinePast', coordinates: 'coordinatesInvalid' })
})
test('collapses duplicated destinations from a cartesian join (3 stops × packages)', () => {
  const stops = [
    { stopName: 'A', address: 'Địa chỉ A', packageCount: 10, latitude: 10.7, longitude: 106.5 },
    { stopName: 'B', address: 'Địa chỉ B', packageCount: 10, latitude: 10.8, longitude: 106.6 },
    { stopName: 'C', address: 'Địa chỉ C', packageCount: 10, latitude: 10.9, longitude: 106.7 },
  ]
  const destinations = Array.from({ length: 30 }, () => stops).flat()
  expect(requirementDestinationsOf({
    id: '91', companyId: '1', destinationName: 'A', address: 'Địa chỉ A', deadline: '2026-12-15T10:00:00+07:00',
    priority: 'NORMAL', status: 'ASSIGNED', packageIds: [], createdAt: '2026-12-13T22:00:00+07:00', createdBy: '38',
    destinations,
  })).toEqual(stops)
})
