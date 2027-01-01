import { revisionThumbnail, type RevisionThumbnail } from '@/components/revision-thumbnail'
import type { PlanLabel, PlanObjective, VehicleConfig } from '@/domain/models'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { featuredRun } from '@/features/trips/featured-run'
import { revisionCards, runGroups, type RevisionCardModel } from '@/features/trips/revision-comparison'
import { serverPlanThumbnail } from '@/features/trips/server-plan-thumbnail'
import type { Revision, Trip } from '@/lib/mock-db'
import type { PlanFact } from './dock-types'

/**
 * Các phương án của lần tối ưu đang dùng cho chuyến đang mở ở Sân kho. Hình lấy đúng chỗ xếp đã lưu (`components/revision-thumbnail`), đủ
 * mọi kiện; không dựng được thì `null` — không vẽ thay. Thuần.
 */
export type DockPlan = {
  readonly id: string
  /** A · B · C; `null` với kết quả lưu lẻ của dữ liệu cũ. */
  readonly label: PlanLabel | null
  readonly objective: PlanObjective | null
  readonly placed: number
  readonly total: number
  readonly volumePercent: number | null
  readonly approved: boolean
  readonly stale: boolean
  /** Kết quả của bộ tối ưu mô phỏng: nơi nào hiện số này phải kèm nhãn MOCK RESULT. */
  readonly isMockResult: boolean
  /** Lòng thùng và các kiện (mét), màu theo điểm giao, mọi kiện đã xếp. */
  readonly thumbnail: RevisionThumbnail | null
}

export type DockPlans = {
  readonly fact: PlanFact
  /** Mã lần chạy cho `?lan-chay=` của màn So sánh; `null` khi dữ liệu cũ không ghi. */
  readonly runId: string | null
  readonly plans: readonly DockPlan[]
}

const NO_PLANS: DockPlans = { fact: 'none', runId: null, plans: [] }

type Usable = Pick<DockPlan, 'approved' | 'stale'>
const inForce = (plan: Usable) => plan.approved && !plan.stale

function factOf(plans: readonly Usable[]): PlanFact {
  if (plans.some(inForce)) return 'approved'
  return plans.every((plan) => plan.stale) ? 'stale' : 'ready'
}

/** Phương án của máy chủ; `vehicles` là xe mà từng phương án được tính cho — thiếu xe thì phương án đó không có hình. */
export function serverDockPlans(plans: readonly LoadPlan[], vehicles: ReadonlyMap<string, VehicleConfig>): DockPlans {
  const run = featuredRun(plans)
  if (!run) return NO_PLANS
  return {
    fact: factOf(run.plans),
    runId: run.jobId,
    plans: run.plans.map((plan) => ({
      id: plan.id,
      label: plan.label,
      objective: plan.planType,
      placed: plan.placements.length,
      total: plan.placements.length + plan.unplaced.length,
      volumePercent: plan.volumePercent,
      approved: plan.approved,
      stale: plan.stale,
      isMockResult: false,
      thumbnail: serverPlanThumbnail(plan, vehicles.get(plan.id), Infinity),
    })),
  }
}

const planName = (card: RevisionCardModel) => card.candidate ?? `#${card.savedNumber ?? card.id}`

/** Mỗi tên phương án một bản: bản duyệt còn hiệu lực thay bản gốc mà nó được dựng từ đó. */
function onePerName(cards: readonly RevisionCardModel[]): RevisionCardModel[] {
  const names = [...new Set(cards.map(planName))]
  return names.flatMap((name) => {
    const twins = cards.filter((card) => planName(card) === name)
    return twins.findLast(inForce) ?? twins[0] ?? []
  })
}

/** Phương án của kho mẫu: lần chạy có bản duyệt còn hiệu lực, không thì lần mới nhất — cùng luật với `featuredRun` của máy chủ. */
export function storeDockPlans({ trip, revisions }: { trip: Trip; revisions: readonly Revision[] }): DockPlans {
  const groups = runGroups(revisionCards(trip, revisions))
  const group = groups.findLast((cards) => cards.some(inForce)) ?? groups.at(-1)
  if (!group) return NO_PLANS
  const cards = onePerName(group)
  return {
    fact: factOf(cards),
    runId: group[0].revision.runId ?? null,
    plans: cards.map((card) => ({
      id: card.id,
      label: card.candidate ?? null,
      objective: card.objective ?? null,
      placed: card.placedCount,
      total: card.placedCount + card.unplacedCount,
      volumePercent: card.volumeUtilizationPercent,
      approved: card.approved,
      stale: card.stale,
      isMockResult: card.isMockResult,
      thumbnail: revisionThumbnail(card.revision.request, card.revision.result.placements, Infinity),
    })),
  }
}
