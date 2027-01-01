import { AlertCircle, CheckCircle2, ChevronDown, Package, Repeat2, Route, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatIssue, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { OptimizationSetup } from './optimization-api'
import type { IssueLink } from './optimization-request'
import { SETUP_LINK, VEHICLE_SELECT_ID } from './SetupContextPanels'
import type { CheckState, SetupChecklist } from './setup-checklist'

type Check = {
  key: string
  state: CheckState
  /** Tên nhóm khi có vấn đề (cùng chữ với lý do trên nút); câu khẳng định khi đã đạt. */
  group: string
  passed: string
  /** Số của chuyến khi đã đạt; số đã nằm ở nơi khác trên màn thì không nhắc lại. */
  detail: string | null
  issues: readonly IssueLink[]
  /** Issue là chữ, không liên kết: lối sửa nằm ở `fix`. */
  plain?: boolean
  fix?: ReactNode
}

/**
 * Phần "Kiểm tra trước khi tối ưu" của thẻ tóm tắt (LM-047), dưới nút chạy: chỉ điều đang chặn hoặc cần xem lại mới hiện sẵn, kèm lối sửa
 * (trang xe, panel kiện `?kien=`, Chi tiết chuyến, "Đổi xe" đưa con trỏ về ô chọn xe); các mục đã đạt nằm trong phần gập.
 */
export function RequestIssueList({ tripId, setup, checklist }: { tripId: string; setup: OptimizationSetup; checklist: SetupChecklist }) {
  const t = useT()
  const format = useFormat()
  const { vehicle } = setup
  const { door } = checklist
  const checks: Check[] = [
    {
      key: 'route', state: checklist.route.state, group: t('optimization.groups.route'), passed: t('optimization.check.route'),
      detail: t('optimization.check.routeDetail', { count: setup.trip.stops.length }), issues: [],
      fix: (
        <>
          <span className="text-ink-1">{t('optimization.check.routeMissing')}</span>
          <Link to={`/chuyen/${tripId}`} className={SETUP_LINK}><Route aria-hidden className="size-4" strokeWidth={1.75} />{t('optimization.check.routeFix')}</Link>
        </>
      ),
    },
    {
      key: 'vehicle', ...checklist.vehicle, group: t('optimization.groups.vehicle'), passed: t('optimization.check.vehicle'),
      detail: t('optimization.check.vehicleDetail', { vehicle: vehicle.name, door: format.widthByHeight(vehicle.doorWidthCm, vehicle.doorHeightCm) }),
    },
    {
      key: 'dimensions', ...checklist.dimensions, group: t('optimization.groups.packages'), passed: t('optimization.check.dimensions'),
      detail: t('optimization.check.dimensionsDetail', { lines: format.integer(checklist.dimensions.lines), count: format.integer(checklist.dimensions.instances) }),
    },
    {
      key: 'door', ...door, group: t('optimization.groups.packages'), passed: t('optimization.check.door'),
      detail: door.largest ? t('optimization.check.doorDetail', { name: door.largest.name, size: format.dimensions(door.largest.lengthCm, door.largest.widthCm, door.largest.heightCm) }) : null,
    },
    {
      key: 'payload', ...checklist.payload, group: t('optimization.groups.payload'), passed: t('optimization.check.payload'), detail: null, plain: true,
      fix: (
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" className={SETUP_LINK} onClick={() => document.getElementById(VEHICLE_SELECT_ID)?.focus()}>
            <Repeat2 aria-hidden className="size-4" strokeWidth={1.75} />{t('optimization.check.changeVehicle')}
          </button>
          <Link to={`/chuyen/${tripId}`} className={SETUP_LINK}><Package aria-hidden className="size-4" strokeWidth={1.75} />{t('optimization.editPackages')}</Link>
        </span>
      ),
    },
  ]
  const open = checks.filter((check) => check.state !== 'pass')
  const passed = checks.filter((check) => check.state === 'pass')

  return (
    <section aria-label={t('optimization.summaryTitle')} className="flex flex-col gap-3 p-5">
      {/* Lý do cụ thể đã nằm dưới nút; câu chung chỉ báo cho trình đọc màn hình khi danh sách lỗi hiện ra */}
      {!checklist.canRun ? <p role="alert" className="sr-only">{t('optimization.blocked')}</p>
        : open.length > 0 ? <p className="text-small font-medium text-warning">{t('optimization.check.warnings')}</p>
          : (
            <p className="flex items-center gap-2 text-small font-medium text-success">
              <CheckCircle2 aria-hidden className="size-4 flex-none" strokeWidth={2} />{t('optimization.summaryClear')}
            </p>
          )}
      {open.length === 0 ? null : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
          {open.map((check) => <OpenCheck key={check.key} check={check} />)}
        </ul>
      )}
      {passed.length === 0 ? null : (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-small text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden className="size-4 transition-transform duration-(--dur-fast) group-open:rotate-180" strokeWidth={1.75} />
            {t('optimization.check.passed', { count: passed.length })}
          </summary>
          <ul className="m-0 mt-2 flex list-none flex-col gap-2 pl-5.5 text-small">
            {passed.map((check) => (
              <li key={check.key} className="flex flex-col">
                <span className="text-ink-1">{check.passed}</span>
                {check.detail ? <span className="text-ink-3">{check.detail}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function OpenCheck({ check }: { check: Check }) {
  const t = useT()
  const format = useFormat()
  const error = check.state === 'fail'
  const Icon = error ? AlertCircle : TriangleAlert
  return (
    <li className="grid grid-cols-[20px_minmax(0,1fr)] gap-2 py-3 text-small first:pt-0 last:pb-0">
      <Icon aria-hidden className={cn('mt-px size-4', error ? 'text-danger' : 'text-warning')} strokeWidth={2} />
      <div className="flex min-w-0 flex-col gap-1">
        <span className={cn('font-semibold', error ? 'text-danger' : 'text-warning')}>
          <span className="sr-only">{`${error ? t('optimization.check.error') : t('optimization.check.warning')}: `}</span>
          <span>{check.group}</span>
        </span>
        {check.issues.map(({ issue, to }, index) => {
          const text = formatIssue(issue, t, format)
          return check.plain ? <span key={`${issue.code}-${index}`} className="text-ink-1">{text}</span> : (
            <Link key={`${issue.code}-${index}`} to={to} className="self-start rounded-sm text-ink-1 underline decoration-line-strong underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">{text}</Link>
          )
        })}
        {check.fix}
      </div>
    </li>
  )
}
