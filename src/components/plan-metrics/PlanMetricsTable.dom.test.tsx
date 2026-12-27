import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import type { PlanMetrics } from '@/domain/plan-metrics'
import { I18nProvider } from '@/lib/i18n'
import { PlanMetricsTable, type PlanMetricsColumn } from './PlanMetricsTable'

const METRICS: PlanMetrics = {
  usedLengthCm: 459, usedLengthRatio: 0.74, volumeFill: 0.61, weightFill: 0.4, packedCount: 4, totalCount: 4,
  stopOverlapCm: 12.5, weightHeightKgCm: 123456, minSupportRatio: 0.82, stops: [],
  restraint: { looseCount: 2, tipCount: 1, slideCount: 2, packages: [], brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true },
  reference: { centerOfGravityCm: { x: 230, y: 110, z: 60 }, frontAxleKg: 1500, rearAxleKg: 2000 },
}
const column = (label: string, patch: Partial<PlanMetrics> | null = {}): PlanMetricsColumn => ({
  id: label, label, name: null, metrics: patch === null ? null : { ...METRICS, ...patch }, missing: 'edited',
})
const show = (columns: readonly PlanMetricsColumn[]) => render(<I18nProvider><PlanMetricsTable columns={columns} /></I18nProvider>)
const visible = () => [...document.querySelectorAll<HTMLElement>('tbody:not([hidden]) > [data-metric]')].map((row) => row.dataset.metric)

test('metrics that differ are listed at once; the ones that are equal and the reference figures open on demand', async () => {
  const user = userEvent.setup()
  show([column('A'), column('B', { usedLengthCm: 500, usedLengthRatio: 0.8 }), column('C', { stopOverlapCm: 0 })])
  expect(visible()).toStrictEqual(['usedLength', 'stopOverlap'])

  const same = screen.getByRole('button', { name: '7 chỉ số giống nhau giữa các phương án' })
  expect(same).toHaveAttribute('aria-expanded', 'false')
  await user.click(same)
  expect(same).toHaveAttribute('aria-expanded', 'true')
  expect(visible()).toHaveLength(9)
  expect(within(document.querySelector<HTMLElement>('[data-metric="packed"]')!).getAllByText('4 / 4')).toHaveLength(3)

  const reference = screen.getByRole('button', { name: 'Tham khảo: trọng tâm, tải trục' })
  expect(document.querySelector('[data-reference]')).not.toBeVisible()
  await user.click(reference)
  expect(document.querySelector('[data-reference]')).toBeVisible()
})

test('the assumptions behind the tipping and sliding counts open from "Tính thế nào?"', async () => {
  show([column('A'), column('B', { usedLengthCm: 500 })])
  expect(document.querySelector('[data-restraint-note]')).not.toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Tính thế nào?' }))
  expect(document.querySelector('[data-restraint-note]')).toBeVisible()
})

test('plans that are equal on every metric are said to be equal; a single plan lists all its metrics', () => {
  const { unmount } = show([column('A'), column('B')])
  expect(visible()).toStrictEqual([])
  expect(screen.getByText('Các phương án bằng nhau ở mọi chỉ số.')).toBeInTheDocument()
  unmount()
  show([column('A')])
  expect(visible()).toHaveLength(9)
  expect(screen.queryByRole('button', { name: /giống nhau/ })).toBeNull()
})

test('a plan with cargo missing gets no "Tốt nhất" for being shorter, and the table says why', () => {
  const note = () => document.querySelector('[data-uneven]')
  const { unmount } = show([column('A'), column('B', { packedCount: 3, usedLengthCm: 300, usedLengthRatio: 0.5 })])
  expect(within(document.querySelector<HTMLElement>('[data-metric="usedLength"]')!).queryByText('Tốt nhất')).toBeNull()
  expect(within(document.querySelector<HTMLElement>('[data-metric="packed"]')!).getByText('Tốt nhất')).toBeInTheDocument()
  expect(note()).toHaveTextContent('Phương án xếp ít kiện hơn chỉ được chấm “Tốt nhất” ở lượng hàng')
  unmount()
  show([column('A'), column('B', { usedLengthCm: 300, usedLengthRatio: 0.5 })])
  expect(within(document.querySelector<HTMLElement>('[data-metric="usedLength"]')!).getByText('Tốt nhất')).toBeInTheDocument()
  expect(note()).toBeNull()
})

test('MOCK RESULT: once for the table when every column is a mock result, on the column itself when only some are, never otherwise', () => {
  const badges = () => screen.queryAllByText('MOCK RESULT')
  const heading = (name: RegExp) => screen.getByRole('columnheader', { name })
  const all = show([{ ...column('A'), mock: true }, { ...column('B', { usedLengthCm: 500 }), mock: true }])
  expect(badges()).toHaveLength(1)
  expect(badges()[0]!.closest('th')).toBeNull()
  all.unmount()

  const mixed = show([{ ...column('A'), mock: true }, column('B', { usedLengthCm: 500 })])
  expect(badges()).toHaveLength(1)
  expect(within(heading(/^Phương án A/)).getByText('MOCK RESULT')).toBeInTheDocument()
  expect(within(heading(/^Phương án B/)).queryByText('MOCK RESULT')).toBeNull()
  mixed.unmount()

  show([column('A'), column('B', { usedLengthCm: 500 })])
  expect(badges()).toHaveLength(0)
})
