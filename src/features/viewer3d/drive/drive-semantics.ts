import type { RestraintSituation } from '@/domain/plan-metrics'
import type { CargoAppearance, SceneSemantics } from '../operations/scene-semantics'
import type { ScenePlacement } from '../scene-types'
import type { DriveLeg, DrivePhase, DriveSnapshot, DriveStop } from './drive-types'

const NONE: ReadonlySet<string> = new Set()

/** Kiện dễ đổ hoặc dễ trượt trong tình huống đang diễn ra; ngoài khúc cua và cú phanh thì không kiện nào. */
export function warnedIds(leg: Pick<DriveLeg, 'restraint'> | null, situation: RestraintSituation | null): ReadonlySet<string> {
  if (!situation || !leg?.restraint) return NONE
  const ids = leg.restraint.packages
    .filter((p) => p.tipsWhen.includes(situation) || p.slidesWhen.includes(situation))
    .map((p) => p.packageInstanceId)
  return ids.length ? new Set(ids) : NONE
}

/** Kiện chắn đã nhấc ra và chưa đặt lại xong: `DriveOutgoing` đang vẽ chúng, hoặc chúng đứng ngoài xe. */
const BLOCKERS_OUT: ReadonlySet<DrivePhase> = new Set(['clear', 'unload', 'restore'])

const GONE: CargoAppearance = { visibility: 'hidden', tone: 'normal', state: 'removed' }
const ABOARD: CargoAppearance = { visibility: 'opaque', tone: 'normal', state: 'loaded' }
const RISKY: CargoAppearance = { visibility: 'opaque', tone: 'restraint', state: 'loaded' }

/**
 * Hàng trên xe ở một khoảnh khắc của chuyến chạy giả định, cùng dạng với mô phỏng xếp / dỡ của Planner. Kiện đã ra khỏi xe và kiện
 * chắn đang đứng ngoài thì ẩn; kiện còn lại giữ nguyên màu điểm giao. Trả lại đúng đối tượng cũ khi hàng không đổi, để qua một đoạn mới
 * của kịch bản cảnh không phải ghi lại màu và ma trận của cả xe.
 */
export function createDriveSemantics(placements: readonly ScenePlacement[], stops: readonly DriveStop[]) {
  let last: { key: string; warned: ReadonlySet<string>; semantics: SceneSemantics } | null = null

  return ({ phase, stopIndex, unloaded }: DriveSnapshot, warned: ReadonlySet<string>): SceneSemantics => {
    const blockersOut = BLOCKERS_OUT.has(phase)
    const key = `${stopIndex}:${unloaded}:${blockersOut}`
    if (last?.key === key && last.warned === warned) return last.semantics

    const stop = stops[stopIndex]
    const gone = new Set([
      ...stops.slice(0, stopIndex).flatMap((done) => done.order),
      ...(stop?.order.slice(0, unloaded) ?? []),
      ...(blockersOut ? (stop?.movedIds ?? []) : []),
    ])

    const semantics: SceneSemantics = {
      appearanceById: new Map(placements.map(({ id }) => [id, gone.has(id) ? GONE : warned.has(id) ? RISKY : ABOARD])),
      massPlacements: placements.filter(({ id }) => !gone.has(id)),
      currentId: null, nextId: null, blockers: [], lifo: null, inspectionId: null,
    }
    last = { key, warned, semantics }
    return semantics
  }
}
