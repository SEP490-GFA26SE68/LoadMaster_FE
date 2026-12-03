import { ChevronRight, type LucideIcon } from 'lucide-react'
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
  /** Màn của việc này; không có `to` hay `onPress` thì dòng chỉ để đọc. */
  to?: string | undefined
  onPress?: () => void
}

const ROW = 'flex min-h-14 w-full min-w-0 items-center gap-3 px-5 py-2 text-left pointer-coarse:min-h-16'
const PRESSABLE = 'hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'

/** Một dòng của "Công việc của bạn": đọc lỗi thì chỉ dòng này nói, các dòng khác vẫn dùng được. */
export function WorkRow({ icon: Icon, label, query, value, note, to, onPress }: WorkRowProps) {
  const t = useT()
  const failed = !query.isPending && Boolean(query.error)
  const detail = query.isPending ? undefined : failed ? dataErrorMessage(query.error, t) : note
  const body = (
    <>
      <span aria-hidden className="flex size-9 flex-none items-center justify-center rounded-md bg-tint-slate text-tint-slate-fg">
        <Icon className="size-5" strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ink-1 pointer-coarse:text-body-lg">{label}</span>
        {detail ? <span className={cn('text-small pointer-coarse:text-body-lg', failed ? 'text-danger' : 'text-ink-3')}>{detail}</span> : null}
      </span>
      {query.isPending ? (
        <Skeleton className="h-5 w-12 flex-none" />
      ) : (
        <span className="flex-none text-right font-semibold text-ink-strong tabular-nums pointer-coarse:text-body-lg">
          {failed ? '—' : (value ?? '—')}
        </span>
      )}
      {to || onPress ? <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.5} /> : null}
    </>
  )
  return (
    <li className="border-t border-line-soft first:border-t-0">
      {to ? (
        <Link to={to} className={cn(ROW, PRESSABLE)}>
          {body}
        </Link>
      ) : onPress ? (
        <button type="button" onClick={onPress} className={cn(ROW, PRESSABLE, 'cursor-pointer')}>
          {body}
        </button>
      ) : (
        <div className={ROW}>{body}</div>
      )}
    </li>
  )
}
