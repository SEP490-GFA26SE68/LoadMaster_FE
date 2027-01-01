import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { optimizationActionStorageKey, restoreOptimizationAction, saveOptimizationAction, type OptimizationActionScope } from '@/features/optimization/initial-optimization-action'
import type { CreatedBackendOptimizationJob } from '@/features/optimization/backend-optimization-api'
import { actionCardOf } from '../assistant-proposal'
import type { ActionProposalDto } from '../assistant-dto'
import type { RunProgress } from './card-types'
import { JobEndedError, runOptimization, type RunDeps } from './run-optimization'
import { POLL_LIMIT_MS, POLL_MS } from './run-timing'

vi.mock('@/lib/backend-config', () => ({ backendConfig: { apiUrl: 'http://be.test' } }))

/**
 * Việc của thẻ chạy tối ưu 3D (`runOptimization`): một lần bấm là **một khoá một lần**, lưu vào `sessionStorage` (cùng phạm vi người / công ty / chuyến như màn Thiết lập tối ưu) **trước** lời gọi tạo lần chạy,
 * rồi đọc job 2 giây một lần tới trạng thái cuối (tối đa 5 phút). Thẻ không bao giờ tạo lần chạy thứ hai bằng khoá khác: có hành động chưa xong của chuyến thì nối theo, hay nhường màn Thiết lập tối ưu.
 * Đồng hồ và hẹn giờ là của test (`RunDeps`), nên mọi ca chạy tức thì.
 */
const SCOPE: OptimizationActionScope = { userId: 'US-0002', companyId: 'CO-7', tripId: '14' }
const JOB = '41858661-1c23-372e-9329-e09660e2648b'
const OTHER_JOB = '9a1f0c62-7d2e-4a43-8d44-0d2f6f0f9b10'

const card = (patch: Record<string, unknown> = {}) =>
  actionCardOf({ id: 'k_1', type: 'RUN_OPTIMIZATION', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: false, creditCost: 2, creditBalance: 8, nextSteps: [], ...patch } as unknown as ActionProposalDto)!

/** `sessionStorage` thật của trình duyệt, bằng một bản đồ: test này chạy ở môi trường node. */
function stubSessionStorage(failOnSet?: () => boolean) {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failOnSet?.() === true) throw new DOMException('quota', 'QuotaExceededError')
      store.set(key, value)
    },
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  })
  return store
}

type Setup = {
  /** Trạng thái của các lần đọc job kế tiếp; hết thì lặp lại cái cuối. Một `Error` là lần đọc ném. */
  jobs?: readonly (string | Error)[]
  /** Mã lý do máy chủ gửi kèm mỗi lần đọc job. */
  failureCode?: string
  create?: (tripId: string, key: string) => Promise<CreatedBackendOptimizationJob>
  plans?: readonly unknown[] | Error
  alive?: () => boolean
  /** Màn Thiết lập tối ưu của chính chuyến này đang mở không (hỏi sau mỗi lần chờ); mặc định: không. */
  setupOpen?: () => boolean
  /** Mỗi lần chờ tiến đồng hồ bao nhiêu mili giây (mặc định đúng nhịp đọc). */
  tick?: number
}

function setup({ jobs = ['COMPLETED'], failureCode, create, plans = [{ id: 1 }], alive = () => true, setupOpen, tick = POLL_MS }: Setup = {}) {
  let clock = 0
  const waits: number[] = []
  const reads: string[] = []
  const created: { tripId: string; key: string; storedAtCall: string | null }[] = []
  const progress: RunProgress[] = []
  let read = 0
  const deps: RunDeps = {
    create: create === undefined
      ? async (tripId, key) => {
          created.push({ tripId, key, storedAtCall: sessionStorage.getItem(optimizationActionStorageKey(SCOPE)) })
          return { job_id: JOB, dispatch_status: 'ACCEPTED' }
        }
      : (tripId, key) => {
          created.push({ tripId, key, storedAtCall: sessionStorage.getItem(optimizationActionStorageKey(SCOPE)) })
          return create(tripId, key)
        },
    fetchJob: async (jobId) => {
      reads.push(jobId)
      const next = jobs[Math.min(read, jobs.length - 1)]!
      read += 1
      if (next instanceof Error) throw next
      return { jobId, status: next, ...(failureCode === undefined ? {} : { failureCode }) }
    },
    fetchPlans: async () => {
      if (plans instanceof Error) throw plans
      return plans
    },
    wait: async (ms) => {
      waits.push(ms)
      clock += tick
    },
    now: () => clock,
  }
  const run = (patch: Record<string, unknown> = {}) =>
    runOptimization(card(patch), { client: new QueryClient(), run: { scope: SCOPE, alive, progress: (next) => progress.push(next), ...(setupOpen === undefined ? {} : { setupOpen }) } }, deps)
  return { run, created, reads, waits, progress, deps }
}

