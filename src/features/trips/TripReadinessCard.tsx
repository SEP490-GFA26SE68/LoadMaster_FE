import { ChevronDown, CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import type { ReadinessCheck, ReadinessStatus } from '@/domain/constraints'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useFormat, useT, type TFunction } from '@/lib/i18n'
import type { Formatter } from '@/lib/format'
import { useTripReadinessQuery } from './useTripExtrasQuery'

const ICON: Record<ReadinessStatus, { icon: LucideIcon; className: string }> = {
  pass: { icon: CircleCheck, className: 'text-success' },
  warn: { icon: TriangleAlert, className: 'text-warning' },
  fail: { icon: CircleX, className: 'text-danger' },
}

/** Câu của một mục kiểm tra, số đã format theo ngôn ngữ (từ điển `readiness.checks`). */
function checkSentence(check: ReadinessCheck, t: TFunction, format: Formatter): string {
  const p = check.params
  const n = (key: string) => format.integer(p[key] ?? 0)
  switch (check.code) {
    case 'VEHICLE_ASSIGNED':
      return t(`readiness.checks.VEHICLE_ASSIGNED.${check.status === 'pass' ? 'pass' : 'fail'}`)
    case 'PACKAGES_PRESENT':
      return check.status === 'pass' ? t('readiness.checks.PACKAGES_PRESENT.pass', { count: n('count') }) : t('readiness.checks.PACKAGES_PRESENT.fail')
    case 'PACKAGES_VALID':
      return check.status === 'pass' ? t('readiness.checks.PACKAGES_VALID.pass') : t('readiness.checks.PACKAGES_VALID.fail', { invalid: n('invalid') })
    case 'STOPS_VALID':
      if (check.status === 'pass') return t('readiness.checks.STOPS_VALID.pass', { stops: n('stops') })
      return check.status === 'warn' ? t('readiness.checks.STOPS_VALID.warn', { empty: n('empty') }) : t('readiness.checks.STOPS_VALID.fail', { outside: n('outside') })
    case 'CARGO_SEGREGATED':
      return check.status === 'pass' ? t('readiness.checks.CARGO_SEGREGATED.pass') : t(`readiness.checks.CARGO_SEGREGATED.${check.status}`, { packages: n('packages') })
    case 'ROUTE_PLANNED':
      return check.status === 'pass' ? t('readiness.checks.ROUTE_PLANNED.pass', { stops: n('stops') }) : t('readiness.checks.ROUTE_PLANNED.fail')
    case 'WEIGHT_WITHIN_PAYLOAD': {
      const values = { total: format.weight(p.totalKg ?? 0), payload: format.weight(p.payloadKg ?? 0) }
      return t(`readiness.checks.WEIGHT_WITHIN_PAYLOAD.${check.status === 'fail' ? 'fail' : 'pass'}`, values)
    }
    case 'VOLUME_WITHIN_CARGO': {
      const values = { total: format.volumeM3(p.totalCm3 ?? 0), cargo: format.volumeM3(p.cargoCm3 ?? 0) }
      return t(`readiness.checks.VOLUME_WITHIN_CARGO.${check.status === 'fail' ? 'fail' : 'pass'}`, values)
    }
  }
}

/**
 * "Kiểm tra trước khi tối ưu" (luồng 2, LM-104) — card đầu cột phải của Chi tiết chuyến khi chuyến còn lập kế hoạch. Đạt hết thì
 * thẻ còn đúng một dòng "Sẵn sàng tối ưu"; không thì chỉ liệt kê mục chưa đạt và cảnh báo (câu ở nhánh `readiness`). Nút mũi tên mở đủ
 * mọi mục của `getTripReadiness`. Mục chưa đạt có lối
 * sửa ngay tại chỗ theo quyền: sửa chuyến (xe, điểm giao, tải), đưa yêu cầu giao vào chuyến (chưa có kiện, điểm giao trống), xem kiện lỗi ở Thiết
 * lập tối ưu; kiện khác loại hàng chưa có lý do chở chung thì ghi lý do ở thẻ "Phân nhóm hàng" ngay dưới (FE-4b-06); chuyến chưa
 * chốt thứ tự điểm giao thì bấm "Chốt thứ tự" ở card sơ đồ tuyến. Kiểm tra chỉ là
 * tổng; xếp được hay không vẫn do tối ưu quyết định.
 */
