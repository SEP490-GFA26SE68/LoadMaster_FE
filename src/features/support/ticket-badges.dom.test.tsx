import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { SupportTicket } from '@/lib/mock-db'
import { SupportImagePicker } from './SupportImagePicker'
import { TicketKindBadge } from './TicketBadges'
import { TicketThread } from './TicketThread'

const ticket: SupportTicket = {
  id: 'TKT-001',
  companyId: 'LOG-001',
  senderId: 'US-0001',
  senderName: 'Người gửi mẫu',
  kind: 'BILLING',
  title: 'Hoá đơn tháng 9',
  description: 'Chưa thấy hoá đơn.',
  status: 'IN_PROGRESS',
  replies: [],
  createdAt: '2026-09-14T02:00:00.000Z',
  updatedAt: '2026-09-14T02:00:00.000Z',
}

const thread = (viewerIsSupport: boolean) => render(
  <I18nProvider><TicketThread ticket={ticket} viewerIsSupport={viewerIsSupport} onReply={() => Promise.resolve()} pending={false} /></I18nProvider>,
)

test('loại yêu cầu chỉ là chữ: chip duy nhất của dòng là trạng thái', () => {
  render(<I18nProvider><TicketKindBadge kind="BILLING" /></I18nProvider>)
  expect(screen.getByText('Thanh toán').className).not.toMatch(/\bbg-/)
})

test('đội hỗ trợ đọc trạng thái ở ô chọn của khung nên cuộc trao đổi không lặp lại; người gửi vẫn thấy', () => {
  const support = thread(true)
  expect(screen.queryByText('Đang xử lý')).not.toBeInTheDocument()
  support.unmount()
  thread(false)
  expect(screen.getByText('Đang xử lý')).toBeInTheDocument()
})

test('giới hạn số ảnh nói một lần, ở số đếm', () => {
  render(<I18nProvider><SupportImagePicker images={[]} onChange={() => undefined} /></I18nProvider>)
  expect(screen.getByText('0/5 ảnh')).toBeInTheDocument()
  expect(screen.queryByText(/Chọn tối đa/)).not.toBeInTheDocument()
})
