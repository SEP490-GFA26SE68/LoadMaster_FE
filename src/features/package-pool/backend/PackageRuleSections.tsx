import { useEffect, useId, useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Input } from '@/components/ui/Input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { useT } from '@/lib/i18n'
import { NO_PACKAGE_TYPE, orientationValuesOf, type PackageFormValues, type PackageNumberField } from './package-form-schema'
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

/** Bounded optional levels: unset remains undefined, never zero by coercion. */
function PackageLevelSelect({ form, field }: { form: PackageForm; field: 'fragilityLevel' | 'priority' }) {
  const t = useT()
  const id = useId()
  return <Controller control={form.control} name={field} render={({ field: input, fieldState }) => (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{t(`sourcing.form.${field}`)}</FieldLabel>
      <Select value={input.value === undefined ? '__unset__' : String(input.value)}
        onValueChange={(value) => input.onChange(value === '__unset__' ? undefined : Number(value))}>
        <SelectTrigger id={id} ref={input.ref} onBlur={input.onBlur} aria-invalid={fieldState.invalid || undefined}
          aria-describedby={`${id}-message`}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__unset__">{t('sourcing.form.levelUnset')}</SelectItem>
          {input.value !== undefined && (!Number.isInteger(input.value) || input.value < 0 || input.value > 5) && (
            <SelectItem disabled value={String(input.value)}>{String(input.value)} · {t('sourcing.form.levelRange')}</SelectItem>
          )}
          {[0, 1, 2, 3, 4, 5].map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}
        </SelectContent>
      </Select>
      <FieldMessage id={`${id}-message`} error={fieldState.error?.message}
        hint={t(field === 'priority' ? 'sourcing.form.priorityScale' : 'sourcing.form.fragilityScale')} />
    </div>
  )} />
}

/**
 * Hai phần cuối của form kiện (máy chủ): luật xếp (hướng đặt, chỉ đứng thẳng, độ dễ vỡ, xếp chồng, tải đè, số tầng, diện tích tựa) và
 * tối ưu (ưu tiên, bắt buộc xếp, nhóm xếp). Theo dõi hướng đặt ở đây nên chọn hướng không vẽ lại cả hộp thoại. Kiện không gắn loại kiện
 * có khối "Gợi ý quy tắc xếp hàng" (luật cố định, số ước tính) và lý do dưới từng ô vừa điền; gắn loại kiện thì quy tắc theo loại kiện.
 */
export function PackageRuleSections({ form }: { form: PackageForm }) {
  const t = useT()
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

  return (
    <>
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
        <PackageBooleanSelect form={form} field="uprightOnly" />
        {reason('uprightOnly')}
        <PackageLevelSelect form={form} field="fragilityLevel" />
        {reason('fragilityLevel')}
        <RuleConsistencyWarnings control={control} />
      </section>
    </>
  )
}

/** Nullable booleans are not default prohibitions. */
function PackageBooleanSelect({ form, field }: { form: PackageForm; field: 'uprightOnly' | 'stackable' | 'mustLoad' }) {
  const t = useT()
  const id = useId()
  return <Controller control={form.control} name={field} render={({ field: input }) => (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{t(`sourcing.form.${field}`)}</FieldLabel>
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
