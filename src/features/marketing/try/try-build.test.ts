import { expect, test } from 'vitest'
import { TRY_BUILD, TRY_STEP_STARTS, TRY_THINK_MS, tryBuildTimeline, tryStepAt } from './try-build'

test('three cards start one after another and each finishes building within 1.5 seconds', () => {
  const cards = [0, 1, 2].map((card) => tryBuildTimeline(card, 3))
  expect(cards.map((card) => card.startMs)).toEqual([0, TRY_BUILD.cardStaggerMs, 2 * TRY_BUILD.cardStaggerMs])
  for (const card of cards) {
    // Mỗi chuyển động tự xong trong 1,5 giây (AGENTS mục 8): quãng kiện rơi của một thẻ, và lần lăn của một hàng số
    expect(card.builtMs - card.startMs).toBeLessThanOrEqual(1500)
    expect(TRY_BUILD.figureRollMs).toBeLessThanOrEqual(1500)
    // Hàng số sau lăn trễ hơn hàng trước, hàng đầu bắt đầu sau kiện đầu tiên
    expect(card.figureAt(0)).toBeGreaterThan(card.startMs)
    expect(card.figureAt(1)).toBeGreaterThan(card.figureAt(0))
  }
})

test('"Tốt nhất" pops in once for every card, after the last card has built and its figures have rolled, under the 5-second mark', () => {
  const cards = [0, 1, 2].map((card) => tryBuildTimeline(card, 3))
  const last = cards[2]!
  expect(new Set(cards.map((card) => card.bestAt)).size).toBe(1)
  expect(last.bestAt).toBeGreaterThanOrEqual(last.builtMs)
  expect(last.bestAt).toBe(last.figureAt(3) + TRY_BUILD.figureRollMs)
  // Cả lượt (nhãn bật 300 ms) dưới mốc 5 giây của WCAG 2.2.2
  expect(last.bestAt + 300).toBeLessThan(5000)
  // Một thẻ duy nhất: nhãn theo chính thẻ đó
  expect(tryBuildTimeline(0, 1).bestAt).toBe(cards[0]!.figureAt(3) + TRY_BUILD.figureRollMs)
})

test('the thinking phase lasts three seconds: reading, plans A, B, C, then comparing; past the end it stays on comparing', () => {
  expect(TRY_THINK_MS).toBe(3000)
  expect(TRY_STEP_STARTS).toEqual([0, 450, 1200, 1950, 2700])
  expect([0, 449, 450, 1199, 1200, 1950, 2699, 2700, 2999, 9000].map(tryStepAt)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4, 4])
})
