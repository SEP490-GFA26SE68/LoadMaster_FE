import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { CreditTransaction } from '@/lib/mock-db'
import { CreditLedgerTable } from './CreditLedgerTable'

const row = (id: string, type: CreditTransaction['type'], amount: number): CreditTransaction =>
  ({ id, companyId: 'LOG-001', type, amount, reference: `REF-${id}`, createdAt: '2026-09-14T02:00:00.000Z', refunded: false })

const renderRows = (rows: CreditTransaction[]) =>
  render(
    <I18nProvider>
      <CreditLedgerTable rows={rows} pagination={{ pageIndex: 0, pageSize: 25, onPageChange: () => undefined, onPageSizeChange: () => undefined }} />
    </I18nProvider>,
  )

test('tham chiếu nội bộ chỉ nằm ở title của dòng; mã chuyến là chữ, không phải liên kết', () => {
  renderRows([{ ...row('1', 'USAGE', -2), reference: 'JOB-101', usageStatus: 'DEDUCTED', tripId: 'TRIP-001' }])
  expect(screen.queryByText(/JOB-101/)).toBeNull()
  expect(screen.queryByRole('columnheader', { name: 'Tham chiếu' })).toBeNull()
  expect(screen.getAllByRole('row')[1]).toHaveAttribute('title', 'Tham chiếu: JOB-101')
  expect(screen.getByText('Đã trừ · TRIP-001')).toBeInTheDocument()
  expect(screen.queryByRole('link')).toBeNull()
})

test('không dòng nào có ghi chú thì không vẽ cột Ghi chú trống', () => {
  renderRows([row('1', 'PURCHASE', 50)])
  expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toStrictEqual(['Thời gian', 'Loại', 'Số credit'])
})

test('lần dùng credit là chữ thường kèm dấu trừ; credit vào mới là chip', () => {
  renderRows([row('1', 'USAGE', -2), row('2', 'PURCHASE', 50)])
  expect(screen.getByText('Dùng').className).not.toMatch(/\bbg-/)
  expect(screen.getByText('−2')).toBeInTheDocument()
  expect(screen.getByText('+50')).toBeInTheDocument()
})
