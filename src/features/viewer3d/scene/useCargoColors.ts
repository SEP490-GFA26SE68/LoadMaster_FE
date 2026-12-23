import { useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, DynamicDrawUsage, type InstancedBufferAttribute, type InstancedMesh } from 'three'
import type { ColorMode } from '@/features/viewer3d/viewer-types'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { dimColor, placementColor, type ColorContext } from '../colors'
import { cargoTint } from './cargo-marks'
import type { InstanceLayout } from './instance-layout'
import type { CargoMeshes } from './useCargoMatrices'
import { readToken } from '@/lib/tokens'
import type { CargoAppearance, SceneSemantics } from '../operations/scene-semantics'

const color = new Color()
const MUTED = 0.68
type ColorSlot = Pick<ScenePlacement, 'id' | 'stop' | 'packageId' | 'weightKg'> & { tone?: CargoAppearance['tone'] }

/**
 * Màu từng instance; chỉ ghi lại slot đã đổi. Vỏ viền: kiện chắn lối dỡ `--warning`, còn lại màu viền chung. Tô theo điểm giao thì kiện
 * cùng điểm lệch sáng nhau rất ít theo mã (`cargoTint`) để tách được từng kiện; kiện mang nghĩa khác (hiện tại, chắn, mờ) thì không.
 */
export function useCargoColors(
  meshes: CargoMeshes, layout: InstanceLayout, mode: ColorMode, context: ColorContext, outlineColor: string, semantics?: SceneSemantics,
) {
  const invalidate = useThree((state) => state.invalidate)
  const cache = useRef<{ slots: ColorSlot[]; mode?: ColorMode; context?: ColorContext; mesh?: InstancedMesh; hull?: InstancedMesh | null; surface?: unknown }>({ slots: [] })
  useLayoutEffect(() => {
    const opaque = meshes.opaque.current
    const dim = meshes.dim.current
    const hull = meshes.hull.current
    if (!opaque || !dim) return
    const previous = cache.current
    const surface = opaque.geometry.getAttribute('packageSurface') as InstancedBufferAttribute | undefined
    const reset = previous.mode !== mode || previous.context !== context || previous.mesh !== opaque || previous.hull !== hull || previous.surface !== surface
    let changed = false
    const slots = layout.instanceToPlacementId.map((id, index) => {
      const p = layout.placementById.get(id)!
      const old = previous.slots[index]
      const tone = semantics?.appearanceById.get(id)?.tone
      // Slot không đổi giữ nguyên object cũ: bước phát lại chỉ đổi vài slot, không cấp phát lại cả nghìn slot
      if (!reset && old?.id === id && old.stop === p.stop && old.packageId === p.packageId && old.weightKg === p.weightKg && old.tone === tone) return old
      const hex = placementColor(p, mode, context)
      color.set(tone === 'current' ? readToken('--highlight') : hex)
      if (tone === 'muted') color.multiplyScalar(MUTED)
      else if (mode === 'diem-giao' && tone !== 'current' && tone !== 'blocker') color.multiplyScalar(cargoTint(id))
      // Tấm trắng, gỗ và xốp không nhân màu kiện nên phải tối theo riêng
      surface?.setW(index, tone === 'muted' ? MUTED : 1)
      opaque.setColorAt(index, color)
      dim.setColorAt(index, color.set(dimColor(hex)))
      const mark = tone === 'blocker' ? '--warning' : tone === 'restraint' ? '--restraint-mark' : null
      hull?.setColorAt(index, color.set(mark ? readToken(mark) : outlineColor))
      opaque.instanceColor?.addUpdateRange(index * 3, 3)
      dim.instanceColor?.addUpdateRange(index * 3, 3)
      hull?.instanceColor?.addUpdateRange(index * 3, 3)
      changed = true
      return { id, stop: p.stop, packageId: p.packageId, weightKg: p.weightKg, tone }
    })
    if (changed) {
      if (surface) surface.needsUpdate = true
      for (const mesh of [opaque, dim, hull]) {
        if (!mesh) continue
        if (mesh.instanceColor) {
          mesh.instanceColor.setUsage(DynamicDrawUsage)
          mesh.instanceColor.needsUpdate = true
        }
      }
      invalidate()
    }
    cache.current = { slots, mode, context, mesh: opaque, hull, surface }
  }, [meshes, layout, mode, context, outlineColor, semantics, invalidate])
}
