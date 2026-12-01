import { AtSign, BadgeCheck, Building2, Lock, Mail, Phone, type LucideIcon } from 'lucide-react'
import { RoleBadge } from '@/components/RoleBadge'
import { UserStatusBadge } from '@/features/admin/user-look'
import { useT } from '@/lib/i18n'
import { phoneText } from '@/lib/phone'
import { initialsOf, type User } from '@/types/user'

/**
 * Thẻ nhận diện của Hồ sơ (V2.3 `HoSo.jpg`): chữ viết tắt trong ô vuông bo góc (ảnh đại diện trong nội dung là ô vuông, hình tròn chỉ ở
 * nút tài khoản), họ tên Archivo, nhãn vai trò, rồi những thông tin chỉ quản trị viên đổi được (email, kho trực thuộc) kèm icon và câu
 * ghi chú. Email chỉ hiện ở đây — form bên cạnh không lặp lại. Không thêm lần đăng nhập, thiết bị hay xác thực hai bước: kho không
 * có nguồn cho chúng. Tên đọc từ người dùng của phiên, nên đổi theo sau khi lưu chứ không theo từng phím gõ.
 *
 * `serverManaged` (đăng nhập bằng Keycloak): thông tin là của tài khoản trên máy chủ — thêm số điện thoại, tên đăng nhập (khi khác email), loại
 * tài khoản; bỏ kho trực thuộc (backend chưa có kho; giá trị đang có là của tài khoản mẫu đứng thay) và ghi chú nói ai sửa được gì.
 */
export function ProfileIdentity({ user, serverManaged = false }: { user: User; serverManaged?: boolean }) {
  const t = useT()
  const phone = phoneText(user.phone)
  // Không có giá trị thì không có dòng: người dùng nền tảng không thuộc kho nào (FE-0-03), tài khoản máy chủ có thể chưa có số
  const facts: { label: string; value: string | undefined; icon: LucideIcon }[] = [
    { label: t('profile.identity.email'), value: user.email, icon: Mail },
    ...(serverManaged
      ? [
          { label: t('profile.identity.phone'), value: phone, icon: Phone },
          { label: t('profile.identity.username'), value: user.username, icon: AtSign },
          { label: t('profile.identity.userType'), value: user.userType && t(`profile.identity.userTypes.${user.userType}`), icon: BadgeCheck },
        ]
      : [{ label: t('profile.identity.depot'), value: user.depot, icon: Building2 }]),
  ]

  return (
    <aside
      aria-label={t('profile.identity.label')}
      className="flex min-w-0 flex-col gap-5 rounded-lg border border-border bg-bg p-5 shadow-card"
    >
      <div className="flex min-w-0 flex-col items-start gap-3">
        <span
          aria-hidden
          className="grid size-16 flex-none place-items-center rounded-xl border border-cyan-200 bg-cyan-50 font-display text-h2 leading-none font-bold text-cyan-800"
        >
          {initialsOf(user.fullName)}
        </span>

        <h2 className="font-display text-h2 leading-7 font-bold tracking-[-0.2px] break-words text-ink-strong font-stretch-106%">
          {user.fullName}
        </h2>

        <div className="flex flex-wrap items-center gap-2 pointer-coarse:[&>span]:min-h-7 pointer-coarse:[&>span]:text-body-lg">
          <RoleBadge role={user.role} />
          <UserStatusBadge status={user.status} />
        </div>
      </div>

      <dl className="m-0 flex flex-col gap-3 border-t border-line-soft pt-4">
        {facts.filter((fact) => fact.value).map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-0.5"
          >
            <dt className="flex items-center gap-1.5 text-caption text-ink-3 pointer-coarse:text-body-lg">
              <Icon
                aria-hidden
                className="size-3.5 flex-none pointer-coarse:size-4"
                strokeWidth={1.5}
              />
              {label}
            </dt>

            <dd className="m-0 break-all text-ink-1">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="flex items-start gap-2.5 rounded-md border border-line-soft bg-surface px-3 py-2.5 text-small text-ink-2 pointer-coarse:text-body-lg">
        <Lock aria-hidden className="mt-0.5 size-4 flex-none text-ink-3" strokeWidth={1.5} />
        <span>{serverManaged ? t('profile.identity.serverNote') : t('profile.identity.note')}</span>
      </p>
    </aside>
  )
}
