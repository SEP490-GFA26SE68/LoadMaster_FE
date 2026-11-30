import { isApiError } from '@/lib/api-client'
import { isoFromBackend } from '@/lib/backend-time'
import type { ActionProposalDto, CardOutcomeDto } from './assistant-dto'
import {
  ACTION_CARD_TYPES,
  CARD_TYPES,
  CARD_WARNINGS,
  clipText,
  DETAIL_CODES,
  NEXT_STEPS_MAX,
  REQUIRED_TARGET,
  ROUTE_OBJECTIVES,
  type ActionCard,
  type ActionCardType,
  type CardDetail,
  type CardTarget,
  type CardType,
  type CardWarning,
  type DetailCode,
  type RunProgress,
} from './cards/card-types'

/**
 * Thẻ đề xuất của Lumo ("đưa N yêu cầu giao vào chuyến") theo kiểu của màn, và việc chạy thẻ (thuần). Máy chủ chỉ soạn thẻ, không ghi
 * gì; màn gọi API sẵn có của màn chuyến khi người dùng bấm Xác nhận (`useConfirmProposal`). Mã số trên đường truyền là số JSON, màn giữ chuỗi
 * như mọi mã của app. Các thẻ một việc (tối ưu tuyến, duyệt tuyến, duyệt phương án, duyệt tài xế — `ActionCard`) đọc ở `actionCardOf`, việc chạy của chúng ở `cards/`.
 */
export type ProposalItem = {
  readonly requirementId: string
  readonly customerName: string
  readonly destination: string
  /** `LocalDateTime` giờ máy chủ như máy chủ gửi (`deadlineIso` đọc ra mốc thật); `null` là không có hạn. */
  readonly deadline: string | null
  readonly packages: number
}

export type AssistantProposal = {
  /** Mã thẻ của máy chủ, để báo kết cục (`reportOutcome`); `null` khi máy chủ cũ không gửi — thẻ vẫn chạy, chỉ không báo gì. */
  readonly id: string | null
  readonly type: 'ASSIGN_REQUIREMENTS'
  readonly tripId: string
  readonly tripCode: string
  /** Tên chuyến; `''` khi máy chủ không gửi (máy chủ cũ), gửi sai kiểu hay toàn khoảng trắng — khi đó thẻ không nói tên. */
  readonly tripName: string
  /** Chuyến đang Đã lập kế hoạch: thêm yêu cầu sẽ bỏ tuyến đã tối ưu và đưa chuyến về Nháp. */
  readonly backToDraft: boolean
  readonly items: readonly ProposalItem[]
  /** Các bước máy chủ định dẫn tiếp sau thẻ này (chỉ loại thẻ app biết, tối đa `NEXT_STEPS_MAX`); máy chủ cũ không gửi thì rỗng. */
  readonly nextSteps: readonly CardType[]
}

export type ProposalResult = { readonly ok: true } | { readonly ok: false; readonly error: unknown }

/**
 * Việc chạy của một thẻ, nằm trong mục của phiên (`assistantSession`) chứ không ở state của thành phần: đóng khung chat giữa chừng rồi mở lại
 * vẫn thấy thẻ đang chạy và kết quả đã có. `open` chưa ai bấm · `running` đang gửi từng yêu cầu · `done` xong (kể cả có yêu cầu lỗi, hay bị
 * dừng giữa chừng) · `dismissed` người dùng bỏ qua. `results` theo mã yêu cầu; yêu cầu chưa gửi thì chưa có mục. Thẻ một việc ghi kết quả duy nhất của nó dưới khoá `ACTION_KEY`.
 */
export type ProposalRun = {
  readonly status: 'open' | 'running' | 'done' | 'dismissed'
  readonly results: Readonly<Record<string, ProposalResult>>
  /** Chỉ thẻ chạy tối ưu 3D: việc chạy đang ở đâu, hay vì sao nó kết thúc mà chưa biết kết quả (`RunProgress`). */
  readonly progress?: RunProgress
}

/** Thẻ mới: chưa ai bấm, chưa có kết quả nào. Bất biến, dùng chung được. */
export const NEW_RUN: ProposalRun = Object.freeze({ status: 'open', results: Object.freeze({}) })

const ASSIGN_REQUIREMENTS = 'ASSIGN_REQUIREMENTS'

