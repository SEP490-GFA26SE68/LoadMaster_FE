import type { ReactNode, Ref } from 'react'
import type { Group } from 'three'
import type { CameraPreset, ColorMode } from '@/features/viewer3d/viewer-types'
import type { ScenePlacement, ViewerSceneModel } from '@/features/viewer3d/scene-input'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { ExperienceMode, PerformanceFlags, VehicleDetail } from '../usePerformanceFlags'
import type { SceneSemantics } from '../operations/scene-semantics'
import type { UnloadMotionStep } from '../operations/UnloadMotion'
import type { EntryMotion } from './cargo-step-motion'
import type { FramePoints, Insets } from './frame-fit'
import type { PerfSample } from './PerfProbe'
import type { SceneRig } from './scene-rig'
import type { SceneCue } from '../scene-cue'

/** Prop của khung 3D dùng chung (`SceneCanvas`): Planner, kho, tài xế, form xe, trang giới thiệu, phương án mẫu và bản nhúng. */
export type SceneCanvasProps = {
  experience: ExperienceMode
  model: Pick<ViewerSceneModel, 'vehicle' | 'stops' | 'placements'>
  /** Kiểu thân xe của loại xe đang gắn (chỉ đổi hình xe); vắng là tự chọn theo kích thước. */
  vehicleBodyStyle?: VehicleBodyStyle
  placements: readonly ScenePlacement[]
  flags: PerformanceFlags
  preset: CameraPreset
  focus?: { placement: ScenePlacement; request: number; follow?: boolean } | null
  onUserControl?: () => void
  /** Planner: camera đang "Xoay một vòng" (`CameraRig`); `onSpinEnd` khi quay xong hoặc bị dừng (người dùng tự điều khiển, Esc). */
  spinning?: boolean
  onSpinEnd?: () => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  onFocus?: (p: ScenePlacement) => void
  warningSignal?: number
  colorMode?: ColorMode
  sliceCm?: number
  step: number
  semantics?: SceneSemantics
  hiddenId?: string | null
  animateLoading?: boolean
  /** Kiện vào từ cửa sau theo đường cong: `true` ở chất lượng `full` (phương án mẫu), `always` ở mọi tier trừ giảm chuyển động (Planner). */
  entryMotion?: EntryMotion
  /** Đường vào (ms) khi Planner đang phát (`playbackEntryMs`), đổi cùng bước; vắng (bấm bước tay, mọi màn khác) là một bước 600 ms. */
  entryMs?: number
  /** Ghi đè mức chi tiết xe của tier (`flags.vehicleDetail`): Planner truyền `full` để hạ tier lúc phát không đổi xe sang bản gọn. */
  vehicleDetail?: VehicleDetail
  /** `false`: không vẽ cabin, bánh (kho, tài xế). Có xe thì xe được vẽ ở mọi tier — tier chỉ đổi mức chi tiết (`vehicleDetail`). */
  decoration?: boolean
  xraySelection?: boolean
  /**
   * Trọng tâm hàng G (Spec vật lý 10.3) của đúng các kiện này: điểm đánh dấu, đường chiếu xuống sàn và nhãn — hai draw call cố
   * định — kèm câu `sr-only` ngoài canvas. Chỉ Planner truyền (hàng trên xe ở bước đang xem); vắng là không vẽ.
   */
  centerOfGravity?: readonly ScenePlacement[]
  dock?: boolean // bến xếp hàng minh hoạ (`DockYard`), chỉ Planner bật
  unloadMotion?: UnloadMotionStep
  onPerfSample?: (sample: PerfSample) => void
  /** Bấm vật cản để xem thông tin; Planner tắt ở chế độ chỉnh sửa để vật cản không nhận raycast (LM-033). */
  obstaclePicking?: boolean
  /** Xe để canh khung camera, mặc định `model.vehicle`. Xem trước ở form xe giữ tham chiếu khi chỉ vật cản đổi (LM-042). */
  frameVehicle?: VehicleConfig
  /** Tăng lên để camera về lại đúng `preset` dù preset không đổi (xem `CameraRig`). */
  fitRequest?: number
  /**
   * Vật cản đang làm nổi do bên ngoài giữ (LM-042). Có prop này thì bấm vật cản gọi `onObstacleSelect` thay cho callout,
   * và vật cản đó được tô `--highlight` qua `setColorAt`, không thêm draw call.
   */
  highlightedObstacleId?: string | null
  onObstacleSelect?: (id: string | null) => void
  /** Xem trước ở form xe: vách sau có ô cửa đúng kích thước cửa của xe và viền thùng rõ hơn; mặc định cánh cửa phủ cả mặt sau. */
  specView?: boolean
  /** Lề (px) của phần nổi trên khung ở form xe và Planner: camera canh xe vào phần còn lại. */
  frameInsets?: Insets
  /**
   * Tệp ảnh phản chiếu của xe (`vehicle-environment-map.ts`). Chỉ Planner truyền — nơi gọi nạp chứ không phải khung 3D, để bản nhúng của
   * app điện thoại và các màn khác không mang tệp đó; vắng thì xe không có ảnh phản chiếu.
   */
  environmentUrl?: string
  /** Mọi shader của cảnh vừa giao cho trình duyệt dịch (`ShaderWarmup`), chưa có khung hình nào. */
  onShadersSent?: () => void
  /**
   * `false`: khung hình không nhận con trỏ, chạm hay lăn chuột (trang giới thiệu) — cuộn trang đi xuyên qua, camera chỉ đổi theo
   * `preset`. R3F đặt `pointer-events` ngay trên phần tử bọc canvas nên CSS của phần tử cha không ghi đè được: phải đặt ở `style`.
   */
  interactive?: boolean
  /** Phóng camera gần hơn khung vừa khít của mọi góc nhìn (mặc định 1) — trang giới thiệu, nơi khung hình không có HUD. */
  frameZoom?: number
  /** Góc nhìn dọc của camera (độ), đọc lúc tạo canvas; mặc định 38. Trang giới thiệu dùng 26. */
  fov?: number
  /** Canh camera theo các điểm này (hệ góc thùng) trong khung đã trừ lề, thay cho hộp bao của xe (góc Toàn cảnh trang giới thiệu). */
  framePoints?: FramePoints
  /**
   * Trang giới thiệu (xe rời kho): mọi thứ thuộc về xe — thùng, cabin, bánh, kiện, vật cản, dải vùng, nhãn neo — nằm trong **một** group
   * nhận ref này, để nơi gọi dời / chúi cả xe bằng ma trận của group đó (không qua React). Vắng (mặc định): không có group thêm, cây cảnh
   * đúng như trước.
   */
  vehicleRef?: Ref<Group>
  /** Vẽ cùng nhóm xe (đi theo xe khi xe được dời), sau kiện và trước `children` — trang giới thiệu: khối xe giản lược của tier thấp. */
  vehicleChildren?: ReactNode
  /**
   * Hai cánh cửa sau quay về đóng kín (lò xo 500 ms, giảm chuyển động thì đặt thẳng) và bỏ mũi tên "Cửa sau · Hướng dỡ"; mặc định mở
   * 110° như mọi màn.
   */
  doorsClosed?: boolean
  /** Tay cầm để hoạt ảnh ghi tư thế thân xe, bánh, cửa và khoá bóng theo khung hình (`scene-rig`); chỉ Planner truyền. */
  rig?: SceneRig
  /** Vẽ quanh xe nhưng ngoài thân xe — con đường và phố của Chạy giả định: thân nhún, cảnh này đứng yên. */
  world?: ReactNode
  /** Đang Chạy giả định: bỏ mũi tên "Cửa sau · Hướng dỡ"; lúc vào và lúc ra tính là cảnh vừa đổi với phép đo tốc độ khung. */
  driving?: boolean
  /** Hoạt ảnh nhỏ vừa được phát (điểm giao xếp xong, cả xe xếp xong, vừa duyệt); mỗi object chạy đúng một lần. */
  cue?: SceneCue | null
  children?: ReactNode
}
