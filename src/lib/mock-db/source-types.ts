import { PLAN_OBJECTIVES, type FragilityLevel, type OrientationCode, type PlanLabel, type PlanObjective } from '@/domain/models'
import type { DeadlineStatus } from '@/domain/routing'
import type { PackagingKind } from '@/types/packaging-kind'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

/**
 * Kiểu dữ liệu Review 1 (LM-104): nguồn hàng (loại kiện, công ty), lần chạy tối ưu, loại xe và nhãn QR. Đơn vị cm / kg như
 * mọi dữ liệu của kho (D-03). Lô hàng và luồng nhận hàng giữa hai công ty đã bỏ (FE-0-06, D-63); kiện của kho kiện ở `package-model.ts`.
 */

/** Kho xuất phát của công ty: nơi xe nhận hàng và rời đi. Toạ độ WGS84, độ thập phân. */
export type CompanyDepot = {
  name: string
  address: string
  lat: number
  lng: number
}

/**
 * Công ty logistics dùng app (`LOG-NNN`, D-63, D-64): công ty của tài khoản (`User.companyId`) và chủ của mọi dữ liệu vận hành — xe,
 * loại xe, loại kiện, kiện của kho kiện, yêu cầu giao, chuyến (kèm revision, lần chạy tối ưu) và sự kiện nhật ký.
 */
export type Company = {
  id: string
  name: string
  address: string
  phone: string
  depot: CompanyDepot
  taxId?: string
  billingEmail?: string
  backendId?: number
  code?: string
  status?: string
}

export type CompanyOption = {
  readonly id: string
  readonly name: string
}

/**
 * Ba trường ràng buộc của loại kiện theo backend (FE-5b-01, D-79): tải xếp chồng tối đa, có cho xoay kiện không, có dễ vỡ không. Là
 * hình chiếu thô của các trường Spec đã có (`maxTopLoadKg`, `allowedOrientations`, `fragilityLevel`); ánh xạ hai chiều ở
 * `package-type-limits.ts`, kho ghi lại mỗi lần lưu loại kiện.
 */
export type PackageTypeLimits = {
  /** Tải trên tối đa, kg; 0 là không đặt gì lên trên, `UNLIMITED_TOP_LOAD_KG` trở lên là không giới hạn. */
  maxStackWeightKg: number
  rotationAllowed: boolean
  fragile: boolean
}

/** Loại kiện (`PT-NNN`): cùng trường xếp hàng với `CargoPackage`; kiện gắn loại này lấy hướng đặt, xếp chồng, tải trên của nó. */
export type PackageType = PackageTypeLimits & {
  id: string
  /** Công ty có loại kiện này trong danh mục (D-64). */
  companyId: string
  name: string
  lengthCm: number
  widthCm: number
  heightCm: number
  weightKg: number
  fragilityLevel: FragilityLevel
  allowedOrientations: OrientationCode[]
  keepUpright: boolean
  stackable: boolean
  /** Số tầng tối đa khi xếp chồng cùng loại; vắng là không giới hạn. */
  maxStackCount?: number
  /** Tải tối đa đặt lên trên, kg; 0 là không đặt gì lên trên, `UNLIMITED_TOP_LOAD_KG` trở lên là không giới hạn. */
  maxTopLoadKg: number
  /** ISO 8601 */
  createdAt: string
}

/** Đầu vào của kho: các trường Spec; ba trường của backend do kho suy ra (`backendLimitsOf`). */
export type PackageTypeInput = Omit<PackageType, 'id' | 'companyId' | 'createdAt' | keyof PackageTypeLimits>

/** Mục tiêu của một phương án ứng viên (FE-5b-05, D-77): mỗi lần chạy ra đủ ba mục tiêu — `PLAN_OBJECTIVES` của domain. */
export const OPTIMIZATION_OBJECTIVES = PLAN_OBJECTIVES
export type OptimizationObjective = PlanObjective

/**
 * Thuật toán đã chạy của một lần chạy. Hiện chỉ có một: mock xếp kệ chạy dưới tên "EP + DBLF" của hạng Basic cho mọi công ty; thuật
 * toán theo hạng gói (D-77) nối ở FE-8-05. Người dùng không chọn thuật toán.
 */
export const OPTIMIZATION_ALGORITHMS = ['EP_DBLF'] as const
export type OptimizationAlgorithm = (typeof OPTIMIZATION_ALGORITHMS)[number]

/** Thuật toán kho ghi cho lần chạy khi nơi gọi không nói. */
export const DEFAULT_RUN_ALGORITHM: OptimizationAlgorithm = 'EP_DBLF'

