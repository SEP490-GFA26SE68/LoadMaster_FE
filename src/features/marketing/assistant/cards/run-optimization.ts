import {
  createBackendOptimizationJob, fetchBackendLoadPlans, fetchBackendOptimizationJob, type BackendOptimizationJob, type CreatedBackendOptimizationJob,
} from '@/features/optimization/backend-optimization-api'
import {
  clearOptimizationAction, isDefinitiveRejection, isOptimizationTerminal, reservedJobId, restoreOptimizationAction, saveOptimizationAction,
  type InitialOptimizationAction, type OptimizationActionScope,
} from '@/features/optimization/initial-optimization-action'
import { isApiError, isTransientApiError } from '@/lib/api-client'
import { outcomeCodeOf, resultUnknown } from '../assistant-proposal'
import { DONE_OUTCOME, failedOutcome } from './card-outcome'
import type { CardContext } from './card-executors'
import type { ActionCard, CardOutcome, RunProgress } from './card-types'
import { POLL_LIMIT_MS, POLL_MS } from './run-timing'

/**
 * Việc của thẻ **chạy tối ưu 3D** (`RUN_OPTIMIZATION`). Khác bốn thẻ kia ở chỗ tốn **credit** và dài: một lần tạo lần chạy rồi nhiều lần đọc trạng thái job. Mọi thứ ở đây xoay quanh một điều — **một lần bấm là đúng một
 * lần tính credit**, và màn Thiết lập tối ưu nối tiếp được đúng lần chạy đó mà không tạo lần thứ hai:
 *
 * - **Cùng hành động, cùng chỗ lưu**: khoá một lần (`Idempotency-Key`) lưu vào `sessionStorage` bằng `saveOptimizationAction` — cùng phạm vi người / công ty / chuyến như màn đó — **trước** lời gọi tạo lần chạy, và
 *   thêm mã job khi máy chủ nhận (như `useInitialOptimizationAction`). Mở màn Thiết lập tối ưu giữa chừng thì nó đọc đúng hành động này, nối theo job đã có, hay gửi lại đúng khoá đó — máy chủ không tính hai lần.
 * - **Thẻ không bao giờ thử lại bằng khoá khác.** Mất mạng, hết giờ chờ, 502 / 503 / 504, hay phản hồi không có mã job (mọi lỗi không phải lời từ chối có mã của máy chủ) là kết quả **chưa biết**: thẻ không gọi lại,
 *   không báo gì (`unreported`), nói một câu chung (`unknown`) và dặn mở màn Thiết lập tối ưu — nơi biết nối tiếp bằng đúng khoá. Riêng **402** (hết credit; máy chủ trả phong bì `{ success: false, message }` **không có `code`**, nên api-client gọi nó `PAYMENT_REQUIRED` — thẻ nhận ra theo
 *   mã HTTP, không theo mã chữ; nơi nhận lần chạy hoàn tác khi hết credit nên không có job nào, không giữ khoá nào): khoá không còn việc để nối tiếp nên bị bỏ khỏi `sessionStorage` (khi còn là khoá của thẻ này, chưa có
 *   mã job) — nếu không, thẻ sau của chuyến sẽ gặp "chưa rõ kết quả" vô cớ.
 * - **Chuyến đã có hành động chưa xong thì thẻ không tạo lần chạy mới** (cùng luật `mayStart` của màn đó): hành động chưa có mã job — hay không đọc được job của nó — thì nhường màn Thiết lập tối ưu (`pending`); có job chưa
 *   xong thì thẻ nối theo job đó (`attached`), không trừ credit thêm; job đã xong thì chạy mới được phép, như bấm "Chạy tối ưu" ở màn đó — trừ khi màn đó của chính chuyến này đã mở trong lúc thẻ đọc job (`setupOpen`, hỏi ngay sau lần chờ, trước khi lưu khoá): thẻ không làm gì (`notStarted`), như lần bấm bị chặn. Trình duyệt chặn `sessionStorage` (hay hành động lưu hỏng) thì không gọi gì (`storage`).
 * - **Theo dõi**: đọc job `POLL_MS` một lần, tối đa `POLL_LIMIT_MS`. Lần đọc lỗi tạm thời (mất mạng, hết giờ, 5xx, 408, 429, phản hồi lạ) thử lại tới hết giờ; lỗi dứt khoát (404, 403…) dừng ngay. Quá giờ mà job chưa xong,
 *   hay không đọc được — thẻ nói "vẫn đang chạy" (`long`) và không báo gì: với Lumo thẻ vẫn mở.
 * - **Kết cục**: `COMPLETED` / `PARTIAL` → `DONE` (`SUCCESS`, trạng thái cũ, chỉ khi phương án đã lưu của nó có thật — `fetchBackendLoadPlans`, không suy phương án từ trạng thái); `NO_SOLUTION` / `FAILED` / `TIMEOUT` /
 *   `CANCELLED` → `FAILED` kèm chính trạng thái làm mã; máy chủ từ chối lần tạo (hết credit, chuyến không chạy được…) → `FAILED` kèm mã của nó.
 * - **Dừng** khi việc chạy không còn là của người bấm (`alive`: đăng xuất, đổi người, "Bắt đầu lại"): không đọc thêm, không gọi gì; nơi gọi bỏ kết cục.
 *
 * Không bao giờ ném. `deps` để test thay đồng hồ và hẹn giờ.
 */