const stored = () => restoreOptimizationAction(SCOPE)

beforeEach(() => {
  stubSessionStorage()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the key', () => {
  test('is saved before the call that creates the run, and the call carries the same key', async () => {
    const { run, created } = setup()

    await run()

    expect(created).toHaveLength(1)
    const saved = JSON.parse(created[0]!.storedAtCall ?? 'null') as { key: string; request: { tripId: string }; jobId?: string }
    expect(saved).toStrictEqual({ key: created[0]!.key, request: { tripId: '14' } })
    expect(created[0]!.key).toMatch(/^[0-9a-f-]{36}$/)
    expect(created[0]!.tripId).toBe('14')
  })

  test('is saved under the scope of the setup screen: user, company and trip', async () => {
    const { run } = setup()

    await run()

    expect(optimizationActionStorageKey(SCOPE)).toContain('"US-0002"')
    expect(stored()?.request).toStrictEqual({ tripId: '14' })
    expect(restoreOptimizationAction({ ...SCOPE, userId: 'US-0003' })).toBeNull()
    expect(restoreOptimizationAction({ ...SCOPE, tripId: '15' })).toBeNull()
  })

  test('keeps the job id and the dispatch status once the run is accepted, as the setup screen does', async () => {
    const { run, created } = setup({ jobs: ['RUNNING', 'COMPLETED'] })

    await run()

    expect(stored()).toStrictEqual({ key: created[0]!.key, request: { tripId: '14' }, jobId: JOB, dispatchStatus: 'ACCEPTED' })
  })

  test('a browser that refuses to store it means no call at all — never a run whose key nobody remembers', async () => {
    stubSessionStorage(() => true)
    const { run, created, progress } = setup()

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(progress).toStrictEqual([{ phase: 'storage' }])
    expect(outcome.unreported).toBe(true)
  })

  test('a browser that cannot make a key means no call at all, like one that cannot store it', async () => {
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => { throw new TypeError('randomUUID is not a function') })
    const { run, created, progress } = setup()

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(progress).toStrictEqual([{ phase: 'storage' }])
    expect(outcome.unreported).toBe(true)
    expect(stored()).toBeNull()
  })

  test('a stored action that cannot be read is not a licence to create another run', async () => {
    sessionStorage.setItem(optimizationActionStorageKey(SCOPE), '{not json')
    const { run, created, progress } = setup()

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(progress).toStrictEqual([{ phase: 'storage' }])
    expect(outcome.unreported).toBe(true)
  })
})

