import { useId, type ReactNode } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { Textarea } from '@/components/ui/Textarea'
import { isFragile } from '@/domain/cargo'
import { ORIENTATION_CODES, isUpright } from '@/domain/geometry'
import type { CargoPackage } from '@/domain/models'
import { useT } from '@/lib/i18n'
import { PackageClassSelect } from './PackageClassSelect'
import { packageFieldError } from './package-form-errors'
import { PackageStopSelect } from './PackageStopSelect'
import { TopLoadField } from './TopLoadField'
import type { StopRow } from './trip-summary'

type NumericField = 'lengthCm' | 'widthCm' | 'heightCm' | 'weightKg' | 'quantity'

/** Dấu * của trường bắt buộc (V2.3 `.rq`), chỉ để nhìn: ô nhập mang `aria-required` thay cho nó. */
const REQUIRED_MARK = <span aria-hidden className="text-small font-semibold text-danger"> *</span>

/** Legend có dấu * (hướng đặt). */
function required(label: string): ReactNode {
  return <>{label}{REQUIRED_MARK}</>
}

/**
 * Các trường của form kiện (LM-045, V2.3 `ChiTietChuyenKienDayDu`): tên; D/R/C; khối lượng, số lượng; hướng đặt; giữ thẳng đứng; hàng
 * dễ vỡ; tải trên tối đa (để trống là không giới hạn); điểm giao có mốc màu; loại hàng (FE-3b-07); ghi chú. Đồng bộ giữa các ô nằm ở
 * `PackageFormPanel`. Trường không có ô nhập (số tầng, tỷ lệ đỡ đáy, ưu tiên, bắt buộc xếp, nhóm) giữ giá trị kiện đang có.
 */
export function PackageFormFields({ form, stops, onKeepUprightChange, onFragileChange, onTopLoadChange }: {
  form: UseFormReturn<CargoPackage>
  stops: readonly StopRow[]
  /** D-25: bật giữ thẳng đứng bỏ các hướng nằm nghiêng (panel xử lý). */
  onKeepUprightChange: (checked: boolean) => void
  /** Hàng dễ vỡ thì tải trên là 0; tải trên `null` là không giới hạn (panel đổi sang ba trường của Spec). */
  onFragileChange: (checked: boolean) => void
  onTopLoadChange: (kg: number | null) => void
}) {
  const t = useT()
  const { control, register, setValue, formState: { errors } } = form
  const allowed = useWatch({ control, name: 'allowedOrientations' })
  const keepUpright = useWatch({ control, name: 'keepUpright' })
  const fragility = useWatch({ control, name: 'fragilityLevel' })
  const maxTopLoadKg = useWatch({ control, name: 'maxTopLoadKg' })
  const fragile = isFragile({ fragilityLevel: fragility })

  const baseId = useId()

  const numeric = (field: NumericField, label: string, suffix: string, step: string,
    options: { isRequired?: boolean } = {}) => {
    const input = (
    <Input
      id={`${baseId}-${field}`}
      label={options.isRequired ? undefined : label}
      aria-required={options.isRequired || undefined}
      numeric
      suffix={suffix || undefined}
      type="number"
      step={step}
      error={packageFieldError(errors[field]?.message, t)}
      // V2.3: số trong form canh trái như ô chữ; vẫn mono cho số đo (AGENTS mục 4)
      className="text-left"
      {...register(field, { valueAsNumber: true })}
    />
    )
    if (!options.isRequired) return input
    // Dấu * nằm ngoài <label>: tên của ô là đúng chữ nhãn ("Dài", không phải "Dài *") với mọi cách tính nhãn
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="flex gap-1">
          <FieldLabel htmlFor={`${baseId}-${field}`}>{label}</FieldLabel>
          {REQUIRED_MARK}
        </span>
        {input}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3.5">
      <Input label={t('trips.form.name')} error={packageFieldError(errors.name?.message, t)} {...register('name')} />

      <div className="grid grid-cols-3 gap-2.5">
        {numeric('lengthCm', t('trips.form.length'), 'cm', '0.1', { isRequired: true })}
        {numeric('widthCm', t('trips.form.width'), 'cm', '0.1', { isRequired: true })}
        {numeric('heightCm', t('trips.form.height'), 'cm', '0.1', { isRequired: true })}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {numeric('weightKg', t('trips.form.weight'), 'kg', '0.01', { isRequired: true })}
        {numeric('quantity', t('trips.form.quantity'), '', '1', { isRequired: true })}
      </div>

      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-small font-semibold text-ink-2">{required(t('trips.form.orientations'))}</legend>
        <div className="grid grid-cols-3 gap-x-3 gap-y-2.5">
          {ORIENTATION_CODES.map((code) => (
            <Checkbox
              key={code}
              label={<span className="font-mono text-small">{code}</span>}
              disabled={keepUpright && !isUpright(code)}
              checked={allowed.includes(code)}
              onCheckedChange={(checked) => setValue(
                'allowedOrientations',
                checked === true ? [...allowed, code] : allowed.filter((item) => item !== code),
                { shouldValidate: true, shouldDirty: true },
              )}
            />
          ))}
        </div>
        <FieldMessage
          error={packageFieldError(errors.allowedOrientations?.message, t)}
          hint={keepUpright ? t('trips.form.uprightHint') : undefined}
        />
      </fieldset>

      <Switch label={t('trips.form.keepUpright')} checked={keepUpright} onCheckedChange={onKeepUprightChange} />

      <div className="flex flex-col gap-1.5">
        <Switch label={t('sourcing.form.fragile')} checked={fragile} onCheckedChange={onFragileChange} aria-describedby={`${baseId}-fragile-hint`} />
        <p id={`${baseId}-fragile-hint`} className="m-0 text-fine text-ink-3">{t('sourcing.form.fragileHint')}</p>
      </div>

      <TopLoadField
        valueKg={maxTopLoadKg}
        fragile={fragile}
        error={packageFieldError(errors.maxTopLoadKg?.message, t)}
        onChange={onTopLoadChange}
      />

      <PackageStopSelect control={control} stops={stops} label={t('trips.form.deliveryStop')} />

      <PackageClassSelect control={control} label={t('trips.form.handlingClass')} hint={t('trips.form.handlingClassHint')} />

      <Textarea
        label={<>{t('trips.form.notes')} <span className="font-normal text-ink-3">{t('trips.form.optional')}</span></>}
        rows={3}
        {...register('notes')}
      />
    </div>
  )
}
