import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FIRST_FRAME_LIMIT_MS, useFirstFrameLimit } from './useFirstFrameLimit'

/** Khung 3D của Planner không vẽ được khung hình nào thì lượt tự phát thôi chờ (`useFirstFrameLimit`), không kẹt ở bước 1. */
const browser = vi.hoisted(() => ({ webgl: true }))
vi.mock('./software-renderer', () => ({ canCreateWebGL: () => browser.webgl }))

const giveUp = vi.fn()
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const showTab = (visible: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(!visible)
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
}
const wait = (waiting = true) => renderHook((props: { waiting: boolean }) => useFirstFrameLimit(props.waiting, giveUp), { initialProps: { waiting } })

beforeEach(() => {
  browser.webgl = true
  giveUp.mockClear()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('trình duyệt không tạo được WebGL: thôi chờ ngay', () => {
  browser.webgl = false
  wait()
  expect(giveUp).toHaveBeenCalledTimes(1)
})

test('có WebGL mà hết hạn vẫn chưa có khung hình nào: thôi chờ', () => {
  wait()
  tick(FIRST_FRAME_LIMIT_MS - 1)
  expect(giveUp).not.toHaveBeenCalled()
  tick(1)
  expect(giveUp).toHaveBeenCalledTimes(1)
})

test('tab ẩn không vẽ khung hình nào nên không tính giờ; hiện lại thì đếm từ đầu', () => {
  wait()
  tick(FIRST_FRAME_LIMIT_MS - 1)
  showTab(false)
  tick(FIRST_FRAME_LIMIT_MS * 10)
  expect(giveUp).not.toHaveBeenCalled()
  showTab(true)
  tick(FIRST_FRAME_LIMIT_MS - 1)
  expect(giveUp).not.toHaveBeenCalled()
  tick(1)
  expect(giveUp).toHaveBeenCalledTimes(1)
})

test('khung hình đã tới, khung đã gỡ, hay không chờ gì: không gọi', () => {
  const drawn = wait()
  tick(FIRST_FRAME_LIMIT_MS - 1)
  drawn.rerender({ waiting: false })
  const removed = wait()
  removed.unmount()
  browser.webgl = false
  wait(false)
  tick(FIRST_FRAME_LIMIT_MS * 10)
  showTab(true)
  tick(FIRST_FRAME_LIMIT_MS * 10)
  expect(giveUp).not.toHaveBeenCalled()
})
