import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { Role } from '@/types/user'
import { ROLE_ICON } from './RoleBadge'

/**
 * Vai trò trong bảng: icon của vai trò kèm tên bằng chữ thường, không nền. Cả cột đều có vai trò nên nhãn nền ở mọi dòng chỉ làm rối;
 * `RoleBadge` (có nền) dành cho chỗ đứng một mình — panel chi tiết, hồ sơ. Icon chỉ để nhìn (`aria-hidden`).
 */
export function RoleText({ role, className }: { role: Role; className?: string }) {
  const t = useT()
  const Icon = ROLE_ICON[role]
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 text-text-2', className)}>
      <Icon aria-hidden className="size-3.5 flex-none text-ink-3" strokeWidth={1.5} />
      <span className="truncate">{t(`roles.${role}`)}</span>
    </span>
  )
}
