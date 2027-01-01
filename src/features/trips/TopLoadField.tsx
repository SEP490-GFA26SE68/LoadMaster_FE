import { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { UNLIMITED_TOP_LOAD_KG } from '@/domain/cargo'
import { useT } from '@/lib/i18n'

/**
 * Ô "Tải trên tối đa" của form kiện: để trống là không giới hạn (model của Spec ghi `UNLIMITED_TOP_LOAD_KG`), 0 là không đặt gì lên
 * trên. Hàng dễ vỡ thì ô khoá ở 0. Giữ chữ đang gõ tại chỗ để ô không đổi chữ dưới tay người nhập.
 */
export function TopLoadField({ valueKg, fragile, error, onChange }: {
  valueKg: number
  fragile: boolean
  error?: string
  /** `null` là để trống; `NaN` là chữ không đọc được thành số (schema báo lỗi). */
  onChange: (kg: number | null) => void
}) {
  const t = useT()
  const [typed, setTyped] = useState('')
  const typedKg = typed === '' ? UNLIMITED_TOP_LOAD_KG : Number(typed)
  const stored = Number.isNaN(valueKg) || valueKg >= UNLIMITED_TOP_LOAD_KG ? '' : String(valueKg)
  return (
    <Input
      label={t('sourcing.form.maxTopLoad')}
      hint={t('sourcing.form.maxTopLoadHint')}
      error={error}
      numeric
      suffix="kg"
      type="number"
      step="0.01"
      min="0"
      disabled={fragile}
      className="text-left"
      value={typedKg === valueKg ? typed : stored}
      onChange={(event) => {
        const { value, validity } = event.target
        setTyped(value)
        onChange(validity.badInput ? Number.NaN : value === '' ? null : Number(value))
      }}
    />
  )
}
