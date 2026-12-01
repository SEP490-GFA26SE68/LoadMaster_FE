import { Check } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { PERMISSION_GROUPS } from '@/features/admin/permission-groups'
import { can, permissionsOf } from '@/features/auth/permissions'
import { useT } from '@/lib/i18n'
import type { Role } from '@/types/user'
import { leadingGroups } from './permission-preview'
import { ProfileCard } from './ProfileCard'

/**
 * Những việc vai trò này làm được, theo khu vực và đúng thứ tự của Ma trận quyền; khu vực không có quyền nào thì không có. Danh sách dài
 * (điều phối viên) mở ra vài khu vực đầu, phần còn lại sau một nút.
 */
export function ProfilePermissionsCard({ role }: { role: Role }) {
  const t = useT()
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const count = permissionsOf(role).length
  const groups = PERMISSION_GROUPS.map(({ id, permissions }) => ({
    id,
    granted: permissions.filter((permission) => can(role, permission)),
  })).filter(({ granted }) => granted.length > 0)
  const leading = leadingGroups(groups)

  return (
    <ProfileCard title={t('profile.permissions.title')} description={t('profile.permissions.count', { count })}>
      <ul id={listId} className="m-0 flex list-none flex-col gap-4 p-0">
        {(expanded ? groups : leading).map(({ id, granted }) => (
          <li key={granted[0]}>
            <p className="m-0 text-small font-semibold text-ink-strong pointer-coarse:text-body-lg">{t(`admin.permissions.groups.${id}`)}</p>
            <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0">
              {granted.map((permission) => (
                <li key={permission} className="flex min-w-0 items-start gap-2 text-small text-ink-2 pointer-coarse:text-body-lg">
                  <Check aria-hidden className="mt-0.5 size-4 flex-none text-success" strokeWidth={1.5} />
                  <span>{t(`admin.permissions.labels.${permission}`)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {leading.length < groups.length ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 pointer-coarse:h-14 pointer-coarse:text-body-lg"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('profile.permissions.collapse') : t('profile.permissions.showAll', { count })}
        </Button>
      ) : null}
    </ProfileCard>
  )
}
