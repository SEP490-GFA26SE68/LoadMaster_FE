import { useLayoutEffect, useState, type RefCallback } from 'react'
import { hudInsetsOf } from './operations/hud-insets'
import { NO_INSETS, type Insets } from './scene/frame-fit'

/** Thứ đang đặt trên khung 3D: HUD của Planner, hai bảng của "Chạy giả định", hay không gì (Chỉnh sửa). */
export type HudSurface = 'none' | 'planner' | 'drive' | 'summary'

/** Phần tử choán bên trái và phần tử choán đáy khung của từng loại. */
const EDGES = {
  planner: { panel: '[data-hud-stops]', corner: '[data-hud-corner]' },
  drive: { panel: '[data-drive-body]', corner: '[data-drive-panel-row]' },
  summary: { panel: null, corner: '[data-drive-summary]' },
} as const satisfies Record<Exclude<HudSurface, 'none'>, { panel: string | null; corner: string }>

const boxOf = (root: ParentNode | null, selector: string | null) => (selector ? root?.querySelector(selector) : null)?.getBoundingClientRect() ?? null

/**
 * Lề của khung 3D Planner theo phần HUD đang nổi trên nó (`ref` đặt ở phần tử bọc canvas và HUD). Camera chỉ đọc lề lúc nó canh khung
 * (mở màn, đổi góc nhìn, đổi xe), nên đóng mở bảng không làm xe nhảy. `surface: 'none'` (Chỉnh sửa, không có HUD) thì không chừa gì.
 * `inspecting`: hộp "Chi tiết / Hiển thị" đang mở, từ `xl` đứng đúng chỗ cột thẻ kiện nên tính như cột đó.
 */
export function useHudInsets(surface: HudSurface, inspecting: boolean): readonly [ref: RefCallback<HTMLElement>, insets: Insets] {
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const [insets, setInsets] = useState<Insets>(NO_INSETS)

  useLayoutEffect(() => {
    if (!stage) return
    const measure = () => {
      const next = surface !== 'none' ? hudInsetsOf(stage.getBoundingClientRect(), {
        panel: boxOf(stage, EDGES[surface].panel),
        corner: boxOf(stage, EDGES[surface].corner),
        // Cột thẻ kiện, hay hộp thông tin thay nó, là phần tử anh em của khung 3D (`SceneInspector`)
        column: boxOf(stage.parentElement, '[data-inspector-box], [data-scene-inspector]'),
      }) : NO_INSETS
      setInsets((current) => (current.left === next.left && current.right === next.right && current.bottom === next.bottom ? current : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [stage, surface, inspecting])

  return [setStage, insets]
}
