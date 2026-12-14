import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { encodePolyline } from '@/components/map/polyline'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PlanComparisonPage } from './PlanComparisonPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * So sánh tuyến `?tuyen=`: mỗi phương án A · B · C một bản đồ (kho + điểm theo orderedStops, đường từ polyline chặng).
 * jsdom không WebGL nên RouteMap vẽ sơ đồ SVG.
 */

const DEPOT = { lat: 10.93, lng: 106.87 }
const STOP_A = { lat: 10.95, lng: 106.82 }
const STOP_B = { lat: 10.9, lng: 106.76 }
const BEND_A = { lat: 10.94, lng: 106.85 }
const BEND_B = { lat: 10.91, lng: 106.8 }

const paged = (rows: readonly unknown[]) => ({
  success: true, data: rows, page: 0, size: 100, totalElements: rows.length, totalPages: 1, last: true,
})

const plan = (id: number, label: string, orderedStops: number[], extra: object = {}) => ({
  id, tripId: 42, planVersion: id, totalDistanceMeters: 26_200, totalDurationSeconds: 3540, isActive: false,
  runId: 'run-1', candidateLabel: label, objective: label === 'A' ? 'SHORTEST' : label === 'B' ? 'AVOID_CONGESTION' : 'DEADLINE_FIRST',
  approved: false, orderedStops, deadlineMissedCount: 3, createdAt: '2026-12-13T08:00:00', ...extra,
})

const stop = (id: number, sequence: number, lat: number, lng: number, extra: object = {}) => ({
  id, tripId: 42, deliveryRequirementId: id, stopSequence: sequence, stopName: `Điểm ${id}`,
  address: null, latitude: lat, longitude: lng, status: 'PENDING', plannedArrival: null, actualArrival: null, deadline: null,
  ...extra,
})

const legs = (from: { lat: number; lng: number }, via: { lat: number; lng: number }, mid: { lat: number; lng: number }, to: { lat: number; lng: number }) => ([
  { id: 1, legSequence: 1, startStopId: null, endStopId: 115, distanceMeters: 1000, durationSeconds: 120, polyline: encodePolyline([from, via, mid]) },
  { id: 2, legSequence: 2, startStopId: 115, endStopId: 116, distanceMeters: 1000, durationSeconds: 120, polyline: encodePolyline([mid, to]) },
])

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderCompare() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/42/so-sanh?tuyen=run-1']}>
          <Routes><Route path="/chuyen/:tripId/so-sanh" element={<PlanComparisonPage />} /></Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const cardOf = (id: number) => document.querySelector<HTMLElement>(`[data-plan-card="${id}"]`)!

test('mỗi phương án một bản đồ: A/B cùng thứ tự điểm khác polyline, C đổi thứ tự', async () => {
  stubBackend({
    'GET /api/trips/42/route-plans': { body: paged([
      plan(1, 'A', [115, 116]),
      plan(2, 'B', [115, 116]),
      plan(3, 'C', [116, 115]),
    ]) },
    'GET /api/trips/42/detail': { body: envelope({
      trip: {
        id: 42, tripCode: 'TRIP-42', tripName: 'Tuyến', originName: 'Kho Long Bình',
        originLatitude: DEPOT.lat, originLongitude: DEPOT.lng, status: 'DRAFT',
      },
      stops: [stop(115, 1, STOP_A.lat, STOP_A.lng), stop(116, 2, STOP_B.lat, STOP_B.lng)],
    }) },
    'GET /api/route-plans/1/legs': { body: paged(legs(DEPOT, BEND_A, STOP_A, STOP_B)) },
    'GET /api/route-plans/2/legs': { body: paged(legs(DEPOT, BEND_B, STOP_A, STOP_B)) },
    'GET /api/route-plans/3/legs': { body: paged(legs(DEPOT, STOP_B, STOP_B, STOP_A)) },
  })
  renderCompare()

  const mapA = await screen.findByRole('region', { name: 'Bản đồ phương án A' })
  const mapB = screen.getByRole('region', { name: 'Bản đồ phương án B' })
  const mapC = screen.getByRole('region', { name: 'Bản đồ phương án C' })
  expect(cardOf(1)).toContainElement(mapA)
  expect(cardOf(2)).toContainElement(mapB)
  expect(cardOf(3)).toContainElement(mapC)

  const names = (region: HTMLElement) => within(region).getAllByRole('listitem').map((item) => item.textContent)
  expect(names(mapA)).toEqual(['Kho xuất phát: Kho Long Bình', 'Điểm 1: Điểm 115', 'Điểm 2: Điểm 116'])
  expect(names(mapB)).toEqual(names(mapA))
  expect(names(mapC)).toEqual(['Kho xuất phát: Kho Long Bình', 'Điểm 1: Điểm 116', 'Điểm 2: Điểm 115'])

  const line = (region: HTMLElement) => region.querySelector('[data-route-line]')?.getAttribute('points')
  expect(line(mapA)?.split(' ').length).toBeGreaterThan(3)
  expect(line(mapB)).not.toBe(line(mapA))
})

