import type { Box } from './box'
import { EPSILON } from './numeric'

export type SpatialEntry = { id: string; box: Box }

export type SpatialQueryOptions = {
  /** Bỏ qua hộp có ID này — khi kiểm một hộp đã nằm trong lưới với các hộp còn lại. */
  excludeId?: string
}

export type SpatialGrid = {
  /** ID các hộp chồng lấn thật sự với `query` (Spec 7.2), theo thứ tự thêm vào. */
  queryAabb(query: Box, options?: SpatialQueryOptions): string[]
  /** ID các hộp có mặt trên chạm đáy `query` trong `CONTACT_TOLERANCE_CM` và đáy giao nhau thật trên X–Y. */
  queryBelow(query: Box, options?: SpatialQueryOptions): string[]
  /** ID các hộp có đáy chạm mặt trên `query` trong `CONTACT_TOLERANCE_CM` và đáy giao nhau thật trên X–Y. */
  queryAbove(query: Box, options?: SpatialQueryOptions): string[]
  /**
   * ID các hộp nằm hẳn phía cửa sau (+X) tính từ mặt sau `query` và có mặt cắt Y–Z giao nhau thật
   * với `query` — những hộp có thể chắn đường dỡ thẳng ra cửa. Chỉ chạm cạnh bên/trên thì không tính.
   */
  queryRearCorridor(query: Box, options?: SpatialQueryOptions): string[]
  /** Đặt lại hộp của một ID (thêm mới nếu chưa có). Dùng khi editor commit một lần kéo/xoay. */
  update(id: string, box: Box): void
  /** Gỡ hộp khỏi mọi truy vấn. ID lạ thì không làm gì. */
  remove(id: string): void
}

/** Cạnh ô lưới mặc định theo X và Y, cm. Đủ nhỏ so với thùng 600 × 240 cm, đủ lớn so với kiện thường gặp. */
export const DEFAULT_GRID_CELL_CM = 50

/** Khe hở tối đa giữa hai mặt vẫn coi là tiếp xúc (đỡ nhau), cm — bằng 2 mm của editor trước đây. */
export const CONTACT_TOLERANCE_CM = 0.2

/** Dung sai tiếp xúc kể cả sai số dấu phẩy động, và bề dày lát Z chứa mọi mặt chạm được một mặt phẳng. */
const CONTACT_REACH_CM = CONTACT_TOLERANCE_CM + EPSILON
const CONTACT_SLAB_CM = 2 * CONTACT_REACH_CM + EPSILON

/**
 * Số ô mỗi trục có khoá riêng, nửa mỗi phía gốc toạ độ: khoá của một ô là một số nguyên 30 bit. Hộp ở xa hơn dồn vào ô ngoài
 * cùng — kết quả vẫn đúng vì ứng viên được lọc chính xác, chỉ phải xét nhiều hơn.
 */
const CELLS_PER_AXIS = 1024

