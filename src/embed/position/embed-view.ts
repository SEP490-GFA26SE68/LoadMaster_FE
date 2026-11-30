import { serverSessionScene } from '@/features/warehouse/server-session-scene'
import { sessionOf, type ServerLoadingSession, type StartLoadingDto } from '@/features/warehouse/warehouse-dto'
import { adaptResult, type ResultSceneSource, type ScenePlacement } from '@/features/viewer3d/scene-input'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-types'
import type { Locale } from '@/lib/i18n'
import { parseVehicleBodyStyle, type VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { ParsedEmbedCommand } from './embed-command'

/**
 * Điều bản nhúng vẽ cho một lệnh: scene và đúng các prop của `PositionViewer`, hoặc `unavailable` khi nguồn không đủ để vẽ đúng (máy chủ
 * không trả lòng thùng, kiện thiếu điểm giao, hình học sai, không có kiện cần xếp) — app khi đó dùng sơ đồ 2D, không vẽ cảnh bịa.
 * `placementIdOf`: mã kiện scene → mã chỗ xếp của máy chủ (sự kiện `select` gửi về app mã máy chủ); `null` với nguồn kho mẫu.
 */
export type EmbedView =
  | {
    readonly kind: 'scene'
    readonly sourceKey: string
    readonly locale: Locale
    readonly model: ViewerSceneModel
    readonly vehicleBodyStyle?: VehicleBodyStyle
    readonly current?: Pick<ScenePlacement, 'id' | 'step' | 'stop'>
    readonly leftOutIds?: ReadonlySet<string>
    readonly preview?: { readonly executionActive: boolean; readonly selectedId: string | null; readonly confirmedIds: ReadonlySet<string> }
    readonly placementIdOf: ReadonlyMap<string, string> | null
  }
  | { readonly kind: 'unavailable'; readonly sourceKey: string; readonly locale: Locale; readonly reason: 'scene' }

/** Scene đã dựng của một nguồn; giữ theo chính `model` để lệnh cùng nguồn dùng lại được mà không đưa phiên vào `EmbedView`. */
type Built = {
  readonly model: ViewerSceneModel
  readonly vehicleBodyStyle: VehicleBodyStyle | undefined
  /** Chỉ nguồn máy chủ: phiên đã đổi từ DTO và hai chiều mã chỗ xếp ↔ mã kiện scene. */
  readonly server: { readonly session: ServerLoadingSession; readonly sceneIdOf: ReadonlyMap<string, string>; readonly placementIdOf: ReadonlyMap<string, string> } | null
}

const BUILT = new WeakMap<ViewerSceneModel, Built>()

function buildServer(raw: unknown): Built | null {
  let session: ServerLoadingSession
  try {
    session = sessionOf(raw as StartLoadingDto)
  } catch {
    return null
  }
  const scene = serverSessionScene(session)
  if (scene === null) return null
  const placementIdOf = new Map([...scene.sceneIdOf].map(([placementId, sceneId]) => [sceneId, placementId]))
  return { model: scene.model, vehicleBodyStyle: scene.vehicleBodyStyle, server: { session, sceneIdOf: scene.sceneIdOf, placementIdOf } }
}

function buildMock(trip: unknown, revision: unknown, style: string | undefined): Built | null {
  try {
    const model = adaptResult({ trip, revision } as ResultSceneSource)
    return { model, vehicleBodyStyle: parseVehicleBodyStyle(style), server: null }
  } catch {
    return null
  }
}

function built(command: ParsedEmbedCommand, previous: EmbedView | null): Built | null {
  if (previous?.kind === 'scene' && previous.sourceKey === command.sourceKey) {
    const cached = BUILT.get(previous.model)
    if (cached !== undefined) return cached
  }
  const { source } = command
  const next = source.kind === 'server' ? buildServer(source.session) : buildMock(source.trip, source.revision, source.vehicleBodyStyle)
  if (next !== null) BUILT.set(next.model, next)
  return next
}

/** Hàm thuần (ngoài bộ nhớ đệm theo `model`): lệnh → điều cần vẽ. Lệnh cùng `sourceKey` với `previous` giữ nguyên `model`. */
export function embedViewOf(command: ParsedEmbedCommand, previous: EmbedView | null): EmbedView {
  const { sourceKey, locale } = command
  const unavailable: EmbedView = { kind: 'unavailable', sourceKey, locale, reason: 'scene' }
  const scene = built(command, previous)
  if (scene === null) return unavailable
  const base = {
    kind: 'scene' as const, sourceKey, locale, model: scene.model, placementIdOf: scene.server?.placementIdOf ?? null,
    ...(scene.vehicleBodyStyle === undefined ? {} : { vehicleBodyStyle: scene.vehicleBodyStyle }),
  }
  const server = scene.server
  if (command.mode === 'loading') {
    if (server === null) {
      const placement = scene.model.placements.find((item) => item.id === command.currentId)
      if (placement === undefined) return unavailable
      return { ...base, current: { id: placement.id, step: placement.step, stop: placement.stop }, leftOutIds: new Set(command.leftOutIds) }
    }
    // Như `ServerLoadingSession.tsx`: kiện cần xếp là chỗ xếp máy chủ đang chỉ; kiện hỏng (`DAMAGED`) bị bỏ lại kho nên vẽ như đã gỡ
    const placement = server.session.placements.find((item) => item.id === command.currentId)
    const sceneId = placement === undefined ? undefined : server.sceneIdOf.get(placement.id)
    if (placement === undefined || sceneId === undefined) return unavailable
    const leftOutIds = new Set(server.session.placements.flatMap((item) =>
      server.session.outcomes[item.id] === 'damaged' ? server.sceneIdOf.get(item.id) ?? [] : []))
    return { ...base, current: { id: sceneId, step: placement.sequence, stop: placement.stopSequence ?? 0 }, leftOutIds }
  }
  if (server === null) {
    const selectedId = scene.model.placements.some((item) => item.id === command.selectedId) ? command.selectedId : null
    return { ...base, preview: { executionActive: false, selectedId, confirmedIds: new Set() } }
  }
  // Như `ServerPlanPreview.tsx`: đã xếp (kể cả xếp kèm sai lệch) là kết quả của máy chủ, không theo kiện đang chọn
  const { session, sceneIdOf } = server
  const confirmedIds = new Set(session.placements.flatMap((item) =>
    session.outcomes[item.id] === 'confirmed' || session.outcomes[item.id] === 'deviation' ? sceneIdOf.get(item.id) ?? [] : []))
  const selectedId = command.selectedId === null ? null : sceneIdOf.get(command.selectedId) ?? null
  return { ...base, preview: { executionActive: session.executionStatus === 'IN_PROGRESS', selectedId, confirmedIds } }
}
