import { expect, test } from 'vitest'
import { SPEC_CARTON_A_PLACEMENT } from '@/domain/fixtures/spec-samples'
import { twoCartonRequest, twoCartonResult } from '@/test/mock-db-samples'
import { loadingRanks, revisionThumbnail } from './revision-thumbnail'

// Màu điểm giao Okabe–Ito (AGENTS.md mục 4): điểm 1 #E69F00, điểm 3 #009E73.

test('khối lấy từ placement thật, cm đổi sang m, màu theo điểm giao của kiện gốc', () => {
  const thumbnail = revisionThumbnail(twoCartonRequest(), twoCartonResult().placements)

  // Truck 6m: 600 × 240 × 250 cm.
  expect(thumbnail.container).toEqual({ length: 6, width: 2.4, height: 2.5 })
  expect(thumbnail.placedCount).toBe(2)
  expect(thumbnail.boxes).toEqual([
    // PKG-001-01 giao điểm 3, x 120 cm, 120 × 60 × 45 cm, sát vách trái (y = 0): trục ngang của hình đếm từ vách phải, 2,4 − 0,6 = 1,8.
    { x: 1.2, y: 1.8, z: 0, length: 1.2, width: 0.6, height: 0.45, color: '#009E73' },
    // PKG-002-01 giao điểm 1, x 240 cm.
    { x: 2.4, y: 1.8, z: 0, length: 1.2, width: 0.6, height: 0.45, color: '#E69F00' },
  ])
})

test('vượt trần thì giữ khối có góc xa gốc nhất (gần người nhìn), bỏ placement không khớp kiện', () => {
  const stray = { ...SPEC_CARTON_A_PLACEMENT, packageInstanceId: 'PKG-404-01', xCm: 480 }
  const thumbnail = revisionThumbnail(twoCartonRequest(), [...twoCartonResult().placements, stray], 1)

  // Góc xa: PKG-001-01 1,2 + 1,2 + 1,8 + 0,6 + 0,45 = 5,25; PKG-002-01 2,4 + 1,2 + 1,8 + 0,6 + 0,45 = 6,45 → giữ PKG-002-01.
  expect(thumbnail.boxes).toEqual([{ x: 2.4, y: 1.8, z: 0, length: 1.2, width: 0.6, height: 0.45, color: '#E69F00' }])
  expect(thumbnail.placedCount).toBe(3)
})

test('thứ tự xếp: từ vách trước ra cửa sau, rồi từ sàn lên, rồi từ phải sang trái; sai số phẩy động không đảo hai khối cùng hàng', () => {
  const box = (x: number, y: number, z: number) => ({ x, y, z, length: 0.4, width: 0.3, height: 0.3, color: '#E69F00' })
  // Khối 0 ở cửa sau; khối 1 tầng hai sát vách trước; khối 2, 3 trên sàn sát vách trước, bên trái và bên phải; khối 4, 5 cách vách
  // trước 30 cm, bên trái và bên phải — x của khối 5 là 0,1 + 0,2 = 0,30000000000000004 m, so thô thì nó đứng sau khối 4
  const boxes = [box(4.8, 0, 0), box(0, 0, 0.3), box(0, 0.3, 0), box(0, 0, 0), box(0.3, 0.3, 0), box(0.1 + 0.2, 0, 0)]
  expect(loadingRanks(boxes)).toEqual([5, 2, 1, 0, 4, 3])
  expect(loadingRanks([])).toEqual([])
})
