import { Color } from 'three'
import { describe, expect, test } from 'vitest'
import { hexOf, linearOf, mixed, scaled } from '@/features/viewer3d/linear-color'
import { STOP_COLORS } from '@/lib/stops'

/** Màu kiện tính không cần Three.js phải ra đúng từng mã màu mà `Color` của Three.js cho. */
const COLOURS = [...STOP_COLORS, '#e7fcfd', '#006F81', '#000000', '#ffffff', '#0a0b0c', '#abc']
const FACTORS = [0, 0.18, 0.35, 0.45, 0.55, 0.65, 0.825, 1]

describe('màu tuyến tính so với Color của Three.js', () => {
  test('đọc rồi viết lại giữ nguyên mã màu', () => {
    for (const hex of COLOURS) expect(hexOf(linearOf(hex))).toBe(`#${new Color(hex).getHexString()}`)
  })

  test('nhân sáng tối', () => {
    for (const hex of COLOURS)
      for (const factor of FACTORS) expect(hexOf(scaled(linearOf(hex), factor))).toBe(`#${new Color(hex).multiplyScalar(factor).getHexString()}`)
  })

  test('pha hai màu', () => {
    for (const from of COLOURS)
      for (const to of COLOURS)
        for (const t of FACTORS) expect(hexOf(mixed(linearOf(from), linearOf(to), t))).toBe(`#${new Color(from).lerp(new Color(to), t).getHexString()}`)
  })
})
