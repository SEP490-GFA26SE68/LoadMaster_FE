import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { FooterTruck } from '@/features/marketing/footer/FooterTruck'
import { cn } from '@/lib/utils'

/**
 * Nút chính của màn đăng nhập và các bước đăng ký. Trong lúc chờ, nút đổi sang nền tối, chữ dồn trái và một xe tải chạy vào ở nửa phải
 * thay cho vòng quay (`auth.css`); giảm chuyển động thì xe đứng yên. Đang chờ thì nút khoá như nút `loading` thường.
 */
export function RoadButton({
  busy,
  disabled = false,
  busyLabel,
  className,
  children,
}: {
  busy: boolean
  disabled?: boolean
  busyLabel: string
  className?: string
  children: ReactNode
}) {
  return (
    <Button
      type="submit"
      variant="primary"
      disabled={busy || disabled}
      aria-busy={busy}
      className={cn('auth-submit h-12.5 text-body max-lg:h-14 max-lg:text-body-lg pointer-coarse:h-14 pointer-coarse:text-body-lg', className)}
    >
      <span className="relative">{busy ? busyLabel : children}</span>
      {busy ? (
        <span aria-hidden className="auth-submit-road">
          <i />
          <FooterTruck tone="white" />
        </span>
      ) : null}
    </Button>
  )
}
