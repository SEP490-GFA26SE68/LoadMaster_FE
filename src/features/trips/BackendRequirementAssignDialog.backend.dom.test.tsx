import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { stubBackend } from '@/test/fake-backend'
import { BackendRequirementAssignDialog } from './BackendRequirementAssignDialog'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

const list = (data: unknown[]) => ({
  success: true, data, page: 0, size: 100, totalPages: 1, totalElements: data.length, last: true,
})

function requirement(id: number, tripId: number | null, extra: Record<string, unknown> = {}) {
  return {
    id, companyId: 1, customerId: 12, customerName: `Khách ${id}`, destination: `Địa chỉ ${id}`,
    destinationLat: null, destinationLng: null, deadline: '2099-12-31T17:00:00', priority: 'NORMAL',
    status: tripId ? 'ASSIGNED' : 'PENDING', expectedPackageCount: 3, receivedPackageCount: 3, packageIds: [1, 2, 3],
    tripId, tripCode: tripId ? 'TRIP-42' : null, createdBy: 8, createdAt: '2026-11-11T08:00:00', note: null,
    ...extra,
  }
}

beforeEach(() => { connectApiAuth(() => Promise.resolve('fixture-token')) })
afterEach(() => { vi.unstubAllGlobals() })

test('lists unassigned first, then assigned, then not eligible; assigned has no unassign', async () => {
  stubBackend({
    'GET /api/delivery-requirements': { body: list([
      requirement(11, 42),
      requirement(14, null, { receivedPackageCount: 1, packageIds: [1] }),
      requirement(13, null),
    ]) },
  })
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <BackendRequirementAssignDialog open onOpenChange={() => {}} tripId="42" />
      </QueryClientProvider>
    </I18nProvider>,
  )
  const dialog = within(await screen.findByRole('dialog', { name: 'Gán yêu cầu giao vào chuyến' }))
  expect(await dialog.findByRole('heading', { name: 'Chưa được gán' })).toBeInTheDocument()
  expect(dialog.getAllByRole('heading').map((node) => node.textContent)).toEqual([
    'Gán yêu cầu giao vào chuyến', 'Chưa được gán', 'Đã được gán', 'Chưa đủ điều kiện',
  ])
  expect(dialog.getByText('#13 — Khách 13').compareDocumentPosition(dialog.getByText('#11 — Khách 11')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(dialog.getByText('#11 — Khách 11').compareDocumentPosition(dialog.getByText('#14 — Khách 14')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(dialog.getByRole('button', { name: /#13 — Khách 13/ })).toBeEnabled()
  expect(dialog.queryByRole('button', { name: /#11 — Khách 11/ })).not.toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: /#14 — Khách 14/ })).not.toBeInTheDocument()
  expect(dialog.getByText('Đã được gán', { selector: 'span' })).toBeInTheDocument()
  expect(dialog.getByText('Chưa tiếp nhận đủ kiện')).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Bỏ gán yêu cầu #11' })).not.toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Bỏ gán tất cả' })).not.toBeInTheDocument()
})
