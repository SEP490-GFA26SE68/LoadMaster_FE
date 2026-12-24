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

export type RunNames = { jobId: string; runAlgorithm: string; searchAlgorithm: string; vehicleName: string; licensePlate: string }
const SHORT_NAMES: RunNames = { jobId: 'JOB-1', runAlgorithm: 'EP_DBLF_GA', searchAlgorithm: 'GA', vehicleName: 'Isuzu NQR75', licensePlate: '51D-123.45' }
/** Tên dài đúng như máy chủ thật trả cho gói Ultimate: chữ ngắn che mất chỗ hộp phải xuống hàng nên bố cục phải đo cả với chúng. */
export const LONG_NAMES: RunNames = {
  jobId: '59bc8e69-d6e5-338c-8746-c28390bdf317', runAlgorithm: 'EP_DBLF_GA_AI', searchAlgorithm: 'LUMO_ULTIMATE', vehicleName: 'Tải 8 tấn thùng kín', licensePlate: '60C-620.30',
}

const trace: readonly (readonly [number, number, number, number])[] = [
  [0.6, 118, 61.2, 712], [1.4, 131, 66.9, 716], [2.1, 139, 70.4, 718], [3.3, 146, 73.1, 719],
  [5.2, 148, 74, 719], [7.4, 150, 74.8, 716], [10.1, 150, 74.8, 694], [13.6, 150, 74.8, 671], [18.2, 150, 74.8, 652],
]

