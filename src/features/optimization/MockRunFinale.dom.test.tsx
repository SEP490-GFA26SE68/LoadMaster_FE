import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { toast } from 'sonner'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { OptimizationSetupPage } from './OptimizationSetupPage'
import { mockRunDialogChunk } from './run-dialog-chunk'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }))

/**
 * Lần chạy của kho mẫu xong và đã lưu: hộp dựng từng phương án rồi tự mở So sánh; người dùng mở sớm, đóng để ở lại, hay chọn giảm chuyển
 * động thì mỗi đường chỉ chuyển màn một lần, và toast chỉ nói điều thật sự xảy ra.
 */

const TRIP_ID = 'TRIP-2026-0914'
const REDUCED = '(prefers-reduced-motion: reduce)'
let media: MatchMediaControl

// Hộp chạy là gói tải riêng; lúc gói chưa về đã có ca riêng ở BackendSetupRun.backend.dom.test.tsx
beforeAll(async () => { await mockRunDialogChunk.load() })
beforeEach(() => { media = installMatchMedia({ [REDUCED]: false }) })
afterEach(() => {
  media.restore()
  vi.clearAllMocks()
})

function ComparisonStub() {
  return <p>So sánh {useLocation().search}</p>
}

async function runOnce() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={[`/chuyen/${TRIP_ID}/toi-uu`]}>
          <Routes>
            <Route path="/chuyen/:tripId/toi-uu" element={<OptimizationSetupPage />} />
            <Route path="/chuyen/:tripId/so-sanh" element={<ComparisonStub />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tối ưu' })).toBeEnabled())
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Tối ưu' }))
  return user
}

const savedDialog = () => screen.findByRole('dialog', { name: 'Lần chạy đã xong' }, { timeout: 8000 })
const comparison = () => screen.findByText(/^So sánh \?lan-chay=RUN-\d+$/, {}, { timeout: 8000 })

test('the saved run shows its plans for a moment, then opens the comparison by itself', async () => {
  await runOnce()
  const dialog = await savedDialog()
  // Lần chạy mới nhất của chuyến: mỗi phương án đã lưu là một thẻ (mục tiêu trùng cách xếp thì lần chạy có ít phương án hơn ba)
  const saved = (await getMockDb().listOptimizationRuns(TRIP_ID)).at(-1)?.plans?.length ?? 0
  expect(saved).toBeGreaterThan(0)
  expect(within(dialog).getByRole('status')).toHaveTextContent(`Đã xong: ${saved} phương án`)
  expect(dialog.querySelectorAll('[data-run-finale] > li')).toHaveLength(saved)
  expect(toast.success).not.toHaveBeenCalled()

  expect(await comparison()).toBeInTheDocument()
  expect(toast.success).toHaveBeenCalledExactlyOnceWith('Đã tối ưu xong; đang mở màn so sánh.')
})

test('the closing scene first clears the running body, then draws the plan cards in the next pass', async () => {
  const commits: { figure: boolean; cards: number }[] = []
  const observer = new MutationObserver(() => {
    const dialog = document.querySelector('[role="dialog"]')
    if (dialog !== null) commits.push({ figure: dialog.querySelector('[data-run-figure]') !== null, cards: dialog.querySelectorAll('[data-run-finale] > li').length })
  })
  await runOnce()
  observer.observe(document.body, { childList: true, subtree: true })
  const dialog = await savedDialog()
  await waitFor(() => expect(dialog.querySelectorAll('[data-run-finale] > li').length).toBeGreaterThan(0))
  observer.disconnect()
  const cleared = commits.findIndex((commit, at) => !commit.figure && commit.cards === 0 && commits.slice(0, at).some((earlier) => earlier.figure))
  expect(cleared).toBeGreaterThan(0)
})

test('opening the plans early goes to the same comparison, with the result told once', async () => {
  const user = await runOnce()
  await user.click(within(await savedDialog()).getByRole('link', { name: 'Xem các phương án' }))
  expect(await comparison()).toBeInTheDocument()
  expect(toast.success).toHaveBeenCalledOnce()
})

test('closing keeps the user on the setup screen, with the saved run in the history', async () => {
  const user = await runOnce()
  await user.click(within(await savedDialog()).getByRole('button', { name: 'Đóng' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // Quá giờ của cảnh kết mà màn vẫn đứng yên: hẹn giờ đã bị bỏ
  await new Promise((resolve) => setTimeout(resolve, 2000))
  expect(screen.getByRole('button', { name: 'Tối ưu' })).toBeInTheDocument()
  expect(screen.queryByText(/^So sánh \?/)).toBeNull()
  // Toast kết quả nói "đang mở màn so sánh": ở lại thì không được hiện
  expect(toast.success).not.toHaveBeenCalled()
})

test('with reduced motion there is no closing scene: the comparison opens at once', async () => {
  media.set(REDUCED, true)
  await runOnce()
  expect(await comparison()).toBeInTheDocument()
  expect(toast.success).toHaveBeenCalledOnce()
})
