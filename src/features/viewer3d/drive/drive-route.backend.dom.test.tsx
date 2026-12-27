import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useMemo } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlacement, LoadPlan } from '@/features/optimization/load-plan-dto'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { backendPlanScene } from '../backend-plan-scene'
import { DriveButton, DriveOverlay } from './DriveSlots'
import type { DriveRun } from './drive-types'
import { useDrive } from './useDrive'
import type { DriveRouteSource } from './useDriveRouteQuery'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * Quãng đường của "Chạy giả định" ở Planner máy chủ: đọc tuyến đang dùng của chuyến **chỉ sau khi người xem bấm nút** — mở Planner, rê chuột
 * hay đưa con trỏ tới nút (tải sẵn gói) không gọi máy chủ lần nào. Không có tuyến dùng được thì một câu lý do, không có số nào.
 */
const ACTIVE_ROUTE = 'GET /api/trips/7/route-plans/active'

const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải 1,5 tấn', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const placement = (index: number, stopId: string): LoadPlacement => ({
  id: String(10 + index), packageId: String(300 + index), code: `PK-30${index}`, weightKg: 20, x: index * 100, y: 0, z: 0,
  lengthCm: 100, widthCm: 50, heightCm: 40, rotationType: 0, step: index, pinned: false, stopId, stopSequence: null,
})

const PLAN: LoadPlan = {
  id: '41', tripId: '7', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF',
  runAlgorithm: 'EP_DBLF', computationMs: null, name: null, volumePercent: null, payloadPercent: 12.5, approved: false, approvedByName: null,
  centerOfGravityCm: null, frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false,
  placements: [placement(1, '92'), placement(2, '91')], unplaced: [],
}

const STOPS = [
  { id: '91', sequence: 1, name: 'Cửa hàng Thủ Đức', deadline: null },
  { id: '92', sequence: 2, name: 'Kho Biên Hoà', deadline: null },
]
const SOURCE: DriveRouteSource = { kind: 'server', tripId: '7', stops: STOPS }

const leg = (legSequence: number, endStopId: number, distanceMeters: number, durationSeconds: number) =>
  ({ id: legSequence, legSequence, endStopId, distanceMeters, durationSeconds, polyline: '' })

let run: DriveRun | null = null
afterEach(() => { run = null; vi.unstubAllGlobals() })

function Planner() {
  const model = useMemo(() => backendPlanScene({ tripCode: 'TRIP-0007', plan: PLAN, vehicle: VEHICLE, stops: STOPS }), [])
  const { mode, start } = useDrive({ model, placements: model.placements, still: false, onOpen: () => {} })
  useEffect(() => { run = mode.run }, [mode.run])
  return <>
    {start ? <DriveButton {...start} className="" labelClassName="" /> : null}
    <DriveOverlay drive={mode} source={SOURCE} estimated stale={false} />
  </>
}

function open(route: FakeReply) {
  const { calls } = stubBackend({ [ACTIVE_ROUTE]: route })
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><I18nProvider><Planner /></I18nProvider></QueryClientProvider>)
  return { calls, user: userEvent.setup(), start: screen.getByRole('button', { name: 'Chạy giả định' }) }
}

const panel = () => screen.findByRole('region', { name: 'Số của chặng đang chạy' }, { timeout: 8000 })

test('mở Planner và rê tới nút không đọc tuyến; bấm nút đọc đúng một lần, số là của máy chủ', async () => {
  const { calls, user, start } = open({ body: envelope({ legs: [leg(2, 92, 7600, 960), leg(1, 91, 12_400, 1500)] }) })
  await user.hover(start)
  act(() => start.focus())
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(calls).toEqual([])

  await user.click(start)
  await waitFor(async () => expect(await panel()).toHaveTextContent('12,4 km · thời gian chạy 25 phút'), { timeout: 8000 })
  act(() => {
    const second = run!.controls.timeline.spans.find(({ stopIndex, phase }) => stopIndex === 1 && phase === 'cruise')!
    run!.controls.ready()
    run!.controls.seek(second.from)
  })
  expect(await panel()).toHaveTextContent('7,6 km · thời gian chạy 16 phút')
  expect(calls.map(({ method, path }) => `${method} ${path}`)).toEqual([ACTIVE_ROUTE])
})

test.each([
  ['chuyến chưa tối ưu tuyến', { status: 404, body: { success: false, code: 'ROUTE_PLAN_NOT_FOUND' } }, 'Chuyến chưa tối ưu tuyến nên chưa có quãng đường.'],
  ['tuyến đi khác thứ tự điểm của phương án', { body: envelope({ legs: [leg(1, 92, 7600, 960), leg(2, 91, 12_400, 1500)] }) }, 'Tuyến hiện tại không khớp thứ tự điểm của phương án này.'],
  ['máy chủ lỗi', { status: 500, body: { success: false, message: 'boom' } }, 'Chưa đọc được tuyến.'],
] satisfies [string, FakeReply, string][])('%s: một câu lý do, không có số km nào', async (_name, route, reason) => {
  const { user, start } = open(route)
  await user.click(start)
  await waitFor(async () => expect(await panel()).toHaveTextContent(reason), { timeout: 8000 })
  expect(await panel()).not.toHaveTextContent(' km')
})
