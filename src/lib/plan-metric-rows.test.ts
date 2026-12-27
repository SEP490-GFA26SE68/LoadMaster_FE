import { describe, expect, test } from 'vitest'
import type { PlanMetrics } from '@/domain/plan-metrics'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { bestPlanMetrics, comparePlanMetrics, planMetricText, planMetricValue } from './plan-metric-rows'

const t = createTranslator('vi')
const format = createFormatter('vi-VN')

const METRICS: PlanMetrics = {
  usedLengthCm: 459, usedLengthRatio: 0.74, volumeFill: 0.61, weightFill: 0.4, packedCount: 3, totalCount: 4,
  stopOverlapCm: 12.5, weightHeightKgCm: 123456, minSupportRatio: 0.82, stops: [],
  restraint: { looseCount: 2, tipCount: 1, slideCount: 2, packages: [], brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true },
  reference: { centerOfGravityCm: { x: 230, y: 110, z: 60 }, frontAxleKg: 1500, rearAxleKg: null },
}
const with_ = (patch: Partial<PlanMetrics>): PlanMetrics => ({ ...METRICS, ...patch })

describe('plan metric rows', () => {
  test('each metric is written with its unit in the current language', () => {
    const text = (key: Parameters<typeof planMetricText>[1]) => planMetricText(METRICS, key, t, format)
    expect(text('usedLength')).toBe('459 cm · 74,0%')
    expect(text('volumeFill')).toBe('61,0%')
    expect(text('packed')).toBe('3 / 4')
    expect(text('stopOverlap')).toBe('12,5 cm')
    expect(text('weightHeight')).toBe('123.456 kg·cm')
    expect(text('tip')).toBe('1')
    expect(text('slide')).toBe('2')
    expect(text('centerOfGravity')).toBe('230 · 110 · 60 cm')
    expect(text('frontAxle')).toBe('1.500 kg')
  })

  test('a figure the source did not send has no text, never a zero', () => {
    const missing = with_({ weightFill: null, restraint: null, reference: { centerOfGravityCm: null, frontAxleKg: null, rearAxleKg: null } })
    for (const key of ['weightFill', 'tip', 'slide', 'frontAxle', 'rearAxle', 'centerOfGravity'] as const) {
      expect(planMetricText(missing, key, t, format)).toBeNull()
    }
    expect(planMetricValue(missing, 'tip')).toBeNull()
  })

  test('the best plan of a metric: lowest or highest by its meaning, ties of the best are all marked', () => {
    const best = bestPlanMetrics([
      { id: 'A', metrics: with_({ usedLengthCm: 400, stopOverlapCm: 50, weightHeightKgCm: 200 }) },
      { id: 'B', metrics: with_({ usedLengthCm: 450, stopOverlapCm: 0, weightHeightKgCm: 150 }) },
      { id: 'C', metrics: with_({ usedLengthCm: 450, stopOverlapCm: 0, weightHeightKgCm: 100, minSupportRatio: 0.9 }) },
    ])
    expect([...(best.usedLength ?? [])]).toEqual(['A'])
    expect([...(best.stopOverlap ?? [])]).toEqual(['B', 'C'])
    expect([...(best.weightHeight ?? [])]).toEqual(['C'])
    expect([...(best.minSupport ?? [])]).toEqual(['C'])
  })

  test('nothing is best when the plans tie, one plan has no figure, or there is a single plan', () => {
    const tie = bestPlanMetrics([{ id: 'A', metrics: METRICS }, { id: 'B', metrics: METRICS }])
    expect(tie).toEqual({})
    const gap = bestPlanMetrics([{ id: 'A', metrics: with_({ weightFill: 0.9 }) }, { id: 'B', metrics: with_({ weightFill: null, volumeFill: 0.7 }) }])
    expect(gap.weightFill).toBeUndefined()
    expect([...(gap.volumeFill ?? [])]).toEqual(['B'])
    expect(bestPlanMetrics([{ id: 'A', metrics: METRICS }, { id: 'B', metrics: null }])).toEqual({})
    expect(bestPlanMetrics([{ id: 'A', metrics: METRICS }])).toEqual({})
  })
})

describe('comparePlanMetrics', () => {
  test('metrics whose text differs come first, metrics that read the same are grouped apart and never have a winner', () => {
    const rows = comparePlanMetrics([
      { id: 'A', metrics: with_({ usedLengthCm: 400 }) },
      { id: 'B', metrics: with_({ usedLengthCm: 450, volumeFill: 0.61001 }) },
    ], t, format)
    expect(rows.different).toStrictEqual(['usedLength'])
    expect(rows.same).toContain('volumeFill')
    expect(Object.keys(rows.best)).toStrictEqual(['usedLength'])
    expect(rows.leads('A')).toStrictEqual(['usedLength'])
    expect(rows.leads('B')).toStrictEqual([])
  })

  test('a figure missing on one plan is a difference; a plan without any metrics is not compared; one plan alone has nothing in common', () => {
    const gap = comparePlanMetrics([{ id: 'A', metrics: METRICS }, { id: 'B', metrics: with_({ weightFill: null }) }], t, format)
    expect(gap.different).toStrictEqual(['weightFill'])
    const edited = comparePlanMetrics([{ id: 'A', metrics: METRICS }, { id: 'B', metrics: METRICS }, { id: 'C', metrics: null }], t, format)
    expect(edited.different).toStrictEqual([])
    const single = comparePlanMetrics([{ id: 'A', metrics: METRICS }], t, format)
    expect(single.same).toStrictEqual([])
    expect(single.different).toContain('usedLength')
  })
})
