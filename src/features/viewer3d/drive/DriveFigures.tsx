import { memo, type ReactNode } from 'react'
import { AXLE_GROUPS, AxleGroupRow, AxleNotChecked } from '../overlays/AxleRows'
import { DeadlineText } from '../overlays/StopTimesPanel'
import { IndicatorTagChip } from '../overlays/IndicatorCard'
import { RestraintNote } from '@/components/plan-metrics/RestraintNote'
import type { RestraintSituation } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { gravityLines } from '../operations/gravity-lines'
import { DARK_SUBCARD, MUTED } from '../panels/scene-ui'
import type { SceneStop } from '../scene-types'
import { situationCounts } from './drive-panel-facts'
import type { DriveRoute } from './drive-route'
import { distanceText } from './drive-text'
import type { DriveCargo } from './drive-facts'
import type { DriveLeg, DriveStop } from './drive-types'

const SITUATIONS = [['CORNERING', 'plannerDrive.phase.corner'], ['BRAKING', 'plannerDrive.phase.brake']] as const satisfies readonly (readonly [RestraintSituation, string])[]

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <div className={cn('flex flex-col gap-1.5 p-3', DARK_SUBCARD)}>
    <p className="font-semibold text-sky-text">{title}</p>
    {children}
  </div>
}

/** Tải của nhóm trục so với giới hạn, thành vạch: xe nhẹ dần sau mỗi điểm thì vạch rút theo. Chưa khai giới hạn thì không có gì để so. */
function LoadMeter({ loadKg, limitKg }: { loadKg: number; limitKg?: number }) {
  if (!limitKg) return null
  const share = loadKg / limitKg
  return <span aria-hidden className="mt-1 h-1.5 basis-full overflow-hidden rounded-full bg-border-dark">
    <span className={cn('block h-full origin-left rounded-full transition-transform duration-500 ease-decelerate motion-reduce:transition-none', share > 1 ? 'bg-amber-500' : 'bg-cyan-400')}
      style={{ transform: `scaleX(${Math.min(1, Math.max(0, share))})` }} />
  </span>
}

/** Phép thử ổn định của chặng: số kiện được viền trong hình, luôn đi cùng giả định và lời khuyên chằng buộc. */
function Stability({ leg, situation }: { leg: DriveLeg; situation: RestraintSituation | null }) {
  const t = useT()
  const format = useFormat()
  const counts = situationCounts(leg)
  return <Group title={t('planMetrics.restraint.title')}>
    {counts && leg.restraint ? <>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {SITUATIONS.map(([key, label]) => <li key={key} data-drive-situation={key} data-active={situation === key || undefined}
          className="-mx-1.5 flex flex-col rounded-md px-1.5 py-0.5 transition-colors data-active:bg-cyan-400/15">
          <span className={MUTED}>{t(label)}</span>
          <span className="flex items-center gap-2 text-sky-text">
            <span aria-hidden className={cn('size-3 shrink-0 rounded-[3px] border-2', counts[key] === 0 && 'invisible')} style={{ borderColor: 'var(--restraint-mark)' }} />
            {t('plannerDrive.atRisk', { count: format.integer(counts[key]), total: format.integer(leg.onBoard) })}
          </span>
        </li>)}
      </ul>
      <RestraintNote restraint={leg.restraint} className={MUTED} />
    </> : <p className={MUTED}>{t('planMetrics.restraint.unavailable')}</p>}
  </Group>
}

/**
 * Số của một chặng đường: quãng đường và giờ đến, tải trục, trọng tâm, phép thử ổn định — tính trên đúng số hàng xe chở tới điểm đó. Phần nào
 * không có nguồn thì là một câu lý do. Bọc `memo`: một kiện ra khỏi xe không vẽ lại bảng.
 */
export const DriveFigures = memo(function DriveFigures({ leg, stop, index, sceneStop, vehicle, route, situation, estimated, mockRoute }: {
  leg: DriveLeg | null
  stop: DriveStop
  /** Thứ tự của chặng trong lượt chạy. */
  index: number
  sceneStop: SceneStop | undefined
  vehicle: DriveCargo['vehicle']
  route: DriveRoute
  situation: RestraintSituation | null
  estimated: boolean
  /** Tuyến của kho mẫu trong khi số của xe do màn tự tính: hai nguồn, hai nhãn. */
  mockRoute: boolean
}) {
  const t = useT()
  const format = useFormat()
  const gravity = leg ? gravityLines(leg.centerOfMass, vehicle, t, format) : null
  return <>
    <div className="flex flex-col items-start gap-1">
      <p className={route.status === 'ready' ? 'text-sky-text' : MUTED}>{distanceText(route, index, t, format)}</p>
      {sceneStop?.eta ? <p className="text-sky-text">{t('viewer.deadlines.eta', { time: format.time(sceneStop.eta), date: format.date(sceneStop.eta) })}</p> : null}
      {sceneStop ? <DeadlineText stop={sceneStop} /> : null}
      {mockRoute && (route.status === 'ready' || sceneStop?.eta) ? <IndicatorTagChip tag="mock" /> : null}
    </div>
    {leg ? <>
      <div className="flex items-start justify-between gap-3">
        <p className={MUTED}>{t('plannerDrive.carrying', { count: format.integer(leg.onBoard), number: format.integer(stop.stopNumber) })}</p>
        <IndicatorTagChip tag={estimated ? 'estimate' : 'mock'} />
      </div>
      <Group title={t('viewer.axles.title')}>
        {leg.axles.status === 'computed' ? <dl className="m-0 flex flex-col gap-2">
          {AXLE_GROUPS.map((group) => leg.axles.status === 'computed'
            ? <AxleGroupRow key={group} group={group} load={leg.axles[group]}><LoadMeter {...leg.axles[group]} /></AxleGroupRow> : null)}
        </dl> : <AxleNotChecked reason={leg.axles.reason} />}
      </Group>
      {gravity ? <Group title={t('plannerPhysics.gravity.title')}>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0 font-mono tabular-nums text-sky-text">{gravity.map((line) => <li key={line}>{line}</li>)}</ul>
      </Group> : null}
      <Stability leg={leg} situation={situation} />
    </> : <p data-drive-computing className={MUTED}>{t('plannerDrive.computing')}</p>}
    {stop.movedIds.length > 0 ? <p className={MUTED}>{t('plannerPhysics.unloadTime.moved', { count: stop.movedIds.length })}</p> : null}
  </>
})
