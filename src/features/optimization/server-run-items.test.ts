import { expect, test } from 'vitest'
import { createTranslator } from '@/lib/i18n'
import type { OptimizationJob } from './load-plans-backend-api'
import { sameSteps, serverRunItems } from './server-run-items'

const t = createTranslator('vi')
const building = (placed: number, stage: 'BUILDING' | 'IMPROVING' = 'BUILDING') => ({
  jobId: 'job-9', status: 'RUNNING', finished: false, runAlgorithm: 'GA', elapsedMs: 1000 * placed,
  progress: { stage, algorithm: 'GA', layoutsTried: placed, totalPackages: 150, bestPlacedCount: placed, bestVolumePercent: 70 },
}) as unknown as OptimizationJob

test('hai lần đọc cùng bước, khác số: danh sách bước như nhau nên không phải vẽ lại', () => {
  expect(sameSteps(serverRunItems(building(120), false, t), serverRunItems(building(131), false, t))).toBe(true)
})

test('sang bước khác, thêm bước hay đổi ngôn ngữ: phải vẽ lại', () => {
  const now = serverRunItems(building(120), false, t)
  expect(sameSteps(now, serverRunItems(building(120, 'IMPROVING'), true, t))).toBe(false)
  expect(sameSteps(now, now.slice(1))).toBe(false)
  expect(sameSteps(now, serverRunItems(building(120), false, createTranslator('en')))).toBe(false)
  expect(sameSteps(now, now.map((step) => ({ ...step, note: undefined })))).toBe(false)
})
