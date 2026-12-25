import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import type { ScreenRect } from '../scene/callout-layout'
import { keepCalloutsOut } from '../scene/callout-registry'
import { calloutKeepOut, sameKeepOut } from './callout-keep-out'

/** Thứ nổi trên khung 3D của Planner: phần tử con trực tiếp của khung hay của hàng chứa nó, và hộp thật bên trong. */
const FLOATING = '[data-hud-stops], [data-hud-corner] > *, [data-hud-package-bar], [data-drive-body], [data-drive-panel-row], [data-drive-summary]'
/** Cột nổi bên phải cao hết khung nhưng trong suốt (hàng nút góc dưới cũng vậy): chỉ tính các thẻ trong nó. Hộp "Chi tiết / Hiển thị" thay chỗ cột đó. */
const COLUMN = '[data-scene-inspector] > *, [data-inspector-box]'

/**
 * Giữ nhãn neo trên kiện khỏi đè lên HUD của Planner. Đo hộp của HUD bằng `ResizeObserver` (sau khi trình duyệt đã xếp chỗ, không đọc
 * layout mỗi khung hình) và tìm lại phần tử khi HUD thêm hay bớt một khối; hộp đổi thì vẽ lại một khung để nhãn về chỗ mới, không đổi thì không xin khung nào. Đặt trong
 * cảnh của Planner; không vẽ gì. Khung không nằm trong `[data-planner-stage]` thì không làm gì.
 */
export function HudKeepOut() {
  const scene = useThree((state) => state.scene), canvas = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const stage = canvas.closest('[data-planner-stage]')
    if (!stage || typeof ResizeObserver === 'undefined') return
    const row = stage.parentElement ?? stage
    let floating: Element[] = [], known: readonly ScreenRect[] = []
    const measure = () => {
      if (floating.some((element) => !element.isConnected)) return find()
      const rects = calloutKeepOut(canvas.getBoundingClientRect(), floating.map((element) => element.getBoundingClientRect()))
      if (sameKeepOut(known, rects)) return
      known = rects
      keepCalloutsOut(scene, rects)
      invalidate()
    }
    const sizes = new ResizeObserver(measure)
    const blocks = new MutationObserver(find)
    function find() {
      floating = [...stage!.querySelectorAll(FLOATING), ...row.querySelectorAll(COLUMN)]
      sizes.disconnect()
      blocks.disconnect()
      const groups = row.querySelectorAll('[data-scene-inspector], [data-hud-corner]')
      // `ResizeObserver` luôn báo một lần khi bắt đầu theo dõi nên không cần đo ngay ở đây
      for (const element of [canvas, ...groups, ...floating]) sizes.observe(element)
      for (const element of [stage!, row, ...groups]) blocks.observe(element, { childList: true })
    }
    find()
    return () => { sizes.disconnect(); blocks.disconnect(); keepCalloutsOut(scene, []) }
  }, [scene, canvas, invalidate])

  return null
}
