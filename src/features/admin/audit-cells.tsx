import { ArrowRight, UserRound, type LucideIcon } from 'lucide-react'
import { RoleText } from '@/components/RoleText'
import { useFormat, useT } from '@/lib/i18n'
import type { Role } from '@/types/user'
import type { AuditChange } from './audit-change'

/** Ô của bảng nhật ký, dùng chung cho kho mẫu (`audit-columns`) và máy chủ (`server-audit-columns`). */

/** Giá trị trước hoặc sau để trống (trường chưa từng có giá trị): hiện gạch thay cho chip rỗng. */
const NO_VALUE = '—'

/**
 * Thời điểm: giờ trên, ngày dưới. Dòng cùng ngày với dòng ngay trên (`previousAt`) không in lại ngày — ngày vẫn nằm trong DOM cho
 * trình đọc màn hình. `previousAt` vắng (dòng đầu trang, bảng không sắp theo thời điểm) thì luôn in ngày.
 */
export function TimeCell({ at, previousAt }: { at: string; previousAt?: string }) {
  const format = useFormat()
  const date = format.date(at)
  const repeated = previousAt !== undefined && format.date(previousAt) === date
  return (
    // Hai dòng nhưng vẫn là một cụm "giờ ngày" khi đọc máy hay chép (khoảng trắng giữa hai phần)
    <span className="flex flex-col font-mono whitespace-nowrap">
      <span className="text-body font-medium text-ink-strong">{format.time(at)}</span>
      {' '}
      <span className={repeated ? 'sr-only' : 'text-caption text-ink-3'}>{date}</span>
    </span>
  )
}

/** Ô chữ tắt 28 px, tên và vai trò; người làm không còn là tài khoản (hệ thống, chưa đăng nhập, đã xoá) thì là icon người trung tính. */
export function ActorCell({ name, initials, role }: { name: string; initials: string | null; role: Role | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden className="grid size-7 flex-none place-items-center rounded-md bg-tint-slate text-micro font-semibold text-tint-slate-fg">
        {initials ?? <UserRound className="size-4" strokeWidth={1.5} />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-ink-strong">{name}</span>
        {/* Khoảng trắng giữ "tên vai trò" khi đọc máy hay chép */}
        {role ? <>{' '}<RoleText role={role} className="text-caption" /></> : null}
      </span>
    </span>
  )
}

/** Icon nói việc thuộc nhóm nào, luôn xám; nền đỏ chỉ cho xoá, khoá, huỷ (`isRemovalAction`) — thứ người đọc nhật ký tìm. */
export function ActionCell({ icon: Icon, action, removal }: { icon: LucideIcon; action: string; removal: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden
        className={`grid size-8 flex-none place-items-center rounded-md ${removal ? 'bg-red-50 text-red-700' : 'bg-tint-slate text-tint-slate-fg'}`}
      >
        <Icon className="size-4" strokeWidth={1.5} />
      </span>
      <span className="line-clamp-2 whitespace-normal font-medium text-ink-1">{action}</span>
    </span>
  )
}

/**
 * Chi tiết của sự kiện. Sự kiện sửa một giá trị (`before` + `after`) hiện chip "80 → 86" cạnh tên trường; chữ đầy đủ ("Trước: …")
 * vẫn nằm ở `title` và ở bản đọc cho trình đọc màn hình. Sự kiện khác hiện chuỗi tham số.
 */
export function DetailsCell({ details, change }: { details: string; change: AuditChange | null }) {
  return (
    <span className="line-clamp-2 whitespace-normal text-ink-2" title={details}>
      {change === null ? details : (
        <>
          {change.rest ? <>{change.rest}{' · '}</> : null}
          {change.field ? <>{change.field}{' '}</> : null}
          <ChangeChip change={change} />
        </>
      )}
    </span>
  )
}

function ChangeChip({ change }: { change: AuditChange }) {
  const t = useT()
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-tint-slate px-1.5 align-middle font-mono text-caption text-ink-3">
      <span aria-hidden className="inline-flex items-center gap-1">
        <span>{change.before || NO_VALUE}</span>
        <ArrowRight className="size-3 flex-none" strokeWidth={1.5} />
        <span className="font-semibold text-ink-strong">{change.after || NO_VALUE}</span>
      </span>
      <span className="sr-only">{t('audit.log.change', { before: change.before || NO_VALUE, after: change.after || NO_VALUE })}</span>
    </span>
  )
}