/** Mã của máy chủ là `Long` dương: số nguyên an toàn lớn hơn 0. Chuỗi, số âm, số lẻ hay `NaN` là sai dạng. */
const isId = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Mã thẻ đi vào đường dẫn của lời báo kết cục: chữ không trống, không khoảng trắng hai đầu, không dài quá mức (máy chủ cũ không gửi mã → `null`). */
const CARD_ID_MAX = 100
const cardIdOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' && value.length <= CARD_ID_MAX ? value : null)

/**
 * `proposal` của máy chủ thành thẻ của màn. Loại lạ, danh sách rỗng, mã sai dạng (mã chuyến hay mã một yêu cầu nào đó), mã chuyến trống, hay một
 * yêu cầu xuất hiện hai lần thì **không có thẻ** (`null`): câu trả lời hiện như chữ thường. Một yêu cầu xuất hiện hai lần sẽ bị gửi hai lần và
 * kết quả bị đếm hai lần. Tên khách, điểm đến, hạn và số kiện thiếu thì thành rỗng / không hạn / 0, không thành chữ "null"; tên chuyến thiếu
 * hay sai kiểu cũng thành rỗng và không làm mất thẻ (máy chủ cũ không gửi tên).
 */
export function proposalOf(dto: ActionProposalDto | null | undefined): AssistantProposal | null {
  if (dto === null || dto === undefined || dto.type !== ASSIGN_REQUIREMENTS) return null
  const { tripId, tripCode, items } = dto
  if (!isId(tripId) || typeof tripCode !== 'string' || tripCode.trim() === '' || items === null || items === undefined || items.length === 0) return null
  const lines: ProposalItem[] = []
  for (const line of items) {
    if (typeof line !== 'object' || line === null || !isId(line.requirementId)) return null
    const requirementId = String(line.requirementId)
    if (lines.some((kept) => kept.requirementId === requirementId)) return null
    const packages: unknown = line.packages
    lines.push({
      requirementId,
      customerName: textOf(line.customerName),
      destination: textOf(line.destination),
      deadline: typeof line.deadline === 'string' ? line.deadline : null,
      packages: typeof packages === 'number' && Number.isSafeInteger(packages) && packages >= 0 ? packages : 0,
    })
  }
  return {
    id: cardIdOf(dto.id),
    type: ASSIGN_REQUIREMENTS,
    tripId: String(tripId),
    tripCode,
    tripName: textOf(dto.tripName).trim(),
    backToDraft: dto.backToDraft === true,
    items: lines,
    nextSteps: nextStepsOf(dto.nextSteps),
  }
}

const isCardType = (value: unknown): value is CardType => typeof value === 'string' && (CARD_TYPES as readonly string[]).includes(value)
const isActionCardType = (value: unknown): value is ActionCardType => typeof value === 'string' && (ACTION_CARD_TYPES as readonly string[]).includes(value)
const isDetailCode = (value: unknown): value is DetailCode => typeof value === 'string' && (DETAIL_CODES as readonly string[]).includes(value)
/** Số đếm không âm (credit): số nguyên an toàn. */
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

/** Các bước máy chủ định dẫn tiếp: chỉ tên loại thẻ app biết, bỏ tên lạ và tên lặp, tối đa `NEXT_STEPS_MAX`, giữ thứ tự. Không phải mảng thì rỗng. */
function nextStepsOf(value: unknown): readonly CardType[] {
  if (!Array.isArray(value)) return []
  const steps: CardType[] = []
  for (const step of value as unknown[]) {
    if (steps.length === NEXT_STEPS_MAX) break
    if (isCardType(step) && !steps.includes(step)) steps.push(step)
  }
  return steps
}

const WHOLE = /^\d{1,9}$/
const DECIMAL = /^\d{1,9}(\.\d{1,4})?$/
const isWhole = (value: string) => WHOLE.test(value)
const isDecimal = (value: string) => DECIMAL.test(value)
const isText = (value: string) => value !== ''

/**
 * Dạng hợp lệ của giá trị từng mã chi tiết, như máy chủ gửi: số nguyên, số thập phân (dấu chấm), chữ thường, phương án `A`…`Z`, mục tiêu tuyến đã biết, giờ xuất phát là `LocalDateTime`
 * đọc được. Sai dạng thì cả dòng bị bỏ — màn không bao giờ in giá trị lạ.
 */
