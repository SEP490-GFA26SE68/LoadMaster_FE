import type { axleLoadsOf } from '@/domain/metrics'
import type { PlanRestraint } from '@/domain/plan-metrics'
import type { cargoCenterOfMass } from '../operations/operations-model'
import type { SceneSemantics } from '../operations/scene-semantics'
import type { ScenePlacement } from '../scene-types'
import type { DriveCargo } from './drive-facts'
import type { StoryHold } from '../story/story-clock'
import type { AxleSag } from './suspension'

/**
 * Kiểu dùng chung của "Chạy giả định": cảnh 3D (`DriveScene`), thanh chạy và bảng số cùng đọc một kịch bản, một đồng hồ. File không có mã
 * chạy — chỉ kiểu — để luồng phụ tính số (`drive-facts`) import được mà không kéo theo React hay Three.
 */

/** Các đoạn của kịch bản, theo thứ tự một chặng: đóng cửa → rời chỗ → chạy → vào cua → đường thẳng → phanh → mở cửa → dỡ → xong điểm. */
export type DrivePhase =
  | 'shut' | 'depart' | 'cruise' | 'corner' | 'straight' | 'brake'
  | 'open' | 'clear' | 'unload' | 'restore' | 'settle' | 'finish'

/** `stopIndex` là điểm xe đang tới hoặc đang dỡ: đóng cửa và rời chỗ thuộc về điểm **kế tiếp**. `from`, `to` là ms của kịch bản. */
export type DriveSpan = { phase: DrivePhase; stopIndex: number; from: number; to: number }

export type DriveTimeline = { spans: readonly DriveSpan[]; durationMs: number }

export type DriveRunState = 'preparing' | 'running' | 'paused' | 'held' | 'finished'

/** Cùng một tham chiếu khi chưa có gì đổi; React chỉ nghe cái này, không nghe từng khung hình. */
export type DriveSnapshot = {
  status: DriveRunState
  phase: DrivePhase
  stopIndex: number
  /** Số kiện của điểm đang dỡ đã ra khỏi xe. */
  unloaded: number
}

export type DriveController = {
  timeline: DriveTimeline
  /** ms của kịch bản, đọc trong vòng khung hình. */
  time(): number
  /** Chỉ `DriveScene` gọi, mỗi khung một lần, với ms thật từ khung trước. */
  tick(deltaMs: number): void
  /** `DriveScene` báo đã dịch xong shader. */
  ready(): void
  getSnapshot(): DriveSnapshot
  subscribe(listener: () => void): () => void
}

/** Tốc độ hình so với kịch bản. */
export type DriveSpeed = 1 | 2 | 4

/** Lý do giữ xe lại, tự hết khi lý do hết — khác `paused` là người xem bấm dừng. */
export type DriveHold = Extract<StoryHold, 'hidden' | 'dialog'>

/** Bộ điều khiển đầy đủ của thanh chạy; cảnh 3D chỉ cần phần `DriveController`. */
export type DriveControls = DriveController & {
  /** Giảm chuyển động: không bao giờ tự chạy, `next` / `previous` đi qua từng cảnh đứng yên. */
  readonly still: boolean
  /** Chặng 1 đã có số (hoặc đã biết là không tính được): cùng `ready()` mở cổng cho xe lăn bánh. */
  factsReady(): void
  play(): void
  pause(): void
  /** Dừng / chạy tiếp; hết chuyến thì chạy lại từ đầu; giảm chuyển động thì sang cảnh kế. */
  toggle(): void
  hold(reason: DriveHold): void
  release(reason: DriveHold): void
  speed(): DriveSpeed
  setSpeed(speed: DriveSpeed): void
  seek(ms: number): void
  /** Đầu chặng tới điểm kế, hay cuối chuyến khi đang ở chặng cuối. */
  next(): void
  /** Đầu chặng đang chạy; vừa mới vào chặng thì đầu chặng trước. */
  previous(): void
  restart(): void
}

/** Phần nhẹ, tính ngay trên luồng chính cho mọi điểm: đủ để dựng lịch và hình. */
export type DriveStop = {
  stopIndex: number
  stopNumber: number
  stopName: string
  /** Mã kiện dỡ ở điểm này, đúng thứ tự. */
  order: readonly string[]
  /** Kiện chắn: ra trước, đặt lại sau. */
  movedIds: readonly string[]
  /** Vẫn vướng sau khi dời: mờ dần tại chỗ, không dịch chuyển. */
  stuckIds: readonly string[]
}

/** Phần nặng, từng chặng một. Chặng chưa về là `null` trong mảng, bảng ghi "Đang tính". */
export type DriveLeg = {
  stopIndex: number
  /** Số kiện trên xe khi chạy tới điểm này. */
  onBoard: number
  axles: ReturnType<typeof axleLoadsOf>
  centerOfMass: ReturnType<typeof cargoCenterOfMass>
  /** `null`: thiếu dữ liệu để kiểm, bảng dùng câu "chưa có" sẵn có. */
  restraint: PlanRestraint | null
}

/** Một lượt chạy giả định đã mở: mọi thứ khung 3D cần, tính một lần lúc bấm nút và không đổi tới khi thoát. */
export type DriveRun = {
  readonly controls: DriveControls
  /** Xe và hàng ở dạng thuần, gửi được sang luồng phụ: đầu vào của `legFacts`. */
  readonly cargo: DriveCargo
  /** Chỗ xếp đang có hiệu lực lúc mở, kể cả bản chỉnh tay chưa duyệt. */
  readonly placements: readonly ScenePlacement[]
  readonly stops: readonly DriveStop[]
  /** Độ lún của hai cầu khi rời kho và sau từng điểm. */
  readonly sags: readonly AxleSag[]
  /** Tông của từng kiện ở một thời điểm: đã dỡ thì ẩn, dễ đổ hay dễ trượt (`warned`) thì có viền. */
  readonly semantics: (snapshot: DriveSnapshot, warned: ReadonlySet<string>) => SceneSemantics
  /** Kết quả không có thứ tự dỡ nên màn suy ra tạm (`unloadSequence`): bảng số và bảng tổng kết ghi "Thứ tự dỡ gợi ý". */
  readonly suggestedOrder: boolean
}
