import { expect, test, vi } from 'vitest'
import { slideFrom } from './run-motion'

const box = () => Object.assign(document.createElement('div'), { animate: vi.fn() })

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
    expect.objectContaining({ duration: 400 }),
  )
})