export type RunDeps = {
  readonly create: (tripId: string, key: string) => Promise<CreatedBackendOptimizationJob>
  readonly fetchJob: (jobId: string) => Promise<BackendOptimizationJob>
  readonly fetchPlans: (jobId: string) => Promise<readonly unknown[]>
  readonly wait: (ms: number) => Promise<void>
  readonly now: () => number
}

const DEPS: RunDeps = {
  create: (tripId, key) => createBackendOptimizationJob(tripId, key),
  fetchJob: fetchBackendOptimizationJob,
  fetchPlans: fetchBackendLoadPlans,
  wait: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
}

/** Job kết thúc mà không có phương án (`NO_SOLUTION`, `FAILED`, `TIMEOUT`, `CANCELLED`): thẻ nói bằng chữ của trạng thái job (`getBackendJobStatusKey`), không bao giờ chữ thô của máy chủ. */
export class JobEndedError extends Error {
  readonly status: string
  /** Mã lý do của máy chủ (`STOP_ORDER_CHANGED`…): thẻ nói đúng lý do; mã báo về máy chủ vẫn là trạng thái job. */
  readonly failureCode: string | null

  constructor(status: string, failureCode: string | null = null) {
    super(status)
    this.name = 'JobEndedError'
    this.status = status
    this.failureCode = failureCode
  }
}

/** Việc chạy không còn là của người bấm: nơi gọi (`useConfirmCard`) thấy `proposalRunning` sai và bỏ kết cục này. */
const CUT: CardOutcome = Object.freeze({ status: 'FAILED', okCount: 0, failures: Object.freeze([]), unreported: true })

/** Lần bấm chưa làm gì (màn Thiết lập tối ưu của chuyến mở giữa chừng): nơi gọi đưa thẻ về `open`, không báo gì, không nói gì. `unreported` phòng nơi nào chưa biết `notStarted` mà báo nhầm. */
const NOT_STARTED: CardOutcome = Object.freeze({ status: 'FAILED', okCount: 0, failures: Object.freeze([]), unreported: true, notStarted: true })

/** Chưa biết việc đã ra sao: báo `phase` cho thẻ nói, không báo gì về máy chủ. */
function unfinished(progress: (progress: RunProgress) => void, phase: 'long' | 'pending' | 'storage' | 'unknown', error?: unknown): CardOutcome {
  progress({ phase })
  return { status: 'FAILED', okCount: 0, failures: [], unreported: true, ...(error === undefined ? {} : { error }) }
}

