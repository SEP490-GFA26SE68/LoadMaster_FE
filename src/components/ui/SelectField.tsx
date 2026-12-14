import { useId, type ReactNode } from 'react'
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './Select'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FieldLabel, FieldMessage } from './field-styles'

/** `disabled`: hiện trong danh sách nhưng không chọn được — nhãn tự nói lý do (xe đang bảo dưỡng, LM-088). */
export type SelectOption = { value: string; label: string; disabled?: boolean }

/**
 * Select nối vào react-hook-form. Radix Select không phải input gốc nên phải
 * đi qua Controller thay vì register (AGENTS.md mục 9: mọi form dùng RHF). `TTransformed`: form có schema biến đổi giá trị lúc gửi
 * (`useForm<Input, unknown, Output>`) vẫn truyền thẳng `form.control`.
 */
export function SelectField<TValues extends FieldValues, TContext = unknown, TTransformed = TValues>({
  control,
  name,
  label,
  options,
  placeholder,
  hint,
  error,
  required,
  className,
  disabled = false,
}: {
  control: Control<TValues, TContext, TTransformed>
  name: FieldPath<TValues>
  label: ReactNode
  options: readonly SelectOption[]
  placeholder?: string
  hint?: ReactNode
  /** Lỗi được form dịch từ khoá từ điển của schema. */
  error?: string
  /** Dấu * sau nhãn (`aria-hidden`) và `aria-required` trên ô — như `Input required`. */
  required?: boolean
  className?: string
  disabled?: boolean
}) {
  const id = useId()
  const messageId = `${id}-message`
  const t = useT()

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const message = error ?? fieldState.error?.message
        return (
          <div className={cn('flex flex-col gap-1.5', className)}>
            <FieldLabel htmlFor={id} required={required}>{label}</FieldLabel>
            <Select value={field.value ?? ''} onValueChange={field.onChange} disabled={disabled}>
              <SelectTrigger
                id={id}
                ref={field.ref}
                onBlur={field.onBlur}
                aria-invalid={message ? true : undefined}
                aria-required={required || undefined}
                // Gợi ý và lỗi đọc cùng ô, như `Input` và `Textarea`
                aria-describedby={message || hint ? messageId : undefined}
              >
                <SelectValue placeholder={placeholder ?? t('common.selectPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldMessage id={messageId} error={message} hint={hint} />
          </div>
        )
      }}
    />
  )
}

/** Đổi bảng nhãn dạng Record thành danh sách option cho SelectField. */
export function optionsFromLabels<T extends string>(
  labels: Record<T, string>,
): SelectOption[] {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  }))
}
