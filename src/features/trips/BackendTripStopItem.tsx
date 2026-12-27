import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { backendTimeMs } from '@/lib/backend-time'
import { useFormat, useT } from '@/lib/i18n'
import { backendDateTimeText } from './backend-date-text'
import type { TripStopApiResponse } from './trips-backend-api'

/** Giờ đến kế hoạch so với hạn giao; `null` khi thiếu một trong hai (thứ tự chưa có tuyến, hoặc điểm không có hạn). */
function deadlineOutcome({ plannedArrival, deadline }: TripStopApiResponse): 'onTime' | 'late' | null {
  if (!plannedArrival || !deadline) return null
  const arrivalMs = backendTimeMs(plannedArrival)
  const deadlineMs = backendTimeMs(deadline)
  if (!Number.isFinite(arrivalMs) || !Number.isFinite(deadlineMs)) return null
  return arrivalMs <= deadlineMs ? 'onTime' : 'late'
}

function statusKey(status: string) {
  switch (status) {
    case 'PENDING': return 'trips.detail.stopStatus.PENDING' as const
    case 'ARRIVED': return 'trips.detail.stopStatus.ARRIVED' as const
    case 'DELIVERED': return 'trips.detail.stopStatus.DELIVERED' as const
    case 'FAILED': return 'trips.detail.stopStatus.FAILED' as const
    case 'SKIPPED': return 'trips.detail.stopStatus.SKIPPED' as const
    default: return null
  }
}

/** Một dòng "Giờ đến dự kiến: 09:30 05/01/2027"; máy chủ chưa có giờ thì không có dòng, không ghi gạch ngang thay số. */
function StopTime({ label, at }: { label: string; at: string | null }) {
  const format = useFormat()
  if (!at) return null
  return (
    <p>
      <span className="text-text-2">{label}:</span>{' '}
      <span className="font-medium tabular-nums">{backendDateTimeText(at, format)}</span>
    </p>
  )
}

/** Một điểm trong danh sách "Điểm giao" của Chi tiết chuyến máy chủ: trạng thái giao, yêu cầu giao, và giờ đến, mức hạn khi có. */
export function BackendTripStopItem({ stop, action }: { stop: TripStopApiResponse; action?: ReactNode }) {
  const t = useT()
  const status = statusKey(stop.status)
  const outcome = deadlineOutcome(stop)
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-4 sm:flex-row sm:items-start">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 font-semibold text-primary">{stop.stopSequence}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{stop.stopName || stop.address || t('trips.detail.unnamedStop')}</h3>
          {stop.status === 'FAILED' || stop.status === 'SKIPPED'
            ? <Badge tone={stop.status === 'FAILED' ? 'danger' : 'warning'}>{status ? t(status) : null}</Badge>
            : status ? <span className="text-small text-text-2">{t(status)}</span> : null}
        </div>
        {stop.address ? <p className="mt-1 text-body text-text-2">{stop.address}</p> : null}
        {stop.deliveryRequirementId != null ? (
          <p className="mt-2 text-caption text-text-2">{t('trips.detail.requirementId')} #{stop.deliveryRequirementId}</p>
        ) : null}
        {stop.plannedArrival || stop.actualArrival ? (
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-body">
            <StopTime label={t('trips.detail.plannedArrival')} at={stop.plannedArrival} />
            <StopTime label={t('trips.detail.actualArrival')} at={stop.actualArrival} />
          </div>
        ) : null}
        {outcome ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-body">
            <span className="text-text-2">{t('trips.detail.deadlineStatus')}:</span>
            {outcome === 'late'
              ? <Badge tone="danger">{t('trips.detail.deadlineStatusValues.late')}</Badge>
              : <span>{t('trips.detail.deadlineStatusValues.onTime')}</span>}
          </p>
        ) : null}
      </div>
      {action}
    </li>
  )
}