type JobState = { status: string; failureCode: string | null }

/** Trạng thái job, viết hoa, kèm mã lý do nếu có. Phản hồi không phải job này (thiếu trạng thái, mã job khác) thì ném — như màn Thiết lập tối ưu coi là `OPTIMIZATION_RESPONSE_UNKNOWN`. */
async function readStatus(jobId: string, deps: RunDeps): Promise<JobState> {
  const dto = await deps.fetchJob(jobId)
  if (typeof dto?.status !== 'string') throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
  const received = dto.jobId ?? dto.job_uuid ?? dto.job_id
  if (received !== undefined && received !== jobId) throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
  return { status: dto.status.toUpperCase(), failureCode: dto.failureCode ?? null }
}

/** Lần đọc lỗi này thử lại được không: không có phản hồi, 5xx, 408, 429, hay phản hồi lạ (không phải `ApiError`). Lỗi dứt khoát của máy chủ (404, 403…) thì không. */
const retryable = (error: unknown): boolean => !isApiError(error) || isTransientApiError(error) || error.status === 408 || error.status === 429

/** Màn So sánh của lần chạy — nơi màn Thiết lập tối ưu đưa người dùng tới khi lần chạy xong (`BackendOptimizationSetupPage`). */
const comparePath = ({ tripCode }: ActionCard, jobId: string): string => `/chuyen/${encodeURIComponent(tripCode)}/so-sanh?lan-chay=${encodeURIComponent(jobId)}`

/** Lưu hành động đã có mã job. Hỏng thì bỏ qua: thẻ vẫn theo dõi trong bộ nhớ; chỉ màn Thiết lập tối ưu mở giữa chừng sẽ không thấy mã job (nó gửi lại bằng đúng khoá, máy chủ trả đúng job đó). */
function remember(scope: OptimizationActionScope, action: InitialOptimizationAction): void {
  try {
    saveOptimizationAction(scope, action)
  } catch {
    // như trên
  }
}

/** Job đã kết thúc: kết cục của thẻ. */
async function ended(card: ActionCard, jobId: string, { status, failureCode }: JobState, progress: (progress: RunProgress) => void, deps: RunDeps): Promise<CardOutcome> {
  if (status === 'SUCCESS') {
    // Trạng thái cũ: không chứng minh có phương án. Đọc phương án đã lưu của nó, không suy từ trạng thái
    let plans: readonly unknown[]
    try {
      plans = await deps.fetchPlans(jobId)
    } catch (error) {
      return unfinished(progress, 'long', error)
    }
    return plans.length > 0 ? { ...DONE_OUTCOME, openTo: comparePath(card, jobId) } : jobEnded('NO_SOLUTION')
  }
  if (status === 'COMPLETED' || status === 'PARTIAL') return { ...DONE_OUTCOME, openTo: comparePath(card, jobId) }
  return jobEnded(status, failureCode)
}

function jobEnded(status: string, failureCode: string | null = null): CardOutcome {
  return { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: outcomeCodeOf(status) }], error: new JobEndedError(status, failureCode) }
}

