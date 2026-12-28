import { cn } from '@/lib/utils'

/** Một số của bảng lương hay phiếu lương kèm nhãn; `touch`: chữ 16 px ở màn của chính nhân viên kho. */
export function Metric({ label, value, touch = false }: { label: string; value: string; touch?: boolean }) {
  return (
    <div className="rounded-md bg-surface-2 p-3">
      <p className={cn('text-ink-2', touch ? 'text-body-lg' : 'text-small')}>{label}</p>
      <p className="mt-1 font-display text-h3 font-bold text-ink-strong">{value}</p>
    </div>
  )
}

/** Ô tiền phạt của một người: kỳ đã chốt chỉ đọc, kỳ nháp bấm để sửa; ghi chú phạt ở `title`. */
export function PenaltyCell({ locked, amount, hasPenalty, note, editLabel, onEdit }: {
  locked: boolean
  amount: string
  hasPenalty: boolean
  note: string | null
  editLabel: string
  onEdit: () => void
}) {
  const text = <span className={hasPenalty ? 'text-danger' : 'text-ink-3'}>{amount}</span>
  if (locked) return <span title={note ?? undefined}>{text}</span>
  return (
    <button
      type="button"
      aria-label={editLabel}
      title={note ?? undefined}
      onClick={onEdit}
      className="rounded-sm underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-primary"
    >
      {text}
    </button>
  )
}
