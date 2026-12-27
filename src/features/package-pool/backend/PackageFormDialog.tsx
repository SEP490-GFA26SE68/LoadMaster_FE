import { zodResolver } from '@hookform/resolvers/zod'
import { Layers, PackagePlus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch, type FieldErrors } from 'react-hook-form'

import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'

import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import {
  createPackageSchema,
  NO_PACKAGE_TYPE,
  packageFormDefaults,
  packageInputOf,
  type PackageFormValues,
} from './package-form-schema'
import type { CargoPackage, PackageSourceGroupUpdate } from './packages-api'
import { packageErrorField, packageErrorMessage } from './package-error-field'
import { PackageBasicSection, PackageDimensionSection } from './PackageFormSections'
import { PackageRuleSections } from './PackageRuleSections'
import {
  useCreateCargoPackagesMutation,
  useUpdateCargoPackageMutation,
  useUpdateCargoPackagesBySourceMutation,
  usePackageTypesQuery,
} from './usePackagePoolQuery'

type PackageFormDialogProps = {
  onClose: () => void
  onDone: (created: CargoPackage[]) => void

  // Có giá trị khi chỉnh sửa một kiện.
  editPackage?: CargoPackage
  onUpdated?: (updated: CargoPackage) => void
  /** Sửa thông số mọi kiện cùng mã gốc; giữ nguyên chỉnh sửa từng kiện. */
  editBatch?: boolean
  onBatchUpdated?: (result: PackageSourceGroupUpdate) => void
}

