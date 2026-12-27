import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useBlocker, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCompanyWarehousesQuery, useTripDestinationsQuery } from '@/features/company-warehouses/useCompanyWarehousesQuery'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { BackendTripFormDepotSection } from './BackendTripFormDepotSection'
import { BackendTripFormPage } from './BackendTripFormPage'
import { NewTripVehicleSection } from './NewTripVehicleSection'
import { createTripFormSchema, departureAtOf, depotFormValues, driverIdOf, tripFormDefaults, type TripFormValues } from './trip-form.schema'
import { tripFormChoices } from './trip-form-choices'
import { TripFormAside } from './TripFormAside'
import { TripFormInfoSection } from './TripFormInfoSection'
import { TripFormLeaveDialog } from './TripFormLeaveDialog'
import { TripFormSection } from './TripFormSection'
import { TripFormShell } from './TripFormShell'
import { TripRequirementPicker } from './TripRequirementPicker'
import type { VehicleOption } from './trips-api'
import { useDepartureVehicles } from './useDepartureVehicles'
import { useCreateBackendTripMutation } from './useTripsQuery'
import { useNewTripVehicleSuggestionsQuery, useSettledKey, useVehicleSuggestionsSupportQuery } from './useVehicleSuggestionsQuery'
import type { SuggestionReason } from './vehicle-suggestion'
import { cargoRefusalOf } from './vehicle-suggestions-api'

/** Thời gian chờ người dùng dừng tay (đổi kho, chọn, sắp thứ tự yêu cầu) trước khi hỏi lại xe gợi ý — mỗi lần hỏi là một lần xếp thử. */
const SUGGEST_SETTLE_MS = 600

/**
 * `/chuyen/moi` khi nhóm `trips` nối máy chủ: máy chủ có gợi ý xe (Review 3 giai đoạn 5) thì là màn lập chuyến mới — kho → yêu cầu giao và
 * thứ tự → xe gợi ý → tạo chuyến kèm yêu cầu giao trong một lần gọi; máy chủ cũ (chưa có endpoint gợi ý) thì giữ form cũ `BackendTripFormPage`.
 * Không hỏi được (mất mạng) thì vẫn là màn mới: phần gợi ý tự báo lỗi và có nút thử lại.
 */
export function BackendTripCreateGate() {
  const t = useT()
  const support = useVehicleSuggestionsSupportQuery(true)
  if (support.isPending) {
    return (
      <TripFormShell>
        <p role="status" className="flex items-center gap-2 text-body text-ink-2"><Spinner />{t('common.loadingScreen')}</p>
      </TripFormShell>
    )
  }
  return support.data === false ? <BackendTripFormPage /> : <BackendTripCreatePage />
}

/**
 * Màn lập chuyến có gợi ý xe: (1) tên, ngày giờ xuất phát, tài xế · (2) kho xuất phát và kho về · (3) yêu cầu giao đang chờ ở vùng của kho,
 * sắp thứ tự giao · (4) xe gợi ý (`POST /api/trips/vehicle-suggestions`, hỏi lại khi kho, danh sách hay thứ tự đã đứng yên). Tạo chuyến gửi
 * `requirementIds` theo thứ tự; máy chủ làm trong một giao dịch và kiểm lại xe (`VEHICLE_CANNOT_CARRY_CARGO`). Chỉ cho tạo khi xe đã chọn nằm
 * trong danh sách gợi ý mới nhất.
 */
