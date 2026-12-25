import { expect, test } from 'vitest'
import type { Revision } from '@/lib/mock-db'
import { twoCartonRequest, twoCartonResult } from '@/test/mock-db-samples'
import { mockFinaleCards } from './mock-finale'

/** Số kỳ vọng lấy từ dữ liệu dựng tay `twoCarton*`: Truck 6m 600 × 240 × 250 cm, hai thùng 120 × 60 × 45 cm trên sàn, lấp đầy 1,8 %. */
type Saved = Pick<Revision, 'id' | 'request' | 'result' | 'run'>

const FULL: Saved = { id: 'REV-101', request: twoCartonRequest(), result: twoCartonResult(), run: { objective: 'GON_NHAT', label: 'A', algorithm: 'EP_DBLF' } }

test('each saved plan becomes one card: its letter, its objective and its own figures', () => {
  const [card] = mockFinaleCards([FULL])
  expect(card).toMatchObject({ key: 'REV-101', label: 'A', objective: 'GON_NHAT', placed: 2, total: 2, volumePercent: 1.8 })
})

test('the picture is the real layout: hold in metres, left and right flipped like every plan thumbnail', () => {
  const thumbnail = mockFinaleCards([FULL])[0]?.thumbnail
  expect(thumbnail?.container).toStrictEqual({ length: 6, width: 2.4, height: 2.5 })
  expect(thumbnail?.boxes).toHaveLength(2)
  expect(thumbnail?.boxes[0]).toMatchObject({ x: 1.2, y: 1.8, z: 0 })
})

test('the letter is the one the run was saved with', () => {
  const last: Saved = { ...FULL, run: { objective: 'VUNG_NHAT', label: 'C', algorithm: 'EP_DBLF' } }
  expect(mockFinaleCards([last])[0]).toMatchObject({ label: 'C', objective: 'VUNG_NHAT' })
})

test('a package left out still counts in the total, and a plan without a recorded objective has none', () => {
  const result = twoCartonResult()
  const partial: Saved = {
    id: 'REV-102',
    request: twoCartonRequest(),
    result: {
      ...result,
      placements: result.placements.slice(0, 1),
      unplacedPackages: [{ packageInstanceId: 'PKG-002-01', reasonCode: 'DOOR_TOO_SMALL', message: 'DOOR_TOO_SMALL' }],
    },
  }
  expect(mockFinaleCards([FULL, partial])[1]).toMatchObject({ key: 'REV-102', label: 'B', objective: null, placed: 1, total: 2 })
})
