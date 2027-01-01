/** Tiêu đề nhóm chuyến ở màn kho kèm số chuyến; số `aria-hidden` để tên của nhóm và danh sách vẫn là đúng chữ tiêu đề. */
export function TripGroupHeading({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <h2 id={id} className="m-0 font-display text-h2 font-bold text-ink-strong font-stretch-106%">{title}</h2>
      <span aria-hidden="true" className="grid h-7 min-w-7 place-items-center rounded-full bg-n-200 px-2 font-semibold text-ink-1 tabular-nums">{count}</span>
    </div>
  )
}