const DETAIL_FORMS: Readonly<Record<DetailCode, (value: string) => boolean>> = {
  OPTION: (value) => /^[A-Z]$/.test(value),
  OBJECTIVE: (value) => (ROUTE_OBJECTIVES as readonly string[]).includes(value),
  DISTANCE_KM: isDecimal,
  DURATION_MIN: isWhole,
  LATE_STOPS: isWhole,
  STOPS: isWhole,
  PACKAGES: isWhole,
  VEHICLE: isText,
  VOLUME_PERCENT: isDecimal,
  PLACED: isWhole,
  UNPLACED: isWhole,
  REHANDLING: isWhole,
  DRIVER: isText,
  DEPARTURE: (value) => deadlineIso(value) !== null,
}

/** Các dòng chi tiết của thẻ một việc, theo thứ tự máy chủ gửi: mã lạ, giá trị sai dạng và mã lặp (giữ dòng đầu) bị bỏ. */
function detailsOf(value: unknown): readonly CardDetail[] {
  if (!Array.isArray(value)) return []
  const details: CardDetail[] = []
  for (const line of value as unknown[]) {
    if (typeof line !== 'object' || line === null) continue
    const { code, value: text } = line as Record<string, unknown>
    if (!isDetailCode(code) || typeof text !== 'string' || details.some((kept) => kept.code === code)) continue
    const trimmed = text.trim()
    // Chữ dài vô tận của máy chủ bị cắt (`clipText`, 200 ký tự) sau khi đã kiểm dạng
    if (DETAIL_FORMS[code](trimmed)) details.push({ code, value: clipText(trimmed) })
  }
  return details
}

/** Mã số của thứ thẻ tác động tới: khoá nào là mã đúng dạng (`isId`) thì giữ, thành chuỗi; không khoá nào thì `null`. */
function targetOf(value: unknown): CardTarget | null {
  if (typeof value !== 'object' || value === null) return null
  const { routePlanId, loadPlanId, claimId } = value as Record<string, unknown>
  const target: CardTarget = {
    ...(isId(routePlanId) ? { routePlanId: String(routePlanId) } : {}),
    ...(isId(loadPlanId) ? { loadPlanId: String(loadPlanId) } : {}),
    ...(isId(claimId) ? { claimId: String(claimId) } : {}),
  }
  return Object.keys(target).length === 0 ? null : target
}

const warningOf = (value: unknown): CardWarning | null => (typeof value === 'string' && (CARD_WARNINGS as readonly string[]).includes(value) ? (value as CardWarning) : null)

/**
 * `proposal` của máy chủ thành thẻ một việc của màn (`ActionCard`): `OPTIMIZE_ROUTE`, `APPROVE_ROUTE`, `RUN_OPTIMIZATION`, `APPROVE_PLAN`, `APPROVE_CLAIM`. Chặt như `proposalOf`: loại lạ, mã
 * chuyến sai dạng, mã chuyến trống, hay thiếu mã số mà loại đó cần (`REQUIRED_TARGET`: tuyến, phương án xếp hàng, phiếu xin chuyến — thiếu hay sai dạng) thì **không có thẻ** (`null`). Phần còn
 * lại lỏng: tên chuyến thiếu thành rỗng, dòng chi tiết lạ bị bỏ, cảnh báo lạ là không cảnh báo, số credit sai dạng là `null`, tên bước lạ bị bỏ. Loại nào có thẻ chạy được là việc của
 * `hasCard` (`cards/card-executors.ts`), không phải của hàm này.
 */
export function actionCardOf(dto: ActionProposalDto | null | undefined): ActionCard | null {
  if (dto === null || dto === undefined) return null
  const { type, tripId, tripCode } = dto
  if (!isActionCardType(type) || !isId(tripId) || typeof tripCode !== 'string' || tripCode.trim() === '') return null
  const target = targetOf(dto.target)
  const required = REQUIRED_TARGET[type]
  if (required !== undefined && target?.[required] === undefined) return null
  return {
    id: cardIdOf(dto.id),
    type,
    tripId: String(tripId),
    tripCode,
    tripName: textOf(dto.tripName).trim(),
    backToDraft: dto.backToDraft === true,
    details: detailsOf(dto.details),
    warning: warningOf(dto.warning),
    target,
    creditCost: isCount(dto.creditCost) ? dto.creditCost : null,
    creditBalance: isCount(dto.creditBalance) ? dto.creditBalance : null,
    nextSteps: nextStepsOf(dto.nextSteps),
  }
}

