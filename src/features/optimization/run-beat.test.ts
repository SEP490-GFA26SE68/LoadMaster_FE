import { expect, test } from 'vitest'
import { onBeat } from './run-beat'

test('mười lăm nhịp mỗi giây, mốc rơi đúng nhịp không tụt lại một nhịp', () => {
  // 1.000 / 15 không viết đúng được bằng số dấu phẩy động: chia cho nó thì 1.000 ms thành 14,99… nhịp.
  for (const ms of [0, 200, 1_000, 3_600, 100_000]) expect(onBeat(ms)).toBeCloseTo(ms, 6)
  expect(onBeat(250)).toBeCloseTo(200, 6)
  expect(onBeat(1_234.5)).toBeCloseTo(1_200, 6)
})