/** Một hộp trong lưới. Sáu mép tính sẵn để vòng xét ứng viên chỉ còn phép so số. */
type GridItem = {
  id: string
  /** Thứ tự thêm vào; dời hộp không đổi. */
  order: number
  /** Lượt truy vấn gần nhất đã xét hộp này: hộp nằm ở nhiều ô nhưng mỗi lượt chỉ xét một lần. */
  seenAt: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

type Buckets = Map<number, GridItem[]>

function dropFrom(buckets: Buckets, key: number, item: GridItem) {
  const bucket = buckets.get(key)!
  const last = bucket.pop()!
  if (last !== item) bucket[bucket.indexOf(item)] = last
}

function addTo(buckets: Buckets, key: number, item: GridItem) {
  const bucket = buckets.get(key)
  if (bucket) bucket.push(item)
  else buckets.set(key, [item])
}

function idsInOrder(found: GridItem[]): string[] {
  if (found.length > 1) found.sort((a, b) => a.order - b.order)
  return found.map((item) => item.id)
}

/**
 * Lưới đều ba chiều: mỗi hộp đăng ký vào mọi ô nó chiếm, truy vấn chỉ xét hộp trong các ô liên quan rồi lọc chính xác.
 * Hành lang dỡ chạy suốt chiều dài thùng nên hỏi các **cột** Y–Z (mọi hộp cùng ô Y–Z, bất kể X) thay vì từng ô dọc X.
 *
 * Cổng đo constraint engine nằm ở các vòng xét ứng viên dưới đây: chúng so thẳng với mép đã cộng, trừ sẵn `EPSILON` thay vì gọi
 * `lt` / `gt` cho từng hộp — cùng phép tính, cùng kết quả (`a < b - EPSILON`, `a > b + EPSILON`).
 */
export function createSpatialGrid(entries: readonly SpatialEntry[], cellCm = DEFAULT_GRID_CELL_CM): SpatialGrid {
  const items = new Map<string, GridItem>()
  const cells: Buckets = new Map()
  const columns: Buckets = new Map()
  /** Mặt xa nhất về phía cửa trong số các hộp đã thêm; chỉ tăng. Hộp tới sát đó thì không còn gì chắn lối ra. */
  let farthestEndXCm = -Infinity
  /** Chỉ tăng: gỡ rồi thêm hộp khác không làm trùng thứ tự với hộp đang có. */
  let nextOrder = 0
  let lookup = 0

  function cellOf(cm: number): number {
    return Math.min(CELLS_PER_AXIS - 1, Math.max(0, Math.floor(cm / cellCm) + CELLS_PER_AXIS / 2))
  }

  function forEachBucket(item: GridItem, visit: (buckets: Buckets, key: number, item: GridItem) => void) {
    const fromX = cellOf(item.minX), toX = cellOf(item.maxX - EPSILON)
    const fromZ = cellOf(item.minZ), toZ = cellOf(item.maxZ - EPSILON)
    if (!(fromX <= toX)) return
    for (let y = cellOf(item.minY), toY = cellOf(item.maxY - EPSILON); y <= toY; y++) {
      for (let z = fromZ; z <= toZ; z++) {
        const column = y * CELLS_PER_AXIS + z
        visit(columns, column, item)
        for (let x = fromX; x <= toX; x++) visit(cells, (x * CELLS_PER_AXIS + y) * CELLS_PER_AXIS + z, item)
      }
    }
  }

  /** Hộp trong lát Z [fromZCm, toZCm) có đáy giao thật với đáy `query` trên X–Y và mép Z thoả `meetsZ`, theo thứ tự thêm vào. */
  function matching(query: Box, fromZCm: number, toZCm: number, excludeId: string | undefined, meetsZ: (item: GridItem) => boolean): string[] {
    const { xCm, yCm } = query
    const endXCm = xCm + query.lengthCm, endYCm = yCm + query.widthCm
    const aboveMinX = xCm + EPSILON, belowMaxX = endXCm - EPSILON
    const aboveMinY = yCm + EPSILON, belowMaxY = endYCm - EPSILON
    const fromY = cellOf(yCm), toY = cellOf(belowMaxY)
    const fromZ = cellOf(fromZCm), toZ = cellOf(toZCm - EPSILON)
    const excluded = excludeId === undefined ? undefined : items.get(excludeId)
    const found: GridItem[] = []
    lookup++
    for (let x = cellOf(xCm), toX = cellOf(belowMaxX); x <= toX; x++) {
      for (let y = fromY; y <= toY; y++) {
        for (let z = fromZ; z <= toZ; z++) {
          const bucket = cells.get((x * CELLS_PER_AXIS + y) * CELLS_PER_AXIS + z)
          if (!bucket) continue
          for (let i = 0; i < bucket.length; i++) {
            const item = bucket[i]!
            if (item.seenAt === lookup) continue
            item.seenAt = lookup
            if (
              item.minX < belowMaxX && item.maxX > aboveMinX && item.minY < belowMaxY && item.maxY > aboveMinY &&
              item !== excluded && meetsZ(item)
            ) found.push(item)
          }
        }
      }
    }
    return idsInOrder(found)
  }

  function queryRearCorridor(query: Box, options?: SpatialQueryOptions): string[] {
    const rearFaceXCm = query.xCm + query.lengthCm
    if (!(farthestEndXCm > rearFaceXCm + EPSILON)) return []
    const behindRearFace = rearFaceXCm - EPSILON
    const { yCm, zCm } = query
    const aboveMinY = yCm + EPSILON, belowMaxY = yCm + query.widthCm - EPSILON
    const aboveMinZ = zCm + EPSILON, belowMaxZ = zCm + query.heightCm - EPSILON
    const fromZ = cellOf(zCm), toZ = cellOf(belowMaxZ)
    const excluded = options?.excludeId === undefined ? undefined : items.get(options.excludeId)
    const found: GridItem[] = []
    lookup++
    for (let y = cellOf(yCm), toY = cellOf(belowMaxY); y <= toY; y++) {
      for (let z = fromZ; z <= toZ; z++) {
        const column = columns.get(y * CELLS_PER_AXIS + z)
        if (!column) continue
        for (let i = 0; i < column.length; i++) {
          const item = column[i]!
          // Hộp bắt đầu trước mặt sau của `query` không nằm trên lối ra; so trước tiên vì nó loại khoảng nửa số hộp của cột.
          if (item.minX < behindRearFace || item.seenAt === lookup) continue
          item.seenAt = lookup
          if (
            item.minY < belowMaxY && item.maxY > aboveMinY && item.minZ < belowMaxZ && item.maxZ > aboveMinZ && item !== excluded
          ) found.push(item)
        }
      }
    }
    return idsInOrder(found)
  }

  function update(id: string, { xCm, yCm, zCm, lengthCm, widthCm, heightCm }: Box) {
    const stored = items.get(id)
    if (stored) forEachBucket(stored, dropFrom)
    const item = {
      id, order: stored?.order ?? nextOrder++, seenAt: 0,
      minX: xCm, maxX: xCm + lengthCm, minY: yCm, maxY: yCm + widthCm, minZ: zCm, maxZ: zCm + heightCm,
    }
    items.set(id, item)
    farthestEndXCm = Math.max(farthestEndXCm, item.maxX)
    forEachBucket(item, addTo)
  }

  for (const { id, box } of entries) update(id, box)

  return {
    queryAabb: (query, options) => {
      const topZCm = query.zCm + query.heightCm
      const aboveMinZ = query.zCm + EPSILON, belowMaxZ = topZCm - EPSILON
      return matching(query, query.zCm, topZCm, options?.excludeId, (item) => item.minZ < belowMaxZ && item.maxZ > aboveMinZ)
    },
    queryBelow: (query, options) => {
      const { zCm } = query, from = zCm - CONTACT_REACH_CM
      return matching(query, from, from + CONTACT_SLAB_CM, options?.excludeId, (item) => Math.abs(zCm - item.maxZ) <= CONTACT_REACH_CM)
    },
    queryAbove: (query, options) => {
      const topZCm = query.zCm + query.heightCm, from = topZCm - CONTACT_REACH_CM
      return matching(query, from, from + CONTACT_SLAB_CM, options?.excludeId, (item) => Math.abs(item.minZ - topZCm) <= CONTACT_REACH_CM)
    },
    queryRearCorridor,
    update,
    remove: (id) => {
      const stored = items.get(id)
      if (!stored) return
      forEachBucket(stored, dropFrom)
      items.delete(id)
    },
  }
}
