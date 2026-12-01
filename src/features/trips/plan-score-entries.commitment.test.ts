import { describe, expect, test } from 'vitest'
import { planScoreOf } from '@/features/optimization/plan-score-dto'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { planScoreEntries } from './plan-score-entries'

/**
 * Review 2 commitment (BM04 WF-04, F-12 "soft violations"): the soft-constraint terms S1…S8 of the plan score J, as the server
 * sends them (`planScore` of `LoadPlanDetailResponse`, BigDecimal as strings) and as the "How is it computed?" list of a server plan
 * card shows them (`BackendPlanScore` → `planScoreEntries`).
 */
const vi = createTranslator('vi')
const en = createTranslator('en')
const format = createFormatter('vi-VN')

const DTO = {
  profile: 'default',
  j: '11.25',
  uVol: '0.125', wVol: '0.5',
  uN: '1', wN: '0.5',
  components: [
    { code: 'S4', value: '0.25', weight: '0.06', contribution: '-1.5', computed: true },
    { code: 'S1', value: '1', weight: '0.5', contribution: '-50', computed: true },
    { code: 'S3', computed: false },
    { code: 'S9', value: '1', weight: '1', contribution: '-100', computed: true },
    { code: 'S1', value: '0', weight: '0', contribution: '0', computed: true },
  ],
}

describe('F-12 soft-constraint violations (commitment)', () => {
  test('TC-F12-W07 – each soft violation is listed with its value, weight and the points it subtracts, in S-code order', () => {
    const score = planScoreOf(DTO)
    expect(score?.j).toBe(11.25)
    const rows = planScoreEntries(score!, vi, format).map(({ label, text }) => [label, text])
    expect(rows.slice(3)).toEqual([
      ['S1 · Dỡ-xếp lại', 'Giá trị 100,0% × trọng số 0,50 → trừ 50,0 điểm.'],
      ['S3 · Mất cân bằng hai trục', 'Không tính: xe chưa khai đủ dữ liệu trục.'],
      ['S4 · Trọng tâm cao', 'Giá trị 25,0% × trọng số 0,06 → trừ 1,5 điểm.'],
    ])
  })

  test('TC-F12-W07 – an unknown term code (S9) and a duplicate S1 from the server are dropped, not shown', () => {
    const score = planScoreOf(DTO)!
    expect(score.components.map((item) => item.code)).toEqual(['S1', 'S3', 'S4'])
    // The first S1 is kept
    expect(score.components[0]).toEqual({ code: 'S1', computed: true, value: 1, weight: 0.5, contribution: -50 })
  })

  test('TC-F12-W07 – all eight soft terms have their own name in Vietnamese and English', () => {
    const codes = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'] as const
    for (const t of [vi, en]) {
      const names = codes.map((code) => t(`serverPlans.score.components.${code}`))
      for (const name of names) expect(name).not.toMatch(/^serverPlans\./)
      expect(new Set(names).size).toBe(8)
    }
    expect(en('serverPlans.score.components.S1')).toBe('Rehandling')
  })
})
