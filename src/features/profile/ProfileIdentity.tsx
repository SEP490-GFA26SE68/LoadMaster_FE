import { AtSign, BadgeCheck, Building2, Lock, Mail, type LucideIcon } from 'lucide-react'
import { ROLE_ICON } from '@/components/RoleBadge'
import { UserStatusBadge } from '@/features/admin/user-look'
import { useT } from '@/lib/i18n'
import { initialsOf, type User } from '@/types/user'
import { RoleScene } from './RoleScene'
import './profile-badge.css'

/**
 * Thẻ nhận diện của Hồ sơ, dựng như thẻ nhân viên đeo cổ: ảnh chỗ làm việc của vai trò, dải tối mang tên vai trò, chữ viết tắt trong ô vuông
 * bo góc (ảnh đại diện trong nội dung là ô vuông, hình tròn chỉ ở nút tài khoản), họ tên, rồi những thông tin chỉ quản trị viên đổi được
 * (email, kho trực thuộc) kèm icon và câu ghi chú. Email chỉ hiện ở đây, số điện thoại chỉ ở form bên cạnh. Đang hoạt động là chuyện hiển
 * nhiên với người đang đăng nhập nên chỉ trạng thái khác mới hiện. Không thêm lần đăng nhập, thiết bị hay xác thực hai bước: kho không có
 * nguồn cho chúng. Tên đọc từ người dùng của phiên, nên đổi theo sau khi lưu chứ không theo từng phím gõ.
 *
 * `serverManaged` (đăng nhập bằng Keycloak): thông tin là của tài khoản trên máy chủ — thêm tên đăng nhập (khi khác email) và
 * loại tài khoản khi là dùng thử; bỏ kho trực thuộc (backend chưa có kho; giá trị đang có là của tài khoản mẫu đứng thay) và ghi chú nói ai sửa được gì.
 */
export function ProfileIdentity({ user, serverManaged = false }: { user: User; serverManaged?: boolean }) {
  const t = useT()
  const RoleIcon = ROLE_ICON[user.role]
  // Không có giá trị thì không có dòng: người dùng nền tảng không thuộc kho nào (FE-0-03), tài khoản máy chủ có thể chưa có số
  const facts: { label: string; value: string | undefined; icon: LucideIcon }[] = [
    { label: t('profile.identity.email'), value: user.email, icon: Mail },
    ...(serverManaged
      ? [
          { label: t('profile.identity.username'), value: user.username, icon: AtSign },
          { label: t('profile.identity.userType'), value: user.userType === 'TRIAL' ? t('profile.identity.userTypes.TRIAL') : undefined, icon: BadgeCheck },
        ]
      : [{ label: t('profile.identity.depot'), value: user.depot, icon: Building2 }]),
  ]

  return (
    <aside aria-label={t('profile.identity.label')} className="profile-badge relative min-w-0">
      <Lanyard />
      <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-bg shadow-card sm:max-lg:flex-row">
        <div className="flex flex-none flex-col sm:max-lg:w-75">
          <div className="h-38 max-sm:h-30 sm:max-lg:h-auto sm:max-lg:flex-1">
            <RoleScene role={user.role} />
          </div>
          <p className="m-0 flex min-h-13 items-center gap-2 bg-cyan-950 py-2 pr-4 pl-28 font-display text-body-lg leading-5 font-bold text-white sm:max-lg:pl-5">
            <RoleIcon aria-hidden className="size-5 flex-none text-cyan-300" strokeWidth={1.5} />
            <span>{t(`roles.${user.role}`)}</span>
          </p>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 px-5 pb-5 sm:max-lg:pt-5">
          <div className="flex flex-col items-start gap-3">
            <span
              aria-hidden
              data-initials={initialsOf(user.fullName)}
              className="relative -mt-11 grid size-20 flex-none place-items-center rounded-xl border-4 border-bg bg-cyan-100 font-display text-h1 leading-none font-bold text-cyan-800 before:content-[attr(data-initials)] sm:max-lg:mt-0"
            />
            <h2 className="font-display text-h1 leading-8 font-bold tracking-[-0.2px] break-words text-ink-strong font-stretch-106%">{user.fullName}</h2>
            {user.status === 'active' ? null : <UserStatusBadge status={user.status} />}
          </div>

          <dl className="m-0 flex flex-col gap-3 border-t border-line-soft pt-4">
            {facts.filter((fact) => fact.value).map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="flex items-center gap-1.5 text-caption text-ink-3 pointer-coarse:text-body-lg">
                  <Icon aria-hidden className="size-3.5 flex-none pointer-coarse:size-4" strokeWidth={1.5} />
                  {label}
                </dt>
                <dd className="m-0 break-all text-ink-1">{value}</dd>
              </div>
            ))}
          </dl>

          <p className="flex items-start gap-2.5 rounded-md border border-line-soft bg-surface px-3 py-2.5 text-small text-ink-2 pointer-coarse:text-body-lg">
            <Lock aria-hidden className="mt-0.5 size-4 flex-none text-ink-3" strokeWidth={1.5} />
            <span>{serverManaged ? t('profile.identity.serverNote') : t('profile.identity.note')}</span>
          </p>
        </div>
      </div>
    </aside>
  )
}

/** Dây đeo đi từ mép dải trời xuống khe ở đầu thẻ. Ở bề rộng thẻ nằm ngang (640–1.023 px) thì không có dây. */
function Lanyard() {
  return (
    <span aria-hidden className="absolute -top-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center sm:max-lg:hidden">
      <span className="h-6.5 w-6 bg-linear-to-r from-cyan-800 via-cyan-600 to-cyan-800" />
      <span className="h-2 w-8 rounded-[3px] bg-n-500" />
      <span className="-mt-px h-3.5 w-2.5 rounded-b-full bg-n-400" />
      <span className="-mt-2.5 -z-10 h-2.5 w-16 rounded-full bg-cyan-950 ring-1 ring-white/25" />
    </span>
  )
}
