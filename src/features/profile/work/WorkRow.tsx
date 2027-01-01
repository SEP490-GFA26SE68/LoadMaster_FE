import { ArrowRight, ChevronRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/Skeleton'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { WorkQuery } from './work-query'

type WorkRowProps = {
  icon: LucideIcon
  label: string
  query: WorkQuery
  /** Vắng là không có số: hiện "—". */
  value?: string | undefined
  note?: string | undefined
  /** Số việc đang chờ chính người xem. Lớn hơn 0 thì dòng nổi lên và `value` là con số lớn đầu dòng; dòng chỉ để biết thì không truyền. */
  todo?: number | undefined
  /** Một việc phải làm ngay mà không đếm được (gói đã hết hạn): dòng nổi lên, `value` giữ chỗ thường. */
  alert?: boolean | undefined
  /** Màn của việc này; không có `to` hay `onPress` thì dòng chỉ để đọc. */
  to?: string | undefined
  onPress?: () => void
}

const ROW = 'flex w-full min-w-0 items-center gap-3 px-5 text-left'
const CALM = 'min-h-14 py-2 pointer-coarse:min-h-16'
const LOUD = 'min-h-21 gap-4 bg-tint-amber py-3.5'
const PRESSABLE =
  'group transition-colors duration-(--dur-fast) ease-standard focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'

/**
 * Một dòng của "Công việc của bạn": đọc lỗi thì chỉ dòng này nói, các dòng khác vẫn dùng được. Việc đang chờ người xem nổi lên (nền hổ
 * phách, số lớn ở đầu dòng); con số vẫn đứng sau nhãn trong DOM nên trình đọc màn hình nghe tên việc trước.
 */
export function WorkRow({ icon: Icon, label, query, value, note, todo, alert = false, to, onPress }: WorkRowProps) {
  const t = useT()
  const failed = !query.isPending && Boolean(query.error)
  const ready = !query.isPending && !failed
  const waiting = ready && (todo ?? 0) > 0
  const loud = waiting || (ready && alert)
  const detail = query.isPending ? undefined : failed ? dataErrorMessage(query.error, t) : note
  const pressable = Boolean(to || onPress)
  const body = (
    <>
      {waiting ? null : (
        <span
          aria-hidden
          className={cn('flex flex-none items-center justify-center', loud ? 'size-14 rounded-lg bg-amber-500 text-on-primary' : 'size-9 rounded-md bg-tint-slate text-tint-slate-fg')}
        >
          <Icon className={loud ? 'size-7' : 'size-5'} strokeWidth={1.5} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('pointer-coarse:text-body-lg', loud ? 'text-body-lg font-semibold text-ink-strong' : 'text-ink-1')}>{label}</span>
        {detail ? (
          <span className={cn('text-small pointer-coarse:text-body-lg', failed ? 'text-danger' : loud ? 'text-ink-2' : 'text-ink-3')}>{detail}</span>
        ) : null}
      </span>
      {query.isPending ? (
        <Skeleton className="h-5 w-12 flex-none" />
      ) : (
        <span
          className={cn(
            'flex-none tabular-nums',
            waiting
              ? 'order-first grid h-14 min-w-14 place-items-center rounded-lg bg-amber-500 px-2.5 font-display text-display leading-none font-bold text-on-primary'
              : 'text-right font-semibold text-ink-strong pointer-coarse:text-body-lg',
          )}
        >
          {failed ? '—' : (value ?? '—')}
        </span>
      )}
      {!pressable ? null : loud ? (
        <span
          aria-hidden
          className="grid size-9 flex-none place-items-center rounded-md border border-amber-200 bg-bg text-warning transition-colors duration-(--dur-fast) ease-standard group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-on-primary"
        >
          <ArrowRight className="size-4.5" strokeWidth={1.75} />
        </span>
      ) : (
        <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.5} />
      )}
    </>
  )
  const row = cn(ROW, loud ? LOUD : CALM, pressable && PRESSABLE, pressable && (loud ? 'active:bg-amber-200/60' : 'hover:bg-surface active:bg-line-soft'))
  return (
    <li data-needs-you={loud ? '' : undefined} className="border-t border-line-soft first:border-t-0">
      {to ? (
        <Link to={to} className={row}>
          {body}
        </Link>
      ) : onPress ? (
        <button type="button" onClick={onPress} className={cn(row, 'cursor-pointer')}>
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  )
}
