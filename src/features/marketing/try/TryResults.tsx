import { ArrowRight, Rotate3d } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useWatch, type Control } from 'react-hook-form'
import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { StopDot } from '@/components/StopChip'
import { Button } from '@/components/ui/Button'
import { PLAN_OBJECTIVES, planLabelAt } from '@/domain/models'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { PUBLIC_SAMPLE_PLAN, TRIAL_REGISTRATION } from '@/features/auth/landing'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { StepList, type StepItem } from '@/features/optimization/RunStageList'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { contactPath } from '../contact-form'
import { PUBLIC_TOUCH } from '../public-chrome'
import { sameInput, toTryInput, type TryFormValues } from './try-form'
import { TRY_STEP_STARTS, tryStepAt } from './try-build'
import { tryErrorLines } from './try-messages'
import type { TryOutcome } from './try-outcome'
import { scrollResultsIntoView } from './try-scroll'
import { TRY_NOTE } from './TryNumberInput'
import { TryPlanCard, TryPlanPlaceholder, type TryPlanStage } from './TryPlanCard'
import { isAbort, type useTryRun } from './useTryRun'

type TryRun = ReturnType<typeof useTryRun>

/** Số cột theo số phương án của lần chạy: hai phương án thì hai thẻ chia đều cột, không để trống chỗ thẻ thứ ba. */
const GRID: Record<number, string> = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }

/** Câu báo kết quả đang hiện không còn khớp form: theo dõi form bằng `useWatch` ở đây để chỉ dòng này vẽ lại theo từng phím. */
function StaleNote({ control, outcome }: { control: Control<TryFormValues>; outcome: TryOutcome }) {
  const t = useT()
  const values = useWatch({ control }) as TryFormValues
  if (sameInput(toTryInput(values), outcome.input)) return null
  return <Banner tone="warning" className="pointer-coarse:text-body-lg">{t('landingTry.results.stale')}</Banner>
}

