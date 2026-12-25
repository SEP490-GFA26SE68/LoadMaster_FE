import { PackageOpen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { useFormat, useT } from '@/lib/i18n'
import type { IsoSize } from '@/lib/isometric'
import { DEFAULT_RUN_ALGORITHM } from '@/lib/mock-db'
import { MockRunProgress, type RunDetail } from './MockRunProgress'
import type { OptimizationCredit } from './optimization-api'
import type { SetupValues } from './optimization-request'
import { RunBody } from './RunBody'
import { RUN_HEADER, RunClock } from './RunClock'
import { runProgressView, type RunProgress } from './run-progress'
import type { FinaleCard } from './run-stage/run-finale'
import { FINALE_HEIGHT } from './run-stage/run-layout'
import { RunFinale } from './run-stage/RunFinale'
import { useCreditUsageText } from './useCreditUsageText'
import { ViewPlansLink } from './ViewPlansLink'

/** Thiết lập của lần chạy đang chạy: đọc lại trong hộp thoại để người dùng biết mình đang chờ cái gì. */
export type RunDialogContext = {
  readonly tripId: string
  readonly vehicleName: string
  /** Lòng thùng của xe trong chuyến (mét): hình vẽ đúng tỉ lệ xe. */
  readonly vehicleSize?: IsoSize | null
  /** Tổng kiện của chuyến — hiện ngay khi service chưa kịp báo tiến trình đầu tiên. */
  readonly total: number
  readonly values: SetupValues
  /** Credit của công ty lúc bấm Tối ưu; lần chạy này đã giữ `cost` credit nên số còn lại là `balance - cost`. */
  readonly credit: OptimizationCredit | null
}

/** Cảnh kết của lần chạy đã lưu: thẻ từng phương án, đường tới So sánh, và hai cách rời hộp. */
export type RunDialogFinale = {
  readonly cards: readonly FinaleCard[]
  readonly compareTo: string
  /** Người dùng bấm "Xem các phương án" trước khi cảnh chạy hết. */
  readonly onView: () => void
  /** Người dùng đóng hộp: ở lại Thiết lập tối ưu, lần chạy đã lưu nên không huỷ gì. */
  readonly onClose: () => void
}

/**
 * Hộp chạy tối ưu của kho mẫu (LM-048; ba phương án ứng viên, FE-5b-05): cùng sân khấu, đồng hồ và cảnh kết với hộp của máy chủ
 * (`BackendRunDialog`). Đang chạy thì mỗi phương án một dòng với số kiện service đã xét, rồi thiết lập của lần chạy. Không có "vòng
 * tối ưu" hay tỷ lệ lấp đầy giả lập (AGENTS mục 6 "Không bịa số"). Đóng lúc đang chạy là huỷ cả job; đóng ở cảnh kết thì lần chạy đã
 * lưu vẫn còn. Vùng `role="status"` chỉ nói số phương án đã xong nên chỉ đổi theo bước.
 */
export function OptimizationRunDialog({ progress, context, onCancel, finale = null, light = false }: {
  progress: RunProgress | null
  context: RunDialogContext
  onCancel: () => void
  finale?: RunDialogFinale | null
  /** Máy không có card đồ hoạ (`useRunLight`): chuyển động của hộp đi từng nấc. */
  light?: boolean
}) {
  const t = useT()
  const format = useFormat()
  const details = useRunDetails(context)
  const view = runProgressView(progress, context.total)
  const { timeLimitSeconds } = context.values
  const handleClose = finale === null ? onCancel : finale.onClose
  return (
    <Dialog open onOpenChange={(open) => { if (!open) handleClose() }}>
      <DialogContent sheet data-run-light={light || undefined} className="w-240 md:max-h-[calc(100dvh-3rem)] md:overflow-visible">
        <DialogHeader icon={PackageOpen} tone="info" title={t(finale === null ? 'optimization.running.title' : 'serverPlans.job.finishedTitle')} className={RUN_HEADER}>
          {finale === null ? <RunClock running serverElapsedMs={null} limitSec={Number.isFinite(timeLimitSeconds) ? timeLimitSeconds : null} /> : null}
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4 px-5 py-4 max-md:flex-none md:overflow-y-auto md:px-7">
          <p role="status" className="text-body text-ink-1 tabular-nums">
            {finale === null
              ? t('optimization.running.progress', { done: format.integer(view.done), count: format.integer(view.plans.length) })
              : t('serverRun.done', { count: finale.cards.length })}
          </p>
          {finale === null
            ? <RunBody className="h-146 lg:[@media(max-height:719px)]:h-89"><MockRunProgress stage={progress?.stage ?? 'reserve'} view={view} size={context.vehicleSize ?? null} details={details} /></RunBody>
            : <RunBody key="finale" className={FINALE_HEIGHT}><RunFinale cards={finale.cards} /></RunBody>}
        </div>
        <DialogFooter className="flex-wrap max-md:sticky max-md:bottom-0 max-md:z-1 max-md:px-5 md:rounded-b-xl">
          {finale === null ? (
            <>
              <span className="mr-auto text-small text-ink-3">{t('optimization.running.note')}</span>
              <Button variant="secondary" onClick={onCancel}>{t('optimization.running.cancel')}</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={finale.onClose}>{t('serverPlans.job.close')}</Button>
              <ViewPlansLink to={finale.compareTo} onClick={finale.onView} />
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Chuyến và xe, thuật toán và seed, credit còn lại, hai yêu cầu — đúng thiết lập lúc bấm Tối ưu. */
function useRunDetails({ tripId, vehicleName, values, credit }: RunDialogContext): RunDetail[] {
  const t = useT()
  const usageText = useCreditUsageText()
  const onOff = (value: boolean) => t(value ? 'optimization.running.on' : 'optimization.running.off')
  const seed = values.randomSeed === undefined || Number.isNaN(values.randomSeed) ? t('runs.noValue') : String(values.randomSeed)
  return [
    { label: t('optimization.running.trip'), value: <><span className="font-mono text-caption">{tripId}</span> · {vehicleName}</> },
    { label: t('optimization.running.choice'), value: t('optimization.running.choiceValue', { algorithm: t(`runs.algorithms.${DEFAULT_RUN_ALGORITHM}`), seed }) },
    ...(credit === null ? [] : [{ label: t('optimization.credit.title'), value: usageText(credit, credit.balance - credit.cost) }]),
    {
      label: t('optimization.running.requirements'),
      value: t('optimization.running.requirementsValue', { lifo: onOff(values.enforceLifo), lowCenter: onOff(values.prioritizeLowCenterOfGravity) }),
    },
  ]
}