describe('polling', () => {
  test('reads the job every 2 seconds until it ends, and reports DONE with the screen the setup screen opens', async () => {
    const { run, reads, waits, progress } = setup({ jobs: ['PENDING', 'RUNNING', 'COMPLETED'] })

    const outcome = await run()

    expect(waits).toStrictEqual([2000, 2000, 2000])
    expect(reads).toStrictEqual([JOB, JOB, JOB])
    expect(progress.map((step) => (step.phase === 'waiting' ? step.status : step.phase))).toStrictEqual(['PENDING', 'PENDING', 'RUNNING', 'COMPLETED'])
    expect(outcome).toMatchObject({ status: 'DONE', okCount: 1, failures: [], openTo: `/chuyen/TRIP-2026-1101/so-sanh?lan-chay=${JOB}` })
    expect(outcome.unreported).toBeUndefined()
  })

  test('the poll interval and the limit are 2 seconds and 5 minutes', () => {
    expect(POLL_MS).toBe(2000)
    expect(POLL_LIMIT_MS).toBe(300_000)
  })

  test.each(['COMPLETED', 'PARTIAL', 'completed'])('the job status %s means there are plans: DONE', async (status) => {
    const { run } = setup({ jobs: [status] })

    expect(await run()).toMatchObject({ status: 'DONE', okCount: 1 })
  })

  test('the legacy SUCCESS is DONE only when its saved plans exist — a status alone is never a plan', async () => {
    expect(await setup({ jobs: ['SUCCESS'], plans: [{ id: 1 }] }).run()).toMatchObject({ status: 'DONE', okCount: 1 })

    const empty = await setup({ jobs: ['SUCCESS'], plans: [] }).run()
    expect(empty).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'NO_SOLUTION' }] })
    expect(empty.unreported).toBeUndefined()

    const unreadable = await setup({ jobs: ['SUCCESS'], plans: new ApiError('NETWORK_ERROR') }).run()
    expect(unreadable.unreported).toBe(true)
  })

  test.each(['NO_SOLUTION', 'FAILED', 'TIMEOUT', 'CANCELLED'])('the job status %s is FAILED with that status as the code', async (status) => {
    const outcome = await setup({ jobs: ['RUNNING', status] }).run()

    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: status }] })
    expect(outcome.unreported).toBeUndefined()
    expect(outcome.error).toBeInstanceOf(JobEndedError)
    expect((outcome.error as JobEndedError).status).toBe(status)
  })

  test('a job stopped because the stop order changed keeps that reason for the card, and still reports the job status', async () => {
    const outcome = await setup({ jobs: ['RUNNING', 'FAILED'], failureCode: 'STOP_ORDER_CHANGED' }).run()

    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'FAILED' }] })
    expect((outcome.error as JobEndedError).failureCode).toBe('STOP_ORDER_CHANGED')
  })

  test('a read that fails now and then is retried until the job ends', async () => {
    const { run, reads } = setup({ jobs: [new ApiError('NETWORK_ERROR'), new ApiError('SERVER_ERROR', { status: 503 }), new Error('OPTIMIZATION_RESPONSE_UNKNOWN'), 'COMPLETED'] })

    expect(await run()).toMatchObject({ status: 'DONE' })
    expect(reads).toHaveLength(4)
  })

  test('after 5 minutes of a job still running it says "still running" and reports nothing', async () => {
    const { run, reads, progress } = setup({ jobs: ['RUNNING'] })

    const outcome = await run()

    expect(outcome.unreported).toBe(true)
    expect(progress.at(-1)).toStrictEqual({ phase: 'long' })
    expect(reads).toHaveLength(POLL_LIMIT_MS / POLL_MS)
    expect(stored()?.jobId).toBe(JOB)
  })

  test('reads that never succeed end the same way at the limit: nothing is claimed', async () => {
    const { run, progress } = setup({ jobs: [new ApiError('NETWORK_ERROR')] })

    const outcome = await run()

    expect(outcome.unreported).toBe(true)
    expect(progress.at(-1)).toStrictEqual({ phase: 'long' })
  })

  test('a read the server refuses for good (404) stops the polling at once, without a verdict', async () => {
    const { run, reads, progress } = setup({ jobs: [new ApiError('NOT_FOUND', { status: 404 })] })

    const outcome = await run()

    expect(reads).toHaveLength(1)
    expect(progress.at(-1)).toStrictEqual({ phase: 'long' })
    expect(outcome.unreported).toBe(true)
  })

  test('stops reading the moment the run is no longer the signed-in person’s', async () => {
    // Người bấm đi (đăng xuất, đổi người, "Bắt đầu lại") sau lần đọc thứ hai
    const { run, reads } = setup({ jobs: ['RUNNING'], alive: () => reads.length < 2 })

    const outcome = await run()

    expect(reads).toHaveLength(2)
    expect(outcome.unreported).toBe(true)
  })
})

