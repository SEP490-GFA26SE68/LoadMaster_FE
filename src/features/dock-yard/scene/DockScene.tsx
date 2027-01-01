import { useMemo, useRef, useState } from 'react'
import type { DockPlan, DockPlans } from '../dock-plans'
import type { DockBay } from '../dock-types'
import type { DrawnPlan } from './inspect/InspectLane'
import { InspectStage } from './inspect/InspectStage'
import { useInspectArt } from './inspect/useInspectArt'
import { panelSpace } from './panel-space'
import { RoadStage } from './road/RoadStage'
import { ROAD_SETS, YARD_IMAGES, YARD_VARS } from './scene-images'
import { useArrival } from './useArrival'
import { useDeparture } from './useDeparture'
import { useElementSize } from './useElementSize'
import { useLinger } from './useLinger'
import { useSceneImages } from './useSceneImages'
import { useSceneMotion } from './useSceneMotion'
import { useOpening } from './yard/useOpening'
import { dayLight } from './yard/yard-view'
import { YardStage } from './yard/YardStage'
import './yard/yard.css'

/**
 * CHỖ GHÉP HÌNH của Sân kho. Lớp hình (sân nhìn từ trong kho, soi thùng xe, xe trên đường) viết trong thư mục này; trang `DockYardPage` không phải sửa.
 *
 * Trang lo phần còn lại: đọc dữ liệu, URL, bản chữ, nút chính, trạng thái tải / rỗng / lỗi. Cảnh chỉ nhận dữ liệu đã tính, không gọi mạng,
 * không tính luật nghiệp vụ, không có lệnh ghi. File này là chunk tải lười và nằm trong `SceneBoundary`: cảnh ném lỗi hay tải hỏng thì trang
 * bỏ cảnh, bản chữ vẫn dùng được một mình.
 *
 * - `bays`: các cửa của ngày theo giờ xuất phát (bản chữ chia cùng danh sách này thành ba nhóm, `bayGroups`). Không bao giờ rỗng (ngày trống thì trang không gắn cảnh).
 *   Mức hàng là `cargo` (0–1, `null` = không biết → không vẽ mức nào); đèn là `lamp`; xe trên đường là `road.position` —
 *   `located: false` nghĩa là chỉ biết số điểm đã giao, không được vẽ như vị trí thật.
 * - `selected`: cửa đang mở (cũng nằm trong `bays`); `null` là đang đứng ngoài sân.
 * - `plans`: phương án của chuyến đang mở, chỉ khi chuyến Đã lập kế hoạch và đã đọc xong. `thumbnail` là chỗ xếp thật của mọi kiện;
 *   `null` thì không dựng được — không vẽ kiện thay thế. Phương án có `isMockResult` mà cảnh in số thì phải kèm nhãn MOCK RESULT.
 * - `settled`: mọi nguồn của ngày đã trả lời. Chờ `true` rồi mới chạy lượt mở màn, để mức hàng không nhảy giữa chừng.
 * - `onSelect(code)`: bấm một cửa. `onBack()`: bấm vào nền để quay ra. Trang đã lo Esc và nút "Về sân kho".
 *
 * Bàn phím và focus: trang bọc cảnh trong vùng `data-dock-origin="scene"`. Mỗi cửa bấm được phải là `<button>` / `<a>` mang
 * `data-dock-bay={bay.code}` — nhờ đó mũi tên, Home, End chuyển giữa các cửa và khi quay ra con trỏ về đúng cửa vừa bấm. Hình trang trí để
 * `aria-hidden`: bản chữ ngay dưới đã nói đủ nội dung.
 */
export type DockSceneProps = {
  readonly bays: readonly DockBay[]
  readonly selected: DockBay | null
  readonly plans: DockPlans | null
  readonly settled: boolean
  /** Ngày đang xem `YYYY-MM-DD`; đổi ngày là một lượt mở màn mới. */
  readonly day: string
  readonly isToday: boolean
  readonly onSelect: (code: string) => void
  readonly onBack: () => void
}

