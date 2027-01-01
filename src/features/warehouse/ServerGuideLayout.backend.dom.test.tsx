import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PREVIEW } from './warehouse-preview-test-fixture'
import { renderWarehouse } from './warehouse-test-utils'
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['warehouse']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'warehouse',
}))

/** Seam: màn xem phương án 3D của kho (`?xem=3d`) — bố cục danh sách, lọc, hướng dẫn đặt kiện và màn lỗi. */
beforeEach(() => connectApiAuth(() => Promise.resolve('fixture-token')))
afterEach(() => vi.unstubAllGlobals())

const many = (count: number, confirmed = 0) => ({
  ...PREVIEW, executionId: 60, status: 'IN_PROGRESS', totalPackages: count,
  placements: Array.from({ length: count }, (_, i) => ({
    ...PREVIEW.placements![0]!, placementId: 100 + i, packageId: 500 + i, packageCode: `PK-${i + 1}`, trackingBarcode: `BC-${i + 1}`,
    qrToken: `QR-${i + 1}`, sequence: i + 1, status: i < confirmed ? 'CONFIRMED' : 'PENDING',
  })),
})
const open = (body: unknown) => {
  const stub = stubBackend({ 'GET /api/warehouse/tasks/7/plan': { body: envelope(body) } })
  renderWarehouse('/kho?chuyen=7&xem=3d')
  return stub
}

test('a long plan is paged and opens on the page of the next package', async () => {
  open(many(37, 21))
  const list = within(await screen.findByRole('region', { name: 'Thứ tự xếp' }))
  expect(list.getAllByRole('button', { name: /^#\d+ · PK-/ }).length).toBeLessThanOrEqual(10)
  expect(list.getByRole('button', { name: '#22 · PK-22 Chưa xếp' })).toBeInTheDocument()
})

test('the "not loaded yet" filter leaves only packages without a result, and clears', async () => {
  const user = userEvent.setup()
  const { calls } = open(many(4, 2))
  const list = within(await screen.findByRole('region', { name: 'Thứ tự xếp' }))
  const filter = list.getByRole('button', { name: 'Chưa xếp' })
  expect(filter).toHaveAttribute('aria-pressed', 'false')
  await user.click(filter)
  expect(filter).toHaveAttribute('aria-pressed', 'true')
  expect(list.queryByRole('button', { name: /^#1 / })).not.toBeInTheDocument()
  expect(list.getAllByRole('button', { name: /^#\d+ · PK-/ })).toHaveLength(2)
  await user.click(filter)
  expect(list.getAllByRole('button', { name: /^#\d+ · PK-/ })).toHaveLength(4)
  expect(calls.every((call) => call.method === 'GET')).toBe(true)
})

test('the guide leads with the three placing distances; axes and the rest sit in the closed technical part', async () => {
  const user = userEvent.setup()
  open(PREVIEW)
  await user.click(await screen.findByRole('button', { name: '#2 · PK-2 Chưa xếp' }))
  const guide = screen.getByRole('region', { name: 'Hướng dẫn vị trí và hướng đặt' })
  const details = guide.querySelector('details')!
  expect(details.open).toBe(false)
  for (const [label, value] of [['Cách vách trước', '200 cm'], ['Cách vách trái', '40 cm'], ['Cao so với sàn', '0 cm']] as const) {
    const term = within(guide).getByText(label)
    expect(details.contains(term)).toBe(false)
    expect(term.nextElementSibling).toHaveTextContent(value)
  }
  const figure = within(guide).getByRole('img', { name: /Nằm nghiêng · mặt trên gốc quay theo chiều dọc thùng/ })
  expect(details.contains(figure)).toBe(false)
  expect(guide).not.toHaveTextContent('HLW')
  expect(details).toHaveTextContent('320 cm')
  expect(details).toHaveTextContent('X từ vách trước tới cửa sau')
})

test('missing geometry never shows made-up distances', async () => {
  const user = userEvent.setup()
  open({ ...PREVIEW, innerLength: null })
  await user.click(await screen.findByRole('button', { name: '#1 · PK-1 Chưa xếp' }))
  const guide = within(screen.getByRole('region', { name: 'Hướng dẫn vị trí và hướng đặt' }))
  expect(guide.getByText(/Thiếu tọa độ hoặc kích thước hợp lệ/)).toBeInTheDocument()
  expect(guide.queryByText('Cách vách trước')).not.toBeInTheDocument()
})

test('a load error shows the mascot screen, stays an alert and keeps the refresh button usable', async () => {
  stubBackend({ 'GET /api/warehouse/tasks/7/plan': { status: 409, body: { success: false, code: 'PLAN_STALE' } } })
  const { container } = renderWarehouse('/kho?chuyen=7&xem=3d')
  expect(await screen.findByRole('alert')).toHaveTextContent(/lỗi thời/)
  expect(container.querySelector('[role="alert"] img')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Làm mới phương án' })).toBeEnabled()
})
