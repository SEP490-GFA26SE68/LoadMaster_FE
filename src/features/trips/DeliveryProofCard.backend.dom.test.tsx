import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeCall, type FakeRoutes } from '@/test/fake-backend'
import { canHaveDeliveryProof } from './delivery-proof-api'
import { DeliveryProofCard } from './DeliveryProofCard'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/** Thẻ "Bằng chứng giao hàng" của Chi tiết chuyến máy chủ: đọc `/api/trips/{id}/proofs`, ảnh chỉ tải khi mở hộp xem. */
const PROOFS = 'GET /api/trips/1/proofs'
const FILE = 'GET /api/trips/1/proofs/files'
const image = { text: 'anh' }
const proofs = [
  {
    stopId: 32, stopSequence: 2, stopName: 'Siêu thị Thủ Đức', recipientName: null, capturedByName: null, capturedAt: '2026-12-01T03:40:00Z',
    files: [{ id: 9, kind: 'SIGNATURE', contentType: 'image/png', sizeBytes: 900 }],
  },
  {
    stopId: 31, stopSequence: 1, stopName: 'Kho Biên Hoà', recipientName: 'Trần Thị Hoa', capturedByName: 'Nguyễn Văn Tài', capturedAt: '2026-12-01T02:15:00Z',
    files: [
      { id: 5, kind: 'PHOTO', contentType: 'image/jpeg', sizeBytes: 1200 },
      { id: 6, kind: 'PHOTO', contentType: 'image/jpeg', sizeBytes: 1300 },
      { id: 7, kind: 'SIGNATURE', contentType: 'image/png', sizeBytes: 800 },
      { id: 8, kind: 'VIDEO', contentType: 'video/mp4', sizeBytes: 800 },
    ],
  },
]

let calls: FakeCall[]

function serve(routes: FakeRoutes = {}) {
  calls = stubBackend({
    [PROOFS]: () => ({ body: envelope(proofs) }),
    [`${FILE}/5`]: () => image,
    [`${FILE}/6`]: () => image,
    [`${FILE}/7`]: () => image,
    ...routes,
  }).calls
}

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
  serve()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderCard() {
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DeliveryProofCard tripId="1" />
      </QueryClientProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

const fileCalls = () => calls.filter(({ path }) => path.includes('/files/'))

test('từng điểm đã có bằng chứng theo thứ tự giao: người nhận, ai ghi lúc nào, số ảnh và chữ ký; chưa tải ảnh nào', async () => {
  renderCard()
  const card = within(await screen.findByRole('region', { name: 'Bằng chứng giao hàng' }))
  expect(card.getByText('2 điểm')).toBeInTheDocument()
  const [first, second] = card.getAllByRole('listitem')
  expect(first).toHaveTextContent('Điểm 1 · Kho Biên Hoà')
  expect(first).toHaveTextContent('Người nhận: Trần Thị Hoa')
  expect(first).toHaveTextContent('Nguyễn Văn Tài ghi lúc 09:15 01/12')
  expect(first).toHaveTextContent('2 ảnh và Chữ ký')
  expect(second).toHaveTextContent('Không ghi tên người nhận')
  expect(second).toHaveTextContent('Tài xế ghi lúc 10:40 01/12')
  expect(fileCalls()).toHaveLength(0)
})

test('bấm "Xem" mới tải ảnh của điểm đó; loại file lạ bị bỏ', async () => {
  const user = renderCard()
  await user.click(await screen.findByRole('button', { name: 'Xem bằng chứng điểm 1' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Bằng chứng giao hàng — điểm 1' }))
  expect(await dialog.findByRole('img', { name: 'Ảnh 1 ở điểm 1' })).toHaveAttribute('src', expect.stringMatching(/^data:.*;base64,YW5o$/))
  expect(await dialog.findByRole('img', { name: 'Ảnh 2 ở điểm 1' })).toBeInTheDocument()
  expect(await dialog.findByRole('img', { name: 'Chữ ký người nhận ở điểm 1' })).toBeInTheDocument()
  expect(fileCalls()).toHaveLength(3)

  await user.click(dialog.getByRole('button', { name: 'Đóng' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('một ảnh tải lỗi không che các ảnh khác, và tải lại được', async () => {
  let failing = true
  serve({ [`${FILE}/6`]: () => (failing ? { status: 500, body: envelope(null) } : image) })
  const user = renderCard()
  await user.click(await screen.findByRole('button', { name: 'Xem bằng chứng điểm 1' }))
  expect(await screen.findByText('Chưa tải được ảnh này.')).toBeInTheDocument()
  expect(await screen.findByRole('img', { name: 'Ảnh 1 ở điểm 1' })).toBeInTheDocument()
  failing = false
  await user.click(screen.getByRole('button', { name: 'Tải lại' }))
  expect(await screen.findByRole('img', { name: 'Ảnh 2 ở điểm 1' })).toBeInTheDocument()
})

test('chưa điểm nào có bằng chứng, hay máy chủ cũ chưa có phần này, thì không có thẻ', async () => {
  serve({ [PROOFS]: () => ({ status: 404, body: { success: false, code: 'NOT_FOUND', message: '', data: null } }) })
  renderCard()
  await waitFor(() => expect(calls).toHaveLength(1))
  await waitFor(() => expect(screen.queryByRole('region')).toBeNull())
  expect(screen.queryByRole('alert')).toBeNull()
})

test('đọc lỗi thì nói ra và tải lại được', async () => {
  let failing = true
  serve({ [PROOFS]: () => (failing ? { status: 500, body: { success: false, message: '', data: null } } : { body: envelope(proofs) }) })
  const user = renderCard()
  expect(await screen.findByText('Chưa đọc được bằng chứng giao hàng.')).toBeInTheDocument()
  failing = false
  await user.click(screen.getByRole('button', { name: 'Tải lại' }))
  expect(await screen.findByText('2 điểm')).toBeInTheDocument()
})

test('chỉ chuyến xe đã rời kho mới có bằng chứng', () => {
  expect((['DRAFT', 'PLANNED', 'LOADING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'] as const).filter(canHaveDeliveryProof)).toEqual(['IN_TRANSIT', 'DELIVERED', 'CANCELLED'])
})
