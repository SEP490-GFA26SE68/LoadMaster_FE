import type { AnimationItem, BarRectangleItem } from 'recharts'

/**
 * Độ dài lúc này của cột `next`, đi từ độ dài cũ của nó (chưa có thì 0). Khung biểu đồ của hai kỳ có thể khác cỡ nên độ dài cũ quy về
 * khung mới (`background` là dải nền cao / rộng trọn khung): cột có giá trị không đổi thì đứng yên.
 */
function lengthAt(side: 'width' | 'height', previous: BarRectangleItem | undefined, next: BarRectangleItem, progress: number): number {
  const before = previous?.background?.[side]
  const after = next.background?.[side]
  const scale = before && after ? after / before : 1
  const from = previous && Number.isFinite(previous[side]) ? previous[side] * scale : 0
  return from + (next[side] - from) * progress
}

/**
 * Các cột ở một thời điểm của chuyển động (`progress` 0 → 1). **Chỉ độ dài chạy**: chỗ đứng và bề rộng cột là của kỳ mới ngay từ đầu,
 * vì trục đã đổi sang kỳ mới — mặc định của recharts trượt cả chỗ đứng nên giữa chừng cột nằm lệch nhãn trục và thò xuống dưới vạch 0.
 * Cột của kỳ trước không còn ở kỳ này thì bỏ ngay.
 */
export function barFrame(
  items: ReadonlyArray<AnimationItem<BarRectangleItem>> | null,
  progress: number,
  layout?: 'horizontal' | 'vertical',
): ReadonlyArray<BarRectangleItem> {
  return (items ?? []).flatMap((item) => {
    if (item.status === 'removed') return []
    const next = item.next
    if (progress === 1) return [next]
    const previous = item.status === 'matched' ? item.prev : undefined
    if (layout === 'vertical') return [{ ...next, width: lengthAt('width', previous, next, progress) }]
    const height = lengthAt('height', previous, next, progress)
    return [{ ...next, height, y: next.y + next.height - height }]
  })
}