/** Máy quay tiến vào cửa xong thì mới sang cảnh của chuyến. */
const ARRIVE_MS = 820
const LEAVE_MS = 260
/** Xe nổ máy rồi chạy khuất khỏi cửa (`.yard-truck` ở yard.css). */
const DEPART_MS = 3900
const NO_IMAGES: readonly string[] = []

const isDrawn = (plan: DockPlan): plan is DrawnPlan => plan.thumbnail !== null

/** Sân nhìn từ trong kho; mở cửa thì máy quay vào: soi các phương án, hoặc theo xe đang chạy trên đường. Ảnh không tải được thì không vẽ gì: bản chữ đứng một mình. */
export default function DockScene({ bays, selected, plans, settled, isToday, onSelect, onBack }: DockSceneProps) {
  const frame = useRef<HTMLDivElement>(null)
  const view = useElementSize(frame)
  const images = useSceneImages(YARD_IMAGES)
  const motion = useSceneMotion(frame)
  const phase = useOpening(images === 'ready' && settled, motion.reduced)
  const hasArrived = useArrival(selected?.code ?? null, motion.reduced ? 0 : ARRIVE_MS)
  // Ánh sáng ngoài trời theo giờ thật của hôm nay; ngày khác thì ban ngày
  const [light] = useState(() => (isToday ? dayLight(new Date()) : 'day'))

  // Soi khi mọi phương án đều dựng được hình: thiếu một phương án thì so trên hình là so sai
  const drawn = useMemo(() => (plans && plans.plans.length > 0 && plans.plans.every(isDrawn) ? plans.plans.filter(isDrawn) : null), [plans])
  const hasPlans = selected !== null && drawn !== null
  const art = useInspectArt(hasPlans)
  const inspecting = useLinger(hasPlans && hasArrived && phase !== 'dark' ? drawn : null, motion.reduced ? 0 : LEAVE_MS)
  const stops = selected?.stopCount ?? 0

  // Xe trên đường là chuyện của lúc này, nên trời của cảnh đường theo giờ thật dù đang xem ngày nào
  const [roadLight] = useState(() => dayLight(new Date()))
  const onRoad = selected?.state === 'inTransit' && selected.road !== null ? selected : null
  const roadImages = useSceneImages(onRoad ? ROAD_SETS[roadLight] : NO_IMAGES)
  const isDeparting = useDeparture(selected, motion.reduced ? 0 : DEPART_MS)
  const hasRoad = onRoad !== null && roadImages === 'ready' && !isDeparting
  const driving = useLinger(hasRoad && hasArrived && phase !== 'dark' ? onRoad : null, motion.reduced ? 0 : LEAVE_MS)

  if (images === 'failed') return null
  return (
    <div
      ref={frame}
      className="yard-window"
      data-open={selected ? '' : undefined}
      data-inspect={hasPlans && art ? '' : undefined}
      data-road={hasRoad ? '' : undefined}
      data-phase={phase}
      data-light={light}
      data-running={motion.running || undefined}
      style={YARD_VARS}
    >
      <YardStage view={view} bays={bays} selected={selected} light={light} motion={motion} isLit={phase === 'lit'} onSelect={onSelect} />
      {selected ? <div aria-hidden className="absolute inset-0 z-10" onClick={onBack} /> : null}
      {inspecting.value && art && view ? (
        <InspectStage plans={inspecting.value} stops={stops} view={view} panel={panelSpace(view)} art={art} reduced={motion.reduced} isLeaving={inspecting.isLeaving} />
      ) : null}
      {driving.value?.road && view ? (
        <RoadStage
          key={driving.value.code}
          road={driving.value.road}
          departureAt={driving.value.departureAt}
          view={view}
          panel={panelSpace(view)}
          first={roadLight}
          motion={motion}
          isLeaving={driving.isLeaving}
        />
      ) : null}
    </div>
  )
}
