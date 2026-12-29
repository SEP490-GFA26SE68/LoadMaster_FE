import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { renderWarehouse } from './warehouse-test-utils'

/** Thẻ chuyến ở danh sách kho bản máy chủ: tên tuyến và thanh tiến độ chỉ có khi máy chủ trả. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['warehouse']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'warehouse',
}))
beforeEach(() => connectApiAuth(() => Promise.resolve('fixture-token')))
afterEach(() => vi.unstubAllGlobals())

const TASK = { tripId: 8, tripCode: 'TRIP-20261106-B2', vehicleInfo: 'Isuzu 51C-284.19', totalPackages: 40, loadPlanId: 3, departureTime: '2026-11-06 09:00:00', status: 'LOADING', executionId: 4, executionStatus: 'IN_PROGRESS' }

async function openCard(extra: Record<string, unknown>) {
  stubBackend({ 'GET /api/warehouse/tasks': { body: envelope([{ ...TASK, ...extra }]) } })
  renderWarehouse('/kho')
  const heading = await screen.findByRole('heading', { level: 3, name: TASK.tripCode }, { timeout: 4000 })
  return within(heading.closest('li') as HTMLElement)
}

test('đang soạn: tên tuyến và "Đã soạn n / tổng"', async () => {
  const card = await openCard({ tripName: 'Tuyến Thủ Đức – Dĩ An', stagedPackages: 10, loadedPackages: 0 })
  expect(card.getByText('Tuyến Thủ Đức – Dĩ An')).toBeInTheDocument()
  expect(card.getByText('Đã soạn 10 / 40')).toBeInTheDocument()
  expect(card.getByRole('progressbar', { name: 'Tiến độ xếp chuyến TRIP-20261106-B2' })).toHaveAttribute('aria-valuenow', '25')
})

test('soạn đủ: "Đã xếp n / tổng", kể cả khi chưa xếp kiện nào', async () => {
  const card = await openCard({ tripName: 'Tuyến Thủ Đức – Dĩ An', stagedPackages: 40, loadedPackages: 0 })
  expect(card.getByText('Đã xếp 0 / 40')).toBeInTheDocument()
  expect(card.queryByText(/Đã soạn/)).not.toBeInTheDocument()
})

test.each([
  ['máy chủ cũ không trả', {}],
  ['máy chủ trả null', { tripName: null, stagedPackages: null, loadedPackages: null }],
  ['chưa có tổng số kiện', { totalPackages: null, stagedPackages: 3, loadedPackages: 0 }],
  ['đã xếp xong', { executionStatus: 'COMPLETED', stagedPackages: 40, loadedPackages: 40 }],
])('%s: không thanh tiến độ, không số 0', async (_name, extra) => {
  const card = await openCard(extra)
  expect(card.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(card.queryByText(/Đã (soạn|xếp) \d/)).not.toBeInTheDocument()
})
