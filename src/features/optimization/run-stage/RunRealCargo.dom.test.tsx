import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { DrawnCargo } from './real-layout'
import { RunRealCargo } from './RunRealCargo'
import { DROP_TOTAL_MS } from './run-truck-boxes'
import { runView } from './run-truck-shape'

const TRUCK = { length: 7.2, width: 2.35, height: 2.4 }
const VIEW = runView(TRUCK)

/** `count` kiện đứng thành hàng trên sàn, xếp từ `from`; khoá theo số thứ tự nên cách xếp sau nhận ra kiện cũ. */
const cargoOf = (count: number, from = 0): DrawnCargo => ({
  boxes: Array.from({ length: count }, (_, at) => {
    const index = from + at
    return { key: `${index}`, index, stop: (index % 4) + 1, box: { x: Math.floor(at / 6) * 0.3, y: (at % 6) * 0.35, z: 0, length: 0.3, width: 0.35, height: 0.4 } }
  }),
  stops: [1, 2, 3, 4],
  placed: count,
  usedLengthCm: 700,
})

function show(cargo: DrawnCargo, still = false) {
  const tree = (next: DrawnCargo) => <svg><RunRealCargo cargo={next} view={VIEW} still={still} /></svg>
  const { container, rerender } = render(tree(cargo))
  return {
    count: () => container.querySelectorAll('[data-run-package]').length,
    drawing: () => container.innerHTML,
    change: (next: DrawnCargo) => rerender(tree(next)),
  }
}

/** Từng nhịp 10 ms: React chỉ vẽ khi `act` kết thúc, nên một nhịp dài chỉ đi được một nhóm. */
async function wait(ms: number) {
  for (let at = 0; at < ms; at += 10) await act(() => vi.advanceTimersByTimeAsync(10))
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('cách xếp đầu tiên vào trang theo từng nhóm, không dồn cả trăm kiện vào một khung hình; đủ kiện khi lượt rơi xong', async () => {
  const cargo = cargoOf(130)
  const stage = show(cargo)
  expect(stage.count()).toBeGreaterThan(0)
  let before = stage.count()
  let most = before
  for (let at = 0; at < DROP_TOTAL_MS; at += 10) {
    await wait(10)
    most = Math.max(most, stage.count() - before)
    before = stage.count()
  }
  expect(most).toBeLessThanOrEqual(30)
  // Đủ kiện, đúng thứ tự vẽ: cùng hình với lúc giảm chuyển động.
  expect(stage.count()).toBe(130)
  expect(stage.drawing()).toBe(show(cargo, true).drawing())
})

test('giảm chuyển động: đủ kiện ngay', () => {
  expect(show(cargoOf(130), true).count()).toBe(130)
})

test('cách xếp sau tới giữa lượt rơi: hết lượt thì đúng là cách xếp sau', async () => {
  const stage = show(cargoOf(130))
  await wait(200)
  const next = cargoOf(120, 40)
  stage.change(next)
  await wait(DROP_TOTAL_MS)
  expect(stage.drawing()).toBe(show(next, true).drawing())
})
