import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PREVIEW } from './warehouse-preview-test-fixture'
import { renderWarehouse } from './warehouse-test-utils'

/**
 * Nút ghi của kho bản máy chủ: hai cú bấm trong cùng một nhịp (màn chưa kịp vẽ lại nút mờ) chỉ gửi một lần; máy chủ lỗi thì khoá nhả,
 * bấm lại gửi được lần nữa.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['warehouse']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'warehouse',
}))
beforeEach(() => connectApiAuth(() => Promise.resolve('fixture-token')))
afterEach(() => vi.unstubAllGlobals())

const LOADING = { ...PREVIEW, executionId: 60, status: 'IN_PROGRESS', stagingRequired: true, stagingComplete: true }
const STAGING = { ...LOADING, stagingComplete: false }
const DONE = { ...LOADING, placements: PREVIEW.placements!.map((item) => ({ ...item, status: 'CONFIRMED' })) }
const TASK = { tripId: 7, tripCode: 'TRIP-PREVIEW', vehicleInfo: 'Fixture truck', totalPackages: 2, loadPlanId: 50, departureTime: '2026-11-06 14:30:00', status: 'PLANNED', executionId: null, executionStatus: null }

const press = async (user: UserEvent, name: string) => user.click(await screen.findByRole('button', { name }))
const dialog = async () => within(await screen.findByRole('dialog'))

async function openCode(user: UserEvent) {
  await press(user, 'Đối chiếu kiện')
  await user.type((await dialog()).getByLabelText('Mã kiện'), 'PK-1')
}

async function openManual(user: UserEvent) {
  await press(user, 'Đối chiếu kiện')
  const box = await dialog()
  await user.click(box.getByRole('tab', { name: 'Xác nhận tay' }))
  const target = box.queryByRole('radio', { name: /PK-1/ })
  if (target) await user.click(target)
  await user.click(box.getByRole('radio', { name: 'QR không đọc được' }))
}

type Case = readonly [name: string, session: unknown, path: string, button: string, open: (user: UserEvent) => Promise<void>]

const CASES: readonly Case[] = [
  ['bắt đầu soạn hàng', null, '/api/warehouse/tasks/7/start', 'Bắt đầu soạn hàng', async () => undefined],
  ['đối chiếu kiện lúc soạn', STAGING, '/api/warehouse/tasks/7/staging/packages/1/confirm', 'Đối chiếu mã', openCode],
  ['xác nhận tay lúc soạn', STAGING, '/api/warehouse/tasks/7/staging/packages/1/manual', 'Gửi xác nhận tay', openManual],
  ['báo thiếu', STAGING, '/api/warehouse/tasks/7/staging/packages/1/shortage', 'Báo thiếu', (user) => press(user, 'Báo thiếu PK-1')],
  ['đối chiếu kiện lúc xếp', LOADING, '/api/warehouse/placements/71/confirm', 'Đối chiếu mã', openCode],
  ['xác nhận tay lúc xếp', LOADING, '/api/warehouse/placements/71/manual', 'Gửi xác nhận tay', openManual],
  ['kiện hỏng', LOADING, '/api/warehouse/placements/71/damaged', 'Ghi kiện hỏng', (user) => press(user, 'Kiện hỏng')],
  ['sai lệch vị trí', LOADING, '/api/warehouse/placements/71/deviation', 'Ghi sai lệch', async (user) => {
    await press(user, 'Ghi sai lệch vị trí')
    await user.type((await dialog()).getByLabelText(/Lý do/), 'Kiện phình')
  }],
  ['hoàn tất xếp hàng', DONE, '/api/warehouse/tasks/7/complete', 'Hoàn tất xếp hàng', async () => undefined],
]

test.each(CASES)('hai cú bấm cùng một nhịp chỉ gửi một, lỗi rồi bấm lại được: %s', async (_name, session, path, button, open) => {
  const user = userEvent.setup()
  const { calls } = stubBackend({
    'GET /api/warehouse/tasks': { body: envelope(session === null ? [TASK] : [{ ...TASK, status: 'LOADING', executionId: 60, executionStatus: 'IN_PROGRESS' }]) },
    'GET /api/warehouse/tasks/7': { body: envelope(session) },
    [`POST ${path}`]: { status: 500, body: { success: false, message: 'x' } },
  })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    if ((args[1]?.method ?? 'GET') === 'POST') await new Promise((resolve) => { setTimeout(resolve, 40) })
    return respond(...args)
  })
  const posts = () => calls.filter((call) => call.method === 'POST').map((call) => call.path)
  renderWarehouse(session === null ? '/kho' : '/kho?chuyen=7')
  await open(user)
  const submit = await screen.findByRole('button', { name: button })
  act(() => { submit.click(); submit.click() })
  await waitFor(() => expect(posts().length).toBeGreaterThan(0))
  await new Promise((resolve) => { setTimeout(resolve, 150) })
  expect(posts()).toStrictEqual([path])

  // Lỗi nhả khoá: bấm lại gửi được. Hộp gõ mã xoá ô sau khi gửi thì gõ lại
  const field = screen.queryByLabelText('Mã kiện')
  if (field instanceof HTMLInputElement && field.value === '') await user.type(field, 'PK-1')
  await waitFor(() => expect(submit).toBeEnabled())
  await user.click(submit)
  await waitFor(() => expect(posts()).toStrictEqual([path, path]))
}, 15_000)