export async function runOptimization(card: ActionCard, { run }: CardContext, deps: RunDeps = DEPS): Promise<CardOutcome> {
  // Không biết ai bấm hay chuyến của công ty nào thì không có chỗ lưu khoá — và không khoá thì không gọi gì
  if (run === undefined || run.scope === null) return failedOutcome(new Error('RUN_CONTEXT_MISSING'))
  const { scope, alive, progress } = run

  // 1. Chuyến đã có hành động chưa xong? Cùng luật `mayStart` của màn Thiết lập tối ưu
  let existing: InitialOptimizationAction | null
  try {
    existing = restoreOptimizationAction(scope)
  } catch {
    return unfinished(progress, 'storage')
  }
  if (existing !== null) {
    if (existing.jobId === undefined) return unfinished(progress, 'pending')
    if (!alive()) return CUT
    let status: string
    try {
      status = (await readStatus(existing.jobId, deps)).status
    } catch {
      return alive() ? unfinished(progress, 'pending') : CUT
    }
    if (!alive()) return CUT
    // Job chưa xong: theo nó, không tạo lần chạy mới. Đã xong: bấm "Chạy tối ưu" là lần chạy mới, như ở màn Thiết lập tối ưu
    if (!isOptimizationTerminal(status)) return follow(card, existing.jobId, status, true, run, deps)
  }

  // 2. Một khoá một lần, lưu **trước** lời gọi (kể cả khi phản hồi sẽ mất)
  if (!alive()) return CUT
  // Màn Thiết lập tối ưu của chuyến này mở trong lúc chờ lần đọc ở trên: không lưu khoá, không gọi (màn đó không thấy lần chạy của thẻ). Giữa câu hỏi này và lời gọi không còn lần chờ nào
  if (run.setupOpen?.() === true) return NOT_STARTED
  let next: InitialOptimizationAction
  try {
    // Không tạo được khoá (trình duyệt không có `crypto.randomUUID`) hay không lưu được: không gọi gì
    next = { key: crypto.randomUUID(), request: { tripId: scope.tripId } }
    saveOptimizationAction(scope, next)
  } catch {
    return unfinished(progress, 'storage')
  }

  // 3. Tạo lần chạy: đúng một lần, không bao giờ thử lại ở đây
  let job: CreatedBackendOptimizationJob
  try {
    job = await deps.create(scope.tripId, next.key)
  } catch (error) {
    const reserved = reservedJobId(error, scope.tripId)
    if (reserved !== null) {
      remember(scope, { ...next, jobId: reserved })
      return failedOutcome(error)
    }
    // Máy chủ đã trả lời bằng một lời từ chối (có mã) thì dứt khoát; còn lại — mất mạng, hết giờ, cổng chết, phản hồi không có mã job — lần chạy có thể đã được tạo
    if (!isApiError(error) || resultUnknown(error)) return unfinished(progress, 'unknown', error)
    // Hết credit (402), kiện sai Hướng đặt, chuyến chưa Đã lập kế hoạch… (`isDefinitiveRejection`): nơi nhận lần chạy không tạo job và không giữ khoá — khoá không còn việc để nối tiếp. 402 nhận theo mã HTTP: phong bì thật của 402 không có `code`
    if (isDefinitiveRejection(error)) clearOptimizationAction(scope, next.key)
    return failedOutcome(error)
  }
  remember(scope, { ...next, jobId: job.job_id, dispatchStatus: job.dispatch_status })
  return follow(card, job.job_id, null, false, run, deps)
}

/**
 * Đọc job `POLL_MS` một lần tới trạng thái cuối. `first`: trạng thái đã đọc được (nối theo hành động cũ) — `null` là job vừa tạo, chưa đọc lần nào. Hỏi `alive` trước **mỗi** lần đọc và ngay sau nó.
 */
async function follow(card: ActionCard, jobId: string, first: string | null, attached: boolean, { alive, progress }: NonNullable<CardContext['run']>, deps: RunDeps): Promise<CardOutcome> {
  const deadline = deps.now() + POLL_LIMIT_MS
  progress({ phase: 'waiting', status: first ?? 'PENDING', attached })
  for (;;) {
    await deps.wait(POLL_MS)
    if (!alive()) return CUT
    let job: JobState
    try {
      job = await readStatus(jobId, deps)
    } catch (error) {
      if (!alive()) return CUT
      if (!retryable(error) || deps.now() >= deadline) return unfinished(progress, 'long')
      continue
    }
    if (!alive()) return CUT
    progress({ phase: 'waiting', status: job.status, attached })
    if (isOptimizationTerminal(job.status)) return ended(card, jobId, job, progress, deps)
    if (deps.now() >= deadline) return unfinished(progress, 'long')
  }
}