/** Một lần chạy 150 kiện như máy chủ báo sau `ms` kể từ lúc tạo: chờ 1 s, dựng 6 cách, tìm tới giây 24, chọn, lưu, xong. */
export function simulatedJob(ms: number, names: RunNames = SHORT_NAMES): JobBody {
  const base = { jobId: names.jobId, runAlgorithm: names.runAlgorithm, timeLimitSec: 90, createdAt: '2026-12-23T08:00:00Z' }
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
      algorithm: stage === 'BUILDING' ? 'EP_DBLF' : stage === 'IMPROVING' ? names.searchAlgorithm : null,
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

/** Hàng của bốn điểm giao (cm), mỗi điểm một cỡ thùng: 150 kiện, 30,4 m³ — đúng 74,8 % lòng thùng như `trace` ở trên. */
const CARGO = {
  4: { length: 60, width: 47, height: 40, rows: 5, tiers: 5, count: 50 },
  3: { length: 80, width: 58, height: 55, rows: 4, tiers: 4, count: 48 },
  2: { length: 73, width: 58, height: 60, rows: 4, tiers: 4, count: 32 },
  1: { length: 73, width: 58, height: 51.5, rows: 4, tiers: 4, count: 20 },
} as const
type Stop = keyof typeof CARGO
const STOPS: readonly Stop[] = [4, 3, 2, 1]

/** Xếp từng điểm giao thành một khối, theo `order` từ vách trước ra cửa. Kiện thứ i luôn là cùng một kiện dù khối đổi chỗ. */
function pack(order: readonly Stop[], tiers: Partial<Record<Stop, number>> = {}) {
  const starts = new Map<Stop, number>()
  let from = 0
  const perColumn = (stop: Stop) => CARGO[stop].rows * (tiers[stop] ?? CARGO[stop].tiers)
  for (const stop of order) {
    starts.set(stop, from)
    from += Math.ceil(CARGO[stop].count / perColumn(stop)) * CARGO[stop].length
  }
  return STOPS.flatMap((stop) => {
    const { length, width, height, rows, count } = CARGO[stop]
    return Array.from({ length: count }, (_, index) => {
      const cell = index % perColumn(stop)
      return { x: starts.get(stop)! + Math.floor(index / perColumn(stop)) * length, y: (cell % rows) * width, z: Math.floor(cell / rows) * height, length, width, height, stop }
    })
  })
}

/** Ba cách xếp: gọn nhất (652 cm, điểm 3 sát vách), gom theo điểm giao (652 cm), vững nhất (712 cm, điểm 4 thấp hơn một tầng). */
const LAYOUTS = [pack([3, 4, 2, 1]), pack([4, 3, 2, 1]), pack([4, 3, 2, 1], { 4: 4 })] as const

export function plansOf(count = 3, placed = TOTAL): JobBody[] {
  const types = ['GON_NHAT', 'GOM_DIEM_GIAO', 'VUNG_NHAT'] as const
  return types.slice(0, count).map((planType, index) => {
    const boxes = LAYOUTS[index]!.slice(0, placed)
    const loading = boxes.map((_, item) => item).sort((a, b) => boxes[a]!.x - boxes[b]!.x || boxes[a]!.z - boxes[b]!.z || boxes[a]!.y - boxes[b]!.y)
    return {
      id: 21 + index, tripId: 7, vehicleId: 3, jobUuid: 'JOB-1', objective: planType, planType, candidateLabel: 'ABC'[index],
      algorithmName: 'GA', computationMs: 26_500, volumeUtilization: placed === TOTAL ? '0.748' : '0.710', weightUtilization: '0.41', approved: false,
      placements: loading.map((item, step) => {
        const box = boxes[item]!
        return {
          id: item + 1, packageId: 500 + item, packageCode: `PK-${500 + item}`, weightKg: '20', posX: String(box.x), posY: String(box.y), posZ: String(box.z),
          packedLength: String(box.length), packedWidth: String(box.width), packedHeight: String(box.height), rotationType: 0, stepSequence: step + 1, stopId: box.stop, stopSequence: box.stop,
        }
      }),
      unplaced: Array.from({ length: TOTAL - placed }, (_, item) => ({ packageId: 900 + item, packageCode: `PK-${900 + item}`, reason: 'NO_SPACE' })),
    }
  })
}

/** Gói cách xếp thật theo hợp đồng đề xuất: mỗi kiện bảy số nguyên 0,1 cm — x, y, z, dài, rộng, cao, điểm giao. */
export const bestLayout = (layoutSeq: number, layout: 0 | 1 | 2 = 0): JobBody => ({
  layoutSeq,
  boxes: LAYOUTS[layout].map((box) => [...[box.x, box.y, box.z, box.length, box.width, box.height].map((value) => Math.round(value * 10)), box.stop]),
})

export async function openRunScreen(page: Page, job: () => JobAnswer, options: { plans?: JobBody[]; query?: string; names?: RunNames } = {}): Promise<RunServer> {
  const { jobId, vehicleName, licensePlate } = options.names ?? SHORT_NAMES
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
      trip: { id: 7, tripCode: 'TRIP-0007', tripName: 'Long Bình – Thủ Đức', status: 'PLANNED', vehicleId: 3, vehicleName, licensePlate, packageCount: TOTAL, stopCount: 4, departureTime: '2026-12-24T06:00:00' },
      stops: [1, 2, 3, 4].map((stopSequence) => ({ id: stopSequence, stopSequence, stopName: `Điểm ${stopSequence}` })),
    })
    if (path === '/api/trips/7/optimize-loading') { server.creates += 1; return reply({ job_id: jobId }) }
    if (path === `/api/trips/optimization-jobs/${jobId}`) {
      server.reads += 1
      const answer = server.job()
      if (answer === 'offline') return route.abort('internetdisconnected')
      if ('httpStatus' in answer) return route.fulfill({ status: Number(answer.httpStatus), json: { success: false } })
      return reply(answer)
    }
    if (path === `/api/trips/optimization-jobs/${jobId}/best-layout` && server.layout !== null) { server.layoutReads += 1; return reply(server.layout) }
    if (path === `/api/trips/optimization-jobs/${jobId}/plans`) return reply(options.plans ?? plansOf())
    if (path === '/api/trips/7/load-plans') return reply({ tripId: 7, approvedPlanId: null, plans: [] })
    if (path === '/api/vehicles/3/config') return reply({ vehicleId: 3, vehicleName, licensePlate, ...VEHICLE })
    return route.fulfill({ status: 404, json: { success: false } })
  })
  await page.goto(`${RUN_PATH}${options.query ?? ''}`)
  return server
}
