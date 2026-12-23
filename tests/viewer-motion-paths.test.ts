import { describe, expect, it } from 'vitest'
import { unloadPath } from '@/features/viewer3d/operations/unload-path'
import { doorSwing } from '@/features/viewer3d/scene/door-swing'
import { glide } from '@/features/viewer3d/scene/easing'
import { openingEye } from '@/features/viewer3d/scene/opening-shot'

const STEPS = Array.from({ length: 101 }, (_, index) => index / 100)

describe('glide — tăng tốc rồi hãm đều', () => {
  it('đi từ 0 tới 1, không lùi, không giật ở hai đầu', () => {
    expect(glide(0, 0.25)).toBe(0)
    expect(glide(1, 0.25)).toBe(1)
    const values = STEPS.map((u) => glide(u, 0.25))
    for (let i = 1; i < values.length; i += 1) expect(values[i]!).toBeGreaterThanOrEqual(values[i - 1]!)
    expect(glide(0.01, 0.25)).toBeLessThan(0.001)
    expect(1 - glide(0.99, 0.25)).toBeLessThan(0.001)
  })

  it('nối liền ở chỗ đổi từ tăng tốc sang hãm', () => {
    expect(glide(0.25 + 1e-6, 0.25) - glide(0.25 - 1e-6, 0.25)).toBeLessThan(1e-5)
    expect(glide(0.25, 0.25)).toBeCloseTo(0.25, 10)
  })
})

describe('unloadPath — kiện rời thùng', () => {
  const path = (t: number) => unloadPath(t, { distance: 5, lift: 0.08 })

  it('bắt đầu đúng chỗ, kết thúc ở ngoài cửa và mờ hẳn', () => {
    expect(path(0)).toEqual({ dx: 0, dy: 0, opacity: 1 })
    expect(path(1)).toEqual({ dx: 5, dy: 0, opacity: 0 })
  })

  it('nhấc khỏi mặt đỡ trước khi trượt, hạ xuống ở cuối', () => {
    expect(path(0.1).dx).toBe(0)
    expect(path(0.1).dy).toBeGreaterThan(0)
    expect(path(0.5).dy).toBeCloseTo(0.08, 10)
    expect(path(0.95).dy).toBeLessThan(0.08)
  })

  it('còn rõ suốt quãng trượt trong thùng, chỉ mờ ở đoạn cuối', () => {
    expect(path(0.65).opacity).toBe(1)
    expect(path(0.85).opacity).toBeLessThan(1)
    const xs = STEPS.map((t) => path(t).dx)
    for (let i = 1; i < xs.length; i += 1) expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]!)
  })

  it('không rời chỗ thì chỉ mờ dần tại chỗ', () => {
    const still = unloadPath(0.5, { distance: 0, lift: 0 })
    expect(still.dx).toBe(0)
    expect(still.dy).toBe(0)
    expect(still.opacity).toBeCloseTo(0.75, 10)
  })
})

describe('doorSwing — cửa mở', () => {
  it('đi từ 0 tới 1 và đứng yên ở 1', () => {
    expect(doorSwing(0)).toBe(0)
    expect(doorSwing(1)).toBe(1)
  })

  it('quá đà rất nhẹ rồi về, không bao giờ quá 4 %', () => {
    const top = Math.max(...STEPS.map((t) => doorSwing(t)))
    expect(top).toBeGreaterThan(1)
    expect(top).toBeLessThan(1.04)
  })

  it('cánh thứ hai chờ rồi mới mở', () => {
    expect(doorSwing(0.15, 0.2)).toBe(0)
    expect(doorSwing(0.5, 0.2)).toBeLessThan(doorSwing(0.5))
    expect(doorSwing(1, 0.2)).toBe(1)
  })
})

describe('openingEye — máy quay lùi ra trước khi vào khung', () => {
  it('đứng xa hơn trên cùng hướng nhìn, cao hơn một chút', () => {
    const eye = openingEye([4, 2, 0], [0, 0, 0])
    expect(eye[0]).toBeGreaterThan(4)
    expect(Math.hypot(...eye)).toBeGreaterThan(Math.hypot(4, 2, 0) * 1.2)
    expect(Math.hypot(...eye)).toBeLessThan(Math.hypot(4, 2, 0) * 1.6)
    expect(eye[1] / eye[0]).toBeGreaterThan(0.5)
  })
})