/** Phương án (tên và nhãn A · B · C theo thứ tự trong lần chạy) và thuật toán của lần chạy đã tạo một revision. */
export type RunSettings = { objective: OptimizationObjective; label: PlanLabel; algorithm: OptimizationAlgorithm }

/** Mặc định khi nơi gọi lưu một kết quả lẻ mà không nói mục tiêu (`addRevision`). */
export const DEFAULT_RUN_SETTINGS: RunSettings = { objective: 'GON_NHAT', label: 'A', algorithm: DEFAULT_RUN_ALGORITHM }

/** Một phương án ứng viên của lần chạy: revision đã lưu và vài số của kết quả. */
export type RunPlan = {
  objective: OptimizationObjective
  /** Nhãn theo thứ tự của phương án trong lần chạy. */
  label: PlanLabel
  revisionId: string
  jobId: string
  placedCount: number
  unplacedCount: number
  volumeUtilizationPercent: number
}

/**
 * Một lần chạy tối ưu của chuyến (`RUN-NNN`), kể cả lần hỏng không có revision. Thuộc công ty của chuyến `tripId` (D-64). Lần chạy
 * xong mang các phương án ứng viên nó tạo (`plans`, theo thứ tự A · B · C) — ba phương án của một job (FE-5b-05), hoặc một khi kết quả
 * được lưu lẻ bằng `addRevision`.
 */
export type OptimizationRun = {
  id: string
  tripId: string
  algorithm: OptimizationAlgorithm
  status: 'COMPLETED' | 'FAILED'
  at: string
  by: string | null
  /** Lần chạy xong: mã job của service và các phương án đã lưu. */
  jobId?: string
  plans?: RunPlan[]
  /** Số kiện ghim mà lần chạy giữ nguyên (FE-BL-02); vắng khi lần chạy không giữ kiện nào. */
  pinnedCount?: number
  /** Lần chạy hỏng: mã lý do (`REQUEST_REJECTED`, `SERVICE_UNAVAILABLE`), UI dịch. */
  failureCode?: string
}

export const RUN_FAILURE_CODES = ['REQUEST_REJECTED', 'SERVICE_UNAVAILABLE'] as const
export type RunFailureCode = (typeof RUN_FAILURE_CODES)[number]

/**
 * Loại xe (`VT-NNN`, backend có CRUD `/api/vehicle-types`): kích thước lòng thùng, tải trọng danh nghĩa và ba giới hạn xếp hàng của
 * backend (FE-5b-01). Xe gắn loại nào thì lấy giới hạn của loại đó (`vehicle-limits.ts`).
 */
export type VehicleType = {
  id: string
  /** Công ty có loại xe này trong danh mục (D-64). */
  companyId: string
  name: string
  cargoLengthCm: number
  cargoWidthCm: number
  cargoHeightCm: number
  payloadKg: number
  /** Giới hạn tải nhóm trục trước, kg (D-78); vắng là loại xe chưa khai — xe dùng `maxLoadKg` của trục đầu. */
  frontAxleLimitKg?: number
  /** Giới hạn tải nhóm trục sau, kg (D-78); vắng là loại xe chưa khai — xe dùng tổng `maxLoadKg` của các trục còn lại. */
  rearAxleLimitKg?: number
  /** Độ lệch trọng tâm hàng tối đa so với giữa thùng, tỷ lệ chiều dài / chiều rộng lòng thùng, trong (0, 0,5] (D-79). */
  maxCogOffsetRatio: number
  /**
   * Kiểu thân xe: chỉ đổi hình xe minh hoạ ở khung 3D của các xe gắn loại này — không vào phép tính, request tối ưu, luật hay
   * revision, nên đổi kiểu thân không làm phương án lỗi thời. Vắng là khung 3D tự chọn dáng theo kích thước.
   */
  bodyStyle?: VehicleBodyStyle
  createdAt: string
}

/** `maxCogOffsetRatio` vắng thì kho đặt mặc định `DEFAULT_MAX_COG_OFFSET_RATIO`. */
export type VehicleTypeInput = Omit<VehicleType, 'id' | 'companyId' | 'createdAt' | 'maxCogOffsetRatio'> & { maxCogOffsetRatio?: number }

/** Xe gắn loại xe — lưu ngoài `VehicleConfig`; giới hạn của loại được ghép vào xe lúc đọc (`withTypeLimits`). */
export type VehicleTypeAssignment = { vehicleId: string; vehicleTypeId: string }

/** Nhãn QR của một kiện trong chuyến: mã QR của kiện kho kiện ứng với instance đó (FE-3b-07). */
export type TripLabel = {
  packageInstanceId: string
  /** Dòng kiện của chuyến (`PKG-NNN`). */
  packageId: string
  name: string
  deliveryStop: number
  qrToken: string
  /** Kiện kho kiện (`PK-NNNN`) của instance này. */
  poolPackageId: string
  /** Mã của bên gửi (`Package.packageCode`): gõ mã này đối chiếu được kiện khi nó duy nhất trong chuyến (FE-6-03, D-83). */
  packageCode: string
  /** Bao bì đã khai của kiện; vắng là chưa khai. */
  packagingKind?: PackagingKind
}

