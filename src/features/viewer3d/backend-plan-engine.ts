import type { PackageInstance } from '@/domain/cargo'
import { DEFAULT_MIN_SUPPORT_RATIO, type ConstraintEngineInput } from '@/domain/constraints'
import type { OrientationCode, PackageDimensions } from '@/domain/geometry'
import type { PackagePlacement, VehicleConfig } from '@/domain/models'
import type { LoadPlacement } from '@/features/optimization/load-plans-backend-api'
import type { ScenePlacement } from './scene-types'

/** Hướng đặt của phương án máy chủ và đầu vào constraint engine dựng từ chính các chỗ xếp của nó (`backend-plan-scene.ts`) — hàm thuần. */

/** `rotation_type` của dịch vụ tối ưu: bộ ba cạnh kiện dọc trục X, Y, Z của thùng. */
const ROTATIONS: Readonly<Record<number, OrientationCode>> = { 0: 'LWH', 1: 'WLH', 2: 'LHW', 3: 'WHL', 4: 'HLW', 5: 'HWL' }

export function orientationOf(rotationType: number | null): OrientationCode {
  return rotationType === null ? 'LWH' : ROTATIONS[rotationType] ?? 'LWH'
}

/** Chiều ngược của `orientationOf`: mã `rotation_type` của dịch vụ tối ưu. */
export function rotationTypeOf(code: OrientationCode): number {
  return Number(Object.entries(ROTATIONS).find(([, value]) => value === code)?.[0] ?? 0)
}

/** Chiều ngược của `orientDimensions`: kích thước danh nghĩa từ kích thước đã xoay. */
export function baseDimensionsOf(placed: { lengthCm: number; widthCm: number; heightCm: number }, code: OrientationCode): PackageDimensions {
  const { lengthCm: x, widthCm: y, heightCm: z } = placed
  switch (code) {
    case 'LWH': return { lengthCm: x, widthCm: y, heightCm: z }
    case 'LHW': return { lengthCm: x, widthCm: z, heightCm: y }
    case 'WLH': return { lengthCm: y, widthCm: x, heightCm: z }
    case 'WHL': return { lengthCm: z, widthCm: x, heightCm: y }
    case 'HLW': return { lengthCm: y, widthCm: z, heightCm: x }
    case 'HWL': return { lengthCm: z, widthCm: y, heightCm: x }
  }
}

/**
 * Hướng đặt kiện được nhận khi chỉnh tay: các mã `allowedRotations` máy chủ trả (theo loại kiện), luôn gồm hướng đang xếp; máy chủ không
 * trả thì chỉ hướng đang xếp. Theo thứ tự mã của dịch vụ tối ưu.
 */
export function allowedOrientationsOf(item: LoadPlacement, current: OrientationCode): OrientationCode[] {
  const codes = new Set([...(item.allowedRotations ?? []).map(orientationOf), current])
  return Object.values(ROTATIONS).filter((code) => codes.has(code))
}

/**
 * Mỗi chỗ xếp của máy chủ một instance: máy chủ không trả luật xếp chồng của kiện, nên engine kiểm hình học và hướng đặt được phép.
 */
export function engineInputOf(placements: readonly ScenePlacement[], vehicle: VehicleConfig,
  allowedById: ReadonlyMap<string, readonly OrientationCode[]>): ConstraintEngineInput {
  const instances = placements.map((item): PackageInstance => {
    const base = baseDimensionsOf(item, item.orientation)
    return {
      packageInstanceId: item.id,
      ...base,
      weightKg: item.weightKg,
      allowedOrientations: [...(allowedById.get(item.id) ?? [item.orientation])],
      keepUpright: false,
      fragilityLevel: 'NONE',
      stackable: true,
      maxTopLoadKg: Number.MAX_SAFE_INTEGER,
      minSupportRatio: DEFAULT_MIN_SUPPORT_RATIO,
      deliveryStop: item.stop,
      priority: 0,
      mustLoad: false,
    }
  })
  const enginePlacements = placements.map((item): PackagePlacement => ({
    packageInstanceId: item.id,
    orientation: item.orientation,
    xCm: item.position.x,
    yCm: item.position.y,
    zCm: item.position.z,
    placedLengthCm: item.lengthCm,
    placedWidthCm: item.widthCm,
    placedHeightCm: item.heightCm,
    loadingOrder: item.step,
    unloadingOrder: 0,
    supportRatio: 1,
    constraintWarnings: [],
  }))
  return Object.freeze({ vehicle, packages: [], instances, placements: enginePlacements, settings: { enforceLifo: false } })
}
