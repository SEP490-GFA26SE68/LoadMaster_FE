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

test('số đếm chỉ chạm vào trang khi con số đổi, không ghi lại ở từng khung hình', async () => {
  const { rerender } = render(<Counter value={139} />)
  rerender(<Counter value={146} />)
  const shown = screen.getByTestId('so')
  expect(shown).toHaveTextContent('139 kiện')

  const written: string[] = []
  const watch = new MutationObserver((records) => records.forEach(() => written.push(shown.textContent)))
  watch.observe(shown, { childList: true, characterData: true, subtree: true })
  // Màn hình 144 Hz: 500 ms là hơn 70 khung cho bảy con số.
  expect(play(1000 / 144)).toBeGreaterThan(70)
  await act(async () => { await Promise.resolve() })
  watch.disconnect()

  expect(shown).toHaveTextContent('146 kiện')
  expect(written.length).toBeLessThanOrEqual(7)
})
