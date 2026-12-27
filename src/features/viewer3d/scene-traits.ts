import type { CargoTraits } from '@/types/cargo-traits'
import type { ScenePlacement } from './scene-types'

/** Phần của một kiện trong cảnh nói về hàng, không về hình học. */
export type SceneTraits = Pick<ScenePlacement, 'packaging' | 'handlingClass' | 'fragile' | 'fragilityLevel' | 'keepUpright'>

/**
 * Loại hàng, dễ vỡ, giữ thẳng đứng, bao bì của kiện đưa vào cảnh — chỗ duy nhất các bộ nối đi qua, để phương án của máy chủ, của kho mẫu,
 * phiên kho và tài xế nói cùng một điều. Nguồn không nói thì trường vắng. Chỉ để vẽ và để đọc, không vào ràng buộc nào.
 */
export function sceneTraitsOf(traits: CargoTraits): SceneTraits {
  const fragile = traits.fragile === true
  return {
    ...(traits.packagingKind ? { packaging: traits.packagingKind } : {}),
    ...(traits.handlingClass ? { handlingClass: traits.handlingClass } : {}),
    fragilityLevel: fragile ? 'HIGH' : 'NONE',
    fragile,
    ...(traits.keepUpright ? { keepUpright: true } : {}),
  }
}