export function PackageFormDialog({
  onClose,
  onDone,
  editPackage,
  onUpdated,
  editBatch = false,
  onBatchUpdated,
}: PackageFormDialogProps) {
  const t = useT()
  const isEditing = editPackage !== undefined
  const sourceGroupSize = editPackage?.sourceGroupSize ?? 1
  const format = useFormat()
  const schema = useMemo(() => createPackageSchema(t, isEditing, format), [t, isEditing, format])

  const typesQuery = usePackageTypesQuery(0, 100)
  const create = useCreateCargoPackagesMutation()
  const update = useUpdateCargoPackageMutation()
  const updateBatch = useUpdateCargoPackagesBySourceMutation()

  const requirementsQuery = useRequirementsQuery({ enabled: !isEditing })

  const availableRequirements = (requirementsQuery.data ?? []).filter((row) => row.requirement.status === 'PENDING' && !row.requirement.tripId)

  const requirementOptions = [
    { value: '', label: t('sourcing.server.form.chooseRequirement') },
    ...availableRequirements.map((row) => ({
      value: row.requirement.id,
      label: [
        `#${row.requirement.id}`,
        row.requirement.customerName ?? t('sourcing.server.noCustomerName'),
        row.requirement.destinationName,
        t('sourcing.server.packageCount', { received: row.requirement.receivedPackageCount ?? 0, expected: row.requirement.expectedPackageCount ?? '—' }),
      ].join(' · '),
    })),
  ]
  const isSaving = create.isPending || update.isPending || updateBatch.isPending
  const saveError = create.error ?? update.error ?? updateBatch.error

  const form = useForm<PackageFormValues>({
    resolver: zodResolver(schema),
    defaultValues: packageFormDefaults(
      editPackage && editBatch
        ? { ...editPackage, customerPackageCode: editPackage.sourcePackageCode || editPackage.packageCode }
        : editPackage,
    ),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: false,
  })

  const { control, setValue, handleSubmit, formState: { dirtyFields } } = form
  const formElement = useRef<HTMLFormElement>(null)
  /** Lý do chưa lưu được mà không ô nào trên form mang: nói ra ở banner, không để nút Lưu im lặng. */
  const [hiddenReasons, setHiddenReasons] = useState<string[]>([])
  function showFirstError(reasons: string[]) {
    requestAnimationFrame(() => {
      const input = formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
      if (!input) return setHiddenReasons([...new Set(reasons)])
      input.focus()
      input.scrollIntoView?.({ block: 'nearest' })
    })
  }
  function rejectField(field: keyof PackageFormValues, type: 'manual' | 'server', message: string) {
    form.setError(field, { type, message })
    showFirstError([message])
  }
  function handleInvalid(invalid: FieldErrors<PackageFormValues>) {
    showFirstError(Object.values(invalid).flatMap((error) => (typeof error?.message === 'string' ? [error.message] : [])))
  }

  const selectedTypeId = useWatch({ control, name: 'packageTypeId' })
  const selectedRequirementId = useWatch({ control, name: 'deliveryRequirementId' })
  useEffect(() => {
    if (isEditing || !selectedRequirementId) return
    const selected = availableRequirements.find((row) => row.requirement.id === selectedRequirementId)
    if (!selected) return
    setValue('destination', selected.requirement.address, { shouldValidate: true, shouldDirty: true })
  }, [isEditing, selectedRequirementId, requirementsQuery.data, setValue])
  const types = useMemo(() => typesQuery.data?.data ?? [], [typesQuery.data])

  const selectedType = useMemo(() => types.find((type) => type.id === selectedTypeId), [types, selectedTypeId])

  const hasPackageType = selectedTypeId !== NO_PACKAGE_TYPE

  useEffect(() => {
    if (!selectedType) return
    setValue('lengthCm', selectedType.lengthCm, { shouldValidate: true })
    setValue('widthCm', selectedType.widthCm, { shouldValidate: true })
    setValue('heightCm', selectedType.heightCm, { shouldValidate: true })
  }, [selectedType, setValue])

  const typeOptions = [
    { value: NO_PACKAGE_TYPE, label: t('sourcing.form.packageTypeNone') },
    ...types.map((type) => ({ value: type.id, label: `${type.name} · ${type.typeCode ?? type.id}` })),
  ]

  async function handleValid(values: PackageFormValues) {
    if (!isEditing && !values.deliveryRequirementId) {
      rejectField('deliveryRequirementId', 'manual', t('sourcing.server.form.requirementRequired'))
      return
    }
    if (hasPackageType && !selectedType) {
      rejectField('packageTypeId', 'manual', t('sourcing.server.form.packageTypeMissing'))
      return
    }

    const input = packageInputOf(values, { isEditing, hasPackageType, orderId: editPackage?.orderId, editPackage, dirtyFields })

    try {
      if (editPackage && editBatch) {
        const sourcePackageCode = editPackage.sourcePackageCode || editPackage.packageCode
        const result = await updateBatch.mutateAsync({ sourcePackageCode, input })
        onBatchUpdated?.(result)
        return
      }
      if (editPackage) {
        const updated = await update.mutateAsync({ id: editPackage.id, input })
        onUpdated?.(updated)
        return
      }
      const created = await create.mutateAsync(input)
      onDone(created)
    } catch (error) {
      const field = packageErrorField(error)
      if (field) rejectField(field, 'server', packageErrorMessage(error, t))
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose()
      }}
    >
      <DialogContent className="w-160">
        <form
          ref={formElement}
          noValidate
          onSubmit={(event) => {
            setHiddenReasons([])
            void handleSubmit(handleValid, handleInvalid)(event)
          }}
        >
          <DialogHeader
            icon={editBatch ? Layers : PackagePlus}
            title={editBatch ? t('sourcing.form.editBatchTitle') : isEditing ? t('sourcing.form.editTitle') : t('sourcing.form.title')}
            description={
              editBatch
                ? t('sourcing.form.editBatchDescription', { count: sourceGroupSize })
                : isEditing
                  ? t('sourcing.form.editDescription')
                  : t('sourcing.form.description')
            }
          />

          <div className="flex max-h-[64vh] flex-col gap-5 overflow-y-auto px-7 pt-5 pb-6">
            <PackageBasicSection
              form={form}
              isEditing={isEditing}
              lockedCodeCount={editBatch ? sourceGroupSize : undefined}
              typeOptions={typeOptions}
              typesError={typesQuery.error}
              requirementOptions={requirementOptions}
              requirementsPending={requirementsQuery.isPending}
              requirementsError={requirementsQuery.error}
            />
            <PackageDimensionSection form={form} selectedType={selectedType} fixed={hasPackageType} />

            <PackageRuleSections form={form} selectedType={selectedType} />

            {saveError && !packageErrorField(saveError) && <Banner tone="danger">{dataErrorMessage(saveError, t)}</Banner>}
            {hiddenReasons.length > 0 && (
              <Banner tone="danger">{t('sourcing.form.saveBlocked', { reasons: format.list(hiddenReasons) })}</Banner>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" disabled={isSaving} onClick={onClose}>
              {t('sourcing.form.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSaving}
              disabled={typesQuery.isPending || Boolean(typesQuery.error) || (!isEditing && (requirementsQuery.isPending || Boolean(requirementsQuery.error)))}
            >
              {editBatch ? t('sourcing.form.saveBatchChanges') : isEditing ? t('sourcing.form.saveChanges') : t('sourcing.form.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
