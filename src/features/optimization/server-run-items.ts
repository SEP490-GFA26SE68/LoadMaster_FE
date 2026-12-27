import type { TFunction } from '@/lib/i18n'
import type { JobProgress, OptimizationJob } from './load-plans-backend-api'
import type { StepItem } from './RunStageList'
import { serverRunSteps } from './server-run-steps'

/** Bộ giải của gói Basic chỉ dựng vài cách xếp nên bước chọn nói một câu khác. */
const BASIC_ALGORITHM = 'EP_DBLF'
/** Máy chủ báo đúng con số này thì câu giải thích mới nói "sáu trình tự". */
const ORDERS_IN_NOTE = 6

/** Số máy chủ báo của lần chạy đã bắt đầu tính. Vừa xong thì vẫn là số của lần đọc cuối: hộp đứng yên tới khi đọc được phương án. */
export function liveProgress(job: OptimizationJob | null): JobProgress | null {
  return job === null || job.status === 'PENDING' || job.status === 'QUEUED' ? null : (job.progress ?? null)
}

/** Các bước của lần chạy kèm chữ; bước đang chạy có một câu nói máy đang làm gì. */
export function serverRunItems(job: OptimizationJob | null, sawImproving: boolean, t: TFunction): StepItem[] {
  const status = job?.status ?? 'PENDING'
  const progress = liveProgress(job)
  const steps = serverRunSteps({
    status,
    stage: progress?.stage ?? null,
    sawImproving,
    basic: job?.runAlgorithm === BASIC_ALGORITHM,
    activity: progress?.activity,
  })
  return steps.map(({ step, state }): StepItem => ({
    key: step,
    label: t(`serverRun.steps.${step}.label`),
    state,
    note: state !== 'current'
      ? undefined
      : step === 'build' && progress?.layoutsPlanned === ORDERS_IN_NOTE ? t('serverRun.steps.build.noteOrders') : t(`serverRun.steps.${step}.note`),
  }))
}

/** Hai lần đọc cho cùng danh sách bước (mã, chữ, trạng thái, câu dưới bước): không phải vẽ lại. */
export function sameSteps(previous: readonly StepItem[], next: readonly StepItem[]): boolean {
  return previous.length === next.length && previous.every((step, index) => {
    const other = next[index]!
    return step.key === other.key && step.state === other.state && step.label === other.label && step.note === other.note
  })
}