describe('the call that creates the run', () => {
  // Máy chủ kiểm trạng thái chuyến trước khi tạo lần chạy và trước khi trừ credit: không có gì để nối tiếp
  test('a trip that is still a draft is refused for good: the server’s code is reported and the key is dropped', async () => {
    const { run, created } = setup({ create: () => Promise.reject(new ApiError('PLAN_TRIP_NOT_PLANNED', { status: 409 })) })

    expect(await run()).toMatchObject({ status: 'FAILED', failures: [{ itemIndex: 0, code: 'PLAN_TRIP_NOT_PLANNED' }] })
    expect(created).toHaveLength(1)
    expect(stored()).toBeNull()
  })

  test('is made once, and an answer from the server that refuses it is FAILED with the server’s code, reported', async () => {
    const { run, created, reads } = setup({ create: () => Promise.reject(new ApiError('INSUFFICIENT_CREDITS', { status: 402 })) })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'INSUFFICIENT_CREDITS' }] })
    expect(outcome.unreported).toBeUndefined()
    // Hết credit thì máy chủ không giữ gì: khoá không việc để nối tiếp bị bỏ, để thẻ sau không gặp "chưa rõ kết quả"
    expect(stored()).toBeNull()
  })

  // Máy chủ thật trả 402 **không có `code`** (`GlobalExceptionHandler` dựng phong bì không mã), nên api-client đổi mã theo mã HTTP: `PAYMENT_REQUIRED`. Cái quyết định là mã HTTP, không phải mã chữ
  test('the real 402, which carries no code of its own and which api-client calls PAYMENT_REQUIRED, is FAILED with that code, reported, and the stored action is gone', async () => {
    const { run, created, reads } = setup({ create: () => Promise.reject(new ApiError('PAYMENT_REQUIRED', { status: 402 })) })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'PAYMENT_REQUIRED' }] })
    expect(outcome.unreported).toBeUndefined()
    // Hết credit thì máy chủ không giữ gì (việc nhận lần chạy hoàn tác): khoá không việc để nối tiếp bị bỏ, để thẻ sau không gặp "chưa rõ kết quả"
    expect(stored()).toBeNull()
  })

  // Kiện sai Hướng đặt: máy chủ kiểm trước khi giữ job hay trừ credit, nên cũng không giữ khoá nào
  test('400 PACKAGE_ORIENTATION_INVALID is FAILED with that code, reported, and the stored action is gone', async () => {
    const { run, created, reads } = setup({
      create: () => Promise.reject(new ApiError('PACKAGE_ORIENTATION_INVALID', {
        status: 400, params: { tripId: 14, packageIds: [3], packageCodes: ['PK-3'], invalidCount: 1 },
      })),
    })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'PACKAGE_ORIENTATION_INVALID' }] })
    expect(stored()).toBeNull()
  })

  // Hàng bắt buộc xếp vượt sức chở của xe: cũng không job, không credit
  test('400 MUST_LOAD_EXCEEDS_VEHICLE is FAILED with that code, reported, and the stored action is gone', async () => {
    const { run, created, reads } = setup({
      create: () => Promise.reject(new ApiError('MUST_LOAD_EXCEEDS_VEHICLE', {
        status: 400, params: { tripId: 14, mustLoadVolumeM3: 32.2, vehicleVolumeM3: 25.7, issues: [{ code: 'MUST_LOAD_VOLUME_EXCEEDS', severity: 'BLOCKING' }] },
      })),
    })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'MUST_LOAD_EXCEEDS_VEHICLE' }] })
    expect(stored()).toBeNull()
  })

  test('the real 402 leaves another key’s action alone too', async () => {
    const other = '5b2d9d2a-9c0e-4d6e-8d7a-0d9a0a8f6a11'
    const { run } = setup({
      create: () => {
        saveOptimizationAction(SCOPE, { key: other, request: { tripId: '14' }, jobId: OTHER_JOB })
        return Promise.reject(new ApiError('PAYMENT_REQUIRED', { status: 402 }))
      },
    })

    await run()

    expect(stored()).toStrictEqual({ key: other, request: { tripId: '14' }, jobId: OTHER_JOB })
  })

  test('the action removed after "not enough credit" is only the one that still holds this card’s key and has no job', async () => {
    const other = '5b2d9d2a-9c0e-4d6e-8d7a-0d9a0a8f6a11'
    const { run } = setup({
      create: () => {
        // Giữa lúc chờ, màn Thiết lập tối ưu (hay thẻ khác) đã thay hành động của chuyến bằng khoá của nó
        saveOptimizationAction(SCOPE, { key: other, request: { tripId: '14' }, jobId: OTHER_JOB })
        return Promise.reject(new ApiError('INSUFFICIENT_CREDITS', { status: 402 }))
      },
    })

    await run()

    expect(stored()).toStrictEqual({ key: other, request: { tripId: '14' }, jobId: OTHER_JOB })
  })

  test.each([
    ['TRIP_NOT_FOUND', 404],
    ['SUBSCRIPTION_EXPIRED', 403],
    ['PINNED_SET_INVALID', 400],
  ])('any other refusal (%s) leaves the action where it is', async (code, status) => {
    const { run, created } = setup({ create: () => Promise.reject(new ApiError(code, { status })) })

    const outcome = await run()

    expect(outcome).toMatchObject({ status: 'FAILED', failures: [{ itemIndex: 0, code }] })
    expect(stored()).toStrictEqual({ key: created[0]!.key, request: { tripId: '14' } })
  })

  test.each([
    ['the network drops', new ApiError('NETWORK_ERROR')],
    ['the server does not answer in time', new ApiError('TIMEOUT')],
    ['a gateway dies halfway', new ApiError('SERVER_ERROR', { status: 504 })],
    ['the answer carries no job id', new Error('OPTIMIZATION_RESPONSE_UNKNOWN')],
  ])('when %s the result is unknown: no retry, no new key, nothing reported, and the card says it is unknown', async (_name, error) => {
    const { run, created, reads, progress } = setup({ create: () => Promise.reject(error) })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(reads).toHaveLength(0)
    expect(outcome.unreported).toBe(true)
    expect(outcome.error).toBe(error)
    expect(progress).toStrictEqual([{ phase: 'unknown' }])
    expect(stored()).toStrictEqual({ key: created[0]!.key, request: { tripId: '14' } })
  })

  test('a job the server reserved while refusing the packing profile is kept as the setup screen keeps it, and reported FAILED', async () => {
    const { run, reads } = setup({ create: () => Promise.reject(new ApiError('PACKING_PROFILE_ORIENTATION_INVALID', { status: 400, params: { job_id: JOB, trip_id: 14 } })) })

    const outcome = await run()

    expect(stored()?.jobId).toBe(JOB)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', failures: [{ itemIndex: 0, code: 'PACKING_PROFILE_ORIENTATION_INVALID' }] })
  })

  test('a reserved job of another trip is not trusted', async () => {
    const { run } = setup({ create: () => Promise.reject(new ApiError('PACKING_PROFILE_ORIENTATION_INVALID', { status: 400, params: { job_id: JOB, trip_id: 99 } })) })

    await run()

    expect(stored()?.jobId).toBeUndefined()
  })
})

