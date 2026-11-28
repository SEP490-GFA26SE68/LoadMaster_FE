/**
 * Nhịp "dựng" ba phương án sau một lần tính, chỉ khi chuyển động bật (`useRevealMotion`). Số đã có đủ ngay khi bộ tối ưu xong; nhịp này
 * chỉ phát lại chỗ xếp thật cho người xem thấy bộ tối ưu đã xếp gì, không giữ số lại chờ (trình đọc màn hình đọc số cuối ngay, `Odometer`).
 *
 * - Thẻ A, B, C bắt đầu cách nhau `cardStaggerMs`.
 * - Trong mỗi thẻ, kiện rơi vào chỗ theo thứ tự xếp (vách trước → cửa sau, sàn → nóc) rải đều trên `fillMs`, mỗi kiện rơi `dropMs`; vạch
 *   mảnh dưới hình chạy theo đúng quãng đó rồi tắt.
 * - Các hàng số lăn tới số thật (`Odometer`), hàng sau trễ `figureStaggerMs`.
 * - Nhãn "Tốt nhất" của cả ba thẻ bật lên cùng lúc, sau khi số của thẻ cuối lăn xong; "Giống hệt phương án …" bật khi thẻ của nó dựng xong.
 *
 * Mỗi chuyển động tự xong trong 1,5 giây (AGENTS mục 8); cả lượt khoảng 2,7 giây, dưới mốc 5 giây của WCAG 2.2.2 nên không cần nút dừng.
 * Thuần.
 */
export const TRY_BUILD = {
  cardStaggerMs: 350,
  fillMs: 1000,
  dropMs: 300,
  figureLeadMs: 100,
  figureStaggerMs: 70,
  /** Một lần lăn của `Odometer` (`--dur-odometer`) cộng so le 60 ms mỗi chữ số, cho số tới sáu chữ số ("100 / 100"). */
  figureRollMs: 1100 + 5 * 60,
} as const

/** Số hàng số tối đa của một thẻ: xếp được, lấp đầy, trọng tâm lệch, dỡ-xếp lại. */
const ROWS = 4

export type TryBuildTimeline = {
  /** Kiện đầu tiên của thẻ bắt đầu rơi. */
  readonly startMs: number
  /** Kiện cuối cùng của thẻ đã nằm yên. */
  readonly builtMs: number
  /** Mốc bắt đầu lăn của hàng số thứ `row` (0 = "Xếp được"). */
  readonly figureAt: (row: number) => number
  /** Nhãn "Tốt nhất": chung cho mọi thẻ của lần chạy. */
  readonly bestAt: number
}

/** Mốc của thẻ thứ `card` (0 = A) trong `cards` thẻ, tính từ lúc thẻ hiện ra. */
export function tryBuildTimeline(card: number, cards: number): TryBuildTimeline {
  const { cardStaggerMs, fillMs, dropMs, figureLeadMs, figureStaggerMs, figureRollMs } = TRY_BUILD
  const startOf = (index: number) => index * cardStaggerMs
  const startMs = startOf(card)
  const lastFigureEnd = startOf(Math.max(cards - 1, 0)) + figureLeadMs + (ROWS - 1) * figureStaggerMs + figureRollMs
  return {
    startMs,
    builtMs: startMs + fillMs + dropMs,
    figureAt: (row) => startMs + figureLeadMs + row * figureStaggerMs,
    bestAt: lastFigureEnd,
  }
}
