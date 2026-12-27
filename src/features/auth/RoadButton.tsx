import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { FooterTruck } from '@/features/marketing/footer/FooterTruck'
import { cn } from '@/lib/utils'

/**
 * Nút chính của màn đăng nhập và các bước đăng ký. Trong lúc chờ, nút đổi sang nền tối, chữ dồn trái và một xe tải chạy vào ở nửa phải
 * thay cho vòng quay (`auth.css`); giảm chuyển động thì xe đứng yên. Đang chờ thì nút khoá như nút `loading` thường; trình duyệt bỏ
 * tiêu điểm của nút bị khoá, nên chờ xong mà màn còn đó (máy chủ từ chối) thì nút nhận lại, trừ khi tiêu điểm đã sang chỗ khác.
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
  const button = useRef<HTMLButtonElement>(null)
  const hadFocus = useRef(false)
  useLayoutEffect(() => {
    if (busy) return
    if (hadFocus.current && document.activeElement === document.body) button.current?.focus()
    hadFocus.current = false
  }, [busy])

  return (
    <Button
      ref={button}
      // Hỏi lúc bấm: tới khi nút đã khoá thì trình duyệt không còn nói tiêu điểm từng ở đây
      onClick={() => {
        hadFocus.current = document.activeElement === button.current
      }}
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
