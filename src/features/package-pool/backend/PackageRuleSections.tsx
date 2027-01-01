import { useEffect, useId, useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Input } from '@/components/ui/Input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { FieldLabel } from '@/components/ui/field-styles'
import { useFormat, useT } from '@/lib/i18n'
import { topLoadText } from '@/lib/top-load-text'
import { NO_PACKAGE_TYPE, orientationValuesOf, type PackageFormValues, type PackageNumberField } from './package-form-schema'
import type { PackageType } from './package-types-api'
import type { PackingSuggestion, SuggestionField } from './packing-suggestion'
import { PackageOrientationPicker } from './PackageOrientationPicker'
import { RuleConsistencyWarnings, SuggestionReasonLine } from './PackingRuleHints'
import { PackingSuggestionPanel } from './PackingSuggestionPanel'

type PackageForm = UseFormReturn<PackageFormValues>

/** Ô số của form kiện (máy chủ): để trống là không có giá trị, không phải 0. */
export function PackageNumberInput({ form, field, label, hint, suffix = '', step = '1', disabled = false }: {
  form: PackageForm
  field: PackageNumberField
  label: string
  hint?: string
  suffix?: string
  step?: string
  disabled?: boolean
}) {
  return (
    <Input
      label={label}
      hint={hint}
      numeric
      suffix={suffix}
      type="number"
      step={step}
      min={0}
      disabled={disabled}
      className="text-left"
      error={form.formState.errors[field]?.message}
      {...form.register(field, { setValueAs: (value: string) => (value === '' || value == null ? undefined : Number(value)) })}
    />
  )
}

/**
 * Phần "Quy tắc xếp hàng" của form kiện (máy chủ): hướng đặt, giữ thẳng đứng, một công tắc "Hàng dễ vỡ" (không đặt gì lên trên) và "Tải
 * trên tối đa" (để trống là không giới hạn, 0 là không đặt gì lên trên; có loại kiện thì để trống là theo loại). Theo dõi hướng đặt ở đây
 * nên chọn hướng không vẽ lại cả hộp thoại. Kiện không gắn loại kiện có khối "Gợi ý quy tắc xếp hàng" (luật cố định, số ước tính) và lý do
 * dưới từng ô vừa điền.
 */
export function PackageRuleSections({ form, selectedType }: {
  form: PackageForm
  selectedType?: Pick<PackageType, 'isFragile' | 'maxStackWeightKg'>
}) {
  const t = useT()
  const format = useFormat()
  const { control, setValue, formState: { errors } } = form
  const selectedOrientations = useWatch({ control, name: 'orientation' })
  const uprightOnly = useWatch({ control, name: 'uprightOnly' })
  const orientationValues = orientationValuesOf(selectedOrientations)
  const hasPackageType = useWatch({ control, name: 'packageTypeId' }) !== NO_PACKAGE_TYPE
  const [filled, setFilled] = useState<PackingSuggestion | null>(null)
  const suggestion = hasPackageType ? null : filled
  const reason = (field: SuggestionField) => <SuggestionReasonLine control={control} field={field} suggestion={suggestion} />

  function updateOrientations(values: number[]) {
    const sorted = [...new Set(values)].sort((a, b) => a - b)
    setValue('orientation', sorted.join(','), { shouldValidate: true, shouldDirty: true })
  }

  function toggleOrientation(value: number) {
    if (uprightOnly) return
    if (orientationValues.includes(value)) updateOrientations(orientationValues.filter((item) => item !== value))
    else updateOrientations([...orientationValues, value])
  }

  useEffect(() => {
    if (uprightOnly && form.getFieldState('uprightOnly').isDirty) setValue('orientation', '0,2', { shouldValidate: true, shouldDirty: true })
  }, [uprightOnly, setValue, form])

  const topLoadHint = selectedType
    ? t('sourcing.form.maxTopLoadTypeHint', { limit: topLoadText(selectedType.isFragile ? 0 : selectedType.maxStackWeightKg, t, format) })
    : t('sourcing.form.maxTopLoadHint')

  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">{t('sourcing.form.packingRules')}</h3>
      <p className="text-small text-ink-2 pointer-coarse:text-body-lg">{t('sourcing.form.packingRulesHint')}</p>
      {hasPackageType ? null : <PackingSuggestionPanel form={form} onFilled={setFilled} />}
      <PackageOrientationPicker
        values={orientationValues}
        uprightOnly={uprightOnly === true}
        error={errors.orientation?.message}
        onToggle={toggleOrientation}
        onSelect={updateOrientations}
      />
      {reason('orientation')}
      <UprightSelect form={form} />
      {reason('uprightOnly')}
      <FragileSwitch form={form} typeFragile={selectedType?.isFragile === true} />
      {reason('fragile')}
      <PackageNumberInput form={form} field="maxTopLoadKg" label={t('sourcing.form.maxTopLoad')} suffix="kg" step="0.01" hint={topLoadHint} />
      {reason('maxTopLoadKg')}
      <RuleConsistencyWarnings control={control} />
    </section>
  )
}

/** "Hàng dễ vỡ": bật là không đặt gì lên trên kiện. Loại kiện đã dễ vỡ thì tắt ở kiện không gỡ được, màn nói rõ. */
function FragileSwitch({ form, typeFragile }: { form: PackageForm; typeFragile: boolean }) {
  const t = useT()
  const id = useId()
  return <Controller control={form.control} name="fragile" render={({ field }) => (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-10 items-center pointer-coarse:min-h-14 pointer-coarse:text-body-lg">
        <Switch label={t('sourcing.form.fragile')} checked={field.value} onCheckedChange={field.onChange} aria-describedby={id} />
      </div>
      <p id={id} className="text-fine text-ink-3 pointer-coarse:text-body-lg">
        {t(typeFragile ? 'sourcing.form.typeFragile' : 'sourcing.form.fragileHint')}
      </p>
    </div>
  )} />
}

/** "Giữ thẳng đứng": chưa cấu hình khác với "Không". */
function UprightSelect({ form }: { form: PackageForm }) {
  const t = useT()
  const id = useId()
  return <Controller control={form.control} name="uprightOnly" render={({ field: input }) => (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{t('sourcing.form.uprightOnly')}</FieldLabel>
      <Select value={input.value === null ? '__unset__' : String(input.value)}
        onValueChange={(value) => input.onChange(value === '__unset__' ? null : value === 'true')}>
        <SelectTrigger id={id} ref={input.ref} onBlur={input.onBlur}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__unset__">{t('sourcing.server.import.packingUnset')}</SelectItem>
          <SelectItem value="true">{t('common.yes')}</SelectItem>
          <SelectItem value="false">{t('common.no')}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )} />
}
