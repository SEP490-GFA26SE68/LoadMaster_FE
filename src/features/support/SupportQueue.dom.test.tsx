import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { SupportPage } from './SupportPage'

/**
 * `/ho-tro`: nhìn ra yêu cầu nào đang chờ người hỗ trợ — dấu ở đầu dòng và hàng chờ ở cột phải khi chưa mở yêu cầu nào. Seed: TKT-001 Mở,
 * chưa ai trả lời; TKT-002 Đã đóng.
 */
const SLOW = { timeout: 5000 }

function renderSupport() {
  signedInAs('systemSupporter')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/ho-tro']}>
            <SupportPage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('every row says whose turn it is, and only the unanswered ticket waits for the viewer', async () => {
  renderSupport()
  const table = await screen.findByRole('table', {}, SLOW)
  const row = (text: string) => within(table).getAllByRole('row').find((item) => item.textContent?.includes(text))!
  expect(within(row('TKT-001')).getByRole('img', { name: 'Chờ bạn trả lời' })).toBeInTheDocument()
  expect(within(row('TKT-002')).getByRole('img', { name: 'Đã xong' })).toBeInTheDocument()
})

test('with no ticket open the side column is the waiting queue, and answering empties it', async () => {
  const user = userEvent.setup()
  renderSupport()
  const queue = await screen.findByRole('region', { name: 'yêu cầu đang chờ bạn trả lời' }, SLOW)
  expect(within(queue).getByText('1')).toBeInTheDocument()
  expect(within(queue).getByText('Chọn một yêu cầu để đọc trao đổi và đổi trạng thái.')).toBeInTheDocument()

  await user.click(within(queue).getByRole('button', { name: /^Nguyễn Thanh Tùng/ }))
  const thread = await screen.findByRole('region', { name: 'Planner tải chậm với phương án nhiều kiện' }, SLOW)
  expect(screen.queryByRole('region', { name: 'yêu cầu đang chờ bạn trả lời' })).not.toBeInTheDocument()

  await user.type(within(thread).getByRole('textbox', { name: 'Trả lời' }), 'Đội kỹ thuật đang kiểm tra.')
  await user.click(within(thread).getByRole('button', { name: 'Gửi trả lời' }))
  const table = screen.getByRole('table')
  expect(await within(table).findByRole('img', { name: 'Đã trả lời, chờ khách' }, SLOW)).toBeInTheDocument()

  // Bấm lại dòng đang mở là đóng cuộc trao đổi: hàng chờ hiện lại, lúc này không còn ai chờ
  await user.click(within(table).getByText('Planner tải chậm với phương án nhiều kiện'))
  expect(await screen.findByRole('region', { name: 'Không còn yêu cầu nào chờ bạn' }, SLOW)).toBeInTheDocument()
})
