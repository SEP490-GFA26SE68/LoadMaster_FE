import { useMemo, useState, type ReactNode } from 'react'
import { useController, type Control, type FieldPathByValue } from 'react-hook-form'
import { Input } from '@/components/ui/Input'
import { useLocale } from '@/lib/i18n'
import { INTL_LOCALES } from '@/lib/i18n/locale'
import { readNumber } from './number-text'
import type { VehicleFormValues } from './vehicle-form'

/**
 * Ô số của form xe có nhóm nghìn theo ngôn ngữ ("5.000" · "5,000"). Form giữ **số**; chữ đang gõ là bản nháp của riêng ô, rời ô mới viết
 * lại theo dạng chuẩn — chữ chưa đọc được thì giữ nguyên để người dùng sửa.
 */
export function NumberField({ control, name, label, ariaLabel, suffix, hint, className }: {
  control: Control<VehicleFormValues>
  name: FieldPathByValue<VehicleFormValues, number>
  label?: ReactNode
  /** Tên truy cập của ô không có nhãn (ô trong bảng). */
  ariaLabel?: string
  suffix: string
  hint?: ReactNode
  className?: string
}) {
  const { locale } = useLocale()
  const { field: { ref, name: fieldName, value, onChange, onBlur }, fieldState } = useController({ control, name })
  const [draft, setDraft] = useState<string | null>(null)
  const text = useMemo(() => new Intl.NumberFormat(INTL_LOCALES[locale], { maximumFractionDigits: 2 }), [locale])

  return (
    <Input
      ref={ref}
      name={fieldName}
      label={label}
      aria-label={ariaLabel}
      required={label !== undefined}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      numeric
      suffix={suffix}
      hint={hint}
      className={className}
      error={fieldState.error?.message}
      value={draft ?? (Number.isFinite(value) ? text.format(value) : '')}
      onChange={(event) => {
        setDraft(event.target.value)
        onChange(readNumber(event.target.value))
      }}
      onBlur={() => {
        if (Number.isFinite(value)) setDraft(null)
        onBlur()
      }}
    />
  )
}
