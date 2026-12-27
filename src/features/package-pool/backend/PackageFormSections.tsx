import type { UseFormReturn } from 'react-hook-form'

import { Banner } from '@/components/Banner'
import { Input } from '@/components/ui/Input'
import { SelectField, type SelectOption } from '@/components/ui/SelectField'
import { HANDLING_CLASSES } from '@/domain/models'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { FleetFitWarning } from './FleetFitWarning'
import type { PackageFormValues } from './package-form-schema'
import type { PackageType } from './package-types-api'
import { PackageNumberInput } from './PackageRuleSections'
import { PackagingKindField } from './PackagingKindField'

type FormProp = { form: UseFormReturn<PackageFormValues> }

/** Phần đầu của form kiện: yêu cầu giao (chỉ khi thêm), mã, tên, loại kiện, loại hàng, bao bì, điểm đến. */
export function PackageBasicSection({
  form, isEditing, lockedCodeCount, typeOptions, typesError, requirementOptions, requirementsPending, requirementsError,
}: FormProp & {
  isEditing: boolean
  /** Sửa cả nhóm cùng mã gốc: ô mã khoá lại, kèm số kiện của nhóm. */
  lockedCodeCount?: number
  typeOptions: SelectOption[]
  typesError: Error | null
  requirementOptions: SelectOption[]
  requirementsPending: boolean
  requirementsError: Error | null
}) {
  const t = useT()
  const { control, register, formState: { errors } } = form
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">{t('sourcing.form.basicInformation')}</h3>

      {!isEditing && (
        <div className="flex flex-col gap-2">
          <SelectField
            control={control}
            name="deliveryRequirementId"
            label={t('sourcing.server.form.requirement')}
            options={requirementOptions}
            disabled={requirementsPending}
          />
          {requirementsError && <Banner tone="danger">{dataErrorMessage(requirementsError, t)}</Banner>}
        </div>
      )}

      <Input
        label={t('sourcing.form.packageCode')}
        placeholder={t('sourcing.form.packageCodePlaceholder')}
        hint={t('sourcing.form.packageCodeHint')}
        className="font-mono"
        error={errors.packageCode?.message}
        {...register('packageCode')}
        disabled={lockedCodeCount !== undefined}
      />
      {lockedCodeCount !== undefined ? (
        <p className="text-fine text-ink-3">{t('sourcing.form.packageCodeLockedHint', { count: lockedCodeCount })}</p>
      ) : null}
      <Input label={t('sourcing.form.packageName')} error={errors.packageName?.message} {...register('packageName')} />
      {!isEditing && <PackageNumberInput form={form} field="quantity" label={t('sourcing.form.quantity')} suffix="" step="1" />}
      <SelectField control={control} name="packageTypeId" label={t('sourcing.form.packageType')} options={typeOptions} />
      {errors.packageTypeId?.message && (
        <p role="alert" className="text-fine text-danger">{errors.packageTypeId.message}</p>
      )}
      {typesError && <Banner tone="danger">{dataErrorMessage(typesError, t)}</Banner>}
      <SelectField
        control={control}
        name="handlingClass"
        label={t('sourcing.form.handlingClass')}
        options={HANDLING_CLASSES.map((value) => ({ value, label: t(`common.handlingClasses.${value}`) }))}
      />
      <PackagingKindField form={form} />
      <Input label={t('sourcing.form.destination')} required error={errors.destination?.message} {...register('destination')} />
      <Input label={t('sourcing.form.note')} {...register('note')} />
    </section>
  )
}

/** Kích thước và khối lượng của kiện; gắn loại kiện thì kích thước theo loại nên các ô đó khoá. */
export function PackageDimensionSection({ form, selectedType, fixed }: FormProp & { selectedType?: PackageType; fixed: boolean }) {
  const t = useT()
  const format = useFormat()
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">{t('sourcing.form.dimensions')}</h3>
      <div className="grid grid-cols-2 gap-3">
        <PackageNumberInput form={form} field="lengthCm" label={t('trips.form.length')} suffix="cm" step="0.01" disabled={fixed} />
        <PackageNumberInput form={form} field="widthCm" label={t('trips.form.width')} suffix="cm" step="0.01" disabled={fixed} />
        <PackageNumberInput form={form} field="heightCm" label={t('trips.form.height')} suffix="cm" step="0.01" disabled={fixed} />
        <PackageNumberInput form={form} field="weightKg" label={t('trips.form.weight')} suffix="kg" step="0.01" />
      </div>
      {selectedType && (
        <p className="text-fine text-ink-3">
          {t('sourcing.form.fixedDimensions')}:{' '}
          {format.dimensions(selectedType.lengthCm, selectedType.widthCm, selectedType.heightCm)}
        </p>
      )}
      <FleetFitWarning control={form.control} />
    </section>
  )
}
