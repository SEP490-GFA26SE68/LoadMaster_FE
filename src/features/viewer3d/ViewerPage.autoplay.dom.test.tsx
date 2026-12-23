import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { ViewerPage } from './ViewerPage'

/**
 * Mở Planner: người xem không chọn giảm chuyển động thì lượt xếp tự phát từ bước 1; chọn giảm chuyển động thì đứng ở trọn phương án
 * như cũ. Xe của Planner luôn là bản đủ (`vehicleDetail="full"`), không theo tier; kiện bay vào ở mọi tier (`entryMotion="always"`).
 * Canvas thay bằng một thẻ ghi lại prop (jsdom không dựng WebGL).
 */
vi.mock('./scene/SceneCanvas', () => ({
  SceneCanvas: ({ step, vehicleDetail, entryMotion }: { step: number; vehicleDetail?: string; entryMotion?: boolean | string }) => (
    <output aria-label="scene" data-step={step} data-vehicle-detail={vehicleDetail ?? 'tier'} data-entry-motion={String(entryMotion ?? false)} />
  ),
}))

/**
 * Giữ lượt phát đứng ở bước đầu: bộ hẹn giờ phát chạy từ lúc phiên dựng (khoảng 1,4 giây là sang bước 2) còn khung 3D là chunk tải sau,
 * nên máy chậm nhìn thấy khung lần đầu đã ở bước 2, 3. Nhịp phát thật có test riêng ở `useLoadPlanViewer.dom.test.tsx`.
 */
vi.mock('./operations/handling-schedule', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./operations/handling-schedule')>()),
  playbackDelayMs: () => 600_000,
}))

const TRIP = 'TRIP-2026-0914'
const LOAD = { timeout: 8000 }
const REDUCED = '(prefers-reduced-motion: reduce)'
let media: MatchMediaControl | undefined

afterEach(() => {
  media?.restore()
  media = undefined
})

function renderPlanner() {
  signedInAs('dispatcher')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={[`/chuyen/${TRIP}/phuong-an`]}>
              <Routes>
                <Route path="/chuyen/:tripId/phuong-an" element={<ViewerPage />} />
              </Routes>
            </MemoryRouter>
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('opening the Planner plays the loading pass from step 1, with the full vehicle model', async () => {
  media = installMatchMedia({ [REDUCED]: false })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  expect(scene).toHaveAttribute('data-step', '1')
  expect(scene).toHaveAttribute('data-vehicle-detail', 'full')
  // Kiện bay vào từ cửa sau ở mọi tier của Planner (chỉ giảm chuyển động mới tắt)
  expect(scene).toHaveAttribute('data-entry-motion', 'always')
  expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
}, 20_000)

test('with reduced motion the Planner opens on the whole plan and does not play', async () => {
  media = installMatchMedia({ [REDUCED]: true })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  expect(Number(scene.getAttribute('data-step'))).toBeGreaterThan(1)
  expect(screen.getByRole('button', { name: 'Phát' })).toBeInTheDocument()
}, 20_000)
