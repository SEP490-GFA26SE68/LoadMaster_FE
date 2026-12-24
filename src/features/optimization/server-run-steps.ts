import { runFailed } from './backend-job-status'
import type { JobActivity } from './job-progress-dto'
import type { JobStage, JobStatus } from './load-plan-dto'

/**
 * Các bước của một lần chạy tối ưu máy chủ, chỉ những bước dữ liệu chứng minh được. Chưa có `progress` (máy chủ cũ, chưa báo gì): "chờ
 * tới lượt" rồi "tính ba phương án" — đúng những gì `status` nói. Có `progress.stage`: bước tính tách thành xếp thử → (tìm cách tốt hơn,
 * chỉ khi máy chủ đã báo bước đó) → chọn và chấm điểm (hạng Cơ bản: chọn một phương án) → (thử thêm trên xe nhỏ hơn, chỉ lúc máy chủ
 * báo đang làm) → lưu. Vừa xong thì mọi bước đã xong (hộp còn đọc phương án); hỏng thì không có bước nào, hộp thoại nói lý do. Thuần.
 */
export const SERVER_RUN_STEPS = ['queue', 'compute', 'build', 'improve', 'select', 'selectSingle', 'smallerVehicle', 'save'] as const
export type ServerRunStep = (typeof SERVER_RUN_STEPS)[number]
export type StepState = 'done' | 'current' | 'pending'
export type ServerRunStepView = { readonly step: ServerRunStep; readonly state: StepState }

const STAGE_STEP: Readonly<Record<JobStage, ServerRunStep>> = { BUILDING: 'build', IMPROVING: 'improve', SELECTING: 'select', SAVING: 'save' }

export function serverRunSteps({ status, stage, sawImproving, basic = false, activity }: {
  status: JobStatus
  /** Bước máy chủ báo ở lần đọc này; `null` khi không có `progress` hoặc bước lạ. */
  stage: JobStage | null
  /** Máy chủ đã từng báo `IMPROVING` trong lần chạy này. */
  sawImproving: boolean
  /** Lần chạy hạng Cơ bản: chỉ ra một phương án. */
  basic?: boolean
  activity?: JobActivity | undefined
}): ServerRunStepView[] {
  if (runFailed(status)) return []
  const waiting = status === 'PENDING' || status === 'QUEUED'
  const detailed = !waiting && stage !== null
  const select = basic ? 'selectSingle' as const : 'select' as const
  const smaller = detailed && stage === 'SELECTING' && activity === 'SMALLER_VEHICLE'
  const steps: ServerRunStep[] = detailed
    ? ['queue', 'build', ...(sawImproving || stage === 'IMPROVING' ? ['improve' as const] : []), select, ...(smaller ? ['smallerVehicle' as const] : []), 'save']
    : ['queue', 'compute']
  const now = smaller ? 'smallerVehicle' : detailed && stage === 'SELECTING' ? select : detailed ? STAGE_STEP[stage] : 'compute'
  const current = waiting ? 0 : status === 'RUNNING' ? steps.indexOf(now) : steps.length
  return steps.map((step, index) => ({ step, state: index < current ? 'done' : index === current ? 'current' : 'pending' }))
}
