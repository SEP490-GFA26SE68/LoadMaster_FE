import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Vector3, type Camera, type Object3D, type Scene } from 'three'
import type { ScreenRect } from './callout-layout'
import type { Vec3 } from './units'

/**
 * Sổ chỗ đứng của các nhãn neo trong một cảnh. Nhãn gắn trước giữ chỗ, nhãn gắn sau tránh nó — một chiều nên hai nhãn không đẩy qua
 * đẩy lại nhau. Ghi trong `useFrame`, không qua state React.
 */
const registries = new WeakMap<Scene, Map<symbol, ScreenRect | null>>()

/** Phần khung mà mọi nhãn của cảnh phải tránh (HUD nổi của Planner, `HudKeepOut`); cảnh không khai thì không có vùng nào. */
const keepOuts = new WeakMap<Scene, readonly ScreenRect[]>()

export function keepCalloutsOut(scene: Scene, rects: readonly ScreenRect[]) { keepOuts.set(scene, rects) }

export function useCalloutRegistry() {
  const scene = useThree((state) => state.scene)
  const registry = useMemo(() => {
    const key = Symbol('callout')
    const rects = () => {
      const known = registries.get(scene)
      if (known) return known
      const created = new Map<symbol, ScreenRect | null>()
      registries.set(scene, created)
      return created
    }
    return {
      place: (rect: ScreenRect | null) => { rects().set(key, rect) },
      before: () => {
        const taken: ScreenRect[] = [...keepOuts.get(scene) ?? []]
        for (const [other, rect] of rects()) {
          if (other === key) break
          if (rect) taken.push(rect)
        }
        return taken
      },
      leave: () => { rects().delete(key) },
    }
  }, [scene])
  useEffect(() => registry.leave, [registry])
  return registry
}

const corner = new Vector3(), depth = new Vector3()

/** Hình chiếu của hộp cỡ `size` có tâm mặt trên ở gốc của `node`; `null` khi có góc nằm sau camera. */
export function projectBox(node: Object3D, size: Vec3, camera: Camera, frame: { width: number; height: number }): ScreenRect | null {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (let index = 0; index < 8; index++) {
    corner.set((index & 1 ? 0.5 : -0.5) * size[0], index & 2 ? 0 : -size[1], (index & 4 ? 0.5 : -0.5) * size[2]).applyMatrix4(node.matrixWorld)
    if (depth.copy(corner).applyMatrix4(camera.matrixWorldInverse).z > -0.05) return null
    corner.project(camera)
    const x = (corner.x + 1) * frame.width / 2, y = (1 - corner.y) * frame.height / 2
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top }
}
