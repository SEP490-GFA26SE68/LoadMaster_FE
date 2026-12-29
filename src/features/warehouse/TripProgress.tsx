/** Thanh tiến độ của một chuyến ở danh sách kho, kèm câu "đã làm / tổng"; dùng chung cho thẻ của kho mẫu và của máy chủ. */
export function TripProgress({ done, total, label, text }: { done: number; total: number; label: string; text: string }) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2.5 flex-1 overflow-hidden rounded-full bg-n-100"
      >
        <div className="h-full rounded-full bg-(image:--meter-fill)" style={{ width: `${percent}%` }} />
      </div>
      <span className="flex-none text-ink-2 tabular-nums">{text}</span>
    </div>
  )
}
