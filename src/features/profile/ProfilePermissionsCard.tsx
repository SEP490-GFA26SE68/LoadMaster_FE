import { Check } from 'lucide-react'
import { PERMISSION_GROUPS } from '@/features/admin/permission-groups'
import { can, permissionsOf } from '@/features/auth/permissions'
import { useT } from '@/lib/i18n'
import type { Role } from '@/types/user'
import { ProfileCard } from './ProfileCard'

/** Những việc vai trò này làm được, theo khu vực và đúng thứ tự của Ma trận quyền; khu vực không có quyền nào thì không có. */
export function ProfilePermissionsCard({ role }: { role: Role }) {
  const t = useT()
  const groups = PERMISSION_GROUPS.map(({ id, permissions }) => ({
    id,
    granted: permissions.filter((permission) => can(role, permission)),
  })).filter(({ granted }) => granted.length > 0)

  return (
    <ProfileCard title={t('profile.permissions.title')} description={t('profile.permissions.count', { count: permissionsOf(role).length })}>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {groups.map(({ id, granted }) => (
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
    </ProfileCard>
  )
}
