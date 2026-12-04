import { expect, test } from 'vitest'
import type { PlanTier } from '@/lib/mock-db/billing-model'
import { adviceVoice } from './plan-names'

test('the suggested plan is worded by its own tier, and an unknown tier speaks like Basic', () => {
  expect(adviceVoice({ tier: 'BASIC' })).toBe('BASIC')
  expect(adviceVoice({ tier: 'PRO' })).toBe('PRO')
  expect(adviceVoice({ tier: 'ULTIMATE' })).toBe('ULTIMATE')
  expect(adviceVoice({ tier: 'ENTERPRISE' as PlanTier })).toBe('BASIC')
})