export function TripReadinessCard({ tripId, onAssignRequirement }: { tripId: string; onAssignRequirement?: () => void }) {
  const t = useT()
  const format = useFormat()
  const can = useCan()
  const query = useTripReadinessQuery(tripId)
  const readiness = query.data
  const blocking = readiness?.checks.filter((check) => check.status === 'fail').length ?? 0
  const [expanded, setExpanded] = useState(false)
  const shown = readiness?.checks.filter((check) => expanded || check.status !== 'pass') ?? []
  const listId = useId()

  function fixFor(check: ReadinessCheck): ReactNode {
    const editTrip = can('trips.edit') ? (
      <Button variant="secondary" size="sm" asChild><Link to={`/chuyen/${tripId}/sua`}>{t('readiness.fix.editTrip')}</Link></Button>
    ) : null
    const assign = onAssignRequirement ? <Button variant="secondary" size="sm" onClick={onAssignRequirement}>{t('readiness.fix.assignRequirement')}</Button> : null
    if (check.status === 'pass') return null
    switch (check.code) {
      case 'PACKAGES_PRESENT':
        return assign
      case 'STOPS_VALID':
        // Điểm giao tự sinh từ yêu cầu giao (D-73): chuyến chưa có điểm nào, hoặc còn điểm trống, thì đưa yêu cầu vào chuyến
        return check.status === 'warn' || check.params.stops === 0 ? assign : editTrip
      case 'CARGO_SEGREGATED':
        // Lý do chở chung ghi ở thẻ "Phân nhóm hàng" ngay dưới thẻ này
        return null
      case 'ROUTE_PLANNED':
        // Nút "Chốt thứ tự" nằm ở đầu card sơ đồ tuyến của cùng màn
        return null
      case 'PACKAGES_VALID':
        return can('optimization.run') ? (
          <Button variant="secondary" size="sm" asChild><Link to={`/chuyen/${tripId}/toi-uu`}>{t('readiness.fix.reviewPackages')}</Link></Button>
        ) : null
      default:
        return editTrip
    }
  }

  const toggleLabel = expanded ? t('common.showLess') : t('readiness.showAll', { count: readiness?.checks.length ?? 0 })

  return (
    <Card role="region" aria-label={t('readiness.title')} className="overflow-hidden">
      <CardHeader className={readiness && shown.length === 0 ? 'border-b-0' : undefined}>
        {readiness?.ready ? (
          <CardTitle className="flex items-center gap-2">
            <CircleCheck aria-hidden className="size-4.5 flex-none text-success" strokeWidth={1.75} />
            {t('readiness.ready')}
          </CardTitle>
        ) : (
          <CardTitle>{t('readiness.title')}</CardTitle>
        )}
        {readiness && !readiness.ready ? <Badge tone="warning" dot="ring" outlined>{t('readiness.notReady')}</Badge> : null}
        {readiness ? (
          <Button
            variant="ghost"
            size="icon"
            className="-my-1.5 -mr-2 ml-auto"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDown aria-hidden strokeWidth={1.5} className={expanded ? 'rotate-180' : undefined} />
          </Button>
        ) : null}
      </CardHeader>
      {query.isPending ? (
        <div role="status" aria-label={t('readiness.loading')} className="grid place-items-center py-6"><Spinner /></div>
      ) : query.isError || !readiness ? (
        <p role="alert" className="p-4.5 text-small text-danger">{dataErrorMessage(query.error, t)}</p>
      ) : (
        <>
          <ul id={listId} hidden={shown.length === 0} className="flex flex-col divide-y divide-line-soft">
            {shown.map((check) => {
              const look = ICON[check.status]
              const Icon = look.icon
              const fix = fixFor(check)
              return (
                <li key={check.code} className="flex items-start gap-2.5 px-4.5 py-2.5">
                  <Icon aria-hidden className={`mt-0.5 size-4 flex-none ${look.className}`} strokeWidth={1.75} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="flex flex-col text-small">
                      <span className="font-semibold text-ink-strong">
                        {t(`readiness.checks.${check.code}.label`)}
                        <span className="sr-only">{` — ${t(`readiness.status.${check.status}`)}`}</span>
                      </span>
                      <span className={check.status === 'fail' ? 'text-danger' : 'text-ink-2'}>{checkSentence(check, t, format)}</span>
                    </p>
                    {fix ? <div className="flex flex-wrap gap-2">{fix}</div> : null}
                  </div>
                </li>
              )
            })}
          </ul>
          {!readiness.ready || expanded ? (
            <p className="border-t border-line-soft bg-n-25 px-4.5 py-3 text-note text-ink-3">
              {readiness.ready ? t('readiness.readyNote') : t('readiness.blocked', { count: blocking })}
            </p>
          ) : null}
        </>
      )}
    </Card>
  )
}
