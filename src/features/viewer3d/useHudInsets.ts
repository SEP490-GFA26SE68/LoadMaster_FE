import { useLayoutEffect, useState, type RefCallback } from 'react'
import { hudInsetsOf } from './operations/hud-insets'
import { NO_INSETS, type Insets } from './scene/frame-fit'

const boxOf = (root: ParentNode | null, selector: string) => root?.querySelector(selector)?.getBoundingClientRect() ?? null

/**
 * Lề của khung 3D Planner theo phần HUD đang nổi trên nó (`ref` đặt ở phần tử bọc canvas và HUD). Camera chỉ đọc lề lúc nó canh khung
 * (mở màn, đổi góc nhìn, đổi xe), nên đóng mở bảng không làm xe nhảy. `active: false` (Chỉnh sửa, không có HUD) thì không chừa gì.
 * `inspecting`: hộp "Chi tiết / Hiển thị" đang mở, từ `xl` đứng đúng chỗ cột thẻ kiện nên tính như cột đó.
 */
export function useHudInsets(active: boolean, inspecting: boolean): readonly [ref: RefCallback<HTMLElement>, insets: Insets] {
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const [insets, setInsets] = useState<Insets>(NO_INSETS)

  useLayoutEffect(() => {
    if (!stage) return
    const measure = () => {
      const next = active ? hudInsetsOf(stage.getBoundingClientRect(), {
        panel: boxOf(stage, '[data-hud-stops]'),
        corner: boxOf(stage, '[data-hud-corner]'),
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
  }, [stage, active, inspecting])

  return [setStage, insets]
}
