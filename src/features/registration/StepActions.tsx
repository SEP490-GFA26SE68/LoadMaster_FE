import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { AUTH_FIELD } from '@/features/auth/auth-controls'
import { RoadButton } from '@/features/auth/RoadButton'
import { cn } from '@/lib/utils'

/** Hàng nút cuối mỗi bước: lùi bên trái (nút phụ), việc của bước bên phải (nút chính duy nhất). Điện thoại xếp dọc, nút chính ở trên. */
export function StepActions({
  back,
  submit,
  submitting,
  busy,
  locked,
  disabled,
}: {
  back: { label: string } & ({ to: string } | { onClick: () => void })
  submit: string
  submitting: string
  /** Chính nút này đang chạy. */
  busy: boolean
  /** Một việc khác của bước đang chạy (gửi lại mã). */
  locked?: boolean
  disabled?: boolean
}) {
  const backClass = cn(AUTH_FIELD, 'auth-back')
  const icon = <ChevronLeft aria-hidden strokeWidth={1.75} />
  return (
    <div className="mt-6.5 flex items-center justify-between gap-3 max-[480px]:flex-col-reverse max-[480px]:items-stretch">
      {'to' in back ? (
        <Button asChild variant="secondary" className={backClass}>
          <Link to={back.to}>
            {icon}
            {back.label}
          </Link>
        </Button>
      ) : (
        <Button type="button" variant="secondary" onClick={back.onClick} disabled={busy || locked} className={backClass}>
          {icon}
          {back.label}
        </Button>
      )}
      <RoadButton busy={busy} disabled={disabled || locked} busyLabel={submitting} className={cn(AUTH_FIELD, 'px-6 lg:px-5', busy && 'min-w-72')}>
        {submit}
      </RoadButton>
    </div>
  )
}