/** Màn chuyến của thẻ, theo mã chuyến (màn chuyến mở được bằng mã chuyến, `resolveBackendTripId`). */
export function proposalTripPath({ tripCode }: Pick<AssistantProposal, 'tripCode'>): string {
  return `/chuyen/${encodeURIComponent(tripCode)}`
}

/** Hai cách viết một mã chuyến như màn chuyến đọc nó (`resolveBackendTripId`): cắt khoảng trắng hai đầu rồi viết hoa, nên `trip-1` và `TRIP-1` là một chuyến. */
const sameTripCode = (a: string, b: string): boolean => a.trim().toUpperCase() === b.trim().toUpperCase()

/**
 * Đường dẫn đang đứng đã là màn của chuyến này chưa: `/chuyen/{mã số}` (màn Yêu cầu giao và liên kết trong app mở chuyến bằng mã số) hay
 * `/chuyen/{mã chuyến}` (liên kết của Lumo; mã chuyến **không phân biệt hoa thường** như màn chuyến đọc nó — `/chuyen/trip-2026-1101` cũng là chuyến
 * `TRIP-2026-1101`), bỏ dấu `/` cuối và query. Màn con (`/chuyen/14/toi-uu`, `/chuyen/14/phuong-an`) là màn khác. Đã ở đó thì
 * thẻ không có nút "Mở chuyến" và Lumo không tự đi đâu.
 */
export function proposalOnTripScreen({ tripId, tripCode }: Pick<AssistantProposal, 'tripId' | 'tripCode'>, pathname: string): boolean {
  const segment = /^\/chuyen\/([^/]+)\/?$/.exec(pathname)?.[1]
  if (segment === undefined) return false
  let decoded = segment
  try {
    decoded = decodeURIComponent(segment)
  } catch {
    // đoạn đường dẫn hỏng: so nguyên văn, sẽ không khớp mã nào
  }
  return decoded === tripId || sameTripCode(decoded, tripCode)
}

/**
 * Lỗi của một yêu cầu có làm việc chạy **dừng ở đó** không: mất mạng (`NETWORK_ERROR`) hay máy chủ không trả lời kịp (`TIMEOUT`) — mã của lớp gọi API
 * (`ApiError`) — thì các yêu cầu sau cũng sẽ hỏng, nên không gửi nữa; chúng là "chưa gửi" và không tự gửi lại khi có mạng. Mọi lỗi khác (máy chủ từ chối
 * yêu cầu này, lỗi 5xx) chỉ là lỗi của dòng đó: các dòng sau vẫn đi.
 */
export function stopsRun(error: unknown): boolean {
  return isApiError(error) && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT')
}

/**
 * Kết quả của một việc (thẻ một việc) là **chưa biết** — lời gọi có thể đã chạy xong ở phía sau: mất mạng, hết giờ chờ (`stopsRun`), và 502 / 503 / 504 **không kèm mã nghiệp vụ** (cổng hay máy chủ phía sau
 * chết giữa chừng; `ApiError` mang mã `SERVER_ERROR` theo HTTP). Mã nghiệp vụ thì máy chủ đã trả lời — một lời từ chối rõ ràng; 500 không kèm mã là máy chủ nói nó lỗi.
 */
export function resultUnknown(error: unknown): boolean {
  return stopsRun(error) || (isApiError(error) && error.code === 'SERVER_ERROR' && (error.status === 502 || error.status === 503 || error.status === 504))
}

/**
 * Máy chủ từ chối một yêu cầu vì nó **không còn chờ xếp chuyến** (`INVALID_DELIVERY_REQUIREMENT_TRANSITION`, 400): thẻ nói câu riêng cho lỗi này thay cho
 * câu chung của `apiErrors` ("không chuyển được sang trạng thái này"). Máy chủ (`assignRequirementToTrip`) trả mã này mỗi khi yêu cầu không còn `PENDING` hay
 * đã có chuyến / điểm giao — chuyến khác, chính chuyến này (thẻ khác hay người khác vừa đưa vào), hay đã lên đường — nên câu của thẻ không nói "chuyến khác".
 */