describe('an action of this trip that is already there', () => {
  const key = '5b2d9d2a-9c0e-4d6e-8d7a-0d9a0a8f6a11'

  test('without a job id the card creates nothing and polls nothing: the setup screen knows how to resume with that key', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' } })
    const { run, created, reads, progress } = setup()

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(reads).toHaveLength(0)
    expect(progress).toStrictEqual([{ phase: 'pending' }])
    expect(outcome.unreported).toBe(true)
    expect(stored()).toStrictEqual({ key, request: { tripId: '14' } })
  })

  test('with a job that has not ended the card creates nothing and follows that job', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' }, jobId: OTHER_JOB, dispatchStatus: 'ACCEPTED' })
    const { run, created, reads, progress } = setup({ jobs: ['RUNNING', 'RUNNING', 'COMPLETED'] })

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(new Set(reads)).toStrictEqual(new Set([OTHER_JOB]))
    expect(progress[0]).toStrictEqual({ phase: 'waiting', status: 'RUNNING', attached: true })
    expect(outcome).toMatchObject({ status: 'DONE', okCount: 1, openTo: `/chuyen/TRIP-2026-1101/so-sanh?lan-chay=${OTHER_JOB}` })
    expect(stored()?.key).toBe(key)
  })

  test('whose job cannot be read is not a reason to create another run: the card sends the user to the setup screen', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' }, jobId: OTHER_JOB })
    const { run, created, progress } = setup({ jobs: [new ApiError('NETWORK_ERROR')] })

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(progress).toStrictEqual([{ phase: 'pending' }])
    expect(outcome.unreported).toBe(true)
  })

  test('with a job that has ended a new run is allowed, with a new key, like "Chạy tối ưu" on the setup screen', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' }, jobId: OTHER_JOB })
    const { run, created } = setup({ jobs: ['COMPLETED'] })

    await run()

    expect(created).toHaveLength(1)
    expect(created[0]!.key).not.toBe(key)
    expect(stored()?.jobId).toBe(JOB)
  })

  /**
   * Chuyến đã có hành động đã xong: thẻ đọc trạng thái job của nó (một lần chờ) rồi mới lưu khoá mới. Trong lúc chờ người dùng có thể đã sang màn Thiết lập tối ưu của chính chuyến này — màn đó
   * không thấy lần chạy của thẻ. Hỏi lại ngay sau lần chờ, trước khi lưu và gọi: như một lần bấm bị chặn — không tạo gì, không lưu gì, không báo gì.
   */
  test('with a job that has ended, a setup screen that opened during the read ends the press: nothing saved, nothing created, nothing reported', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' }, jobId: OTHER_JOB })
    const { run, created, reads, progress } = setup({ jobs: ['COMPLETED'], setupOpen: () => reads.length > 0 })

    const outcome = await run()

    expect(reads).toStrictEqual([OTHER_JOB])
    expect(created).toHaveLength(0)
    expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [], unreported: true, notStarted: true })
    expect(progress).toStrictEqual([])
    expect(stored()).toStrictEqual({ key, request: { tripId: '14' }, jobId: OTHER_JOB })
  })

  test('with a job that has ended and the setup screen still closed after the read, the new run goes on as before', async () => {
    saveOptimizationAction(SCOPE, { key, request: { tripId: '14' }, jobId: OTHER_JOB })
    const { run, created } = setup({ jobs: ['COMPLETED'], setupOpen: () => false })

    const outcome = await run()

    expect(created).toHaveLength(1)
    expect(outcome.notStarted).toBeUndefined()
  })

  test('a setup screen that is open before anything is stored is the same: not started, nothing stored', async () => {
    const { run, created, reads } = setup({ setupOpen: () => true })

    const outcome = await run()

    expect(created).toHaveLength(0)
    expect(reads).toHaveLength(0)
    expect(outcome).toMatchObject({ unreported: true, notStarted: true })
    expect(stored()).toBeNull()
  })

  test('of another trip, or of another person, does not stand in the way', async () => {
    saveOptimizationAction({ ...SCOPE, tripId: '15' }, { key, request: { tripId: '15' } })
    saveOptimizationAction({ ...SCOPE, userId: 'US-0003' }, { key, request: { tripId: '14' } })
    const { run, created } = setup()

    await run()

    expect(created).toHaveLength(1)
  })
})

describe('a card that was given nothing to run with', () => {
  test('never calls anything', async () => {
    const { deps, created } = setup()

    const withoutRun = await runOptimization(card(), { client: new QueryClient() }, deps)
    const withoutScope = await runOptimization(card(), { client: new QueryClient(), run: { scope: null, alive: () => true, progress: () => {} } }, deps)

    expect(created).toHaveLength(0)
    expect(withoutRun.status).toBe('FAILED')
    expect(withoutScope.status).toBe('FAILED')
  })
})
