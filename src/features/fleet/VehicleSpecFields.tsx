import { useFormState, type Control, type UseFormRegister } from 'react-hook-form'
import { Input } from '@/components/ui/Input'
import { SelectField } from '@/components/ui/SelectField'
import type { VehicleTypeRow } from '@/features/vehicle-types/vehicle-types-api'
import { useT } from '@/lib/i18n'
import { NumberField } from './NumberField'
import { NO_VEHICLE_TYPE, type VehicleFormValues } from './vehicle-form'

/** Bước nhập của Spec: 0,1 cm và 0,01 kg — đúng bước `roundCm` / `roundKg` áp khi lưu. */
export const CM_STEP = 0.1
export const KG_STEP = 0.01

/** Ô số đo bằng cm, kể cả ô trong bảng vật cản và bảng trục. */
export const NUMERIC_FIELD_PROPS = { type: 'number' as const, numeric: true, inputMode: 'decimal' as const }

const CM_FIELDS = ['innerLengthCm', 'innerWidthCm', 'innerHeightCm', 'doorWidthCm', 'doorHeightCm'] as const

/**
 * Khối "Kích thước và tải trọng" của form xe (Spec 9.2): tên, loại xe (danh mục không đọc được thì bỏ ô), lòng thùng, tải trọng, cửa sau,
 * khoảng hở. Ô số có nhóm nghìn (`NumberField`) và hậu tố đơn vị; câu lỗi do resolver đặt sẵn nên ở đây chỉ hiển thị.
 */
export function VehicleSpecFields({
  control,
  register,
  types,
  canAssign,
}: {
  control: Control<VehicleFormValues>
  register: UseFormRegister<VehicleFormValues>
  types: readonly VehicleTypeRow[] | null
  /** Quyền gắn loại xe (`vehicleTypes.edit`); không có thì ô chỉ hiện loại đang gắn. */
  canAssign: boolean
}) {
  const t = useT()
  const { errors } = useFormState({ control })

  return (
    <div className="flex flex-col gap-4">
      <Input
        label={t('fleet.form.name')}
        placeholder={t('fleet.form.namePlaceholder')}
        required
        error={errors.name?.message}
        {...register('name')}
      />

      {types ? (
        <SelectField
          control={control}
          name="vehicleTypeId"
          label={t('fleet.form.vehicleType')}
          hint={t('fleet.form.vehicleTypeLimitsHint')}
          disabled={!canAssign}
          options={[
            { value: NO_VEHICLE_TYPE, label: t('fleet.form.vehicleTypeNone') },
            ...types.map(({ type }) => ({ value: type.id, label: type.name })),
          ]}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {CM_FIELDS.map((field) => (
          <NumberField key={field} control={control} name={field} label={t(`fields.${field}`)} suffix="cm" />
        ))}
        <NumberField control={control} name="maxPayloadKg" label={t('fields.maxPayloadKg')} suffix="kg" />
        <NumberField control={control} name="clearanceCm" label={t('fleet.form.clearanceCm')} suffix="cm" hint={t('fleet.form.clearanceHint')} />
      </div>

      <p className="text-caption text-text-3">
        {t('fleet.form.doorPosition')}: {t('fleet.form.doorPositionRear')} — {t('fleet.form.doorPositionHint')}
      </p>
    </div>
  )
}
