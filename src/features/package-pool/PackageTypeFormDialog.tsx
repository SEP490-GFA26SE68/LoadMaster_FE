import { zodResolver } from '@hookform/resolvers/zod'
import { Shapes } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { FieldMessage } from '@/components/ui/field-styles'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { isUpright, ORIENTATION_CODES } from '@/domain/geometry'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { orientationsFor, type PackageType, type PackageTypeInput } from '@/lib/mock-db'
import {
  EMPTY_PACKAGE_TYPE,
  packageTypeFieldError,
  packageTypeFormSchema,
  toPackageTypeForm,
  toPackageTypeInput,
  uprightOrientations,
  type PackageTypeFormInput,
  type PackageTypeFormValues,
} from './package-type-form'

type NumberField = 'lengthCm' | 'widthCm' | 'heightCm' | 'weightKg' | 'maxTopLoadKg'

/**
 * Thêm / sửa loại kiện (LM-104): tên; D × R × C; khối lượng; hướng đặt; giữ thẳng đứng; hàng dễ vỡ; tải trên tối đa. Cùng trường và
 * cùng quy tắc với form kiện của chuyến (bật giữ thẳng đứng bỏ hướng nằm nghiêng; hàng dễ vỡ thì không đặt gì lên trên).
 * Ba trường của backend (FE-5b-01) là hình chiếu của các ô này: "Cho phép xoay kiện" (`rotationAllowed`) bật khi còn hơn một hướng đặt
 * và tắt nó đưa hướng đặt về riêng `LWH`; `fragile` là công tắc hàng dễ vỡ; `maxStackWeightKg` là ô tải trên — kho ghi cả ba khi lưu.
 * Nơi gọi chỉ gắn hộp thoại khi mở (kèm `key`), nên mỗi lần mở là form mới; kho từ chối thì câu lỗi hiện trong hộp thoại.
 */
export function PackageTypeFormDialog({ type, onClose, onSubmit }: {
  type?: PackageType
  onClose: () => void
  onSubmit: (input: PackageTypeInput) => Promise<void>
}) {
  const t = useT()
  const baseId = useId()
  const [serverError, setServerError] = useState<unknown>(null)
  const form = useForm<PackageTypeFormInput, unknown, PackageTypeFormValues>({
    resolver: zodResolver(packageTypeFormSchema),
    defaultValues: type ? toPackageTypeForm(type) : EMPTY_PACKAGE_TYPE,
  })
  const { control, register, setValue, formState: { errors, isSubmitting } } = form
  const allowed = useWatch({ control, name: 'allowedOrientations' })
  const keepUpright = useWatch({ control, name: 'keepUpright' })
  const fragile = useWatch({ control, name: 'fragile' })

  async function handleValid(values: PackageTypeFormValues) {
    setServerError(null)
    try {
      await onSubmit(toPackageTypeInput(values, type))
    } catch (error) {
      setServerError(error)
    }
  }

  const numeric = (field: NumberField, label: string, suffix: string | undefined, step: string, options: { required?: boolean; disabled?: boolean; hint?: string } = {}) => (
    <Input
      id={`${baseId}-${field}`}
      label={label}
      required={options.required}
      numeric
      suffix={suffix}
      type="number"
      step={step}
      min={0}
      hint={options.hint}
      disabled={options.disabled}
      className="text-left"
      error={packageTypeFieldError(errors[field]?.message, t)}
      {...register(field, { valueAsNumber: true })}
    />
  )

  const legend = (label: string): ReactNode => (
    <>{label}<span aria-hidden className="text-danger"> *</span></>
  )

  return (
    <Dialog open onOpenChange={(open) => (open || isSubmitting ? undefined : onClose())}>
      <DialogContent className="w-150">
        <form noValidate onSubmit={form.handleSubmit(handleValid)}>
          <DialogHeader
            icon={Shapes}
            title={type ? t('sourcing.packageTypes.form.editTitle', { id: type.id }) : t('sourcing.packageTypes.form.createTitle')}
            description={t('sourcing.packageTypes.form.description')}
          />
          <div className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto px-7 pt-5 pb-6">
            <Input
              label={t('sourcing.packageTypes.form.name')}
              required
              placeholder={t('sourcing.packageTypes.form.namePlaceholder')}
              error={packageTypeFieldError(errors.name?.message, t)}
              {...register('name')}
            />
            <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
              {numeric('lengthCm', t('trips.form.length'), 'cm', '0.1', { required: true })}
              {numeric('widthCm', t('trips.form.width'), 'cm', '0.1', { required: true })}
              {numeric('heightCm', t('trips.form.height'), 'cm', '0.1', { required: true })}
              {numeric('weightKg', t('trips.form.weight'), 'kg', '0.01', { required: true })}
            </div>

            <Switch
              label={t('sourcing.packageTypes.form.rotationAllowed')}
              checked={allowed.length > 1}
              onCheckedChange={(checked) => setValue('allowedOrientations', orientationsFor(checked, keepUpright), { shouldValidate: true, shouldDirty: true })}
            />

            <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
              <legend className="mb-2 p-0 text-small font-semibold text-ink-2">{legend(t('trips.form.orientations'))}</legend>
              <div className="grid grid-cols-6 gap-x-3 gap-y-2.5 max-sm:grid-cols-3">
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
                error={packageTypeFieldError(errors.allowedOrientations?.message, t)}
                hint={allowed.length === 1 && allowed[0] === 'LWH' ? t('sourcing.packageTypes.form.rotationOffHint') : keepUpright ? t('trips.form.uprightHint') : undefined}
              />
            </fieldset>

            <Switch
              label={t('trips.form.keepUpright')}
              checked={keepUpright}
              onCheckedChange={(checked) => {
                setValue('keepUpright', checked, { shouldDirty: true })
                if (checked) setValue('allowedOrientations', uprightOrientations(allowed), { shouldValidate: true, shouldDirty: true })
              }}
            />

            <div className="flex flex-col gap-1">
              <Switch
                label={t('sourcing.form.fragile')}
                checked={fragile}
                aria-describedby={`${baseId}-fragile`}
                onCheckedChange={(checked) => {
                  setValue('fragile', checked, { shouldDirty: true })
                  setValue('maxTopLoadKg', checked ? 0 : Number.NaN, { shouldValidate: true, shouldDirty: true })
                }}
              />
              <p id={`${baseId}-fragile`} className="m-0 text-fine text-ink-3">{t('sourcing.form.fragileHint')}</p>
            </div>
            {numeric('maxTopLoadKg', t('sourcing.form.maxTopLoad'), 'kg', '0.01', { disabled: fragile, hint: t('sourcing.form.maxTopLoadHint') })}

            {serverError ? <Banner tone="danger">{dataErrorMessage(serverError, t)}</Banner> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              {t('sourcing.packageTypes.form.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={isSubmitting}>
              {type ? t('sourcing.packageTypes.form.save') : t('sourcing.packageTypes.form.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
