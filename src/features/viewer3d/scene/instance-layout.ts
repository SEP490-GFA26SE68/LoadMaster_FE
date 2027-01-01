import type { ScenePlacement } from '@/features/viewer3d/scene-input'

/**
 * GPU slots are a private index, never the order of a filtered UI list. Chỗ đi theo bước xếp rồi theo mã: lượt xếp chỉ phải vẽ các chỗ đầu
 * (`shownCount`), kiện chưa tới bước không tốn đỉnh nào.
 */
export function createInstanceLayout(placements: readonly ScenePlacement[]) {
  const placementById = new Map(placements.map((placement) => [placement.id, placement]))
  if (placementById.size !== placements.length) throw new Error('Mã kiện trong scene bị trùng')
  const instanceToPlacementId = [...placements].sort((a, b) => a.step - b.step || (a.id < b.id ? -1 : 1)).map((placement) => placement.id)
  const placementIdToInstance = new Map(instanceToPlacementId.map((id, index) => [id, index]))
  return { instanceToPlacementId, placementIdToInstance, placementById }
}

export type InstanceLayout = ReturnType<typeof createInstanceLayout>

/** Số chỗ phải vẽ: chỗ cuối cùng còn hiện cộng một. Lượt dỡ rút kiện ở giữa, nên chỗ ẩn đứng trước đó vẫn nằm trong số này. */
export function shownCount<T>(slots: readonly T[], shown: (slot: T) => boolean): number {
  return slots.findLastIndex(shown) + 1
}

export function sameGeometry(a: ScenePlacement | undefined, b: ScenePlacement): boolean {
  return a !== undefined && a.position.x === b.position.x && a.position.y === b.position.y &&
    a.position.z === b.position.z && a.lengthCm === b.lengthCm &&
    a.widthCm === b.widthCm && a.heightCm === b.heightCm
}

export function cargoVisibility(placement: ScenePlacement, step: number, sliceCm: number) {
  if (placement.step > step) return 'hidden'
  return placement.position.x + placement.lengthCm > sliceCm ? 'dim' : 'opaque'
}
