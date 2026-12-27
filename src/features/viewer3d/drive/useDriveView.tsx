import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { RestraintSituation } from '@/domain/plan-metrics'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { SceneSemantics } from '../operations/scene-semantics'
import type { QualityObservation } from '../quality-policy'
import type { Insets } from '../scene/frame-fit'
import type { SceneRig } from '../scene/scene-rig'
import type { ScenePlacement } from '../scene-types'
import type { PerformanceFlags } from '../usePerformanceFlags'
import type { ColorMode } from '../viewer-types'
import { cargoAboard } from './drive-progress'
import type { DriveQuality, DriveRelief } from './drive-quality'
import type { DrivePhase } from './drive-types'
import type { DriveMode } from './useDrive'

const SITUATIONS: Partial<Record<DrivePhase, RestraintSituation>> = { corner: 'CORNERING', brake: 'BRAKING' }

/** Xe đang đứng ở điểm giao hay đã xong chuyến: lúc duy nhất được đổi bậc chất lượng, vì đổi bậc là dịch lại shader. */
const STANDING: ReadonlySet<DrivePhase> = new Set<DrivePhase>(['open', 'clear', 'unload', 'restore', 'settle', 'finish'])

/** Bóng tiếp xúc trên mặt đường đậm như trên mặt đất của cảnh nghỉ (`GroundPlane`): có bóng đổ thật thì nhạt hơn. */
const CONTACT = { withShadows: 0.34, alone: 0.62 }

const NOBODY: ReadonlySet<string> = new Set()
const neverChanges = () => () => {}
const nothing = () => null

export type DriveView = {
  /** Vắng khi chế độ không mở: khung 3D dùng trạng thái mô phỏng như thường. */
  semantics: SceneSemantics | undefined
  flags: PerformanceFlags
  world: ReactNode
  body: ReactNode
  /** Hàng đang ở trên xe, cho dấu trọng tâm hàng; vắng khi không bật dấu đó. */
  aboard: readonly ScenePlacement[] | undefined
}

/**
 * Phần của "Chạy giả định" trong khung 3D của Planner. Chỉ nghe các mốc của lượt chạy (đổi đoạn, đổi điểm, kiện vừa dỡ) — mọi thứ đổi theo
 * từng khung hình do `DriveScene` ghi thẳng vào cảnh. Sau lần chạy đầu phần cảnh ở lại, ẩn, để lần mở sau không dịch shader lần nữa.
 */
export function useDriveView({ mode, flags, rig, vehicle, bodyStyle, colorMode, insets, mass }: {
  mode: DriveMode; flags: PerformanceFlags; rig: SceneRig; vehicle: VehicleConfig; bodyStyle: VehicleBodyStyle | undefined
  colorMode: ColorMode; insets: Insets | undefined; mass: boolean
}): DriveView {
  const { kit, run, legs, following } = mode
  const snapshot = useSyncExternalStore(run ? run.controls.subscribe : neverChanges, run ? run.controls.getSnapshot : nothing)
  const stage = useMemo(() => kit?.createDriveStage() ?? null, [kit])
  const [used, setUsed] = useState(false)
  if (run && !used) setUsed(true)

  const leg = snapshot ? legs[snapshot.stopIndex] ?? null : null
  const situation = snapshot ? SITUATIONS[snapshot.phase] ?? null : null
  const warned = useMemo(() => kit?.warnedIds(leg, situation) ?? NOBODY, [kit, leg, situation])
  const semantics = run && snapshot ? run.semantics(snapshot, warned) : undefined
  const aboard = useMemo(() => mass && run && snapshot ? cargoAboard(run.placements, run.stops, snapshot) : undefined, [mass, run, snapshot])

  // Không đặt lại giữa hai lượt chạy: máy đã chậm ở lượt trước thì lượt sau bắt đầu ngay ở nấc đó
  const quality = useRef<DriveQuality | null>(null)
  const [relief, setRelief] = useState<DriveRelief>(0)
  const onPerformanceSample = useCallback((sample: QualityObservation) => {
    if (!kit || !run || flags.tierLocked) return
    let next = kit.observeDrive(quality.current ?? kit.createDriveQuality(), sample)
    if (next.wantsLowerTier && STANDING.has(run.controls.getSnapshot().phase)) {
      flags.lowerTier()
      next = kit.settleTierDrop(next)
    }
    quality.current = next
    setRelief(next.relief)
  }, [kit, run, flags])
  const driveFlags = useMemo(() => kit && run ? { ...kit.driveFlags(flags, relief), onPerformanceSample } : flags,
    [kit, run, flags, relief, onPerformanceSample])
  const dress = useMemo(() => kit?.driveDress(flags.tier, relief) ?? null, [kit, flags.tier, relief])

  const live = snapshot !== null && snapshot.status !== 'preparing'
  const contact = flags.shadows ? CONTACT.withShadows : CONTACT.alone
  const scene = useMemo(() => {
    if (!kit || !stage || !dress || !used) return { world: null, body: null }
    const { DriveWorld, DriveBody } = kit
    const shared = { run, live, stage, vehicle, bodyStyle, dress }
    return {
      world: <DriveWorld {...shared} rig={rig} contact={contact} following={following} insets={insets} />,
      body: <DriveBody {...shared} colorMode={colorMode} />,
    }
  }, [kit, stage, dress, used, run, live, vehicle, bodyStyle, rig, contact, following, insets, colorMode])
  return { semantics, flags: driveFlags, world: scene.world, body: scene.body, aboard }
}
