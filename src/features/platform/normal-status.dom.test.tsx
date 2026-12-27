import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test } from 'vitest'
import { UserStatusBadge } from '@/features/admin/user-look'
import { I18nProvider } from '@/lib/i18n'
import { CompanyAdminStatusBadge } from './CompanyAdminDialogs'
import { ServerCompanyStatusBadge, ServerPlanStatusBadge } from './server-companies-table'
import { ContractStatusBadge } from './subscription-history-table'

/** Trạng thái bình thường là chữ thường; chip để dành cho dòng khác thường — cả cột chip xanh lá thì không dòng nào nổi lên. */
test.each<[string, ReactNode, string]>([
  ['người dùng', <UserStatusBadge key="b" status="active" />, 'Đang hoạt động'],
  ['quản trị công ty', <CompanyAdminStatusBadge key="b" status="ACTIVE" />, 'Đang hoạt động'],
  ['công ty', <ServerCompanyStatusBadge key="b" status="ACTIVE" />, 'Đang hoạt động'],
  ['gói của công ty', <ServerPlanStatusBadge key="b" status="ACTIVE" />, 'Đang hiệu lực'],
  ['lịch sử gói', <ContractStatusBadge key="b" status="ACTIVE" />, 'Đang hiệu lực'],
])('trạng thái bình thường của %s là chữ, không chip', (_, badge, text) => {
  render(<I18nProvider>{badge}</I18nProvider>)
  const label = screen.getByText(text)
  expect(label.className).not.toMatch(/\bbg-/)
  expect(label).toHaveClass('text-text-2')
})

test.each<[string, ReactNode, string]>([
  ['người dùng đã khoá', <UserStatusBadge key="b" status="suspended" />, 'Đã khoá'],
  ['công ty tạm ngưng', <ServerCompanyStatusBadge key="b" status="SUSPENDED" />, 'Tạm ngưng'],
  ['gói hết hạn', <ServerPlanStatusBadge key="b" status="EXPIRED" />, 'Đã hết hạn'],
])('trạng thái khác thường vẫn là chip: %s', (_, badge, text) => {
  render(<I18nProvider>{badge}</I18nProvider>)
  expect(screen.getByText(text).className).toMatch(/\bbg-/)
})
