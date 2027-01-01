import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { BalanceCard } from './BalanceCard'
import type { TopUpTerms } from './billing-api'

const TERMS: TopUpTerms = { tier: 'PRO', priceVnd: 1000, minCredits: 1, maxBalance: null, allowed: true, runCost: 2, rerunCost: null, lowThreshold: 2500 }

function renderCard(balance: number, options: { unlimited?: boolean; monthlyCredits?: number | null; terms?: TopUpTerms | null } = {}) {
  const { container } = render(
    <I18nProvider>
      <BalanceCard
        credit={{ balance, unlimited: options.unlimited ?? false }}
        monthlyCredits={options.monthlyCredits === undefined ? 10_000 : options.monthlyCredits}
        terms={options.terms === null ? undefined : (options.terms ?? TERMS)}
      />
    </I18nProvider>,
  )
  return { card: within(screen.getByRole('group', { name: 'Số dư' })), boxes: () => container.querySelectorAll('.plan-box').length }
}

test('còn nhiều credit: thùng xe theo phần còn lại của kỳ, kèm số lần chạy còn đủ credit, không cảnh báo', () => {
  const { card, boxes } = renderCard(3201)
  expect(card.getByText('3.201')).toBeInTheDocument()
  expect(card.getByText('/ 10.000 credit của kỳ')).toBeInTheDocument()
  expect(card.getByText('≈ còn 1.600 lần chạy tối ưu')).toBeInTheDocument()
  expect(boxes()).toBe(18)
  expect(card.queryByText('Sắp hết credit')).toBeNull()
})

test('xuống tới ngưỡng thì nói Sắp hết credit; không đủ một lần chạy thì nói thẳng', () => {
  const { card } = renderCard(1)
  expect(card.getByText('Sắp hết credit')).toBeInTheDocument()
  expect(card.getByText('Không đủ credit cho một lần chạy tối ưu')).toBeInTheDocument()
})

test('nạp thêm quá mức của kỳ: số vẫn là số dư thật, nói rõ phần dư', () => {
  const { card, boxes } = renderCard(12_500)
  expect(card.getByText('12.500')).toBeInTheDocument()
  expect(card.getByText('Nhiều hơn mức của kỳ 2.500 credit')).toBeInTheDocument()
  expect(boxes()).toBe(55)
})

test('gói không giới hạn: thùng đầy, không có số lần chạy và không cảnh báo', () => {
  const { card, boxes } = renderCard(5, { unlimited: true, monthlyCredits: null, terms: { ...TERMS, lowThreshold: null } })
  expect(card.getByText('Không giới hạn')).toBeInTheDocument()
  expect(boxes()).toBe(54)
  expect(card.queryByText(/lần chạy tối ưu$/)).toBeNull()
  expect(card.queryByText('Sắp hết credit')).toBeNull()
})

test('gói đã hết hạn chỉ còn số dư, không có mức của kỳ nên không vẽ thùng', () => {
  const { card, boxes } = renderCard(5, { monthlyCredits: null })
  expect(card.getByText('5')).toBeInTheDocument()
  expect(boxes()).toBe(0)
})

test('chưa đọc được bảng giá: không ghi số lần chạy hay giá nào', () => {
  const { card } = renderCard(3200, { terms: null })
  expect(card.getByText('3.200')).toBeInTheDocument()
  expect(card.queryByText(/lần chạy tối ưu/)).toBeNull()
})
