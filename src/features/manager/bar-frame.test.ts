import type { BarRectangleItem } from 'recharts'
import { describe, expect, it } from 'vitest'
import { barFrame } from './bar-frame'

const bar = (x: number, y: number, width: number, height: number) => ({ x, y, width, height }) as BarRectangleItem

describe('barFrame', () => {
  it('grows a new column from the baseline', () => {
    const [half] = barFrame([{ status: 'added', next: bar(10, 40, 24, 60) }], 0.5, 'horizontal')
    expect(half).toMatchObject({ x: 10, width: 24, height: 30, y: 70 })
  })

  it('keeps a column on its new axis position while its height runs from the old value', () => {
    const [half] = barFrame([{ status: 'matched', prev: bar(300, 120, 10, 100), next: bar(10, 40, 24, 60) }], 0.5, 'horizontal')
    expect(half).toMatchObject({ x: 10, width: 24, height: 80, y: 20 })
  })

  it('runs only the length of a horizontal bar', () => {
    const [half] = barFrame([{ status: 'matched', prev: bar(100, 200, 40, 24), next: bar(100, 8, 80, 20) }], 0.5, 'vertical')
    expect(half).toMatchObject({ x: 100, y: 8, width: 60, height: 20 })
  })

  it('keeps a column with the same value still when the chart itself changed height', () => {
    const prev = { ...bar(0, 100, 24, 100), background: { height: 200 } } as BarRectangleItem
    const next = { ...bar(0, 50, 24, 50), background: { height: 100 } } as BarRectangleItem
    expect(barFrame([{ status: 'matched', prev, next }], 0.2, 'horizontal')[0]).toMatchObject({ height: 50, y: 50 })
  })

  it('drops a bar that is gone and lands exactly on the new ones', () => {
    const next = bar(1, 2, 3, 4)
    expect(barFrame([{ status: 'removed', prev: bar(0, 0, 9, 9) }, { status: 'added', next }], 1, 'vertical')).toEqual([next])
    expect(barFrame(null, 0.3, 'vertical')).toEqual([])
  })

  it('treats a day without a value before as empty', () => {
    const [half] = barFrame([{ status: 'matched', prev: bar(0, 0, 24, Number.NaN), next: bar(0, 40, 24, 60) }], 0.5, 'horizontal')
    expect(half).toMatchObject({ height: 30, y: 70 })
  })
})
