import { act, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { ViewerSkeleton } from './ViewerSkeleton'

const webgl = vi.hoisted(() => ({ available: true }))
vi.mock('./software-renderer', () => ({ canCreateWebGL: () => webgl.available }))

/** Trang vừa tải: vỏ Planner chưa vẽ lần nào. `scene.send()` đứng thay khung 3D báo đã gửi shader đi dịch. */
async function freshPage() {
  vi.resetModules()
  const { PlannerShell, CHROME_HOLD_LIMIT_MS } = await import('./PlannerShell')
  const { useRevealChrome } = await import('./planner-shell-context')
  const scene = { send: () => {} }
  function Scene() {
    const reveal = useRevealChrome()
    useEffect(() => { scene.send = reveal }, [reveal])
    return null
  }
  const open = () => render(
    <I18nProvider>
      <PlannerShell>
        <button type="button">Duyệt</button>
        <ViewerSkeleton packageCount={12} stopCount={3} />
        <Scene />
      </PlannerShell>
    </I18nProvider>,
  )
  return { open, scene, limitMs: CHROME_HOLD_LIMIT_MS }
}

const chrome = () => screen.getByText('Duyệt')

beforeEach(() => {
  webgl.available = true
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => { vi.useRealTimers() })

test('lần mở đầu tiên, giao diện quanh khung 3D chờ tới khi cảnh gửi shader đi dịch; khung xương hiện ngay', async () => {
  const { open, scene } = await freshPage()
  open()

  expect(chrome()).not.toBeVisible()
  expect(screen.getByRole('status')).toBeInTheDocument()

  act(() => scene.send())
  expect(chrome()).toBeVisible()
})

test('khung 3D không gửi được shader thì giao diện vẫn hiện sau thời hạn', async () => {
  const { open, limitMs } = await freshPage()
  open()

  act(() => { vi.advanceTimersByTime(limitMs - 1) })
  expect(chrome()).not.toBeVisible()
  act(() => { vi.advanceTimersByTime(1) })
  expect(chrome()).toBeVisible()
})

test('trình duyệt không có WebGL thì không chờ gì', async () => {
  webgl.available = false
  const { open } = await freshPage()
  open()
  expect(chrome()).toBeVisible()
})

test('chỉ lần đầu của trang mới chờ: mở lại Planner hay sang bản vừa duyệt thì giao diện hiện ngay', async () => {
  const { open, scene } = await freshPage()
  const first = open()
  act(() => scene.send())
  first.unmount()

  open()
  expect(chrome()).toBeVisible()
})
