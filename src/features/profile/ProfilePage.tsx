import { useEffect } from 'react'
import { toast } from 'sonner'
import { homeScreen } from '@/app/nav-items'
import { PageHero } from '@/components/PageHero'
import { useAuth, useCurrentUser } from '@/features/auth/AuthProvider'
import { passwordResetPath, ROLE_HOME } from '@/features/auth/landing'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { PasswordForm } from './PasswordForm'
import { ProfileCompanyCard } from './ProfileCompanyCard'
import { ProfileDetailsForm } from './ProfileDetailsForm'
import { ProfileIdentity } from './ProfileIdentity'
import { ProfilePermissionsCard } from './ProfilePermissionsCard'
import { ProfilePreferencesCard } from './ProfilePreferencesCard'
import { ProfileWorkCard } from './ProfileWorkCard'

/**
 * Hồ sơ cá nhân `/ho-so` (LM-096, D-42) — mọi người đã đăng nhập, ở cả hai nguồn: sửa họ tên, số điện thoại và đổi mật khẩu của chính
 * mình. Đăng nhập bằng máy chủ thì hồ sơ được đọc lại lúc mở màn, và có lối "Quên mật khẩu?" gửi mã về email. Mở từ menu tài khoản,
 * không thuộc nhánh nào: nút quay lại cạnh tiêu đề về màn chính của vai trò.
 */
export function ProfilePage() {
  const t = useT()
  const user = useCurrentUser()
  const { source, refreshUser } = useAuth()
  const serverManaged = source === 'keycloak'
  const home = homeScreen(user.role)

  useEffect(() => {
    if (serverManaged) refreshUser().catch((error: unknown) => toast.error(dataErrorMessage(error, t)))
  }, [serverManaged, refreshUser, t])

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('profile.title')}
        description={t('pageHero.profile')}
        back={home ? { to: ROLE_HOME[user.role], label: t('pageHero.backTo', { place: t(home.labelKey) }) } : undefined}
      />

      <main className="min-h-0 flex-1 overflow-y-auto px-shell py-6 max-sm:px-4">
        <div className="grid grid-cols-1 items-start gap-4 pointer-coarse:text-body-lg lg:grid-cols-[300px_minmax(0,1fr)] lg:grid-rows-[auto_1fr_auto] lg:gap-5 2xl:grid-cols-[300px_minmax(0,1fr)_360px]">
          <ProfileIdentity user={user} serverManaged={serverManaged} />
          <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-5 2xl:row-span-3">
            <ProfileDetailsForm key={user.id} user={user} />
            <ProfileWorkCard role={user.role} />
            <PasswordForm key={`${user.id}-mat-khau`} {...(serverManaged ? { forgotPath: passwordResetPath(user.email) } : {})} />
          </div>
          {/* Hai cột: Công ty và Tuỳ chọn đứng dưới form ở cột rộng, chỉ Quyền ở dưới thẻ nhận diện — cả nhóm dồn vào cột 300 px thì cột đó dài
              gấp đôi cột bên. Từ 1.536 px nhóm này là cột thứ ba. */}
          <div className="flex min-w-0 flex-col gap-4 lg:contents 2xl:col-start-3 2xl:row-span-3 2xl:row-start-1 2xl:flex 2xl:gap-5">
            <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-3 lg:gap-5">
              <ProfileCompanyCard user={user} />
              <ProfilePreferencesCard />
            </div>
            <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-2">
              <ProfilePermissionsCard role={user.role} />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
