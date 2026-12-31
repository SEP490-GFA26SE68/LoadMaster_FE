import { useMemo, useState, type ReactNode } from 'react'
import { PaginationFooter } from '@/components/DataTablePagination'
import { Banner } from '@/components/Banner'
import { HandlingClassLabel } from '@/features/package-pool/HandlingClassLabel'
import { CoordinatePicker, StopsCoordinateMap } from '@/components/map'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { DateInput, TimeInput } from '@/components/ui/TemporalInput'
import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/lib/utils'
import { packageStatusLabel } from '@/features/package-pool/backend/package-status'
import { None } from '@/features/package-pool/package-look'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import type { DeliveryRequirement } from '@/lib/mock-db'
import { addressBesideName } from '@/lib/stop-address'
import type { RequirementDetailRow } from './requirements-api'
import { RequirementPriorityTag, RequirementStatusBadge } from '../requirement-look'
import { editStopSchedulesOf, isExcelStopComplete, requirementDestinationsOf } from './requirement-form'
import { requirementName } from '../requirement-name'
import { useRequirementQuery, useRequirementPackagesQuery } from './useRequirementsQuery'


/**
 * Chi tiết một yêu cầu giao (FE-4b-02), chỉ đọc — quản lý công ty và điều phối viên cùng xem: điểm đến, địa chỉ, toạ độ, hạn, ưu tiên,
 * ghi chú, người lập, chuyến đang chở và từng kiện kèm trạng thái, cờ. Đọc lại từ kho mỗi lần mở (trạng thái kiện đổi theo chuyến).
 */
