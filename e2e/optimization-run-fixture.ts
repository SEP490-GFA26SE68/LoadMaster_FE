import type { Page } from '@playwright/test'

/**
 * Máy chủ giả của hộp chạy tối ưu (chế độ máy chủ, không backend, không Keycloak): `src/test/browser/optimization-run-harness.tsx` dựng
 * đúng màn Thiết lập tối ưu thật, mọi lời gọi `/api` trả ở đây. Hình dạng thân trả lời theo `docs/progress.md` của dịch vụ tối ưu.
 */
export const RUN_PATH = '/chuyen/7/toi-uu'
export const TOTAL = 150
const VEHICLE = { innerLength: 720, innerWidth: 235, innerHeight: 240, maxPayloadKg: '8000', obstacles: [] }

type JobBody = Record<string, unknown>
export type JobAnswer = JobBody | 'offline' | { httpStatus: number }
export type RunServer = { job: () => JobAnswer; reads: number; creates: number; layout: JobBody | null; layoutReads: number }

const trace: readonly (readonly [number, number, number, number])[] = [
  [0.6, 118, 61.2, 712], [1.4, 131, 66.9, 716], [2.1, 139, 70.4, 718], [3.3, 146, 73.1, 719],
  [5.2, 148, 74, 719], [7.4, 150, 74.8, 716], [10.1, 150, 74.8, 694], [13.6, 150, 74.8, 671], [18.2, 150, 74.8, 652],
]

/** Một lần chạy Pro 150 kiện như máy chủ báo sau `ms` kể từ lúc tạo: chờ 1 s, dựng 6 cách, tìm tới giây 24, chọn, lưu, xong. */
export function simulatedJob(ms: number): JobBody {
  const base = { jobId: 'JOB-1', runAlgorithm: 'EP_DBLF_GA', timeLimitSec: 90, createdAt: '2026-12-23T08:00:00Z' }
  if (ms < 1000) return { ...base, status: 'PENDING' }
  const run = (ms - 1000) / 1000
  if (run >= 26.5) return { ...base, status: 'COMPLETED', computationMs: 26_500 }
  const stage = run < 4 ? 'BUILDING' : run < 24 ? 'IMPROVING' : run < 25.5 ? 'SELECTING' : 'SAVING'
  const seen = trace.filter(([at]) => at <= run)
  const last = seen[seen.length - 1]
  const search = run >= 4
    ? { evaluations: Math.floor((Math.min(run, 24) - 4) * 1600), elapsedSec: Math.min(20, Math.round((run - 4) * 10) / 10), budgetSec: 20, ...(last ? { placed: last[1], volumePercent: last[2], usedLengthCm: last[3] } : {}) }
    : undefined
  return {
    ...base,
    status: 'RUNNING',
    elapsedMs: Math.round(run * 1000),
    progress: {
      stage,
      algorithm: stage === 'BUILDING' ? 'EP_DBLF' : stage === 'IMPROVING' ? 'GA' : null,
      layoutsTried: run < 4 ? Math.min(6, Math.floor(run / 0.7)) : 6 + Math.floor((Math.min(run, 24) - 4) * 1600),
      layoutsPlanned: 6,
      totalPackages: TOTAL,
      bestPlacedCount: last?.[1] ?? null,
      bestVolumePercent: last?.[2] ?? null,
      ...(last ? { bestUsedLengthCm: last[3] } : {}),
      ...(search ? { search } : {}),
      ...(seen.length > 0 ? { trace: seen } : {}),
      updatedAt: '2026-12-23T08:00:00Z',
    },
  }
}

/** Kiện 60 × 47 × 40 cm xếp kín: 12 cột dài × 5 hàng × 6 tầng; `order` đổi chỗ các điểm giao giữa ba phương án. */
function placementsOf(count: number, order: (index: number) => number) {
  return Array.from({ length: count }, (_, index) => {
    const column = Math.floor(index / 15)
    return {
      id: index + 1, packageId: 500 + index, packageCode: `PK-${500 + index}`, weightKg: '20',
      posX: String(column * 60), posY: String((index % 5) * 47), posZ: String(Math.floor((index % 15) / 5) * 40),
      packedLength: '60', packedWidth: '47', packedHeight: '40', rotationType: 0, stepSequence: index + 1, stopId: 1, stopSequence: order(index),
    }
  })
}

