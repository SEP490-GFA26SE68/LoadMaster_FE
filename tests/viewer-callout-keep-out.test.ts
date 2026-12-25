import { describe, expect, it } from 'vitest'
import { calloutKeepOut, sameKeepOut } from '@/features/viewer3d/operations/callout-keep-out'
import { placeCallout, type ScreenRect } from '@/features/viewer3d/scene/callout-layout'

// Số đo thật ở 1.366 × 768: khung 3D dưới thanh trên 72 px, bảng điểm giao 296 × 403 px, thẻ kiện nổi bên phải
const stage = { left: 0, top: 72, right: 1366, bottom: 690 }
const stops = { left: 12, top: 84, right: 308, bottom: 487 }
const card = { left: 1022, top: 84, right: 1354, bottom: 500 }

const overlaps = (a: ScreenRect, b: ScreenRect) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2

describe('vùng HUD mà nhãn neo phải tránh', () => {
  it('đổi hộp của trang sang hình chữ nhật theo tâm, gốc ở góc trên trái của khung 3D', () => {
    expect(calloutKeepOut(stage, [stops])).toEqual([{ x: 160, y: 213.5, width: 296, height: 403 }])
  })

  it('bỏ hộp đang ẩn và hộp nằm ngoài khung, cắt phần thò ra ngoài', () => {
    const hidden = { left: 0, top: 0, right: 0, bottom: 0 }
    const outside = { left: 1400, top: 100, right: 1700, bottom: 300 }
    const sticking = { left: 1300, top: 600, right: 1500, bottom: 800 }
    expect(calloutKeepOut(stage, [hidden, outside, sticking])).toEqual([{ x: 1333, y: 573, width: 66, height: 90 }])
  })

  it('đo lại mà không hộp nào đổi thì là cùng một vùng: khung đang nghỉ không phải vẽ lại', () => {
    const before = calloutKeepOut(stage, [stops, card])
    expect(sameKeepOut(before, calloutKeepOut(stage, [stops, card]))).toBe(true)
    expect(sameKeepOut([], [])).toBe(true)
    expect(sameKeepOut(before, calloutKeepOut(stage, [stops]))).toBe(false)
    expect(sameKeepOut(before, calloutKeepOut(stage, [stops, { ...card, bottom: 501 }]))).toBe(false)
    expect(sameKeepOut(before, calloutKeepOut(stage, [{ ...stops, left: 11, right: 307 }, card]))).toBe(false)
  })

  it('nhãn "Hiện tại" của kiện sát cabin không đè lên bảng điểm giao hay thẻ kiện', () => {
    const avoid = calloutKeepOut(stage, [stops, card]), size = { width: 168, height: 44 }, frame = { width: 1366, height: 618 }
    for (const anchor of [{ x: 420, y: 330 }, { x: 330, y: 250 }, { x: 360, y: 440 }]) {
      const placed = placeCallout({ anchor, offset: [-90, -80], size, frame, avoid })
      for (const rect of avoid) expect(overlaps({ ...placed, ...size }, rect), JSON.stringify({ anchor, placed })).toBe(false)
    }
  })
})
