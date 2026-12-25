import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dropIn, slideFrom } from './run-motion'

/** Giờ của trang lúc chuyển động bắt đầu; jsdom không có `document.timeline`. */
beforeEach(() => { Object.defineProperty(document, 'timeline', { value: { currentTime: 1234.5 }, configurable: true }) })
afterEach(() => { Reflect.deleteProperty(document, 'timeline') })

const box = () => Object.assign(document.createElement('div'), { animate: vi.fn(() => ({ startTime: null as number | null })) })

/** Phần tử nằm trong hộp chạy của máy không có card đồ hoạ. */
function lightBox() {
  const element = box()
  const dialog = document.createElement('div')
  dialog.setAttribute('data-run-light', '')
  dialog.append(element)
  return element
}

test('dời chưa tới ba đơn vị hình thì đứng ngay ở chỗ mới: mắt không thấy trượt, trình duyệt khỏi tô lại nửa giây', () => {
  const element = box()
  slideFrom(element, { x: -1.8, y: 0.9 })
  slideFrom(element, { x: 0, y: 0 })
  expect(element.animate).not.toHaveBeenCalled()
})

test('dời xa hơn thì trượt từ chỗ cũ về chỗ mới, chỉ bằng transform', () => {
  const element = box()
  slideFrom(element, { x: 9.5, y: -4 }, 400)
  expect(element.animate).toHaveBeenCalledWith(
    [{ transform: 'translate(9.50px, -4.00px)' }, { transform: 'none' }],
    expect.objectContaining({ duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' }),
  )
})

test('kiện mới rơi vào chỗ sau đúng mốc của nó', () => {
  const element = box()
  dropIn(element, 40)
  expect(element.animate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 380, delay: 40, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' }))
  expect(element.animate.mock.results[0]!.value).toEqual({ startTime: null })
})

test('máy không có card đồ hoạ: mọi chuyển động đi từng nấc và cùng đổi ở một nhịp', () => {
  const sliding = lightBox()
  slideFrom(sliding, { x: 40, y: 0 })
  expect(sliding.animate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: expect.closeTo(533.33, 1), delay: 0, easing: 'steps(8)' }))

  const falling = lightBox()
  dropIn(falling, 40)
  expect(falling.animate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 400, delay: 0, easing: 'steps(6)' }))

  // Bắt đầu ở nhịp 1.200 ms của trang chứ không ở 1.234,5: kiện rơi, khung trượt gọi lệch nhau vài ms vẫn đổi trong cùng khung hình.
  for (const element of [sliding, falling]) expect(element.animate.mock.results[0]!.value).toEqual({ startTime: 1200 })
})
