/** Phần của một kiện mà phép tra cần. */
type Indexed = { id: string; step: number }
type PlacementIndex = { byId: Map<string, Indexed>; byStep: Map<number, Indexed> }

/** Bảng tra giữ theo chính mảng: mảng chỗ xếp bất biến, đổi phương án hay chỉnh tay là một mảng mới. */
const indexes = new WeakMap<readonly Indexed[], PlacementIndex>()

function indexOf(placements: readonly Indexed[]): PlacementIndex {
  const known = indexes.get(placements)
  if (known) return known
  const index: PlacementIndex = { byId: new Map(), byStep: new Map() }
  for (const placement of placements) {
    // Trùng mã hay trùng bước thì giữ kiện đứng trước, như `find`
    if (!index.byId.has(placement.id)) index.byId.set(placement.id, placement)
    if (!index.byStep.has(placement.step)) index.byStep.set(placement.step, placement)
  }
  indexes.set(placements, index)
  return index
}

/** Kiện mang mã này; cùng kết quả với `placements.find((p) => p.id === id)` mà không quét cả nghìn kiện ở mỗi bước phát. */
export function placementById<P extends Indexed>(placements: readonly P[], id: string | null | undefined): P | undefined {
  return id == null ? undefined : indexOf(placements).byId.get(id) as P | undefined
}

/** Kiện của một bước xếp; cùng kết quả với `placements.find((p) => p.step === step)`. */
export function placementAtStep<P extends Indexed>(placements: readonly P[], step: number): P | undefined {
  return indexOf(placements).byStep.get(step) as P | undefined
}
