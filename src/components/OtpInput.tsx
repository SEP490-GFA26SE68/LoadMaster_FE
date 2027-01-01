import { useId, type FocusEventHandler, type Ref } from 'react'
import { FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { cn } from '@/lib/utils'

const LENGTH = 6
const CELLS = Array.from({ length: LENGTH }, (_, index) => index)

type OtpInputProps = {
  label: string
  value: string
  onChange: (digits: string) => void
  onBlur?: FocusEventHandler<HTMLInputElement>
  error?: string
  disabled?: boolean
  autoFocus?: boolean
  id?: string
  name?: string
  ref?: Ref<HTMLInputElement>
}

/**
 * Ô mã xác nhận 6 chữ số gửi qua email, dùng chung cho đăng ký và đặt mật khẩu mới. Nhìn là sáu ô, thật ra là **một** ô nhập trong suốt phủ
 * lên trên: gõ, dán cả mã, tự điền của điện thoại và trình đọc màn hình đều như ô thường. Con trỏ luôn ở cuối, nên ô đang chờ số kế tiếp là
 * ô mang quầng focus. Chỉ nhận chữ số — dán "482 913" thành 482913.
 */
export function OtpInput({ label, value, onChange, error, disabled, id, ...props }: OtpInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const messageId = `${inputId}-mo-ta`
  const active = Math.min(value.length, LENGTH - 1)

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <div className="group/otp relative grid max-w-97 grid-cols-6 gap-2.5 max-sm:gap-1.5">
        {CELLS.map((index) => (
          <span
            key={index}
            aria-hidden
            className={cn(
              'grid h-16 min-w-0 place-items-center rounded-lg border bg-bg font-mono text-[26px] font-semibold text-ink-strong transition-[border-color,background-color,box-shadow] duration-(--dur-fast)',
              error ? 'border-red-500' : value[index] ? 'border-cyan-500 bg-primary-bg' : 'border-line-strong',
              index === active && 'group-focus-within/otp:border-cyan-500 group-focus-within/otp:shadow-focus',
              disabled && 'border-n-200 bg-n-50 text-n-600',
            )}
          >
            {value[index] ?? ''}
          </span>
        ))}
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, LENGTH))}
          onSelect={(event) => {
            const field = event.currentTarget
            if (field.selectionStart === field.selectionEnd && field.selectionEnd !== field.value.length) {
              field.setSelectionRange(field.value.length, field.value.length)
            }
          }}
          className="absolute inset-0 size-full cursor-text opacity-0 disabled:cursor-not-allowed"
          {...props}
        />
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  )
}
