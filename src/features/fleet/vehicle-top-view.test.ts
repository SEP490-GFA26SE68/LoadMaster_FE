import { expect, test } from 'vitest'
import { topViewOf } from './vehicle-top-view'

test('the top view is the cargo space to scale, obstacles at their declared corner, the door on the rear edge', () => {
  // Hyundai HD210 của seed: thùng 720 × 235 cm, hốc bánh 110 × 25 cm ở x = 420 cm, y = 0 và y = 210 cm; 0,14 px mỗi cm
  const view = topViewOf({
    innerLengthCm: 720,
    innerWidthCm: 235,
    obstacles: [
      { id: 'OBS-001', type: 'WHEEL_ARCH', xCm: 420, yCm: 0, zCm: 0, lengthCm: 110, widthCm: 25, heightCm: 32, loadBearing: false },
      { id: 'OBS-002', type: 'WHEEL_ARCH', xCm: 420, yCm: 210, zCm: 0, lengthCm: 110, widthCm: 25, heightCm: 32, loadBearing: false },
    ],
  })
  expect(view.width).toBe(100.8)
  expect(view.height).toBe(32.9)
  // Cửa sau ở mép phải, đầu xe quay sang trái: vách trái (y = 0) là mép dưới, 32,9 − 3,5 = 29,4
  expect(view.obstacles[0]).toEqual({ x: 58.8, y: 29.4, width: 15.4, height: 3.5 })
  expect(view.obstacles[1]).toEqual({ x: 58.8, y: 0, width: 15.4, height: 3.5 })
  expect(view.door).toEqual({ x: 98.8, y: 0, width: 2, height: 32.9 })
})

test('a one-sided obstacle sits on its own wall: left wall at the bottom edge, right wall at the top edge, thin ones stay inside', () => {
  const thin = (yCm: number) => ({ id: `OBS-${yCm}`, type: 'PARTITION' as const, xCm: 100, yCm, zCm: 0, lengthCm: 100, widthCm: 5, heightCm: 50, loadBearing: false })
  const y = (yCm: number) => topViewOf({ innerLengthCm: 720, innerWidthCm: 235, obstacles: [thin(yCm)] }).obstacles[0]!.y
  // Tấm dày 5 cm vẽ tối thiểu 1,5 px: 32,9 − 1,5 = 31,4 ở vách trái, 0 ở vách phải
  expect(y(0)).toBe(31.4)
  expect(y(230)).toBe(0)
})
