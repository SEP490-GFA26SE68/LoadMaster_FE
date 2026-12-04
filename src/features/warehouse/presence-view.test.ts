import { expect, test } from 'vitest'
import { confirmBlocked, loadingTripOf, verifiesLoadingTrip, type ConfirmGate } from './presence-view'
import type { PresenceVehicle } from './vehicle-presence-api'

const vehicle: PresenceVehicle = {
  id: 6, name: 'V6', license_plate: 'TEST-6', status: 'AVAILABLE', presence_status: 'UNKNOWN',
  current_warehouse_id: null, observed_at: null, actor_name: null,
}
const open: ConfirmGate = { warehouse: '101', assigned: true, busy: false, listUnsettled: false }

test('an available vehicle of unknown presence can be confirmed while nothing else is in flight', () => {
  expect(confirmBlocked(vehicle, open)).toBe(false)
})

test('a held confirmation, an unsettled list or a lost assignment blocks every row', () => {
  expect(confirmBlocked(vehicle, { ...open, busy: true })).toBe(true)
  expect(confirmBlocked(vehicle, { ...open, listUnsettled: true })).toBe(true)
  expect(confirmBlocked(vehicle, { ...open, assigned: false })).toBe(true)
})

test('operational status decides on its own: maintenance and running vehicles are blocked, except an unverified loading trip', () => {
  expect(confirmBlocked({ ...vehicle, status: 'MAINTENANCE' }, open)).toBe(true)
  expect(confirmBlocked({ ...vehicle, status: 'IN_TRIP' }, open)).toBe(true)
  const loading = { ...vehicle, status: 'IN_TRIP', loading_trip_id: 90 }
  expect(confirmBlocked(loading, open)).toBe(false)
  expect(verifiesLoadingTrip(loading)).toBe(true)
  expect(loadingTripOf(loading)).toBe(90)
  // Đã xác định hiện diện: không còn là lần xác minh cho chuyến đang xếp
  expect(confirmBlocked({ ...loading, presence_status: 'IN_TRANSIT' }, open)).toBe(true)
  expect(loadingTripOf({ ...loading, presence_status: 'AT_WAREHOUSE' })).toBeUndefined()
})

test('a vehicle at another warehouse or with an active transfer cannot be checked in here', () => {
  expect(confirmBlocked({ ...vehicle, presence_status: 'AT_WAREHOUSE', current_warehouse_id: 102 }, open)).toBe(true)
  expect(confirmBlocked({ ...vehicle, presence_status: 'AT_WAREHOUSE', current_warehouse_id: 101 }, open)).toBe(false)
  expect(confirmBlocked({ ...vehicle, active_transfer_status: 'REQUESTED' }, open)).toBe(true)
})
