import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { ViewerPage } from './ViewerPage'

/**
 * Mở Planner: người xem không chọn giảm chuyển động thì lượt xếp tự phát từ bước 1, và đồng hồ phát chỉ chạy khi khung 3D đã vẽ khung
 * hình đầu tiên — mạng chậm thì hình đầu tiên người xem thấy vẫn là bước 1; chọn giảm chuyển động thì đứng ở trọn phương án như cũ.
 * Xe của Planner luôn là bản đủ (`vehicleDetail="full"`), không theo tier; kiện bay vào ở mọi tier (`entryMotion="always"`).
 * Canvas thay bằng một thẻ ghi lại prop (jsdom không dựng WebGL); test tự báo khung hình đầu tiên qua `stage.drawFirstFrame`.
 */
const stage = vi.hoisted(() => ({ drawFirstFrame: undefined as (() => void) | undefined, webgl: true }))

vi.mock('./scene/SceneCanvas', () => ({
  SceneCanvas: ({ step, vehicleDetail, entryMotion, children }: {
    step: number; vehicleDetail?: string; entryMotion?: boolean | string; children?: ReactNode
  }) => (
    <>
      <output aria-label="scene" data-step={step} data-vehicle-detail={vehicleDetail ?? 'tier'} data-entry-motion={String(entryMotion ?? false)} />
      {children}
    </>
  ),
}))
vi.mock('./landing/frame-watch', () => ({
  FirstFrame: ({ onFrame }: { onFrame: () => void }) => { stage.drawFirstFrame = onFrame; return null },
}))
// Đọc camera của khung 3D mỗi khung hình: không có Canvas thật thì không chạy được
vi.mock('./operations/HudKeepOut', () => ({ HudKeepOut: () => null }))
vi.mock('./software-renderer', () => ({
  usesSoftwareRenderer: () => false, usesIntegratedGpu: () => false, canCreateWebGL: () => stage.webgl,
}))

/** Nhịp phát rút còn 50 ms để test khỏi chờ; nhịp thật có test riêng ở `useLoadPlanViewer.dom.test.tsx`. */
vi.mock('./operations/handling-schedule', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./operations/handling-schedule')>()),
  playbackDelayMs: () => 50,
}))

const TRIP = 'TRIP-2026-0914'
const LOAD = { timeout: 8000 }
const SKELETON = 'Đang dựng mô hình 3D'
const REDUCED = '(prefers-reduced-motion: reduce)'
let media: MatchMediaControl | undefined

afterEach(() => {
  media?.restore()
  media = undefined
  stage.drawFirstFrame = undefined
  stage.webgl = true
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

const stepOf = (scene: HTMLElement) => Number(scene.getAttribute('data-step'))

test('opening the Planner holds step 1 until the first frame is drawn, then plays the loading pass, with the full vehicle model', async () => {
  media = installMatchMedia({ [REDUCED]: false })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  expect(scene).toHaveAttribute('data-step', '1')
  expect(scene).toHaveAttribute('data-vehicle-detail', 'full')
  // Kiện bay vào từ cửa sau ở mọi tier của Planner (chỉ giảm chuyển động mới tắt)
  expect(scene).toHaveAttribute('data-entry-motion', 'always')
  expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
  // Chunk của khung 3D đã tải nhưng chưa vẽ gì: đồng hồ phát còn đứng (tám nhịp của test đã qua)
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(scene).toHaveAttribute('data-step', '1')
  // Lúc dịch shader canvas chưa vẽ gì: khung chờ vẫn phủ lên tới khung hình đầu tiên
  expect(screen.getByRole('status', { name: SKELETON })).toBeInTheDocument()
  act(() => stage.drawFirstFrame?.())
  expect(screen.queryByRole('status', { name: SKELETON })).not.toBeInTheDocument()
  await waitFor(() => expect(stepOf(scene)).toBeGreaterThan(1))
}, 20_000)

test('without WebGL no frame will ever come, so the pass plays without waiting for one', async () => {
  stage.webgl = false
  media = installMatchMedia({ [REDUCED]: false })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  await waitFor(() => expect(stepOf(scene)).toBeGreaterThan(1))
  expect(screen.queryByRole('status', { name: SKELETON })).not.toBeInTheDocument()
}, 20_000)

test('with reduced motion the Planner opens on the whole plan and does not play', async () => {
  media = installMatchMedia({ [REDUCED]: true })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  expect(stepOf(scene)).toBeGreaterThan(1)
  expect(screen.getByRole('button', { name: 'Phát' })).toBeInTheDocument()
  // Khung hình đầu chỉ gỡ khung chờ, không làm nó phát
  act(() => stage.drawFirstFrame?.())
  expect(screen.queryByRole('status', { name: SKELETON })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Phát' })).toBeInTheDocument()
}, 20_000)
