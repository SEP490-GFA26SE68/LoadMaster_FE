import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { CreditTransaction } from '@/lib/mock-db'
import { CreditLedgerTable } from './CreditLedgerTable'

const row = (id: string, type: CreditTransaction['type'], amount: number): CreditTransaction =>
  ({ id, companyId: 'LOG-001', type, amount, reference: `REF-${id}`, createdAt: '2026-09-14T02:00:00.000Z', refunded: false })

test('lần dùng credit là chữ thường kèm dấu trừ; credit vào mới là chip', () => {
  render(
    <I18nProvider>
      <CreditLedgerTable
        rows={[row('1', 'USAGE', -2), row('2', 'PURCHASE', 50)]}
        pagination={{ pageIndex: 0, pageSize: 25, onPageChange: () => undefined, onPageSizeChange: () => undefined }}
      />
    </I18nProvider>,
  )
  expect(screen.getByText('Dùng').className).not.toMatch(/\bbg-/)
  expect(screen.getByText('−2')).toBeInTheDocument()
  expect(screen.getByText('+50')).toBeInTheDocument()
})