/** Quét QR xác nhận một kiện (xếp hoặc dỡ). */
export type ScanResult<T> = { trip: T; packageInstanceId: string }

/** Kết quả soạn một kiện (FE-6-02): `alreadyStaged` — kiện đã soạn từ trước, lần này kho không ghi gì. */
export type StagingScanResult<T> = ScanResult<T> & { alreadyStaged: boolean }

/** Giờ đến dự kiến của một điểm giao trong tuyến của chuyến. */
export type RouteStopEta = {
  stopId: string
  /** ISO 8601 (UTC). */
  eta: string
  /** Mức hạn (PRD v2 mục 7.3); chỉ có khi điểm có hạn. */
  deadlineStatus?: DeadlineStatus
}

/**
 * Thứ tự điểm giao điều phối viên đã chốt — dấu "Đã lập kế hoạch" của chuyến, dù chuyến có tuyến hay không. Thứ tự **là thứ tự
 * `Trip.stops`**; `stopIds` giữ các điểm lúc chốt để kho biết sau đó có điểm nào thêm hay bớt (`withFreshRoute`: tập điểm đổi thì bỏ
 * dấu, chuyến về Nháp). Giữ thứ tự đã nhập, tự sắp lại rồi chốt, hay tối ưu tuyến đều ghi dấu này.
 */
export type ConfirmedStopOrder = {
  stopIds: string[]
  /** ISO 8601. */
  confirmedAt: string
  /** Người chốt; `null` khi không có phiên (seed, test). */
  confirmedBy: string | null
}

/** Vì sao chốt xong mà không có tuyến, cùng mã với máy chủ; kho mẫu chỉ gặp mã đầu. */
export type StopOrderWarning = 'MISSING_STOP_COORDINATES' | 'ROUTE_SERVICE_UNAVAILABLE'

/** Kết quả chốt thứ tự điểm giao (`POST /api/trips/{id}/confirm-stop-order`). */
export type StopOrderResult = {
  tripId: string
  status: 'PLANNED'
  /** Thứ tự vừa chốt khác thứ tự đang lưu. */
  orderChanged: boolean
  /** Có ít nhất một phương án xếp hàng vừa thành lỗi thời; thứ tự không đổi thì luôn `false`. */
  loadPlansMarkedStale: boolean
  /** Tính được quãng đường và giờ đến cho đúng thứ tự vừa chốt. */
  routeAvailable: boolean
  /** Theo thứ tự vừa chốt; `plannedArrival` là ISO 8601 (UTC), `null` khi không có tuyến. */
  stops: { stopId: string; number: number; plannedArrival: string | null }[]
  warnings: StopOrderWarning[]
}

/**
 * Tuyến của chuyến (FE-4b-09, D-76): thứ tự điểm **là thứ tự `Trip.stops`** — đã tối ưu, giữ như lúc nhập hay tự sắp lại —, ở đây giữ
 * giờ đến dự kiến và mức hạn của từng điểm theo đúng thứ tự đó. Trạng thái Đã lập kế hoạch không suy từ đây mà từ `Trip.stopOrder`. Kho
 * tính lại (`withFreshRoute`) mỗi khi thứ tự điểm, giờ xuất phát, kho đi, toạ độ hay hạn của điểm đổi; có điểm chưa có toạ độ thì
 * không có tuyến. Kết quả của mock.
 */
export type TripRoutePlan = {
  stops: RouteStopEta[]
  /** Điểm trễ hạn dự kiến (`MISSED`), theo thứ tự đi. */
  missedStopIds: string[]
  /** Quãng đường ước lượng kho → điểm cuối, km (làm tròn 0,1). */
  totalKm: number
  /** Từ lúc xuất phát tới khi xong điểm cuối, phút (gồm giờ nghỉ bắt buộc của tài xế, FE-BL-04). */
  totalMinutes: number
  /** Số lần nghỉ bắt buộc và tổng thời gian nghỉ (phút, đã nằm trong `totalMinutes`); vắng khi tuyến không phải nghỉ lần nào. */
  restCount?: number
  restMinutes?: number
  /** Lần bấm "Tối ưu tuyến" hoặc chốt thứ tự đã tính ra tuyến này, ISO 8601. */
  optimizedAt: string
  /** Người bấm; `null` khi không có phiên (seed, test). */
  optimizedBy: string | null
  isMockResult: true
}
