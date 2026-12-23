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
    <input aria-label="Tìm" />
    <div role="radiogroup"><button type="button" role="radio" aria-checked="true">×1</button></div>
    <div role="dialog" aria-label="Hộp"><button type="button">Đóng</button></div>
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
  for (const key of [' ', 'ArrowRight', 'ArrowLeft', 'Home', 'Escape']) fireEvent.keyDown(frame, { key })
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
  for (const element of [screen.getByRole('textbox'), screen.getByRole('button', { name: 'Đóng' })])
    for (const key of [' ', 'ArrowRight', 'Escape']) fireEvent.keyDown(element, { key })
  fireEvent.keyDown(screen.getByRole('radio'), { key: 'ArrowRight' })
  expect(controls.toggle).not.toHaveBeenCalled()
  expect(controls.next).not.toHaveBeenCalled()
  expect(close).not.toHaveBeenCalled()
  expect(behind).toHaveBeenCalled()
})

test('phím tổ hợp và lúc không chạy thì không đụng tới', () => {
  const view = render(<Host run={run} />)
  fireEvent.keyDown(screen.getByTestId('khung'), { key: 'ArrowRight', ctrlKey: true })
  view.rerender(<Host run={null} />)
  fireEvent.keyDown(screen.getByTestId('khung'), { key: ' ' })
  expect(controls.next).not.toHaveBeenCalled()
  expect(controls.toggle).not.toHaveBeenCalled()
})
