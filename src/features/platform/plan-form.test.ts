import { expect, test } from 'vitest'

import { CREDITS_INVALID, CREDITS_POSITIVE, planFormSchemaFor, toPlanInput } from './plan-form'

const ultimate = { name: 'Ultimate', tier: 'ULTIMATE' as const, priceVnd: 7_900_000, unlimited: false, active: true }

test('nối backend: gói Ultimate cũng phải có credit tháng dương', () => {
  const schema = planFormSchemaFor({ creditsRequired: true })
  const missing = schema.safeParse({ ...ultimate, monthlyCredits: Number.NaN })
  expect(missing.success).toBe(false)
  expect(missing.error?.issues[0]?.message).toBe(CREDITS_POSITIVE)

  const ok = schema.parse({ ...ultimate, monthlyCredits: 30_000 })
  expect(toPlanInput(ok, { creditsRequired: true }).monthlyCredits).toBe(30_000)
})

test('nối backend: công tắc "không giới hạn" bật nhầm cũng không gửi gói không giới hạn', () => {
  const values = planFormSchemaFor({ creditsRequired: true }).parse({ ...ultimate, unlimited: true, monthlyCredits: 30_000 })
  expect(toPlanInput(values, { creditsRequired: true }).monthlyCredits).toBe(30_000)
})

test('kho mẫu: vẫn có công tắc không giới hạn', () => {
  const schema = planFormSchemaFor({ creditsRequired: false })
  expect(toPlanInput(schema.parse({ ...ultimate, unlimited: true, monthlyCredits: Number.NaN })).monthlyCredits).toBeNull()
  expect(schema.safeParse({ ...ultimate, monthlyCredits: Number.NaN }).error?.issues[0]?.message).toBe(CREDITS_INVALID)
})
