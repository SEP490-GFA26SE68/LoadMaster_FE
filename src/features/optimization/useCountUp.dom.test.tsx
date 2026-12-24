import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useCountUp } from './useCountUp'

let frames: FrameRequestCallback[] = []

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
})
afterEach(() => vi.unstubAllGlobals())

/** Chạy hết các khung đang chờ, mỗi khung cách nhau `stepMs`; trả số khung đã chạy. */
function play(stepMs: number): number {
  let count = 0
  for (let time = 1000; frames.length > 0; time += stepMs) {
    const [next] = frames.splice(0, 1)
    act(() => next!(time))
    count += 1
  }
  return count
}

function Counter({ value }: { value: number }) {
  const ref = useCountUp(value, (shown) => `${shown} kiện`)
  return <span ref={ref} data-testid="so">{`${value} kiện`}</span>
}

/** Đếm cho hết; trả số khung đã chạy và số lần chữ trong trang bị ghi lại. */
async function countDuring(stepMs: number) {
  const shown = screen.getByTestId('so')
  let writes = 0
  const watch = new MutationObserver((records) => { writes += records.length })
  watch.observe(shown, { childList: true, characterData: true, subtree: true })
  const frameCount = play(stepMs)
  await act(async () => { await Promise.resolve() })
  watch.disconnect()
  return { frameCount, writes, text: shown.textContent }
}

test('số đếm chỉ chạm vào trang khi con số đổi, không ghi lại ở từng khung hình', async () => {
  const { rerender } = render(<Counter value={139} />)
  rerender(<Counter value={146} />)
  expect(screen.getByTestId('so')).toHaveTextContent('139 kiện')

  // Màn hình 144 Hz: 500 ms là hơn 70 khung cho bảy con số.
  const { frameCount, writes, text } = await countDuring(1000 / 144)
  expect(frameCount).toBeGreaterThan(70)
  expect(text).toBe('146 kiện')
  expect(writes).toBeLessThanOrEqual(7)
})

test('máy không có card đồ hoạ: số đi mười nấc rồi dừng đúng ở số mới', async () => {
  const inLightDialog = (value: number) => <div data-run-light><Counter value={value} /></div>
  const { rerender } = render(inLightDialog(1000))
  rerender(inLightDialog(1400))
  const { writes, text } = await countDuring(1000 / 60)
  expect(text).toBe('1400 kiện')
  expect(writes).toBe(10)
})