function BackendTripCreatePage() {
  const t = useT()
  const formId = useId()
  const navigate = useNavigate()
  const client = useQueryClient()
  const warehousesQuery = useCompanyWarehousesQuery(true)
  const destinations = useTripDestinationsQuery()
  const warehouses = useMemo(() => warehousesQuery.data ?? [], [warehousesQuery.data])
  const [originId, setOriginId] = useState<string | null>(null)
  const origin = warehouses.find(warehouse =>
    warehouse.isActive && warehouse.latitude !== null && warehouse.longitude !== null
    && (originId === null ? warehouse.isDefault : String(warehouse.id) === originId))
  const selectedWarehouseId = origin ? String(origin.id) : ''
  // Chỉ để lấy danh sách tài xế: xe chọn ở mục gợi ý
  const options = useDepartureVehicles(selectedWarehouseId)

  const create = useCreateBackendTripMutation()
  const schema = useMemo(() => createTripFormSchema(t, true, true), [t])
  const form = useForm<TripFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...tripFormDefaults(), destinationWarehouseId: '', requirementIds: [] },
    mode: 'onTouched',
  })
  const requirementIds = useWatch({ control: form.control, name: 'requirementIds' })
  const choices = useMemo(() => tripFormChoices(options.data, undefined, t), [options.data, t])

  // Hỏi lại xe gợi ý khi kho, danh sách hay thứ tự yêu cầu đã đứng yên
  const liveKey = JSON.stringify({ warehouse: selectedWarehouseId, ids: requirementIds ?? [] })
  const settledKey = useSettledKey(liveKey, SUGGEST_SETTLE_MS)
  // Dựng lại theo khoá (chuỗi), không theo từng lần vẽ
  const suggestionInput = useMemo(() => {
    const settled = JSON.parse(settledKey) as { warehouse: string; ids: string[] }
    return settled.warehouse !== '' && settled.ids.length > 0 ? { originWarehouseId: settled.warehouse, requirementIds: settled.ids } : null
  }, [settledKey])
  const hasInput = suggestionInput !== null
  const suggestionsQuery = useNewTripVehicleSuggestionsQuery(suggestionInput)
  const pending = liveKey !== settledKey
  const vehicleId = useWatch({ control: form.control, name: 'vehicleId' })
  const chosen = hasInput ? suggestionsQuery.data?.vehicles.find((item) => item.vehicle.id === vehicleId) : undefined
  const selected: VehicleOption | undefined = chosen
    ? { vehicle: chosen.vehicle, status: chosen.status === 'in_use' || chosen.status === 'maintenance' ? chosen.status : 'available' }
    : undefined

  const { isDirty } = form.formState
  const [savedPath, setSavedPath] = useState<string | null>(null)
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    isDirty && savedPath === null && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (savedPath !== null) void navigate(savedPath)
  }, [savedPath, navigate])

  useEffect(() => {
    const depot = origin && origin.latitude !== null && origin.longitude !== null
      ? { name: origin.warehouseName, address: origin.address, lat: origin.latitude, lng: origin.longitude }
      : null
    form.setValue('depot', depotFormValues(depot), { shouldValidate: Boolean(depot) })
  }, [form, origin])

  // Lý do máy chủ từ chối xe lúc tạo, gắn với lựa chọn lúc gửi: lựa chọn đổi thì lý do cũ không còn đúng
  const [refusal, setRefusal] = useState<{ readonly key: string; readonly reasons: readonly SuggestionReason[] } | null>(null)
  const choiceKey = `${liveKey}|${vehicleId}`
  const shownRefusal = refusal?.key === choiceKey ? refusal.reasons : null

  function applyWarehouse(warehouseId: string) {
    if (warehouseId === selectedWarehouseId) return
    setOriginId(warehouseId)
  }

  function handleSubmit(values: TripFormValues) {
    if (!selectedWarehouseId) {
      toast.error(t('tripWarehouse.placeholder'))
      return
    }
    const destinationId = values.destinationWarehouseId
    if (!destinationId || !destinations.data?.some(item => String(item.id) === destinationId)) {
      toast.error(t('tripWarehouse.destinationPlaceholder'))
      return
    }
    const fresh = !pending && !suggestionsQuery.isFetching && suggestionsQuery.isSuccess
    if (!fresh || !suggestionsQuery.data.vehicles.some((item) => item.vehicle.id === values.vehicleId && item.selectable)) {
      toast.error(t('vehicleSuggest.vehicles.updating'))
      return
    }
    create.mutate({
      name: values.name,
      vehicleId: values.vehicleId,
      departureAt: departureAtOf(values),
      originWarehouseId: selectedWarehouseId,
      destinationWarehouseId: destinationId,
      driverId: driverIdOf(values.driverId),
      requirementIds: values.requirementIds ?? [],
    }, {
      onSuccess: (trip) => {
        toast.success(t('trips.create.created', { id: trip.id }))
        setSavedPath(`/chuyen/${trip.id}`)
      },
      onError: (error) => {
        toast.error(t('trips.create.failed'), { description: dataErrorMessage(error, t) })
        const reasons = cargoRefusalOf(error)
        setRefusal(reasons ? { key: choiceKey, reasons } : null)
        // Yêu cầu giao hay xe có thể vừa đổi ở máy chủ: đọc lại cả hai
        void client.invalidateQueries({ queryKey: ['requirements'] })
        void suggestionsQuery.refetch()
      },
    })
  }

  const actions = (
    <>
      <Button variant="skyGhost" asChild>
        <Link to="/chuyen">{t('trips.create.cancel')}</Link>
      </Button>
      <Button type="submit" form={formId} variant="primary" loading={create.isPending}>
        {create.isPending ? null : <Save strokeWidth={1.75} />}
        {t('trips.create.submitCreate')}
      </Button>
    </>
  )

  return (
    <TripFormShell actions={actions}>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_416px]">
        <Card className="min-w-0 overflow-hidden">
          <form id={formId} noValidate onSubmit={form.handleSubmit(handleSubmit)}>
            <TripFormInfoSection form={form} vehicles={[]} drivers={choices.drivers} selected={undefined} locked={false} showVehicle={false} />
            <BackendTripFormDepotSection
              form={form}
              locked={false}
              warehouses={warehouses}
              loading={warehousesQuery.isPending}
              selectedWarehouseId={selectedWarehouseId}
              onWarehouseChange={applyWarehouse}
              destination={{
                options: destinations.data ?? [],
                loading: destinations.isPending,
                failed: destinations.isError,
                retry: () => void destinations.refetch(),
              }}
            />
            <TripFormSection number={3} title={t('vehicleSuggest.requirements.title')} description={t('vehicleSuggest.requirements.hint')}>
              <Controller
                control={form.control}
                name="requirementIds"
                render={({ field, fieldState }) => (
                  <TripRequirementPicker
                    value={field.value ?? []}
                    onChange={field.onChange}
                    region={origin?.region ?? null}
                    warehouseChosen={selectedWarehouseId !== ''}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </TripFormSection>
            <NewTripVehicleSection form={form} query={suggestionsQuery} hasInput={hasInput} warehouseChosen={selectedWarehouseId !== ''} pending={pending} refusal={shownRefusal} />
          </form>
        </Card>
        <TripFormAside
          form={form}
          schema={schema}
          selected={selected}
          existing={undefined}
          locked={false}
          plan={{ cargo: hasInput && !pending ? suggestionsQuery.data?.cargo ?? null : null }}
        />
      </div>
      <TripFormLeaveDialog open={blocker.state === 'blocked'} onStay={() => blocker.reset?.()} onLeave={() => blocker.proceed?.()} />
    </TripFormShell>
  )
}