export function notWaiting(error: unknown): boolean {
  return isApiError(error) && error.code === 'INVALID_DELIVERY_REQUIREMENT_TRANSITION'
}

/** Hạn của một dòng thành mốc ISO (giờ máy chủ là giờ Việt Nam) cho `useFormat`; không có hạn hay không đọc được thì `null`. */
export function deadlineIso(deadline: string | null): string | null {
  if (deadline === null) return null
  try {
    return isoFromBackend(deadline)
  } catch {
    return null
  }
}

/** Mã nghiệp vụ của máy chủ (và mã truyền tải của lớp gọi API) có dạng này; mã khác không đi lên máy chủ. */
const OUTCOME_CODE = /^[A-Z0-9_]{1,64}$/
/** Giới hạn của máy chủ: 10 dòng lỗi (vị trí 0–9), 50 yêu cầu vào được. */
const OUTCOME_MAX_FAILURES = 10
const OUTCOME_MAX_OK = 50

/** Một mã (trạng thái job, mã lỗi) như máy chủ nhận: đúng dạng thì giữ, còn lại `OTHER` — không bao giờ chữ tự do. */
export const outcomeCodeOf = (code: string): string => (OUTCOME_CODE.test(code) ? code : 'OTHER')

/** Mã của lỗi một yêu cầu, như máy chủ nhận: `ApiError.code` khi đúng dạng, còn lại (lỗi lạ, mã lạ) là `OTHER` — không bao giờ chữ tự do. */
export const failureCodeOf = (error: unknown): string => (isApiError(error) ? outcomeCodeOf(error.code) : 'OTHER')

/** Kết cục của thẻ bị bỏ qua. */
export const DISMISSED_OUTCOME: CardOutcomeDto = Object.freeze({ status: 'DISMISSED', okCount: 0, failures: Object.freeze([]) })

/**
 * Kết cục của thẻ đã chạy xong để báo về máy chủ: `DONE` mọi yêu cầu vào, `FAILED` không yêu cầu nào vào, còn lại `PARTIAL`. `itemIndex` là vị trí của dòng
 * trong `proposal.items` (đúng thứ tự trên thẻ, không theo thứ tự kết quả về). Dòng chưa gửi (việc chạy dừng vì mất mạng) không phải thành công cũng không
 * phải lỗi nên không có mặt ở đâu cả. Chỉ gửi những gì máy chủ nhận: tối đa 10 dòng lỗi ở vị trí 0–9, và 50 yêu cầu vào.
 */
export function outcomeOf(proposal: AssistantProposal, results: ProposalRun['results']): CardOutcomeDto {
  const failures = proposal.items.flatMap((item, itemIndex) => {
    const result = results[item.requirementId]
    return result !== undefined && !result.ok && itemIndex < OUTCOME_MAX_FAILURES ? [{ itemIndex, code: failureCodeOf(result.error) }] : []
  })
  const done = proposal.items.filter((item) => results[item.requirementId]?.ok === true).length
  const status = done === proposal.items.length ? 'DONE' : done === 0 ? 'FAILED' : 'PARTIAL'
  return { status, okCount: Math.min(done, OUTCOME_MAX_OK), failures }
}

/**
 * Đã đưa vào được mấy yêu cầu trên tổng số; những yêu cầu lỗi (theo thứ tự trên thẻ) kèm lỗi của từng yêu cầu; và những yêu cầu **chưa gửi** —
 * chưa có kết quả nào, vì việc chạy bị dừng giữa chừng (đăng xuất, đổi người, mất mạng — `stopsRun`) trước khi tới lượt chúng. Thẻ xong bình thường thì `unsent` rỗng.
 */
export function resultsOf(proposal: AssistantProposal, run: ProposalRun): {
  readonly done: number
  readonly total: number
  readonly failed: readonly { readonly item: ProposalItem; readonly error: unknown }[]
  readonly unsent: readonly ProposalItem[]
} {
  const failed = proposal.items.flatMap((item) => {
    const result = run.results[item.requirementId]
    return result !== undefined && !result.ok ? [{ item, error: result.error }] : []
  })
  const done = proposal.items.filter((item) => run.results[item.requirementId]?.ok === true).length
  const unsent = proposal.items.filter((item) => run.results[item.requirementId] === undefined)
  return { done, total: proposal.items.length, failed, unsent }
}
