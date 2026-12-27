import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'

import { nextMonthPeriod } from './payroll-api'
import { PayrollPage } from './PayrollPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['payroll']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'payroll',
}))

afterEach(() => vi.unstubAllGlobals())

const date = new Date()
const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

function renderPayroll(rates: unknown[]) {
  const stub = stubBackend({
    'GET /api/company/payroll/settings': { body: envelope(rates) },
    [`GET /api/company/payroll/periods/${period}`]: { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } },
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><MemoryRouter><PayrollPage /></MemoryRouter></I18nProvider>
    </QueryClientProvider>,
  )
  return stub
}

const rate = (effectiveFrom: string) => ({
  id: 4, effectiveFrom, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85,
})

test('the payroll tabs sit on the page header, next to the title', async () => {
  renderPayroll([rate(`${period}-01`)])
  const header = screen.getByRole('heading', { level: 1, name: 'Bảng lương' }).closest('header')
  if (!header) throw new Error('Không thấy header của màn')
  const tabs = within(header).getByRole('tablist', { name: 'Bảng lương' })
  expect(within(tabs).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Tài xế', 'Điều phối', 'Kho', 'Lương vùng'])
  expect(tabs).toHaveAttribute('data-tone', 'sky')
})

test.each([
  ['no pay rate at all', []],
  ['only a rate that starts next month', [rate(`${nextMonthPeriod()}-01`)]],
])('calculating is blocked with the reason in place when there is %s', async (_case, rates) => {
  renderPayroll(rates)
  await screen.findByText('Tháng này chưa chốt lương')
  const button = screen.getByRole('button', { name: 'Tính bảng lương' })
  expect(button).toBeDisabled()
  expect(button).toHaveAccessibleDescription('Tháng này chưa có mức lương áp dụng. Lưu mức lương trước rồi mới tính được.')
})

test('calculating is open once a pay rate applies to the month', async () => {
  renderPayroll([rate(`${period}-01`)])
  await screen.findByText('Tháng này chưa chốt lương')
  expect(screen.getByRole('button', { name: 'Tính bảng lương' })).toBeEnabled()
})
