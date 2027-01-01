import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { ProfilePage } from './ProfilePage'

/** Thẻ "Công việc của bạn" ở kho mẫu: mỗi vai trò thấy việc của mình, dòng có màn thì bấm được, nguồn chưa có thì không có dòng. */
const SLOW = { timeout: 4000 }
const TITLE = 'Công việc của bạn'

function renderProfile(role: Role) {
  signedInAs(role)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/ho-so']}>
            <ProfilePage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const work = () => within(screen.getByRole('region', { name: TITLE }))

test('a company admin sees the plan, the credit left and the people of the company', async () => {
  renderProfile('companyAdmin')
  const plan = work().getByRole('link', { name: /^Gói cước/ })
  expect(plan).toHaveAttribute('href', '/goi-cuoc')
  expect(await within(plan).findByText('Pro', undefined, SLOW)).toBeInTheDocument()
  expect(work().getByRole('link', { name: /^Credit còn lại/ })).toHaveAttribute('href', '/goi-cuoc')
  expect(work().getByRole('link', { name: /^Người dùng của công ty/ })).toHaveAttribute('href', '/nguoi-dung')
  // Hạng gói nằm cả ở đầu thẻ Công ty
  expect(within(screen.getByRole('region', { name: 'Công ty' })).getByText('Pro')).toBeInTheDocument()
})

test('a dispatcher sees the trips waiting for them; the sample store has no payroll, so no payslip', async () => {
  renderProfile('dispatcher')
  const trips = work().getByRole('link', { name: /^Chuyến cần bạn xử lý/ })
  expect(trips).toHaveAttribute('href', '/chuyen')
  expect(await within(trips).findByText(/^\d+$/, undefined, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/^Phiếu lương/)).not.toBeInTheDocument()
})

test('a warehouse worker opens the warehouse screen', () => {
  renderProfile('warehouse')
  expect(work().getByRole('link', { name: /^Chuyến ở kho/ })).toHaveAttribute('href', '/kho')
})

test('a driver sees the trips on the road and the ones just delivered', () => {
  renderProfile('driver')
  expect(work().getByRole('link', { name: /^Chuyến đang giao/ })).toHaveAttribute('href', '/tai-xe')
  expect(work().getByRole('link', { name: /^Chuyến vừa giao/ })).toHaveAttribute('href', '/tai-xe')
})

test('the support desk sees the tickets and the contacts waiting for it', async () => {
  renderProfile('systemSupporter')
  const tickets = work().getByRole('link', { name: /^Yêu cầu hỗ trợ đang mở/ })
  expect(tickets).toHaveAttribute('href', '/ho-tro')
  expect(await within(tickets).findByText(/^\d+$/, undefined, SLOW)).toBeInTheDocument()
  expect(work().getByRole('link', { name: /^Liên hệ mới của khách/ })).toHaveAttribute('href', '/lien-he-khach')
})

test('a role with nothing to count has no card', () => {
  renderProfile('systemManager')
  expect(screen.queryByRole('region', { name: TITLE })).not.toBeInTheDocument()
})

test('the own support requests open in their dialog', async () => {
  renderProfile('companyManager')
  await userEvent.click(work().getByRole('button', { name: /^Yêu cầu hỗ trợ của bạn/ }))
  expect(await screen.findByRole('dialog', undefined, SLOW)).toBeInTheDocument()
})

test('work waiting for the viewer stands out from rows that only inform', async () => {
  renderProfile('systemSupporter')
  const tickets = work().getByRole('link', { name: /^Yêu cầu hỗ trợ đang mở/ })
  await within(tickets).findByText(/^\d+$/, undefined, SLOW)
  expect(tickets.closest('li')).toHaveAttribute('data-needs-you')
})

test('the work of the viewer comes before the forms', () => {
  renderProfile('dispatcher')
  const regions = screen.getAllByRole('region').map((region) => region.getAttribute('aria-labelledby'))
  const order = (name: string) => regions.indexOf(screen.getByRole('region', { name }).getAttribute('aria-labelledby'))
  expect(order(TITLE)).toBeLessThan(order('Thông tin cá nhân'))
})
