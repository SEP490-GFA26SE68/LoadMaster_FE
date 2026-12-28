import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { BalanceCard } from './BalanceCard'
import type { TopUpTerms } from './billing-api'

const TERMS: TopUpTerms = { tier: 'PRO', priceVnd: 1000, minCredits: 1, maxBalance: null, allowed: true, runCost: 2, rerunCost: null, lowThreshold: 2500 }

function renderCard(balance: number, options: { unlimited?: boolean; monthlyCredits?: number | null; terms?: TopUpTerms } = {}) {
  render(
    <I18nProvider>
      <BalanceCard
        credit={{ balance, unlimited: options.unlimited ?? false }}
        monthlyCredits={options.monthlyCredits === undefined ? 10_000 : options.monthlyCredits}
        terms={options.terms ?? TERMS}
      />
    </I18nProvider>,
  )
  return within(screen.getByRole('group', { name: 'Số dư' }))
}

test('còn nhiều credit: thanh theo phần còn lại của kỳ, không cảnh báo', () => {
  const card = renderCard(3200)
  expect(card.getByText('3.200')).toBeInTheDocument()
  expect(card.getByText('/ 10.000 credit của kỳ')).toBeInTheDocument()
  expect(card.getByRole('progressbar', { name: 'Credit còn lại của kỳ' })).toHaveAttribute('aria-valuenow', '32')
  expect(card.queryByText('Sắp hết credit')).toBeNull()
})

test('xuống tới ngưỡng thì nói Sắp hết credit bằng chữ và thanh hổ phách', () => {
  const card = renderCard(2500)
  expect(card.getByText('Sắp hết credit')).toBeInTheDocument()
  expect(card.getByRole('progressbar').firstElementChild).toHaveClass('bg-warning')
})

test('nạp thêm quá mức của kỳ: thanh đầy, số vẫn là số dư thật', () => {
  const card = renderCard(12_500)
  expect(card.getByText('12.500')).toBeInTheDocument()
  expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
})

test('gói không giới hạn, hoặc không còn kỳ nào: không có thanh và không cảnh báo', () => {
  const unlimited = renderCard(5, { unlimited: true, monthlyCredits: null, terms: { ...TERMS, lowThreshold: null } })
  expect(unlimited.getByText('Không giới hạn')).toBeInTheDocument()
  expect(unlimited.queryByRole('progressbar')).toBeNull()
  expect(unlimited.queryByText('Sắp hết credit')).toBeNull()
})

test('gói đã hết hạn chỉ còn số dư, không có mức của kỳ', () => {
  const card = renderCard(5, { monthlyCredits: null })
  expect(card.getByText('5')).toBeInTheDocument()
  expect(card.queryByRole('progressbar')).toBeNull()
})
