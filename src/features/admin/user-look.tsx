import { RoleBadge } from '@/components/RoleBadge'
import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { initialsOf, type Role, type UserStatus } from '@/types/user'

/** Tint của ô chữ viết tắt — cùng nghĩa với ô số liệu của trạng thái đó (AGENTS mục 4, V2). */
const THUMB: Record<UserStatus, string> = {
  active: 'bg-tint-blue text-tint-blue-fg',
  suspended: 'bg-tint-amber text-tint-amber-fg',
  flagged: 'bg-tint-rose text-tint-rose-fg',
}

/** Chip của trạng thái khác thường: đã khoá xám — khoá là một trạng thái của tài khoản, không phải cảnh báo —, bị gắn cờ đỏ. Đang hoạt
 * động là bình thường nên chỉ có chữ: cả cột chip xanh thì dòng bị khoá không nổi lên. */
const STATUS_BADGE: Record<Exclude<UserStatus, 'active'>, { tone: 'neutral' | 'danger'; dot: true }> = {
  suspended: { tone: 'neutral', dot: true },
  flagged: { tone: 'danger', dot: true },
}

/**
 * Ô chữ viết tắt của người dùng: vuông bo góc (không tròn — quyết định V2), tô theo trạng thái. Trang trí: tên đầy đủ luôn nằm
 * ngay bên cạnh nên ô ẩn khỏi trình đọc màn hình. `lg` cho đầu panel chi tiết.
 */
export function UserAvatar({ fullName, status, size = 'md' }: { fullName: string; status: UserStatus; size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid flex-none place-items-center rounded-lg font-semibold leading-none',
        size === 'lg' ? 'size-12 text-body' : 'size-9 text-caption',
        THUMB[status],
      )}
    >
      {initialsOf(fullName)}
    </span>
  )
}

/** Vai trò là nhãn ngữ cảnh, không phải trạng thái: dùng chung `RoleBadge` (icon + tên vai trò). */
export function RoleLabel({ role }: { role: Role }) {
  return <RoleBadge role={role} />
}

/** Hoạt động gần nhất: giờ + ngày mono, hoặc "Chưa đăng nhập" khi tài khoản chưa vào lần nào. */
export function LastActive({ value }: { value: string | null }) {
  const t = useT()
  const format = useFormat()
  return value ? (
    <span className="font-mono text-caption text-ink-1">{`${format.time(value)} ${format.date(value)}`}</span>
  ) : (
    <span className="text-caption text-ink-3">{t('admin.users.neverSignedIn')}</span>
  )
}

/** Kho / chi nhánh của người dùng; người dùng nền tảng không thuộc kho nào (FE-0-03) thì nói rõ bằng chữ nhạt, không để ô trống. */
export function UserDepot({ value, className }: { value: string | undefined; className?: string }) {
  const t = useT()
  return value ? (
    <span className={cn('text-ink-1', className)}>{value}</span>
  ) : (
    <span className={cn('text-caption text-ink-3', className)}>{t('admin.users.noDepot')}</span>
  )
}

/**
 * Công ty của người dùng, chỉ quản trị hệ thống thấy (FE-0-08); tài khoản nền tảng không thuộc công ty nào thì nói rõ bằng chữ nhạt.
 * `name` vắng khi kho chưa trả tên công ty: hiện tạm mã công ty, không để ô trống.
 */
export function UserCompany({ companyId, companyName, className }: { companyId: string | undefined; companyName: string | undefined; className?: string }) {
  const t = useT()
  return companyId === undefined ? (
    <span className={cn('text-caption text-ink-3', className)}>{t('admin.users.platformAccount')}</span>
  ) : (
    <span className={cn('text-ink-1', className)}>{companyName ?? companyId}</span>
  )
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const t = useT()
  if (status === 'active') return <span className="text-text-2">{t('admin.users.status.active')}</span>
  const badge = STATUS_BADGE[status]
  return <Badge tone={badge.tone} dot={badge.dot}>{t(`admin.users.status.${status}`)}</Badge>
}