export function RequirementDetailDialog({ requirementId, onClose }: { requirementId: string | null; onClose: () => void }) {
  return (
    <Dialog open={requirementId !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-5xl flex-col overflow-hidden p-0 sm:max-h-[calc(100dvh-40px)]">
        {requirementId ? <Detail key={requirementId} requirementId={requirementId} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Detail({ requirementId, onClose }: { requirementId: string; onClose: () => void }) {
  const t = useT()
  const [pagination, setPagination] = useState({ page: 0, size: 10 })
  const packagesQuery = useRequirementPackagesQuery(requirementId, pagination.page, pagination.size)
  const query = useRequirementQuery(requirementId)
  const row = query.data
  return (
    <>
      <DialogHeader title={row ? requirementName(row.requirement, t) : t('requirements.server.detailTitle')} description={addressBesideName(row?.requirement.destinationName, row?.requirement.address) ?? undefined} className="px-7 pb-1 pt-6" />
      {query.isPending ? (
        <div className="grid place-items-center py-12"><Spinner /></div>
      ) : !row ? (
        <div className="px-7 py-5"><Banner tone="danger" role="alert">{query.error ? dataErrorMessage(query.error, t) : t('requirements.detail.loadError')}</Banner></div>
      ) : (
        <DetailBody row={row} packagesQuery={packagesQuery} pagination={pagination} setPagination={setPagination} />
      )}
      <DialogFooter className="px-7 pb-6">
        <Button type="button" variant="secondary" onClick={onClose}>{t('requirements.detail.close')}</Button>
      </DialogFooter>
    </>
  )
}

function DetailBody({ row, packagesQuery, pagination, setPagination }: {
  row: RequirementDetailRow
  packagesQuery: ReturnType<typeof useRequirementPackagesQuery>
  pagination: { page: number; size: number }
  setPagination: (value: { page: number; size: number }) => void
}) {
  const t = useT()
  const format = useFormat()
  const { requirement } = row
  const rowCount = packagesQuery.data?.totalElements ?? requirement.packageIds.length
  const pageCount = Math.max(1, packagesQuery.data?.totalPages ?? Math.ceil(rowCount / pagination.size))
  const dateTime = (value: string) => t('requirements.detail.dateTime', { time: format.time(value), date: format.date(value) })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-7 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <RequirementStatusBadge status={row.status} />
        <RequirementPriorityTag priority={requirement.priority} />
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3.5">
        {requirement.customerName ? <Field label={t('requirements.form.customer')}>{requirement.customerName}</Field> : null}
        {requirement.tripCode ? <Field label={t('requirements.detail.trip')}><span className="font-mono">{requirement.tripCode}</span></Field> : null}
        <Field label={t('requirements.detail.createdBy')}>{row.createdByName ?? <None />}</Field>
        <Field label={t('requirements.detail.createdAt')}><span className="font-mono text-caption tabular-nums">{dateTime(requirement.createdAt)}</span></Field>
        <Field label={t('requirements.detail.note')} wide>
          {requirement.note ?? <span className="text-ink-3">{t('requirements.detail.noNote')}</span>}
        </Field>
      </dl>

      <RequirementDestinationsDetail requirement={requirement} />

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-body font-semibold text-ink-strong">{t('requirements.detail.packages')}</h3>
          <span className="text-small text-ink-2 tabular-nums">{t('requirements.detail.total', { count: packagesQuery.data?.totalElements ?? requirement.packageIds.length, weight: row.totalKg === null ? t('requirements.detail.weightUnavailable') : format.weight(row.totalKg) })}</span>
        </div>
        {packagesQuery.isPending ? <div role="status" className="grid place-items-center py-8"><Spinner /></div>
          : packagesQuery.isError ? <Banner tone="danger" role="alert">{dataErrorMessage(packagesQuery.error, t)}</Banner>
          : packagesQuery.data.data.length === 0 ? <p className="py-4 text-small text-ink-2">{t('requirements.detail.packagesEmpty')}</p>
          : <div className="relative overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-150 text-left text-small">
            <caption className="sr-only">{t('requirements.detail.packages')}</caption>
            <thead className="bg-table-head text-caption font-semibold text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2">{t('requirements.detail.packageColumns.code')}</th>
                <th scope="col" className="px-3 py-2">{t('requirements.detail.packageColumns.handlingClass')}</th>
                <th scope="col" className="px-3 py-2">{t('requirements.detail.packageColumns.measure')}</th>
                <th scope="col" className="px-3 py-2">{t('requirements.detail.packageColumns.destination')}</th>
                <th scope="col" className="px-3 py-2">{t('requirements.detail.packageColumns.status')}</th>
              </tr>
            </thead>
            <tbody>
              {packagesQuery.data?.data.map(({ package: pkg }) => (
                <tr key={pkg.id} className="border-t border-line-soft align-top">
                  <th scope="row" className="px-3 py-2 font-normal">
                    <span className="font-mono text-caption font-medium text-ink-strong">{pkg.packageCode}</span>
                  </th>
                  <td className="px-3 py-2"><HandlingClassLabel handlingClass={pkg.handlingClass} /></td>
                  <td className="px-3 py-2 font-mono text-caption text-ink-1 tabular-nums">
                    {format.dimensions(pkg.lengthCm, pkg.widthCm, pkg.heightCm)} · {format.weight(pkg.weightKg)}
                  </td>
                  <td className="px-3 py-2 text-ink-1">{pkg.destination}</td>
                  <td className="px-3 py-2">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-caption font-medium">
                        {packageStatusLabel(pkg.status, t)}
                      </span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
        <>
          <p className="text-caption text-ink-2" aria-live="polite">{t('requirements.detail.page', { page: pagination.page + 1, pages: pageCount })}</p>
          <PaginationFooter pageIndex={pagination.page} pageSize={pagination.size}
            rowCount={rowCount} pageSizes={[10, 20, 50]}
            onPageChange={(page) => setPagination({ ...pagination, page })}
            onPageSizeChange={(size) => setPagination({ page: 0, size })}
            className="h-auto min-h-12 flex-wrap px-0 py-2" />
        </>
      </section>
    </div>
  )
}

function RequirementDestinationsDetail({ requirement }: { requirement: DeliveryRequirement }) {
  const t = useT()
  const destinations = useMemo(() => requirementDestinationsOf(requirement), [requirement])
  const schedules = useMemo(() => editStopSchedulesOf(requirement), [requirement])
  const [selected, setSelected] = useState(0)
  const index = Math.min(selected, Math.max(destinations.length - 1, 0))
  const destination = destinations[index]
  const schedule = schedules[index]
  const now = new Date()
  if (!destination || !schedule) return null
  const address = addressBesideName(destination.stopName ?? destination.address, destination.address)

  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <h3 className="font-semibold">{t('requirements.excel.destinationsTitle')}</h3>
        <p className="mt-1 text-small text-ink-2">{t('requirements.excel.destinationHint')}</p>
      </div>
      <StopsCoordinateMap
        stops={destinations.map((stop, stopIndex) => ({
          name: stop.stopName ?? stop.address,
          coordinates: schedules[stopIndex]?.coordinates ?? { lat: '', lng: '' },
        }))}
        selectedIndex={index}
        onSelect={setSelected}
        onPick={() => undefined}
      />
      <div className="flex flex-col gap-3.5 rounded-lg border border-primary p-3">
        <p className="text-small font-medium text-ink-2">
          {t('requirements.excel.destinationIndex', { n: index + 1, count: destination.packageCount })}
        </p>
        <Input label={t('requirements.form.destinationName')} readOnly value={destination.stopName ?? destination.address} onChange={() => undefined} />
        {address === null ? null : <Input label={t('requirements.form.address')} readOnly value={address} onChange={() => undefined} />}
        <CoordinatePicker label={t('requirements.form.coordinates')} value={schedule.coordinates} onChange={() => undefined} disabled hideMap />
        <div className="grid items-start gap-3.5 sm:grid-cols-[minmax(0,1fr)_132px]">
          <DateInput label={t('requirements.form.deadlineDate')} readOnly value={schedule.deadlineDate} onChange={() => undefined} />
          <TimeInput label={t('requirements.form.deadlineTime')} readOnly value={schedule.deadlineTime} onChange={() => undefined} />
        </div>
      </div>
      {destinations.length > 1 ? (
        <nav aria-label={t('requirements.excel.destinationSteps')} className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {destinations.map((_, step) => {
            const complete = schedules[step] ? isExcelStopComplete(schedules[step]!, now) : false
            const current = step === index
            return (
              <button
                key={step}
                type="button"
                aria-current={current ? 'step' : undefined}
                aria-label={t('requirements.excel.destinationStep', { n: step + 1 })}
                onClick={() => setSelected(step)}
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
    </div>
  )
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'col-span-2 flex flex-col gap-0.5' : 'flex min-w-0 flex-col items-start gap-0.5'}>
      <dt className="text-caption text-ink-3">{label}</dt>
      <dd className="text-body text-ink-1">{children}</dd>
    </div>
  )
}