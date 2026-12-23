import type { PackageInstance } from '@/domain/cargo'
import { createSpatialGrid, gt, overlaps, roundCm, roundKg, type Box, type OrientationCode, type PlacedDimensions } from '@/domain/geometry'
import { obstacleToBox, placementToBox, type PackagePlacement, type VehicleConfig } from '@/domain/models'

export type Orientation = { readonly code: OrientationCode; readonly dims: PlacedDimensions }
type StackedBox = { readonly instance: PackageInstance; readonly box: Box; loadAboveKg: number }
type Stack = { readonly xCm: number; readonly yCm: number; readonly boxes: StackedBox[] }
type Wall = { readonly xCm: number; depthCm: number; nextYCm: number; readonly stacks: Stack[] }
type Spot = { readonly box: Box; readonly code: OrientationCode; readonly stack?: Stack }

/**
 * Kiện ghim (FE-BL-02): hộp cố định đã có chỗ. Với bộ xếp nó là vật cản — kiện khác không đè lên, không chồng lên — nhưng khối lượng
 * của nó tính vào tải trọng như mọi kiện, và placement của nó nằm đầu danh sách kết quả, giữ nguyên.
 */
export type FixedCargo = { readonly weightKg: number; readonly placement: PackagePlacement }

/**
 * Một dải xếp dọc thùng, bắt đầu ở `startXCm`: giữ vách đang xếp. Vách đã qua không quay lại. `misses` nhớ dạng kiện đã thử mà dải
 * không còn chỗ: chỗ trống trong dải chỉ ít đi, nên kiện cùng dạng tới sau không cần dò lại cho tới khi dải nhận thêm kiện (đỉnh cột
 * mới là chỗ chồng mới).
 */
export type Lane = { wall: Wall; readonly misses: Map<string, boolean> }
/** Kết quả một lần tìm chỗ: đã xếp, hoặc không có chỗ trong dải (`stackingRejected`: có chỗ chồng nhưng luật xếp chồng không cho). */
export type Outcome = { readonly placed: boolean; readonly stackingRejected: boolean }
export type ShelfOptions = {
  /** Mở cột mới trên sàn trước khi xếp chồng. */
  readonly lowCenterOfGravity: boolean
  /** Trần chiều cao của hàng, cm; vắng thì tới nóc thùng. */
  readonly maxHeightCm?: number
  readonly fixed?: readonly FixedCargo[]
}

function boxOf(xCm: number, yCm: number, zCm: number, dims: PlacedDimensions): Box {
  return { xCm, yCm, zCm, lengthCm: dims.placedLengthCm, widthCm: dims.placedWidthCm, heightCm: dims.placedHeightCm }
}

function wallAt(xCm: number): Wall {
  return { xCm, depthCm: 0, nextYCm: 0, stacks: [] }
}

/**
 * Cơ chế xếp kệ của mock (Spec mục 11: "shelf/row packing đơn giản"), không phải bộ tối ưu: trong một dải, vách theo X từ trong ra
 * cửa, trong vách các cột theo Y, trong cột chồng theo Z. Kiện chỉ chồng lên kiện đỉnh cột khi đáy nằm gọn trong đáy kiện đó
 * (tỷ lệ đỡ 1, tải dồn đúng một cột), và phải đúng `stackable`, `maxTopLoadKg`, `maxStackCount` của cả cột. Không đè vật cản
 * (cột trên sàn nhảy qua vật cản theo Y), không đè kiện khác, không vượt biên. Vách mới chỉ mở khi có kiện đặt được vào nó.
 *
 * Tải trục không chặn kiện nào lên xe: nó là số tham khảo của phương án.
 *
 * `fixed` (FE-BL-02): kiện ghim — vật cản cho việc tìm chỗ, đã nằm sẵn trong `placements` và trong khối lượng đã xếp. Vách
 * trống bị kiện ghim chắn kín thì nhảy tới mép sau của kiện ghim (`skipFixed`), không bỏ dải.
 */
