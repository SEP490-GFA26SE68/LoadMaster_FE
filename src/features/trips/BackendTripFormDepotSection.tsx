
import { type UseFormReturn } from 'react-hook-form'
import { useT } from '@/lib/i18n'
import type { CompanyWarehouse, TripDestination } from '@/features/company-warehouses/company-warehouses-api'
import { Input } from '@/components/ui/Input'
import { FieldMessage } from '@/components/ui/field-styles'
import { type TripFormValues } from './trip-form.schema'
import { TripFormSection } from './TripFormSection'

type Props = {
  form: UseFormReturn<TripFormValues>
  locked: boolean
  warehouses: CompanyWarehouse[]
  loading?: boolean
  selectedWarehouseId: string
  onWarehouseChange: (warehouseId: string) => void
  /** Chữ của dòng giá trị rỗng; form sửa dùng "Giữ kho hiện tại". */
  placeholder?: string
  destination?: {
    options: TripDestination[]
    loading: boolean
    failed: boolean
    retry: () => void
  }
}

/** Mục 2 của form chuyến (bản của nhóm): chọn kho xuất phát trong danh sách kho của công ty; tên, địa chỉ, toạ độ chỉ đọc. */
export function BackendTripFormDepotSection({
  form,
  locked,
  warehouses,
  loading = false,
  selectedWarehouseId,
  onWarehouseChange,
  placeholder,
  destination,
}: Props) {
  const t = useT()
  const errors = form.formState.errors.depot

  const depot = form.watch('depot')

  function handleWarehouseChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    onWarehouseChange(event.target.value)
  }

  return (
    <TripFormSection
      number={2}
      title={destination ? t('tripWarehouse.endpoints') : t('trips.create.depotTitle')}
      locked={locked}
      description={
        locked ? undefined : destination ? t('tripWarehouse.originHint') : t('trips.create.depotHint')
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="md:col-span-12">
          <label
            htmlFor="trip-warehouse"
            className="mb-1.5 block text-small font-semibold text-ink-2"
          >
            {t('tripWarehouse.select')}
          </label>

          <select
            id="trip-warehouse"
            value={selectedWarehouseId}
            onChange={handleWarehouseChange}
            disabled={locked || loading}
            className="h-10 w-full rounded-md border border-border bg-bg px-3 text-body"
          >
            <option value="">
              {placeholder ?? t('tripWarehouse.placeholder')}
            </option>

            {warehouses.map((warehouse) => (
              <option
                key={warehouse.id}
                value={warehouse.id}
                disabled={
                  warehouse.latitude === null ||
                  warehouse.longitude === null
                }
              >
                {warehouse.warehouseName}
                {warehouse.isDefault
                  ? ` — ${t('tripWarehouse.default')}`
                  : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-5">
          <Input
            label={t('trips.create.depotName')}
            value={depot.name}
            readOnly
          />
          {errors?.name?.message ? (
            <FieldMessage error={errors.name.message} />
          ) : null}
        </div>

        <div className="md:col-span-7">
          <Input
            label={t('trips.create.depotAddress')}
            value={depot.address}
            readOnly
          />
        </div>

        <div className="md:col-span-6">
          <Input
            label={t('map.picker.lat')}
            value={depot.coordinates.lat}
            readOnly
          />
        </div>

        <div className="md:col-span-6">
          <Input
            label={t('map.picker.lng')}
            value={depot.coordinates.lng}
            readOnly
          />
        </div>

        {errors?.coordinates?.message ? (
          <div className="md:col-span-12">
            <FieldMessage error={errors.coordinates.message} />
          </div>
        ) : null}

        {destination && (
          <div className="md:col-span-12">
            <label htmlFor="trip-destination" className="mb-1.5 block text-small font-semibold text-ink-2">
              {t('tripWarehouse.destination')}
            </label>
            <select
              required
              id="trip-destination"
              {...form.register('destinationWarehouseId')}
              aria-invalid={Boolean(form.formState.errors.destinationWarehouseId)}
              disabled={locked || destination.loading || destination.failed}
              className="h-10 w-full rounded-md border border-border bg-bg px-3 text-body"
            >
              <option value="">{t('tripWarehouse.destinationPlaceholder')}</option>
              {destination.options.map(item => (
                <option key={item.id} value={item.id}>
                  {t('tripWarehouse.destinationOption', { name: item.warehouseName, region: item.region })}
                </option>
              ))}
            </select>
            {form.formState.errors.destinationWarehouseId?.message && (
              <FieldMessage error={form.formState.errors.destinationWarehouseId.message} />
            )}
            {destination.failed ? (
              <button type="button" className="mt-2 text-small text-danger underline" onClick={destination.retry}>
                {t('tripWarehouse.destinationRetry')}
              </button>
            ) : !destination.loading && destination.options.length === 0 ? (
              <FieldMessage error={t('tripWarehouse.noDestination')} />
            ) : (
              <p className="mt-1.5 text-small text-ink-2">{t('tripWarehouse.destinationHint')}</p>
            )}
          </div>
        )}
      </div>
    </TripFormSection>
  )
}