export function plansOf(count = 3, placed = TOTAL): JobBody[] {
  const types = ['GON_NHAT', 'GOM_DIEM_GIAO', 'VUNG_NHAT'] as const
  const orders = [(index: number) => 1 + (index % 4), (index: number) => 4 - Math.floor(index / 40), (index: number) => 1 + (Math.floor(index / 5) % 4)]
  return types.slice(0, count).map((planType, index) => ({
    id: 21 + index, tripId: 7, vehicleId: 3, jobUuid: 'JOB-1', objective: planType, planType, candidateLabel: 'ABC'[index],
    algorithmName: 'GA', computationMs: 26_500, volumeUtilization: '0.748', weightUtilization: '0.41', approved: false,
    placements: placementsOf(placed, orders[index]!),
    unplaced: Array.from({ length: TOTAL - placed }, (_, item) => ({ packageId: 900 + item, packageCode: `PK-${900 + item}`, reason: 'NO_SPACE' })),
  }))
}

export async function openRunScreen(page: Page, job: () => JobAnswer, options: { plans?: JobBody[]; query?: string } = {}): Promise<RunServer> {
  const server: RunServer = { job, reads: 0, creates: 0, layout: null, layoutReads: 0 }
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '/* offline fixture */' }))
  await page.route('**/src/lib/backend-config.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: "export const BACKEND_FEATURES=['trips']; export const backendConfig={authSource:'keycloak',apiUrl:location.origin,features:new Set(['trips']),keycloak:{url:'',realm:'',clientId:''}}; export const usesBackend=name=>backendConfig.features.has(name); export const resolveBackendConfig=()=>backendConfig;",
  }))
  await page.route(/\/chuyen\/7\/toi-uu(?:\?|$)/, async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch({ url: new URL('/', route.request().url()).href })
    return route.fulfill({ response, body: (await response.text()).replace('/src/main.tsx', '/src/test/browser/optimization-run-harness.tsx') })
  })
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const reply = (data: unknown) => route.fulfill({ json: { success: true, data } })
    if (path === '/api/users/me') return reply({ id: 1, companyId: 10, fullName: 'Lê Minh Trí', email: 'offline@example.test', phoneNumber: null, userRoleType: 'DISPATCHER', status: 'ACTIVE' })
    if (path === '/api/trips/7/detail') return reply({
      trip: { id: 7, tripCode: 'TRIP-0007', tripName: 'Long Bình – Thủ Đức', status: 'PLANNED', vehicleId: 3, vehicleName: 'Isuzu NQR75', licensePlate: '51D-123.45', packageCount: TOTAL, stopCount: 4, departureTime: '2026-12-24T06:00:00' },
      stops: [1, 2, 3, 4].map((stopSequence) => ({ id: stopSequence, stopSequence, stopName: `Điểm ${stopSequence}` })),
    })
    if (path === '/api/trips/7/optimize-loading') { server.creates += 1; return reply({ job_id: 'JOB-1' }) }
    if (path === '/api/trips/optimization-jobs/JOB-1') {
      server.reads += 1
      const answer = server.job()
      if (answer === 'offline') return route.abort('internetdisconnected')
      if ('httpStatus' in answer) return route.fulfill({ status: Number(answer.httpStatus), json: { success: false } })
      return reply(answer)
    }
    if (path === '/api/trips/optimization-jobs/JOB-1/best-layout' && server.layout !== null) { server.layoutReads += 1; return reply(server.layout) }
    if (path === '/api/trips/optimization-jobs/JOB-1/plans') return reply(options.plans ?? plansOf())
    if (path === '/api/trips/7/load-plans') return reply({ tripId: 7, approvedPlanId: null, plans: [] })
    if (path === '/api/vehicles/3/config') return reply({ vehicleId: 3, vehicleName: 'Isuzu NQR75', licensePlate: '51D-123.45', ...VEHICLE })
    return route.fulfill({ status: 404, json: { success: false } })
  })
  await page.goto(`${RUN_PATH}${options.query ?? ''}`)
  return server
}
