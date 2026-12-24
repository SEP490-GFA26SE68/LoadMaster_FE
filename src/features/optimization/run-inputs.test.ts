import { expect, test } from 'vitest'
import { seedVehicles } from '@/lib/mock-db/seed-vehicles'
import { runCreditCost, runInputsOf, vehicleSizeOf } from './run-inputs'

const TRIP = { id: 7, tripCode: 'TRIP-0007', status: 'PLANNED', vehicleName: ' Hino 500 ', licensePlate: '51C-123.45', packageCount: 150 } as unknown as Parameters<typeof runInputsOf>[0]
const VEHICLE = { ...seedVehicles()[0]!, innerLengthCm: 720, innerWidthCm: 235, innerHeightCm: 240 }

test('đầu vào của lần chạy lấy từ chuyến; xe và credit chỉ có khi nơi gọi biết', () => {
  expect(runInputsOf(TRIP, 4)).toEqual({ packageCount: 150, stopCount: 4, vehicleName: 'Hino 500 · 51C-123.45', vehicleSize: null, creditCost: null })
  expect(runInputsOf(TRIP, 4, { creditCost: 2, vehicle: VEHICLE })).toMatchObject({ creditCost: 2, vehicleSize: { length: 7.2, width: 2.35, height: 2.4 } })
  expect(runInputsOf({ ...TRIP, packageCount: undefined, vehicleName: null, licensePlate: null } as unknown as typeof TRIP, 0)).toMatchObject({ packageCount: null, vehicleName: null })
})

test('xe chưa khai đủ lòng thùng thì không có cỡ, không vẽ thùng xe theo số 0', () => {
  expect(vehicleSizeOf(null)).toBeNull()
  expect(vehicleSizeOf({ ...VEHICLE, innerHeightCm: 0 })).toBeNull()
  expect(vehicleSizeOf({ ...VEHICLE, innerLengthCm: Number.NaN })).toBeNull()
})

test('credit của lần chạy: gói không giới hạn hoặc chưa đọc được thì không có số', () => {
  const credit = { planName: 'Gói Pro', algorithmTier: 'EP_DBLF_GA', cost: 2, balance: 10, unlimited: false, block: null } as const
  expect(runCreditCost(credit)).toBe(2)
  expect(runCreditCost({ ...credit, cost: 0, unlimited: true })).toBeNull()
  expect(runCreditCost(undefined)).toBeNull()
})
