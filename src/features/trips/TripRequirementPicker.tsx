import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { FieldMessage } from '@/components/ui/field-styles'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import type { RequirementRow } from '@/features/requirements/backend/requirements-api'
import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { matchesQuery } from '@/lib/list-filter'
import type { Region } from '@/lib/mock-db/region-model'
import { cn } from '@/lib/utils'

/** Yêu cầu đã đủ kiện — cùng luật với hộp "Thêm yêu cầu giao" của Chi tiết chuyến; máy chủ kiểm lại (`REQUIREMENT_PACKAGES_INCOMPLETE`). */
function isReady(row: RequirementRow): boolean {
  const received = row.requirement.receivedPackageCount ?? row.requirement.packageIds.length
  const expected = row.requirement.expectedPackageCount
  return received > 0 && (expected == null || received >= expected)
}

/** Yêu cầu còn chờ, chưa vào chuyến nào, cùng vùng với kho xuất phát (khi cả hai có vùng). */
function isWaiting(row: RequirementRow, region: Region | null): boolean {
  const { requirement } = row
  return requirement.status === 'PENDING' && !requirement.tripId && (region === null || row.region == null || row.region === region)
}

/**
 * Mục "Yêu cầu giao" của màn lập chuyến bản máy chủ (Review 3 giai đoạn 5): chọn yêu cầu giao đang chờ ở vùng của kho xuất phát và sắp
 * thứ tự giao bằng nút lên / xuống — thứ tự đó là thứ tự điểm giao. Danh sách đọc chung khoá `['requirements', 'list']`. Yêu cầu chưa đủ kiện
 * hiện mờ kèm lý do. Yêu cầu đã chọn mà không còn chờ (đổi kho sang vùng khác, vừa vào chuyến khác) tự rời danh sách chọn.
 */