test('điểm trễ hạn: hiện tên điểm, giờ đến/hạn và số phút cần gia hạn', async () => {
  stubBackend({
    'GET /api/trips/42/route-plans': { body: paged([
      plan(1, 'A', [122, 123, 121], {
        deadlineMissedCount: 1,
        deadlineMissedStops: [122],
        lateStops: [{
          stopId: 122,
          plannedArrival: '2026-12-13T15:47:00',
          deadline: '2026-12-13T15:30:00',
          extensionMinutes: 17,
        }],
      }),
    ]) },
    'GET /api/trips/42/detail': { body: envelope({
      trip: {
        id: 42, tripCode: 'TRIP-42', tripName: 'Tuyến', originName: 'Kho Long Bình',
        originLatitude: DEPOT.lat, originLongitude: DEPOT.lng, status: 'DRAFT',
      },
      stops: [
        stop(122, 1, STOP_A.lat, STOP_A.lng, { stopName: 'AEON Tân Phú', deadline: '2026-12-13T15:30:00' }),
        stop(123, 2, STOP_B.lat, STOP_B.lng),
        stop(121, 3, STOP_A.lat, STOP_A.lng),
      ],
    }) },
    'GET /api/route-plans/1/legs': { body: paged(legs(DEPOT, BEND_A, STOP_A, STOP_B)) },
  })
  renderCompare()
  const card = await screen.findByText('Phương án A')
  expect(card.closest('[data-plan-card]')).toHaveTextContent('AEON Tân Phú')
  expect(card.closest('[data-plan-card]')).toHaveTextContent('Cần gia hạn thêm khoảng 17 phút')
  expect(screen.getByLabelText('Điểm trễ hạn dự kiến')).toBeInTheDocument()
})

test('đọc chặng lỗi: vẫn vẽ bản đồ nối thẳng kho → điểm theo thứ tự phương án', async () => {
  stubBackend({
    'GET /api/trips/42/route-plans': { body: paged([plan(1, 'A', [115, 116])]) },
    'GET /api/trips/42/detail': { body: envelope({
      trip: { id: 42, tripCode: 'TRIP-42', originName: 'Kho Long Bình', originLatitude: DEPOT.lat, originLongitude: DEPOT.lng, status: 'DRAFT' },
      stops: [stop(115, 1, STOP_A.lat, STOP_A.lng), stop(116, 2, STOP_B.lat, STOP_B.lng)],
    }) },
    'GET /api/route-plans/1/legs': { status: 500, body: { success: false, message: 'boom' } },
  })
  renderCompare()
  const map = await screen.findByRole('region', { name: 'Bản đồ phương án A' })
  expect(map.querySelector('[data-route-line]')?.getAttribute('points')?.split(' ')).toHaveLength(3)
})
