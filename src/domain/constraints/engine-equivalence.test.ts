import { expect, test } from 'vitest'
import { createConstraintEngine } from '@/domain/constraints'
import { packedPlan } from '@/test/engine-plans'
import { digest, evaluationText, randomMoves, randomPlan } from '@/test/random-plans'

const PLANS = [
  ...Array.from({ length: 60 }, (_, index) => ({ name: `ngẫu nhiên ${index + 1}`, seed: 20261224 + index, plan: randomPlan(20261224 + index) })),
  { name: 'xếp kín 132', seed: 1, plan: packedPlan(132) },
  { name: 'xếp kín 500', seed: 2, plan: packedPlan(500) },
]
const MOVES = 12

/**
 * Kết quả kiểm trên 60 phương án sinh ngẫu nhiên và hai phương án xếp kín, ghi bằng bản engine trước khi lưới không gian được viết lại: số lỗi theo mã, rồi mã
 * băm của **toàn bộ** kết quả (thứ tự lỗi, kiện liên quan, tham số, tỷ lệ đỡ, tải đè — tới bit cuối) của `evaluateAll`, của các lần
 * thử dời và của các lần dời thật nối nhau. Sửa cho nhanh thì ảnh ghi này không được đổi; chỉ đổi luật mới ghi lại.
 */
test('làm nhanh engine không đổi một kết quả kiểm nào trên các phương án ngẫu nhiên', () => {
  const lines = PLANS.map(({ name, seed, plan }) => {
    const engine = createConstraintEngine(plan)
    const all = engine.evaluateAll()
    const counts = new Map<string, number>()
    for (const { code } of all.issues) counts.set(code, (counts.get(code) ?? 0) + 1)
    const moves = randomMoves(seed, plan, MOVES)
    const tried = moves.map((move) => evaluationText(engine.evaluateMove(move.packageInstanceId, move)))
    const afterTrying = evaluationText(engine.evaluateAll())
    const committed = moves.map((move) => evaluationText(engine.commitMove(move.packageInstanceId, move)))
    return [
      `${name}: ${plan.placements.length} kiện`,
      [...counts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([code, count]) => `${code} ${count}`).join(' · '),
      `tất cả ${digest(evaluationText(all))} · thử dời ${digest([...tried, afterTrying].join())} · dời thật ${digest(committed.join())}`,
    ].join('\n  ')
  })
  expect(lines.join('\n')).toMatchSnapshot()
})
