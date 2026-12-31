import { zodResolver } from '@hookform/resolvers/zod'
import { ClipboardList, Download, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { useCompanyWarehousesQuery } from '@/features/company-warehouses/useCompanyWarehousesQuery'
import { Banner } from '@/components/Banner'
import { CoordinatePicker, parseCoordinates, StopsCoordinateMap } from '@/components/map'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { DateInput, TimeInput } from '@/components/ui/TemporalInput'
import { SelectField } from '@/components/ui/SelectField'
import { Spinner } from '@/components/ui/Spinner'
import { Textarea } from '@/components/ui/Textarea'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { DeliveryRequirement } from '@/lib/mock-db'
import { isRegion } from '@/lib/mock-db/region-model'
import { addressBesideName } from '@/lib/stop-address'
import { downloadBlob } from '@/features/trips/download-file'

import type { CreateCustomerInput } from './customers-api'
import { NewCustomerFields } from './NewCustomerFields'
import type { RequirementRow } from './requirements-api'
import { useCreateCustomerMutation, useCustomersQuery, useRequirementTripQuery } from './useRequirementFormQuery'
import { canCreateRequirement, REQUIREMENT_SERVER_SUPPORT } from './requirements-capabilities'
import {
  deadlineIso,
  earliestExcelDeadline,
  editStopSchedulesOf,
  requirementDestinationsOf,
  emptyExcelStops,
  initialValues,
  isExcelStopComplete,
  toChanges,
  toInput,
  validateExcelStop,
  type ExcelStopErrors,
  type ExcelStopValues,
  type RequirementFormValues,
} from './requirement-form'
import { excelStopErrorText, requirementSchema } from './requirement-form-schema'
import { REQUIREMENT_PRIORITY_ORDER } from './requirement-list'
import { RequirementPoolField } from './RequirementPoolField'
import { REQUIREMENT_DRAFT_AVAILABLE } from './requirement-draft-api'
import { RequirementDraftPanel } from './RequirementDraftPanel'
import { RequirementExcelField } from './RequirementExcelField'
import { RequirementExcelPreviewTable } from './RequirementExcelPreviewTable'
import { downloadRequirementExcel, type RequirementExcelPreview } from './requirement-writes-api'
import { useCreateRequirementFromExcelMutation, useUpdateRequirementMutation } from './useRequirementsQuery'
import { requirementName } from '../requirement-name'
import { useRequirementSideSaves } from './useRequirementSideSaves'

export function RequirementFormDialog({ open, onOpenChange, row }: { open: boolean; onOpenChange: (open: boolean) => void; row?: RequirementRow }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-5xl flex-col overflow-hidden p-0 sm:max-h-[calc(100dvh-40px)]">
        {open ? <RequirementForm row={row} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

const NO_CUSTOMER: CreateCustomerInput = { name: '', contactPhone: '', address: '' }

function RequirementForm({ row, onClose }: { row?: RequirementRow; onClose: () => void }) {
  const t = useT()
  const current = row?.requirement
  const { user } = useAuth()
  const canCreate = canCreateRequirement(user?.role)
  const needsOrigin = !current && user?.role === 'companyManager'
  const warehouses = useCompanyWarehousesQuery(true, needsOrigin)
  const originOptions = useMemo(() => (warehouses.data ?? []).flatMap(warehouse =>
    warehouse.isActive && isRegion(warehouse.region)
      ? [{ value: String(warehouse.id), label: `${warehouse.warehouseName} · ${t('admin.users.form.regionOption', { region: warehouse.region })}` }]
      : [],
  ), [warehouses.data, t])
  const originUnavailable = needsOrigin && (warehouses.isError || originOptions.length === 0)
  const submitting = useRef(false)
  const [extensionReason, setExtensionReason] = useState('')

  const tripQuery = useRequirementTripQuery(current?.tripId)
  const tripStatus = current?.tripId ? tripQuery.data?.status : undefined

  // Hạn, ưu tiên và gia hạn: quyền `DELIVERY_DEMAND_MANAGE` của điều phối viên (`REQUIREMENT_SERVER_SUPPORT.manage`)
  const canEditSchedule = REQUIREMENT_SERVER_SUPPORT.manage && current !== undefined && current.tripId !== undefined && (tripStatus === 'DRAFT' || tripStatus === 'PLANNED')
  const canExtendDeadline = REQUIREMENT_SERVER_SUPPORT.manage && current !== undefined && current.tripId !== undefined && tripStatus === 'IN_TRANSIT'

  const customers = useCustomersQuery()
  const createCustomerMutation = useCreateCustomerMutation()

  const createExcel = useCreateRequirementFromExcelMutation()
  const update = useUpdateRequirementMutation(current?.id ?? '')
  const [excelFile, setExcelFile] = useState<File | null>(null)
  const [excelPreview, setExcelPreview] = useState<RequirementExcelPreview | null>(null)
  const [excelStops, setExcelStops] = useState<ExcelStopValues[]>([])
  const [excelStopErrors, setExcelStopErrors] = useState<ExcelStopErrors[]>([])
  const [selectedExcelStop, setSelectedExcelStop] = useState(0)
  const [selectedEditStop, setSelectedEditStop] = useState(0)
  const [excelMissing, setExcelMissing] = useState(false)
  const mutation = current ? update : createExcel
  const excelReady = excelFile !== null && excelPreview !== null

  const schema = useMemo(
    () => requirementSchema(t, current, {
      perDestinationSchedule: excelPreview !== null,
      ...(needsOrigin ? { originIds: originOptions.map((option) => option.value) } : {}),
    }),
    [t, current, excelPreview, needsOrigin, originOptions],
  )
  const form = useForm<RequirementFormValues>({ resolver: zodResolver(schema), defaultValues: initialValues(current) })

  const [addingCustomer, setAddingCustomer] = useState(false)
  const [newCustomer, setNewCustomer] = useState<CreateCustomerInput>(NO_CUSTOMER)

  const locked =
    (current ? !REQUIREMENT_SERVER_SUPPORT.manage : !canCreate) ||
    (current !== undefined && (current.status !== 'PENDING' || current.tripId !== undefined))
  const hasReceivedPackages = current !== undefined && (current.receivedPackageCount ?? current.packageIds.length) > 0
  const canChangeDestination = !locked && !hasReceivedPackages
  const hasCoordinates = current?.lat != null || current?.lng != null
  const canAddCoordinates = current !== undefined && !hasCoordinates && (current.status === 'PENDING' || current.tripId !== undefined)
  const canEditCoordinates = canChangeDestination || canAddCoordinates

  const side = useRequirementSideSaves({ current, form, canAddCoordinates, canEditSchedule, canExtendDeadline, extensionReason, onClose })

  const { errors } = form.formState

  const customerOptions = (customers.data ?? []).map((customer) => ({ value: String(customer.id), label: customer.name }))

  // Nếu khách hàng cũ không còn trong danh sách, vẫn cho hiển thị thông tin đang lưu.
  if (current?.customerId && !customerOptions.some((option) => option.value === current.customerId)) {
    customerOptions.unshift({ value: current.customerId, label: current.customerName ?? current.customerId })
  }

  function handleCreateCustomer(input: CreateCustomerInput) {
    createCustomerMutation.mutate(input, {
      onSuccess: (customer) => {
        form.setValue('customerId', String(customer.id), { shouldDirty: true, shouldValidate: true })
        setAddingCustomer(false)
        setNewCustomer(NO_CUSTOMER)
        toast.success(t('requirements.customer.created'))
      },
    })
  }

  function handleSubmit(values: RequirementFormValues) {
    if (locked || originUnavailable || submitting.current) return
    submitting.current = true
    const done = (saved: DeliveryRequirement) => {
      toast.success(t(current ? 'requirements.server.saved' : 'requirements.server.created', { name: requirementName(saved, t) }))
      onClose()
    }
    if (current) {
      update.mutate(toChanges(values, current), { onSuccess: done, onSettled: () => { submitting.current = false } })
    } else if (!excelFile || !excelPreview) {
      setExcelMissing(true)
      submitting.current = false
    } else {
      const now = new Date()
      const stopErrors = excelStops.map((stop) => validateExcelStop(stop, now))
      setExcelStopErrors(stopErrors)
      if (stopErrors.some((error) => error.deadlineDate || error.deadlineTime || error.coordinates)) {
        submitting.current = false
        return
      }
      const input = toInput(values)
      const earliest = earliestExcelDeadline(excelStops)
      createExcel.mutate({
        customerId: values.customerId,
        deadline: earliest?.iso ?? input.deadline,
        priority: input.priority,
        note: input.note,
        file: excelFile,
        ...(needsOrigin && values.originWarehouseId ? { originWarehouseId: values.originWarehouseId } : {}),
        destinations: excelStops.map((stop) => {
          const point = parseCoordinates(stop.coordinates.lat, stop.coordinates.lng)
          return {
            deadline: deadlineIso(stop.deadlineDate, stop.deadlineTime) ?? '',
            ...(point.kind === 'ok' ? { latitude: point.lat, longitude: point.lng } : {}),
          }
        }),
      }, { onSuccess: done, onSettled: () => { submitting.current = false } })
    }
  }

  const scheduleReadOnly = locked && !canEditSchedule && !canExtendDeadline
  const editDestinations = useMemo(() => (current ? requirementDestinationsOf(current) : []), [current])
  const editStopSchedules = useMemo(() => (current ? editStopSchedulesOf(current) : []), [current])
  const singleEditDestination = editDestinations.length === 1
  const canEditDestinationText = canChangeDestination && singleEditDestination

  function patchExcelStop(index: number, patch: Partial<ExcelStopValues>) {
    setExcelStops((rows) => rows.map((stop, i) => (i === index ? { ...stop, ...patch } : stop)))
    setExcelStopErrors((rows) => rows.map((error, i) => (i === index ? {} : error)))
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(handleSubmit, () => {
        if (excelPreview) setExcelStopErrors(excelStops.map((stop) => validateExcelStop(stop, new Date())))
      })}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <DialogHeader icon={ClipboardList} title={current ? t('requirements.server.editTitle', { name: requirementName(current, t) }) : t('requirements.form.createTitle')}
        description={excelPreview || current ? t('requirements.excel.formDescription') : t('requirements.form.description')} />

      <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 lg:grid-cols-2 lg:gap-6">
        {locked ? <Banner tone="info" className="md:col-span-2">{t('requirements.form.lockedNote')}</Banner> : null}
        {/* Bản nháp từ tin nhắn của khách: chỉ form tạo, chỉ khi trợ lý AI nối máy chủ; không bao giờ tự lưu */}
        {!current && !locked && REQUIREMENT_DRAFT_AVAILABLE ? <RequirementDraftPanel form={form} /> : null}
        {!current && !locked ? (
          <RequirementExcelField
            file={excelFile}
            required
            error={excelMissing ? t('requirements.excel.required') : undefined}
            onPreview={(file, preview) => {
              setExcelFile(file)
              setExcelPreview(preview)
              setExcelMissing(false)
              setExcelStops(emptyExcelStops(preview.destinations.length, form.getValues('deadlineDate'), form.getValues('deadlineTime')))
              setExcelStopErrors([])
              setSelectedExcelStop(0)
              form.setValue('expectedPackageCount', String(preview.expectedPackageCount), { shouldDirty: true, shouldValidate: true })
              const first = preview.destinations[0]
              if (first) {
                form.setValue('destinationName', first.stopName ?? first.address, { shouldDirty: true, shouldValidate: true })
                form.setValue('address', first.address, { shouldDirty: true, shouldValidate: true })
              }
            }}
            onClear={() => {
              setExcelFile(null)
              setExcelPreview(null)
              setExcelStops([])
              setExcelStopErrors([])
              setSelectedExcelStop(0)
              setExcelMissing(true)
              form.setValue('expectedPackageCount', '', { shouldDirty: true, shouldValidate: true })
              form.setValue('destinationName', '', { shouldDirty: true, shouldValidate: true })
              form.setValue('address', '', { shouldDirty: true, shouldValidate: true })
            }}
          />
        ) : null}

        <div className="flex flex-col gap-3.5">
          {needsOrigin && (warehouses.isPending ? (
            <div className="flex justify-center py-4"><Spinner /></div>
          ) : warehouses.isError ? (
            <Banner tone="danger" role="alert">{dataErrorMessage(warehouses.error, t)}</Banner>
          ) : originOptions.length === 0 ? (
            <Banner tone="info">{t('requirements.form.noRegionalWarehouse')}</Banner>
          ) : (
            <SelectField required control={form.control} name="originWarehouseId" label={t('requirements.form.originWarehouse')}
              placeholder={t('requirements.form.originPlaceholder')} hint={t('requirements.form.originHint')} options={originOptions} />
          ))}
          {customers.isPending ? (
            <div className="flex justify-center py-4"><Spinner /></div>
          ) : customers.isError ? (
            <Banner tone="danger">{dataErrorMessage(customers.error, t)}</Banner>
          ) : (
            <SelectField control={form.control} name="customerId" label={t('requirements.form.customer')} options={customerOptions} disabled={!canChangeDestination} />
          )}

          {errors.customerId?.message ? <p role="alert" className="text-caption text-danger">{errors.customerId.message}</p> : null}

          {!current && !addingCustomer ? (
            <Button type="button" variant="secondary" onClick={() => setAddingCustomer(true)}>
              <Plus strokeWidth={1.5} />
              {t('requirements.customer.add')}
            </Button>
          ) : null}

          {!current && addingCustomer ? (
            <NewCustomerFields className="rounded-lg border border-border p-3" defaultValues={newCustomer} onSave={handleCreateCustomer}
              onCancel={(typed) => { setNewCustomer(typed); setAddingCustomer(false) }}
              pending={createCustomerMutation.isPending} error={createCustomerMutation.isError ? createCustomerMutation.error : null} />
          ) : null}

          {current || excelPreview ? (
            <Input type="number" min={1} step={1} label={t('requirements.form.expectedPackageCount')} required readOnly={locked || excelPreview !== null}
              error={errors.expectedPackageCount?.message} {...form.register('expectedPackageCount')} />
          ) : (
            <Banner tone="info">{t('requirements.excel.waitForFile')}</Banner>
          )}

          {excelPreview ? (
            <div className="flex flex-col gap-3.5">
              <div>
                <h3 className="font-semibold">{t('requirements.excel.destinationsTitle')}</h3>
                <p className="mt-1 text-small text-ink-2">{t('requirements.excel.destinationHint')}</p>
              </div>
              <StopsCoordinateMap
                stops={excelPreview.destinations.map((destination, index) => ({
                  name: destination.stopName ?? destination.address,
                  coordinates: excelStops[index]?.coordinates ?? { lat: '', lng: '' },
                }))}
                selectedIndex={selectedExcelStop}
                onSelect={setSelectedExcelStop}
                onPick={(coordinates) => patchExcelStop(selectedExcelStop, { coordinates })}
              />
              {(() => {
                const index = selectedExcelStop
                const destination = excelPreview.destinations[index]
                const stop = excelStops[index]
                const stopError = excelStopErrors[index]
                if (!destination || !stop) return null
                const now = new Date()
                return (
                  <>
                    <div className="flex flex-col gap-3.5 rounded-lg border border-primary p-3">
                      <p className="text-small font-medium text-ink-2">
                        {t('requirements.excel.destinationIndex', { n: index + 1, count: destination.packageCount })}
                      </p>
                      <Input
                        label={t('requirements.form.destinationName')}
                        readOnly
                        value={destination.stopName ?? destination.address}
                        onChange={() => undefined}
                      />
                      {addressBesideName(destination.stopName ?? destination.address, destination.address) === null ? null : (
                        <Input
                          label={t('requirements.form.address')}
                          readOnly
                          value={destination.address}
                          onChange={() => undefined}
                        />
                      )}
                      <CoordinatePicker
                        label={t('requirements.form.coordinates')}
                        value={stop.coordinates}
                        onChange={(coordinates) => patchExcelStop(index, { coordinates })}
                        showErrors={form.formState.isSubmitted || excelStopErrors.length > 0}
                        hideMap
                      />
                      <div className="grid items-start gap-3.5 sm:grid-cols-[minmax(0,1fr)_132px]">
                        <DateInput
                          label={t('requirements.form.deadlineDate')}
                          required
                          value={stop.deadlineDate}
                          onChange={(deadlineDate) => patchExcelStop(index, { deadlineDate })}
                          error={stopError?.deadlineDate ? excelStopErrorText('deadlineDate', stopError.deadlineDate, t) : undefined}
                        />
                        <TimeInput
                          label={t('requirements.form.deadlineTime')}
                          required
                          value={stop.deadlineTime}
                          onChange={(deadlineTime) => patchExcelStop(index, { deadlineTime })}
                          error={stopError?.deadlineTime ? excelStopErrorText('deadlineTime', stopError.deadlineTime, t) : undefined}
                        />
                      </div>
                    </div>
                    {excelPreview.destinations.length > 1 ? (
                      <nav aria-label={t('requirements.excel.destinationSteps')} className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {excelPreview.destinations.map((_, step) => {
                          const complete = excelStops[step] ? isExcelStopComplete(excelStops[step]!, now) : false
                          const current = step === index
                          return (
                            <button
                              key={step}
                              type="button"
                              aria-current={current ? 'step' : undefined}
                              aria-label={t('requirements.excel.destinationStep', { n: step + 1 })}
                              onClick={() => setSelectedExcelStop(step)}
                              className={cn(
                                'flex size-9 items-center justify-center rounded-full border text-small font-semibold transition-colors',
                                complete
                                  ? 'border-success bg-success text-white'
                                  : current
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border bg-bg text-ink-2 hover:border-primary',
                                current && complete ? 'ring-2 ring-success/40 ring-offset-2' : null,
                              )}
                            >
                              {step + 1}
                            </button>
                          )
                        })}
                      </nav>
                    ) : null}
                  </>
                )
              })()}
            </div>
          ) : current ? (
            <div className="flex flex-col gap-3.5">
              <div>
                <h3 className="font-semibold">{t('requirements.excel.editDestinationsTitle')}</h3>
                <p className="mt-1 text-small text-ink-2">{t('requirements.excel.editDestinationsHint')}</p>
              </div>
              <StopsCoordinateMap
                stops={editDestinations.map((destination, index) => ({
                  name: destination.stopName ?? destination.address,
                  coordinates: editStopSchedules[index]?.coordinates ?? { lat: '', lng: '' },
                }))}
                selectedIndex={Math.min(selectedEditStop, Math.max(editDestinations.length - 1, 0))}
                onSelect={setSelectedEditStop}
                onPick={(coordinates) => {
                  if (!canEditCoordinates || selectedEditStop !== 0) return
                  form.setValue('coordinates', coordinates, { shouldDirty: true, shouldValidate: true })
                }}
              />
              {(() => {
                const index = Math.min(selectedEditStop, Math.max(editDestinations.length - 1, 0))
                const destination = editDestinations[index]
                const schedule = editStopSchedules[index]
                if (!destination || !schedule) return null
                const now = new Date()
                const editingPrimary = index === 0
                return (
                  <>
                    <div className="flex flex-col gap-3.5 rounded-lg border border-primary p-3">
                      <p className="text-small font-medium text-ink-2">
                        {t('requirements.excel.destinationIndex', { n: index + 1, count: destination.packageCount })}
                      </p>
                      {canEditDestinationText && editingPrimary ? (
                        <>
                          <Input label={t('requirements.form.destinationName')} required error={errors.destinationName?.message} {...form.register('destinationName')} />
                          <Input label={t('requirements.form.address')} required error={errors.address?.message} {...form.register('address')} />
                        </>
                      ) : (
                        <>
                          <Input
                            label={t('requirements.form.destinationName')}
                            readOnly
                            value={destination.stopName ?? destination.address}
                            onChange={() => undefined}
                          />
                          {addressBesideName(destination.stopName ?? destination.address, destination.address) === null ? null : (
                            <Input
                              label={t('requirements.form.address')}
                              readOnly
                              value={destination.address}
                              onChange={() => undefined}
                            />
                          )}
                        </>
                      )}
                      {editingPrimary ? (
                        <Controller
                          control={form.control}
                          name="coordinates"
                          render={({ field }) => (
                            <CoordinatePicker
                              label={t('requirements.form.coordinates')}
                              value={field.value}
                              onChange={(next) => {
                                field.onChange(next)
                                field.onBlur()
                              }}
                              disabled={!canEditCoordinates}
                              showErrors={form.formState.isSubmitted}
                              hideMap
                              onPlacePicked={(place) => {
                                if (canEditDestinationText) form.setValue('address', place.address, { shouldDirty: true, shouldValidate: true })
                              }}
                            />
                          )}
                        />
                      ) : (
                        <CoordinatePicker
                          label={t('requirements.form.coordinates')}
                          value={schedule.coordinates}
                          onChange={() => undefined}
                          disabled
                          hideMap
                        />
                      )}
                      <div className="grid items-start gap-3.5 sm:grid-cols-[minmax(0,1fr)_132px]">
                        {editingPrimary ? (
                          <>
                            <Controller control={form.control} name="deadlineDate" render={({ field }) => <DateInput label={t('requirements.form.deadlineDate')} required readOnly={scheduleReadOnly} error={errors.deadlineDate?.message} {...field} />} />
                            <Controller control={form.control} name="deadlineTime" render={({ field }) => <TimeInput label={t('requirements.form.deadlineTime')} required readOnly={scheduleReadOnly} error={errors.deadlineTime?.message} {...field} />} />
                          </>
                        ) : (
                          <>
                            <DateInput label={t('requirements.form.deadlineDate')} required readOnly value={schedule.deadlineDate} onChange={() => undefined} />
                            <TimeInput label={t('requirements.form.deadlineTime')} required readOnly value={schedule.deadlineTime} onChange={() => undefined} />
                          </>
                        )}
                      </div>
                    </div>
                    {editDestinations.length > 1 ? (
                      <nav aria-label={t('requirements.excel.destinationSteps')} className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {editDestinations.map((_, step) => {
                          const complete = editStopSchedules[step] ? isExcelStopComplete(editStopSchedules[step]!, now) : false
                          const selected = step === index
                          return (
                            <button
                              key={step}
                              type="button"
                              aria-current={selected ? 'step' : undefined}
                              aria-label={t('requirements.excel.destinationStep', { n: step + 1 })}
                              onClick={() => setSelectedEditStop(step)}
                              className={cn(
                                'flex size-9 items-center justify-center rounded-full border text-small font-semibold transition-colors',
                                complete
                                  ? 'border-success bg-success text-white'
                                  : selected
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border bg-bg text-ink-2 hover:border-primary',
                                selected && complete ? 'ring-2 ring-success/40 ring-offset-2' : null,
                              )}
                            >
                              {step + 1}
                            </button>
                          )
                        })}
                      </nav>
                    ) : null}
                  </>
                )
              })()}
            </div>
          ) : null}

          <SelectField control={form.control} name="priority" label={t('requirements.form.priority')} disabled={locked && !canEditSchedule}
            options={REQUIREMENT_PRIORITY_ORDER.map((value) => ({ value, label: t(`requirements.priority.${value}`) }))} />

          {canExtendDeadline ? (
            <div className="rounded-lg border border-border p-4">
              <h3 className="mb-2 font-semibold">{t('requirements.form.extendDeadline')}</h3>
              <p className="mb-3 text-small text-text-2">{t('requirements.form.extensionHint')}</p>
              <Textarea label={t('requirements.form.extensionReason')} rows={3} required maxLength={500} value={extensionReason}
                onChange={(event) => setExtensionReason(event.target.value)} />
              <p className="mt-1 text-caption text-text-2">{extensionReason.length}/500</p>
            </div>
          ) : null}

          <Textarea label={t('requirements.form.note')} rows={3} readOnly={locked} error={errors.note?.message} {...form.register('note')} />
        </div>

        <div className="flex flex-col gap-3">
          {locked || !current ? null : (
            <>
              <RequirementPoolField control={form.control} requirementId={current.id} />
              <p className="text-small text-ink-3">{t('requirements.form.packagesAfterReceiving')}</p>
            </>
          )}
          {!locked && excelPreview ? <RequirementExcelPreviewTable preview={excelPreview} /> : null}

          {current?.hasExcelFile ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void downloadRequirementExcel(current.id)
                  .then((blob) => downloadBlob(blob, `yeu-cau-giao-${current.id}.xlsx`))
                  .catch((error) => toast.error(dataErrorMessage(error, t)))
              }}
            >
              <Download strokeWidth={1.5} />
              {t('requirements.excel.downloadFile')}
            </Button>
          ) : null}

          {current ? (
            <div className="rounded-lg border border-border p-4">
              <p className="font-medium">{t('requirements.form.receivingProgress')}</p>
              <p className="mt-2 text-small">{current.receivedPackageCount ?? current.packageIds.length}{' / '}{current.expectedPackageCount ?? '—'}</p>
            </div>
          ) : null}
        </div>

        {mutation.isError ? <p role="alert" className="text-caption text-danger md:col-span-2">{dataErrorMessage(mutation.error, t)}</p> : null}
      </div>

      <DialogFooter className="shrink-0 border-t border-border px-4 py-3 sm:px-6">
        <Button type="button" variant="secondary" onClick={onClose}>{t('requirements.form.cancel')}</Button>

        {locked && canAddCoordinates ? (
          <Button type="button" loading={side.updateCoordinates.isPending} disabled={side.updateCoordinates.isPending} onClick={side.saveCoordinates}>
            {t('requirements.form.saveCoordinates')}
          </Button>
        ) : null}

        {canEditSchedule ? (
          <Button type="button" loading={side.updateSchedule.isPending} disabled={side.updateSchedule.isPending} onClick={side.saveSchedule}>
            {t('requirements.form.saveSchedule')}
          </Button>
        ) : null}

        {canExtendDeadline ? (
          <Button type="button" loading={side.extendDeadline.isPending} disabled={side.extendDeadline.isPending || extensionReason.trim().length === 0} onClick={side.extend}>
            {t('requirements.form.extendDeadline')}
          </Button>
        ) : null}

        {!locked ? (
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={mutation.isPending || originUnavailable || customers.isPending || customers.isError || addingCustomer || createCustomerMutation.isPending || (!current && !excelReady)}
          >
            {current ? t('requirements.form.save') : t('requirements.form.create')}
          </Button>
        ) : null}
      </DialogFooter>
    </form>
  )
}
