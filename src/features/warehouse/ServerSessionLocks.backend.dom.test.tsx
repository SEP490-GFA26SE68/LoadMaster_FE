import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PREVIEW } from './warehouse-preview-test-fixture'
import { renderWarehouse } from './warehouse-test-utils'

/** Ghim các khoá của bước xếp bản máy chủ: nút nào mờ khi nào, gửi gì, đọc lại phiên sau mỗi lần ghi. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['warehouse']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'warehouse',
}))
beforeEach(() => connectApiAuth(() => Promise.resolve('fixture-token')))
afterEach(() => vi.unstubAllGlobals())

const ACTIVE = { ...PREVIEW, executionId: 60, status: 'IN_PROGRESS', stagingRequired: true, stagingComplete: true }
const withStatus = (statuses: readonly string[]) => ACTIVE.placements!.map((p, i) => ({ ...p, status: statuses[i] ?? 'PENDING' }))

test('còn xác nhận tay chờ duyệt: Hoàn tất xếp hàng mờ kèm lý do, không gửi complete', async () => {
  const { calls } = stubBackend({
    'GET /api/warehouse/tasks/7': { body: envelope({ ...ACTIVE, pendingManualCount: 1, placements: withStatus(['CONFIRMED', 'CONFIRMED']) }) },
  })
  renderWarehouse('/kho?chuyen=7')
  const complete = await screen.findByRole('button', { name: 'Hoàn tất xếp hàng' })
  expect(complete).toBeDisabled()
  expect(complete).toHaveAccessibleDescription(/Còn 1 xác nhận tay chờ điều phối viên duyệt/)
  expect(calls.every((c) => c.method === 'GET')).toBe(true)
})

test('xác nhận tay bị từ chối: kiện quay lại bước hiện tại kèm lý do, đối chiếu lại được', async () => {
  const placements = withStatus([]).map((p, i) => i === 0 ? { ...p, manualStatus: 'REJECTED', manualStep: 'LOADING', manualRejectReason: 'Ảnh không rõ' } : p)
  stubBackend({ 'GET /api/warehouse/tasks/7': { body: envelope({ ...ACTIVE, placements }) } })
  renderWarehouse('/kho?chuyen=7')
  const card = within(await screen.findByRole('region', { name: 'Kiện cần xếp — bước 1 / 2' }))
  expect(card.getByText(/từ chối xác nhận tay của kiện này: Ảnh không rõ/)).toBeInTheDocument()
  expect(card.getByRole('button', { name: 'Đối chiếu kiện' })).toBeEnabled()
})

test('kiện hỏng: hỏi lại, gửi một lần kèm chuyến, rồi đọc lại phiên và sang kiện kế tiếp', async () => {
  const user = userEvent.setup()
  let data = ACTIVE
  const { calls } = stubBackend({
    'GET /api/warehouse/tasks/7': () => ({ body: envelope(data) }),
    'POST /api/warehouse/placements/71/damaged': () => {
      data = { ...data, placements: withStatus(['DAMAGED']) }
      return { body: envelope({ outcome: 'LEFT_BEHIND' }) }
    },
  })
  renderWarehouse('/kho?chuyen=7')
  await user.click(await screen.findByRole('button', { name: 'Kiện hỏng' }))
  expect(calls.every((c) => c.method === 'GET')).toBe(true)
  await user.click(await screen.findByRole('button', { name: 'Ghi kiện hỏng' }))
  await screen.findByRole('region', { name: 'Kiện cần xếp — bước 2 / 2' })
  const post = calls.findIndex((c) => c.method === 'POST')
  expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  expect(calls.slice(post + 1).some((c) => c.method === 'GET' && c.path === '/api/warehouse/tasks/7')).toBe(true)
})

test('màn 3D: Làm mới bị khoá trong lúc ghi, mở lại sau khi đọc lại phiên', async () => {
  const user = userEvent.setup()
  let release = () => {}
  const gate = new Promise<void>((resolve) => { release = resolve })
  let data = ACTIVE
  const { calls } = stubBackend({
    'GET /api/warehouse/tasks/7/plan': () => ({ body: envelope(data) }),
    'GET /api/warehouse/tasks/7': () => ({ body: envelope(data) }),
    'POST /api/warehouse/placements/71/confirm': () => {
      data = { ...data, placements: withStatus(['CONFIRMED']) }
      return { body: envelope(null) }
    },
  })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    if ((args[1]?.method ?? 'GET') === 'POST') await gate
    return respond(...args)
  })
  renderWarehouse('/kho?chuyen=7&xem=3d')
  await user.click(await screen.findByRole('button', { name: 'Nhập mã kiện — bước 1' }))
  await user.type(screen.getByRole('textbox', { name: 'Mã kiện' }), 'PK-1')
  await user.click(screen.getByRole('button', { name: 'Xác nhận đã đặt kiện' }))
  const refresh = () => screen.getByRole('button', { name: 'Làm mới phương án', hidden: true })
  expect(refresh()).toBeDisabled()
  release()
  await screen.findByRole('button', { name: 'Nhập mã kiện — bước 2' })
  await waitFor(() => expect(refresh()).toBeEnabled())
  expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
})