export function TripRequirementPicker({ value, onChange, region, warehouseChosen, error }: {
  value: readonly string[]
  onChange: (ids: string[]) => void
  region: Region | null
  warehouseChosen: boolean
  error?: string
}) {
  const t = useT()
  const ids = useId()
  const [query, setQuery] = useState('')
  const requirements = useRequirementsQuery({ enabled: warehouseChosen })
  const waiting = useMemo(
    () => (requirements.data ?? []).filter((row) => isWaiting(row, region)),
    [requirements.data, region],
  )
  const ready = useMemo(() => new Map(waiting.filter(isReady).map((row) => [row.requirement.id, row])), [waiting])

  // Bỏ khỏi danh sách chọn yêu cầu không còn chọn được — chỉ khi danh sách đã tải xong
  const loaded = requirements.isSuccess
  useEffect(() => {
    if (!loaded) return
    const kept = value.filter((id) => ready.has(id))
    if (kept.length !== value.length) onChange(kept)
  }, [loaded, ready, value, onChange])

  if (!warehouseChosen) return <p role="status" className="text-small text-ink-3">{t('vehicleSuggest.requirements.chooseWarehouse')}</p>
  if (requirements.isPending) {
    return <p role="status" className="flex items-center gap-2 text-small text-ink-2"><Spinner />{t('vehicleSuggest.requirements.loading')}</p>
  }
  if (requirements.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-small text-danger">
        <span>{t('vehicleSuggest.requirements.loadError')} {dataErrorMessage(requirements.error, t)}</span>
        <Button type="button" variant="secondary" size="sm" onClick={() => void requirements.refetch()}>{t('vehicleSuggest.requirements.retry')}</Button>
      </div>
    )
  }

  const chosen = value.flatMap((id) => {
    const row = ready.get(id)
    return row ? [row] : []
  })
  const listed = waiting.filter((row) => matchesQuery(
    [row.requirement.id, row.requirement.customerName, row.requirement.destinationName, row.requirement.address], query))
  const move = (index: number, step: -1 | 1) => {
    const next = [...value]
    const [item] = next.splice(index, 1)
    next.splice(index + step, 0, item!)
    onChange(next)
  }
  const toggle = (id: string, checked: boolean) => onChange(checked ? [...value, id] : value.filter((item) => item !== id))

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={`${ids}-chosen`} className="flex flex-col gap-2">
        <h3 id={`${ids}-chosen`} className="flex items-baseline gap-2 text-body font-semibold text-ink-strong">
          {t('vehicleSuggest.requirements.chosenTitle')}
          <span className="text-small font-normal text-ink-3">{t('vehicleSuggest.requirements.count', { count: chosen.length })}</span>
        </h3>
        {chosen.length === 0 ? (
          <p className="text-small text-ink-3">{t('vehicleSuggest.requirements.chosenEmpty')}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {chosen.map((row, index) => (
              <li key={row.requirement.id} data-chosen-requirement={row.requirement.id}
                className="flex items-start gap-3 rounded-md border border-cyan-100 bg-cyan-50 px-3.5 py-2.5">
                <span aria-hidden className="grid size-7 flex-none place-items-center rounded-[9px] bg-cyan-950 font-display text-caption font-bold text-cyan-200">
                  {index + 1}
                </span>
                <span className="sr-only">{t('vehicleSuggest.requirements.order', { number: index + 1 })}</span>
                <RequirementSummary row={row} />
                <span className="flex flex-none gap-1">
                  <Button type="button" variant="ghost" size="icon" disabled={index === 0} onClick={() => move(index, -1)}
                    aria-label={t('vehicleSuggest.requirements.moveUp', { id: row.requirement.id })}>
                    <ArrowUp strokeWidth={1.5} />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" disabled={index === chosen.length - 1} onClick={() => move(index, 1)}
                    aria-label={t('vehicleSuggest.requirements.moveDown', { id: row.requirement.id })}>
                    <ArrowDown strokeWidth={1.5} />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => toggle(row.requirement.id, false)}
                    aria-label={t('vehicleSuggest.requirements.remove', { id: row.requirement.id })}>
                    <X strokeWidth={1.5} />
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        )}
        {error ? <FieldMessage error={error} /> : null}
      </section>

      <section aria-labelledby={`${ids}-waiting`} className="flex flex-col gap-2">
        <h3 id={`${ids}-waiting`} className="text-body font-semibold text-ink-strong">{t('vehicleSuggest.requirements.waitingTitle')}</h3>
        {waiting.length === 0 ? (
          <p className="text-small text-ink-3">{t('vehicleSuggest.requirements.waitingEmpty')}</p>
        ) : (
          <>
            <Input type="search" aria-label={t('vehicleSuggest.requirements.search')} placeholder={t('vehicleSuggest.requirements.searchPlaceholder')}
              value={query} onChange={(event) => setQuery(event.target.value)} />
            {listed.length === 0 ? (
              <p className="text-small text-ink-3">{t('vehicleSuggest.requirements.noMatch', { query })}</p>
            ) : (
              <ul className="m-0 flex max-h-96 list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
                {listed.map((row) => (
                  <WaitingRow key={row.requirement.id} row={row} checked={value.includes(row.requirement.id)} ready={ready.has(row.requirement.id)}
                    onToggle={(checked) => toggle(row.requirement.id, checked)} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  )
}

function WaitingRow({ row, checked, ready, onToggle }: { row: RequirementRow; checked: boolean; ready: boolean; onToggle: (checked: boolean) => void }) {
  const t = useT()
  const format = useFormat()
  const noteId = useId()
  const { requirement } = row
  const received = requirement.receivedPackageCount ?? requirement.packageIds.length
  const expected = requirement.expectedPackageCount
  return (
    <li data-waiting-requirement={requirement.id}
      className={cn('flex items-start gap-3 rounded-md border border-border px-3.5 py-2.5', ready ? 'bg-bg' : 'bg-surface')}>
      <Checkbox
        className="mt-0.5"
        checked={checked}
        disabled={!ready}
        onCheckedChange={(next) => onToggle(next === true)}
        aria-label={t('vehicleSuggest.requirements.pick', { id: requirement.id })}
        aria-describedby={ready ? undefined : noteId}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <RequirementSummary row={row} muted={!ready} />
        {ready ? null : (
          <p id={noteId} className="text-small text-ink-2">
            {expected == null || received === 0
              ? t('vehicleSuggest.requirements.notReadyNoExpected')
              : t('vehicleSuggest.requirements.notReady', { received: format.integer(received), expected: format.integer(expected) })}
          </p>
        )}
      </div>
    </li>
  )
}

/** Mã và khách, điểm đến (kèm số địa chỉ khi nhiều hơn một), hạn, số kiện và khối lượng khi máy chủ có số. */
function RequirementSummary({ row, muted = false }: { row: RequirementRow; muted?: boolean }) {
  const t = useT()
  const format = useFormat()
  const { requirement } = row
  const received = requirement.receivedPackageCount ?? requirement.packageIds.length
  const addresses = requirement.destinations?.length ?? 0
  const facts = [
    t('vehicleSuggest.requirements.deadline', { date: format.date(requirement.deadline), time: format.time(requirement.deadline) }),
    t('vehicleSuggest.requirements.packages', { count: received }),
    ...(row.weightKg == null ? [] : [format.weight(row.weightKg)]),
    ...(addresses > 1 ? [t('vehicleSuggest.requirements.destinations', { count: addresses })] : []),
  ]
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <p className={cn('text-body font-semibold', muted ? 'text-ink-2' : 'text-ink-strong')}>
        <span className="font-mono text-caption text-ink-3">#{requirement.id}</span>{' '}
        {requirement.customerName ?? t('vehicleSuggest.requirements.noCustomer')}
      </p>
      <p className="text-small text-ink-2">{requirement.destinationName}</p>
      <p className="text-small text-ink-3 tabular-nums">{facts.join(' · ')}</p>
    </div>
  )
}