export function createShelves(vehicle: VehicleConfig, { lowCenterOfGravity, maxHeightCm = vehicle.innerHeightCm, fixed = [] }: ShelfOptions) {
  const grid = createSpatialGrid([])
  const fixedBoxes = fixed.map(({ placement }) => placementToBox(placement))
  const obstacles = [...vehicle.obstacles.map(obstacleToBox), ...fixedBoxes]
  const placements: PackagePlacement[] = fixed.map(({ placement }) => ({ ...placement, pinned: true }))
  let usedKg = roundKg(fixed.reduce((sum, { weightKg }) => sum + weightKg, 0))

  const inside = (box: Box) =>
    !gt(box.xCm + box.lengthCm, vehicle.innerLengthCm) &&
    !gt(box.yCm + box.widthCm, vehicle.innerWidthCm) &&
    !gt(box.zCm + box.heightCm, maxHeightCm)
  const free = (box: Box) =>
    inside(box) && !obstacles.some((obstacle) => overlaps(obstacle, box)) && grid.queryAabb(box).length === 0

  function floorSpot(wall: Wall, orientations: readonly Orientation[]): Spot | undefined {
    for (const { code, dims } of orientations) {
      let yCm = wall.nextYCm
      for (;;) {
        const box = boxOf(wall.xCm, yCm, 0, dims)
        if (!inside(box)) break
        const blocking = obstacles.filter((obstacle) => overlaps(obstacle, box))
        if (blocking.length === 0) {
          if (grid.queryAabb(box).length === 0) return { box, code }
          break
        }
        yCm = Math.max(...blocking.map((obstacle) => obstacle.yCm + obstacle.widthCm))
      }
    }
    return undefined
  }

  function topSpot(wall: Wall, instance: PackageInstance, orientations: readonly Orientation[]): { spot?: Spot; stackingRejected: boolean } {
    let stackingRejected = false
    for (const stack of wall.stacks) {
      const top = stack.boxes.at(-1)
      if (top === undefined) continue
      const layers = stack.boxes.length + 1
      const breaksRules =
        !top.instance.stackable ||
        stack.boxes.some(({ loadAboveKg, instance: below }) => gt(loadAboveKg + instance.weightKg, below.maxTopLoadKg)) ||
        [...stack.boxes.map((stacked) => stacked.instance), instance].some(({ maxStackCount }) => maxStackCount !== undefined && layers > maxStackCount)
      for (const { code, dims } of orientations) {
        if (gt(dims.placedLengthCm, top.box.lengthCm) || gt(dims.placedWidthCm, top.box.widthCm)) continue
        const box = boxOf(stack.xCm, stack.yCm, top.box.zCm + top.box.heightCm, dims)
        if (!free(box)) continue
        if (breaksRules) stackingRejected = true
        else return { spot: { box, code, stack }, stackingRejected }
      }
    }
    return { stackingRejected }
  }

  /** Vách trống kế tiếp nằm sau mép sau của kiện ghim đang chắn vách `wall`; không còn thì `undefined`. */
  function skipFixed(wall: Wall): Wall | undefined {
    const ahead = fixedBoxes.map((box) => box.xCm + box.lengthCm).filter((endXCm) => gt(endXCm, wall.xCm) && !gt(endXCm, vehicle.innerLengthCm))
    return ahead.length === 0 ? undefined : wallAt(Math.min(...ahead))
  }

  function place(wall: Wall, instance: PackageInstance, { box, code, stack }: Spot): void {
    grid.update(instance.packageInstanceId, box)
    usedKg = roundKg(usedKg + instance.weightKg)
    wall.depthCm = Math.max(wall.depthCm, box.lengthCm)
    if (stack) {
      for (const below of stack.boxes) below.loadAboveKg += instance.weightKg
      stack.boxes.push({ instance, box, loadAboveKg: 0 })
    } else {
      wall.stacks.push({ xCm: box.xCm, yCm: box.yCm, boxes: [{ instance, box, loadAboveKg: 0 }] })
      wall.nextYCm = box.yCm + box.widthCm
    }
    placements.push({
      packageInstanceId: instance.packageInstanceId,
      orientation: code,
      xCm: roundCm(box.xCm),
      yCm: roundCm(box.yCm),
      zCm: roundCm(box.zCm),
      placedLengthCm: box.lengthCm,
      placedWidthCm: box.widthCm,
      placedHeightCm: box.heightCm,
      loadingOrder: placements.length + 1,
      unloadingOrder: 0,
      supportRatio: 1,
      constraintWarnings: [],
    })
  }

  return {
    placements,
    usedKg: () => usedKg,
    lane: (startXCm: number): Lane => ({ wall: wallAt(startXCm), misses: new Map() }),
    /** Tìm chỗ trong vách đang xếp của dải, không có thì ở một vách mới ngay sau nó. */
    attempt(lane: Lane, instance: PackageInstance, orientations: readonly Orientation[]): Outcome {
      // Mọi thứ quyết định một kiện có chỗ hay không ngoài trạng thái của dải: kích thước theo từng hướng, khối lượng, số tầng tối đa.
      // Chỉ dựng khoá khi dải đã có lần hụt — lượt xếp vừa hết thì không tốn gì.
      const shape = () => `${instance.lengthCm}|${instance.widthCm}|${instance.heightCm}|${instance.weightKg}|${instance.maxStackCount}|${orientations.map(({ code }) => code).join()}`
      const miss = lane.misses.size > 0 ? lane.misses.get(shape()) : undefined
      if (miss !== undefined) return { placed: false, stackingRejected: miss }
      let stackingRejected = false
      let wall: Wall | undefined = lane.wall
      let opened = false
      while (wall !== undefined) {
        const onTop = topSpot(wall, instance, orientations)
        stackingRejected ||= onTop.stackingRejected
        const spot = lowCenterOfGravity ? (floorSpot(wall, orientations) ?? onTop.spot) : (onTop.spot ?? floorSpot(wall, orientations))
        if (spot) {
          lane.wall = wall
          lane.misses.clear()
          place(wall, instance, spot)
          return { placed: true, stackingRejected }
        }
        // Vách trống mà vẫn không vừa thì vách mới ngay sau cũng không vừa: chỉ còn kiện ghim chắn kín vách là có lối tiếp (sau mép nó).
        // Vách đã có kiện thì thử đúng một vách mới ngay sau nó.
        if (wall.stacks.length === 0) wall = skipFixed(wall)
        else if (!opened) {
          opened = true
          wall = wallAt(wall.xCm + wall.depthCm)
        } else wall = undefined
      }
      lane.misses.set(shape(), stackingRejected)
      return { placed: false, stackingRejected }
    },
  }
}
