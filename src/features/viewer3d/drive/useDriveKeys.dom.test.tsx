import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { DriveRun } from './drive-types'
import { useDriveKeys } from './useDriveKeys'

/** Phím của Chạy giả định thắng phím phát lại của Planner, nhưng không cướp phím của ô nhập, hộp thoại và nhóm nút tự dùng mũi tên. */

const controls = { toggle: vi.fn(), next: vi.fn(), previous: vi.fn(), restart: vi.fn() }
const close = vi.fn()
const behind = vi.fn()

function Host({ run }: { run: DriveRun | null }) {
  useDriveKeys(run, close)
  return <>
    <div data-testid="khung" tabIndex={-1} />
    <button type="button">Điểm kế</button>
    <div data-testid="giữ mọi phím">
      <input /><textarea /><select /><p contentEditable suppressContentEditableWarning />
      {['dialog', 'alertdialog', 'listbox', 'menu'].map((role) => <div key={role} role={role}><button type="button">{role}</button></div>)}
    </div>
    <div data-testid="giữ mũi tên">
      {['radiogroup', 'tablist', 'slider'].map((role) => <div key={role} role={role}><button type="button">{role}</button></div>)}
    </div>
  </>
}

const run = { controls } as unknown as DriveRun

beforeEach(() => {
  vi.clearAllMocks()
  window.addEventListener('keydown', behind)
  return () => window.removeEventListener('keydown', behind)
})

test('Space, mũi tên, Home, Esc đi tới lượt chạy và không tới phím phát lại phía sau', () => {
  render(<Host run={run} />)
  const frame = screen.getByTestId('khung')
  // `false`: phím đã bị chặn, trang không cuộn theo.
  for (const key of [' ', 'ArrowRight', 'ArrowLeft', 'Home', 'Escape']) expect(fireEvent.keyDown(frame, { key }), key).toBe(false)
  expect(controls.toggle).toHaveBeenCalledOnce()
  expect(controls.next).toHaveBeenCalledOnce()
  expect(controls.previous).toHaveBeenCalledOnce()
  expect(controls.restart).toHaveBeenCalledOnce()
  expect(close).toHaveBeenCalledOnce()
  expect(behind).not.toHaveBeenCalled()
})

test('con trỏ ở một nút: Space bấm chính nút đó, mũi tên vẫn qua điểm', () => {
  render(<Host run={run} />)
  const button = screen.getByRole('button', { name: 'Điểm kế' })
  fireEvent.keyDown(button, { key: ' ' })
  fireEvent.keyDown(button, { key: 'ArrowRight' })
  expect(controls.toggle).not.toHaveBeenCalled()
  expect(controls.next).toHaveBeenCalledOnce()
})

test('ô nhập và hộp thoại giữ mọi phím, nhóm chọn giữ mũi tên của mình', () => {
  render(<Host run={run} />)
  const inside = (id: string) => [...screen.getByTestId(id).querySelectorAll('input, textarea, select, p, button')]
  expect([inside('giữ mọi phím').length, inside('giữ mũi tên').length]).toEqual([8, 3])
  for (const element of inside('giữ mọi phím')) for (const key of [' ', 'ArrowRight', 'Escape']) fireEvent.keyDown(element, { key })
  for (const element of inside('giữ mũi tên')) for (const key of ['ArrowRight', 'ArrowLeft', 'Home']) fireEvent.keyDown(element, { key })
  expect(controls.toggle).not.toHaveBeenCalled()
  expect(controls.next).not.toHaveBeenCalled()
  expect(close).not.toHaveBeenCalled()
  expect(behind).toHaveBeenCalled()
})

test('phím đã có nơi khác xử lý trước thì bỏ qua', () => {
  const handled = (event: Event) => event.preventDefault()
  window.addEventListener('keydown', handled, true)
  render(<Host run={run} />)
  fireEvent.keyDown(screen.getByTestId('khung'), { key: 'Escape' })
  window.removeEventListener('keydown', handled, true)
  expect(close).not.toHaveBeenCalled()
})

test('phím tổ hợp và lúc không chạy thì không đụng tới', () => {
  const view = render(<Host run={run} />)
  fireEvent.keyDown(screen.getByTestId('khung'), { key: 'ArrowRight', ctrlKey: true })
  view.rerender(<Host run={null} />)
  fireEvent.keyDown(screen.getByTestId('khung'), { key: ' ' })
  expect(controls.next).not.toHaveBeenCalled()
  expect(controls.toggle).not.toHaveBeenCalled()
})
