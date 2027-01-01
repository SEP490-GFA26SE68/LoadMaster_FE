import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/Tooltip'
import type { LoadPlacement } from '@/features/optimization/load-plan-dto'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { BackendResultSession } from './BackendPlannerSession'
import type { BackendPlanSource } from './viewer-backend-api'

/** Planner của máy chủ mở như Planner kho mẫu: trọn phương án, đứng yên; bấm Phát thì lượt xếp chạy từ bước 1. */
const stage = vi.hoisted(() => ({ drawFirstFrame: undefined as (() => void) | undefined, source: undefined as unknown }))

vi.mock('./useBackendPlanQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useBackendPlanQuery')>()),
  useBackendPlanQuery: () => ({ isPending: false, isError: false, data: stage.source }),
}))
vi.mock('./scene/SceneCanvas', () => ({
  SceneCanvas: ({ step, children }: { step: number; children?: ReactNode }) => <><output aria-label="scene" data-step={step} />{children}</>,
}))
vi.mock('./landing/frame-watch', () => ({
  FirstFrame: ({ onFrame }: { onFrame: () => void }) => { stage.drawFirstFrame = onFrame; return null },
}))
// Đọc camera của khung 3D mỗi khung hình: không có Canvas thật thì không chạy được
vi.mock('./operations/HudKeepOut', () => ({ HudKeepOut: () => null }))
vi.mock('./software-renderer', () => ({ usesSoftwareRenderer: () => false, usesIntegratedGpu: () => false, canCreateWebGL: () => true }))
/** Nhịp phát rút còn 50 ms để test khỏi chờ. */
vi.mock('./operations/handling-schedule', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./operations/handling-schedule')>()),
  playbackDelayMs: () => 50,
}))

const PACKAGES = 12

const placement = (step: number): LoadPlacement => ({
  id: String(step), packageId: String(300 + step), code: `PK-${300 + step}`, weightKg: 20, x: (step - 1) * 30, y: 0, z: 0,
  lengthCm: 30, widthCm: 50, heightCm: 40, rotationType: 0, step, pinned: false, stopId: '91', stopSequence: 1,
})

const SOURCE: BackendPlanSource = {
  tripId: '7', tripName: 'Thủ Đức sáng', status: 'PLANNED', planVehicle: null, vehicleBodyStyle: undefined,
  vehicle: {
    id: '7', name: 'Xe tải 1,5 tấn', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
    doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  },
  stops: [{ id: '91', sequence: 1, name: 'Cửa hàng Thủ Đức', deadline: null }],
  plan: {
    id: '41', tripId: '7', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF',
    runAlgorithm: 'EP_DBLF', computationMs: null, name: null, volumePercent: null, payloadPercent: 12.5, approved: false, approvedByName: null,
    centerOfGravityCm: null, frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false,
    placements: Array.from({ length: PACKAGES }, (_, index) => placement(index + 1)), unplaced: [],
  },
}

let media: MatchMediaControl | undefined
afterEach(() => { media?.restore(); media = undefined; stage.drawFirstFrame = undefined })

const noStops = (status: BackendPlanSource['status']): BackendPlanSource => ({
  ...SOURCE, status, stops: [],
  plan: { ...SOURCE.plan!, placements: SOURCE.plan!.placements.map((item) => ({ ...item, stopId: null, stopSequence: null })) },
})

function renderPlanner() {
  signedInAs('dispatcher')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><AuthProvider><TooltipProvider>
        <MemoryRouter initialEntries={['/chuyen/TRIP-0007/phuong-an']}>
          <Routes><Route path="/chuyen/:tripId/phuong-an" element={<BackendResultSession />} /></Routes>
        </MemoryRouter>
      </TooltipProvider></AuthProvider></I18nProvider>
    </QueryClientProvider>,
  )
}

test('phương án của chuyến đã huỷ: nói chuyến đã huỷ và dẫn về Chi tiết chuyến, không khuyên tối ưu lại', async () => {
  stage.source = noStops('CANCELLED')
  renderPlanner()
  expect(await screen.findByText('Chuyến đã huỷ nên không xem được phương án ở dạng 3D')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về Chi tiết chuyến' })).toHaveAttribute('href', '/chuyen/TRIP-0007')
  expect(screen.queryByText(/Tối ưu lại/)).toBeNull()
})

test('chuyến còn lập kế hoạch mà kiện không khớp điểm giao: vẫn dẫn sang Thiết lập tối ưu', async () => {
  stage.source = noStops('PLANNED')
  renderPlanner()
  expect(await screen.findByText('Phương án không khớp điểm giao của chuyến')).toBeInTheDocument()
  expect(screen.getByRole('link')).toHaveAttribute('href', '/chuyen/TRIP-0007/toi-uu')
})

test('Planner của máy chủ mở ở trọn phương án và đứng yên; bấm Phát mới chạy từ bước 1', async () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': false })
  stage.source = SOURCE
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, { timeout: 8000 })
  const step = () => Number(scene.getAttribute('data-step'))
  expect(step()).toBe(PACKAGES)
  act(() => stage.drawFirstFrame?.())
  // Dài gấp nhiều lần nhịp phát: phiên mà tự phát thì đã sang bước khác
  await act(() => new Promise<void>((resolve) => { setTimeout(resolve, 400) }))
  expect(step()).toBe(PACKAGES)

  fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
  expect(step()).toBe(1)
}, 20_000)
