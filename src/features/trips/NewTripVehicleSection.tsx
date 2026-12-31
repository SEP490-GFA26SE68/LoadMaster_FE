import type { UseQueryResult } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useFormState, type UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/field-styles'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { TripFormValues } from './trip-form.schema'
import { TripFormSection } from './TripFormSection'
import { SmallestAmongFreeHint } from './VehicleScheduleNotes'
import { nextVehiclePick, type SuggestionReason, type VehiclePick, type VehicleSuggestions } from './vehicle-suggestion'
import { CargoRefusal, SuggestionCargoLine, SuggestionVerdictBanner, VehicleSuggestionRows } from './VehicleSuggestionParts'

/**
 * Mục "Xe" của màn lập chuyến có gợi ý xe (Review 3 giai đoạn 5): danh sách xe máy chủ gợi ý cho kho và các yêu cầu giao đã chọn (theo thứ tự).
 * Gợi ý đọc theo kho, giờ xuất phát và danh sách đã đứng yên (người dùng dừng tay); đổi thì lượt gọi cũ bị huỷ. Xe nhỏ nhất xếp đủ được chọn
 * sẵn khi người dùng chưa tự chọn — xe trùng lịch chỉ khi mọi xe đều trùng —; xe người dùng đã chọn mà không còn chọn được thì bỏ chọn kèm một
 * câu, chỉ trùng lịch thì giữ và cảnh báo ở dòng của xe. Xe bị loại mờ kèm lý do bằng chữ; một dòng kết luận theo `verdict`. Lượt đọc gợi ý (`query`) do màn giữ, để form chỉ cho lưu khi xe đã chọn nằm trong danh sách mới nhất.
 */
export function NewTripVehicleSection({ form, query, hasInput, warehouseChosen, pending, refusal }: {
  form: UseFormReturn<TripFormValues>
  /** Gợi ý xe cho kho và yêu cầu giao đã đứng yên. */
  query: UseQueryResult<VehicleSuggestions>
  /** Đã chọn kho và ít nhất một yêu cầu giao (giá trị đã đứng yên). */
  hasInput: boolean
  /** Chưa chọn kho xuất phát: câu chờ nói đúng việc còn thiếu. */
  warehouseChosen: boolean
  /** Người dùng vừa đổi kho / giờ xuất phát / danh sách / thứ tự và giá trị chưa đứng yên. */
  pending: boolean
  /** Lý do máy chủ từ chối xe lúc tạo chuyến (`VEHICLE_CANNOT_CARRY_CARGO`). */
  refusal: readonly SuggestionReason[] | null
}) {
  const t = useT()
  const idPrefix = useId()
  const suggestions = hasInput ? query.data : undefined
  const [pick, setPick] = useState<VehiclePick>({ vehicleId: '', auto: true })
  const [applied, setApplied] = useState<VehicleSuggestions | null>(null)
  const [droppedName, setDroppedName] = useState<string | null>(null)
  const { errors } = useFormState({ control: form.control, name: 'vehicleId' })

  // Danh sách mới về: chọn sẵn hay giữ / bỏ xe đã chọn — đúng một lần cho mỗi danh sách (đổi state ngay lúc vẽ, không qua effect)
  if (suggestions !== undefined && suggestions !== applied) {
    const next = nextVehiclePick(pick, suggestions)
    const previous = applied?.vehicles.find((item) => item.vehicle.id === pick.vehicleId)
      ?? suggestions.vehicles.find((item) => item.vehicle.id === pick.vehicleId)
    setApplied(suggestions)
    setPick({ vehicleId: next.vehicleId, auto: next.auto })
    setDroppedName(next.dropped ? (previous?.vehicle.name ?? null) : null)
  }
  // Không còn gì để gợi ý (bỏ kho, bỏ hết yêu cầu): không còn xe nào chọn được. Xe người dùng đã chọn vẫn nhớ (`pick`): danh sách quay
  // lại mà xe còn chọn được thì chọn lại
  if (!hasInput && applied !== null) setApplied(null)

  // Ô xe của form đi theo xe đang chọn trên danh sách đã áp
  const formVehicle = hasInput && applied !== null ? pick.vehicleId : ''
  useEffect(() => {
    if (form.getValues('vehicleId') === formVehicle) return
    form.setValue('vehicleId', formVehicle, { shouldValidate: formVehicle !== '' })
  }, [form, formVehicle])

  function handlePick(vehicleId: string) {
    setPick({ vehicleId, auto: false })
    setDroppedName(null)
    form.setValue('vehicleId', vehicleId, { shouldDirty: true, shouldValidate: true })
  }

  // Câu riêng của màn này: xe chỉ chọn được trong danh sách gợi ý
  const vehicleError = errors.vehicleId ? t('vehicleSuggest.vehicles.required') : null
  return (
    <TripFormSection number={4} title={t('vehicleSuggest.vehicles.title')} description={t('vehicleSuggest.vehicles.hint')}>
      {!hasInput ? (
        <p role="status" className="text-small text-ink-3">
          {t(pending ? 'vehicleSuggest.vehicles.updating' : warehouseChosen ? 'vehicleSuggest.vehicles.chooseRequirements' : 'vehicleSuggest.vehicles.chooseWarehouse')}
        </p>
      ) : query.isError && !pending ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-small text-danger">
          <span>{t('vehicleSuggest.vehicles.loadError')} {dataErrorMessage(query.error, t)}</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => void query.refetch()}>{t('vehicleSuggest.vehicles.retry')}</Button>
        </div>
      ) : suggestions === undefined || pending || query.isFetching ? (
        <p role="status" className="flex items-center gap-2 text-small text-ink-2"><Spinner />{t('vehicleSuggest.vehicles.loading')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <SuggestionVerdictBanner verdict={suggestions.verdict} />
          <SmallestAmongFreeHint suggestions={suggestions} />
          <SuggestionCargoLine cargo={suggestions.cargo} />
          {droppedName ? (
            <p role="status" className="text-small font-semibold text-warning">{t('vehicleSuggest.vehicles.dropped', { name: droppedName })}</p>
          ) : null}
          {suggestions.vehicles.length > 0 ? (
            <VehicleSuggestionRows
              suggestions={suggestions}
              value={pick.vehicleId}
              onChange={handlePick}
              label={t('vehicleSuggest.vehicles.listLabel')}
              idPrefix={idPrefix}
            />
          ) : null}
          {refusal ? <CargoRefusal reasons={refusal} /> : null}
          {vehicleError ? <FieldMessage error={vehicleError} /> : null}
        </div>
      )}
    </TripFormSection>
  )
}
