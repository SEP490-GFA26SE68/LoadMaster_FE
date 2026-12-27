import type { ConstraintEngineInput, ConstraintIssue } from '@/domain/constraints'
import type { OrientationCode, OrientationRules, PackageDimensions } from '@/domain/geometry'
import type { FragilityLevel, HandlingClass, OptimizationResult, UnplacedPackage, VehicleConfig } from '@/domain/models'
import type { DeadlineStatus } from '@/domain/routing'
import type { PlanMetrics } from '@/domain/plan-metrics'
import type { PlacementWhy } from '@/features/optimization/load-plans-backend-api'
import type { PackagingKind } from '@/types/packaging-kind'

/**
 * Dữ liệu vào của engine 3D (LM-030, LM-031): **cm** theo hệ toạ độ Spec (x dọc thùng từ vách trong ra cửa, y ngang từ vách
 * trái, z cao từ sàn). Mọi nguồn đổi sang kiểu này đúng một lần tại biên; bên trong `viewer3d` không còn mm.
 */
export type PositionCm = { readonly x: number; readonly y: number; readonly z: number }

export type ScenePlacement = {
  /** `packageInstanceId` */
  readonly id: string
  readonly packageId: string
  readonly name: string
  /** Số thứ tự điểm giao, 1-based (`deliveryStop`) */
  readonly stop: number
  /** Kích thước đã xoay theo `orientation`, cm */
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  readonly weightKg: number
  readonly position: PositionCm
  /** Thứ tự xếp lên xe, 1-based (`loadingOrder` của kết quả) */
  readonly step: number
  /** Thứ tự dỡ, 1-based (`unloadingOrder` của kết quả) */
  readonly unloadingOrder: number
  readonly orientation: OrientationCode
  /** Contract Spec chưa có trường bao bì: kết quả dùng một kiểu trung tính, atlas giữ cho lúc có trường (LM-030). */
  /** Bao bì đã khai của kiện; vắng là chưa khai (khung 3D vẽ mặt trơn, app không đoán). */
  readonly packaging?: PackagingKind
  /** Loại hàng của kiện; vắng khi nguồn không nói (máy chủ cũ, dòng kiện không ghi loại). */
  readonly handlingClass?: HandlingClass
  readonly fragilityLevel: FragilityLevel
  /** `fragilityLevel = HIGH` */
  readonly fragile: boolean
  /** Kiện phải giữ chiều đứng (`keepUpright` của kiện gốc); vắng là không. Chỉ để vẽ dấu trên bề mặt kiện (`cargo-marks.ts`). */
  readonly keepUpright?: boolean
  readonly stackable: boolean
  readonly pinned: boolean
  /** Tỷ lệ đỡ đáy và mã cảnh báo do engine tính trên kết quả (Spec 7.6, LM-049); fixture không qua engine: 1 và rỗng. */
  readonly supportRatio: number
  readonly constraintWarnings: readonly string[]
  /**
   * Lý do đặt và số đo của dịch vụ tối ưu (phương án của máy chủ); vắng ở nguồn khác, và bị bỏ khi bản chỉnh tay dời hay xoay
   * kiện — lý do là của vị trí cũ.
   */
  readonly why?: PlacementWhy
}

export type SceneUnplaced = {
  readonly id: string
  readonly packageId: string
  readonly name: string
  readonly stop: number
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  readonly weightKg: number
  /** Kết quả theo contract: mã lý do, UI dịch */
  readonly reasonCode?: UnplacedPackage['reasonCode']
  /** `message` của contract — mock ghi lại mã lý do; service thật có thể ghi câu riêng. */
  readonly message?: string
  /** Lý do `CONSTRAINT_VIOLATED`: các ràng buộc đã chặn kiện (FE-5b-04), UI dịch bằng `formatIssue`. */
  readonly violatedConstraints?: readonly ConstraintIssue[]
  /** Mã ràng buộc cứng do máy chủ ghi (`AXLE_CONFIG_MISSING`, …); UI dịch bằng `serverPlans.constraints`. */
  readonly solverConstraints?: readonly string[]
  /** Nguồn chỉ báo mã và lý do (máy chủ): không có điểm giao, kích thước, khối lượng — danh sách không vẽ các số đó. */
  readonly detailUnknown?: true
}

export type SceneStop = {
  readonly number: number
  readonly name: string
  readonly packageCount: number
  /** Hạn giao của điểm (ISO 8601); vắng khi điểm không có yêu cầu giao nào. */
  readonly deadline?: string
  /** Giờ đến dự kiến và mức hạn theo tuyến đã tối ưu của chuyến (FE-4b-09); vắng khi chuyến chưa tối ưu tuyến. */
  readonly eta?: string
  readonly deadlineStatus?: DeadlineStatus
}

/**
 * Bảng chỉ số máy chủ đã tính cho phương án đã lưu. `metrics` là `null` thì `absence` nói vì sao: bản duyệt từ chỉnh tay, hoặc phương án
 * có từ trước khi máy chủ tính chỉ số.
 */
export type SavedPlanMetrics =
  | { readonly metrics: PlanMetrics; readonly absence: null }
  | { readonly metrics: null; readonly absence: 'edited' | 'legacy' }

/** Snapshot bất biến của một phương án cho engine; không nắm quyền sửa dữ liệu nguồn. */
export type ViewerSceneModel = {
  readonly tripId: string
  readonly vehicle: VehicleConfig
  /** Tỷ lệ lấp đầy thể tích, % */
  readonly fillRate: number
  readonly stops: readonly SceneStop[]
  readonly placements: readonly ScenePlacement[]
  readonly unplaced: readonly SceneUnplaced[]
  readonly placementById: ReadonlyMap<string, ScenePlacement>
  /** Kích thước danh nghĩa của kiện gốc — xoay luôn áp lên đây, không đảo ngược từ kích thước đã xoay */
  readonly baseDimensionsById: ReadonlyMap<string, PackageDimensions>
  readonly orientationRulesById: ReadonlyMap<string, OrientationRules>
  readonly isMockResult: boolean
  /** Thứ tự xếp/dỡ được tính lại ở FE khi Duyệt (D-32) */
  readonly ordersRecomputed: boolean
  /** Đầu vào constraint engine cho editor (LM-035); `null` khi không chỉnh sửa được. */
  readonly engineInput: ConstraintEngineInput | null
  /** `result.metrics` của kết quả (LM-049); `null` khi nguồn không có metrics. */
  readonly metrics: OptimizationResult['metrics'] | null
  /** Bảng chỉ số do máy chủ tính; vắng ở kho mẫu — Planner tính tại chỗ từ cách xếp đang xem (`plan-metrics-view.ts`). */
  readonly savedMetrics?: SavedPlanMetrics
  /** Revision nguồn (LM-049, LM-050); `null` với fixture benchmark. */
  readonly revision: {
    readonly id: string
    readonly jobId: string
    readonly method: string
    readonly approved: boolean
    /** Thời điểm duyệt (ISO 8601) của revision đã duyệt, `null` với revision chưa duyệt (LM-094: "Đã duyệt lúc …"). */
    readonly approvedAt: string | null
    readonly manuallyEdited: boolean
    /** Xe hoặc kiện của chuyến đổi sau khi tối ưu (D-31) — Duyệt bị chặn. */
    readonly stale: boolean
  } | null
}