/** Chú giải màu điểm giao của hình (màu luôn kèm số và chữ). Chỉ khi hàng có từ hai điểm giao. */
function StopLegend({ outcome }: { outcome: TryOutcome }) {
  const t = useT()
  const stops = [...new Set(outcome.request.packages.map((line) => line.deliveryStop))].sort((a, b) => a - b)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className={TRY_NOTE}>{t('landingTry.results.legend')}</span>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0">
        {stops.map((stop) => (
          <li key={stop} className="flex items-center gap-2 text-small text-ink-2 pointer-coarse:text-body-lg">
            <StopDot stop={stop} className="size-6 text-small" />
            {t('landingTry.results.stopName', { number: stop })}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Bước đang làm của lần tính đang chạy (`tryStepAt`, 0 = đọc … 4 = so sánh), `null` khi không tính. Bước đổi bằng hẹn giờ theo mốc của
 * `TRY_STEP_STARTS` tính từ lúc bấm (`submittedAt`); lần tính mới (mốc khác) bắt đầu lại từ bước 0.
 */
function useTryStep(pending: boolean, startedAt: number): number | null {
  const [reached, setReached] = useState({ startedAt: 0, step: 0 })
  useEffect(() => {
    if (!pending) return undefined
    const timers = TRY_STEP_STARTS.slice(1).map((start) =>
      setTimeout(() => setReached({ startedAt, step: tryStepAt(Date.now() - startedAt) }), Math.max(0, startedAt + start - Date.now())))
    return () => timers.forEach(clearTimeout)
  }, [pending, startedAt])
  if (!pending) return null
  return reached.startedAt === startedAt ? reached.step : 0
}

/** Lối đi tiếp sau kết quả: khách tự đăng ký được thì "Đăng ký trải nghiệm", không thì "Nhận tư vấn". Người đã đăng nhập không thấy lối đăng ký. */
function NextStep() {
  const t = useT()
  const user = useAuthSafe()?.user
  const signUp = REGISTRATION_CAPABILITIES.publicSignUp && !user
  return (
    <div className="flex flex-col items-start gap-3 border-t border-line-soft pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className={cn(TRY_NOTE, 'text-ink-2')}>{t('landingTry.next.lead')}</p>
      {/* Từ 640 px nút dồn sát mép phải — đúng chỗ nút "Hỏi Lumo": nút đó nâng lên khi chạm */}
      <Button asChild variant="secondary" className={cn('flex-none', PUBLIC_TOUCH)} data-assistant-avoid>
        <Link to={signUp ? TRIAL_REGISTRATION : contactPath({ type: 'DEMO_REQUEST' })}>
          {signUp ? t('landingTry.next.trial') : t('landingTry.next.contact')}{' '}
          {/* Chữ hiện ra trùng nút ở khối mở đầu; phần đuôi chỉ cho trình đọc màn hình để hai liên kết khác tên truy cập */}
          <span className="sr-only">{t('landingTry.next.forYourCargo')}</span>
          <ArrowRight aria-hidden strokeWidth={1.5} />
        </Link>
      </Button>
    </div>
  )
}

/**
 * Cột kết quả: thẻ của các phương án A · B · C cạnh nhau (dưới 640 px xếp chồng; lần chạy ra ít hơn ba phương án thì một câu nói vì sao),
 * một vùng `status` ẩn đọc "đang tính" / "đã tính xong", rồi các câu
 * nói số đến từ đâu và hàng nào bị bỏ vì sao. Trước lần chạy đầu và trong lúc tính: thẻ giữ chỗ (vạch `aria-hidden`; đang tính thì vạch có
 * dải sáng chạy ngang ở thẻ đang được xếp) kèm một câu; trong lúc tính, danh sách bước (`StepList` của hộp thoại chạy tối ưu) nói đang đọc
 * kiện, xếp phương án nào hay so sánh. Tính xong, ba thẻ "dựng" lại kết quả lần lượt A → B → C khi chuyển động bật (`try-build.ts`). Không
 * nhãn MOCK RESULT trên trang công khai — câu nguồn nói số do bộ tối ưu mô phỏng chạy trên trình duyệt tính. Cạnh tiêu đề là liên kết
 * sang trang phương án mẫu `/phuong-an-mau`.
 */
export function TryResults({ control, run }: { control: Control<TryFormValues>; run: TryRun }) {
  const t = useT()
  const format = useFormat()
  const outcome = run.data
  const root = useRef<HTMLDivElement>(null)
  // Mỗi lần tính xong: kết quả mới nằm trong khung nhìn (cột dính có thể đang bị cắt khi nút chạy ở cuối form)
  useEffect(() => {
    if (outcome) scrollResultsIntoView(root.current)
  }, [outcome])
  const failed = run.isError && !isAbort(run.error)
  const step = useTryStep(run.isPending, run.submittedAt)
  const rows = [t('planMetrics.rows.packed'), t('planMetrics.rows.usedLength'), t('planMetrics.rows.weightHeight')]
  // Bước 1–3 là phương án A, B, C theo thứ tự `PLAN_OBJECTIVES`
  const planStage = (index: number): TryPlanStage | undefined =>
    step === null ? undefined : index + 1 < step ? 'done' : index + 1 === step ? 'current' : 'pending'
  const stateOf = (index: number): StepItem['state'] => (step === null || index > step ? 'pending' : index < step ? 'done' : 'current')
  const cartons = run.variables?.cartons.reduce((sum, carton) => sum + carton.quantity, 0) ?? 0
  const steps: StepItem[] = [
    { key: 'read', label: t('landingTry.running.read', { total: format.integer(cartons) }), state: stateOf(0) },
    ...PLAN_OBJECTIVES.map((objective, index): StepItem => ({
      key: objective,
      label: t('landingTry.running.plan', { label: planLabelAt(index), objective: t(`runs.objectives.${objective}`) }),
      state: stateOf(index + 1),
    })),
    { key: 'compare', label: t('landingTry.running.compare'), state: stateOf(PLAN_OBJECTIVES.length + 1) },
  ]
  const announcement = run.isPending
    ? t('landingTry.announce.running')
    : outcome ? t('landingTry.announce.done', { count: outcome.plans.length, total: format.integer(outcome.totalCount) }) : ''
  return (
    <div ref={root} className="flex scroll-mt-20 flex-col gap-4" data-try-state={run.isPending ? 'running' : outcome ? 'done' : failed ? 'failed' : 'idle'}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="m-0 font-display text-h3 leading-5.5 font-[650] text-ink-strong font-stretch-106%">{t('landingTry.results.title')}</h3>
        {/* Lối sang trang phương án mẫu (khung 3D xoay được của chuyến mẫu, xếp và dỡ theo điểm giao) — trên hàng tiêu đề để cột vừa một màn hình */}
        <Button asChild variant="ghost" className={cn('text-primary max-sm:-ml-3 sm:-my-2 sm:-mr-3', PUBLIC_TOUCH)} data-assistant-avoid>
          <Link to={PUBLIC_SAMPLE_PLAN}>
            <Rotate3d aria-hidden strokeWidth={1.5} />
            {t('landingTry.next.sample')}
            <ArrowRight aria-hidden strokeWidth={1.5} />
          </Link>
        </Button>
      </div>
      <p role="status" className="sr-only">{announcement}</p>
      <div className={cn('grid gap-3', GRID[outcome?.plans.length ?? 3] ?? GRID[3], !outcome && 'max-sm:flex max-sm:flex-wrap max-sm:gap-x-5 max-sm:gap-y-2')}>
        {outcome
          ? outcome.plans.map((plan, index) => (
              // Khoá theo lần chạy: mỗi lần tính xong là các thẻ mới, nhịp dựng chạy lại từ đầu
              <TryPlanCard key={`${run.submittedAt}-${plan.id}`} outcome={outcome} plan={plan} index={index} />
            ))
          : PLAN_OBJECTIVES.map((objective, index) => (
              <TryPlanPlaceholder key={objective} label={planLabelAt(index)} objective={objective} rows={rows} stage={planStage(index)} />
            ))}
      </div>
      {run.isPending ? <StepList items={steps} label={t('landingTry.running.label')} attribute="data-try-step" /> : null}
      {failed ? (
        <Banner tone="danger" role="alert" className="pointer-coarse:text-body-lg">
          {tryErrorLines(run.error, t, format).map((line, index) => <p key={`${index}-${line}`} className="m-0">{line}</p>)}
        </Banner>
      ) : null}
      {!outcome && !failed && !run.isPending ? <p className={TRY_NOTE}>{t('landingTry.results.idle')}</p> : null}
      {outcome ? (
        <>
          <StaleNote control={control} outcome={outcome} />
          {outcome.multiStop ? <StopLegend outcome={outcome} /> : null}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {/* Nguồn của số và giả định của bản thử chung một đoạn: cột kết quả phải vừa một màn hình 1.280 × 768 */}
            <li className={TRY_NOTE}>{t('landingTry.results.source')} {t('landingTry.results.axleNote')}</li>
            {outcome.multiStop ? null : <li className={TRY_NOTE}>{t('landingTry.results.singleStopNote')}</li>}
            {outcome.plans.length < PLAN_OBJECTIVES.length ? <li className={TRY_NOTE}>{t('landingTry.results.fewer', { count: outcome.plans.length })}</li> : null}
          </ul>
        </>
      ) : null}
      <NextStep />
    </div>
  )
}
