import { useRef, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { VehicleName } from '@/components/VehicleName'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { TripProgress } from './TripProgress'
import { useStartServerLoadingMutation } from './useServerWarehouseQuery'
import type { ServerWarehouseTrip } from './warehouse-server-api'
import { loadingSessionPath } from './warehouse-trips'

/**
 * Một chuyến ở danh sách kho bản máy chủ: mã chuyến, tên tuyến, giờ xuất phát, xe, số kiện (tiêu đề nhóm đã nói trạng thái) và nút 56 px theo nhóm — "Bắt đầu xếp hàng"
 * (chờ xếp: máy chủ chuyển chuyến sang Đang xếp hàng và trả danh sách kiện), "Tiếp tục xếp" (mở lại phiên của máy chủ, ở
 * thiết bị nào cũng được), "Xem chuyến đã xếp"; chuyến chờ điều phối tối ưu lại chỉ có một dòng lý do, không nút.
 * Nhóm đang xếp có thanh "Đã soạn" rồi "Đã xếp" n / tổng; máy chủ cũ không trả tên tuyến hay tiến độ thì không vẽ.
 */
export function ServerWarehouseTripCard({ row, primary }: { row: ServerWarehouseTrip; primary: boolean }) {
  const t = useT()
  const format = useFormat()
  const progress = progressOf(row)
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border bg-bg p-5 shadow-card md:flex-row md:items-center md:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 className="font-mono text-[18px] leading-6 font-semibold text-ink-1">{row.code}</h3>
        {row.name === null ? null : <p className="m-0 font-display text-h2 leading-6 font-bold text-pretty text-ink-strong font-stretch-106%">{row.name}</p>}
        {row.stage === 'stale' ? (
          <p className="m-0 text-pretty font-medium text-badge-warning-fg">{t(`serverWarehouse.replan.${row.replanReason ?? 'unknown'}`)}</p>
        ) : null}
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-2 lg:grid-cols-[1fr_2fr_0.8fr]">
          <Fact label={t('serverWarehouse.departure')}>
            {row.departureAt === null ? t('serverWarehouse.unknown') : `${format.time(row.departureAt)} · ${format.date(row.departureAt)}`}
          </Fact>
          <Fact label={t('serverWarehouse.vehicle')}>{row.vehicle === '' ? t('serverWarehouse.unknown') : <VehicleName name={row.vehicle} />}</Fact>
          <Fact label={t('serverWarehouse.packages')}>
            <span className="font-mono">{row.packageCount === null ? t('serverWarehouse.unknown') : format.integer(row.packageCount)}</span>
          </Fact>
        </dl>
        {progress === null ? null : (
          <TripProgress
            done={progress.done}
            total={progress.total}
            label={t('serverWarehouse.session.progressLabel', { code: row.code })}
            text={t(`serverWarehouse.done.${progress.step}`, { done: format.integer(progress.done), total: format.integer(progress.total) })}
          />
        )}
      </div>
      {row.stage === 'stale' ? null : (
        <div className="grid flex-none gap-2 md:w-72 lg:w-auto lg:grid-cols-2">
          <Button asChild variant="secondary" size="touch">
            <Link to={loadingSessionPath(row.id) + '&xem=3d'}>{t('serverWarehouse.guide.open')}</Link>
          </Button>
          {row.stage === 'waiting' ? <StartButton tripId={row.id} primary={primary} /> : (
            <Button asChild variant={primary ? 'primary' : 'secondary'} size="touch" className="w-full">
              <Link to={loadingSessionPath(row.id)}>{t(row.stage === 'loading' ? 'serverWarehouse.resume' : 'serverWarehouse.openLoaded')}</Link>
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

/** Soạn chưa đủ thì đếm kiện đã soạn, đủ rồi thì đếm kiện đã xếp; thiếu số nào máy chủ không trả thì không có thanh. */
function progressOf({ stage, packageCount: total, staged, loaded }: ServerWarehouseTrip) {
  if (stage !== 'loading' || total === null || total === 0 || staged === null) return null
  if (staged < total) return { step: 'staging', done: staged, total } as const
  return loaded === null ? null : ({ step: 'loading', done: loaded, total } as const)
}

/** Bắt đầu soạn hàng rồi mở phiên; dùng ở danh sách và ở màn của chuyến chưa bắt đầu (`ServerSessionNotOpen`). */
export function StartButton({ tripId, primary }: { tripId: string; primary: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const start = useStartServerLoadingMutation(tripId)
  // Khoá đồng bộ: `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const sent = useRef(false)
  function handleStart() {
    if (sent.current) return
    sent.current = true
    start.mutate(undefined, {
      onSuccess: () => void navigate(loadingSessionPath(tripId)),
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => { sent.current = false },
    })
  }
  return (
    <Button variant={primary ? 'primary' : 'secondary'} size="touch" className="w-full" loading={start.isPending} onClick={handleStart}>
      {t('serverWarehouse.start')}
    </Button>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-ink-3">{label}</dt>
      <dd className="m-0 font-medium text-ink-strong">{children}</dd>
    </div>
  )
}
