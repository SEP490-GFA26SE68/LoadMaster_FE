/**
 * Bao bì của kiện, khai ở form kiện (tuỳ chọn). Chỉ dùng cho gợi ý quy tắc xếp hàng và hình của kiện ở khung 3D: không vào phép tính,
 * request tối ưu hay luật nào. Vắng là chưa khai, app không tự đoán. Tên khớp enum của máy chủ.
 */
export const PACKAGING_KINDS = ['CARTON_3PLY', 'CARTON_5PLY', 'WOOD_CRATE', 'PALLET', 'FOAM_BOX', 'SOFT_BAG'] as const

export type PackagingKind = (typeof PACKAGING_KINDS)[number]

const PACKAGING_KIND_SET: ReadonlySet<string> = new Set(PACKAGING_KINDS)

/** Đọc bao bì từ dữ liệu ngoài (máy chủ): giá trị lạ, trống hay vắng là `undefined`, tức chưa khai. */
export function parsePackagingKind(value: unknown): PackagingKind | undefined {
  return typeof value === 'string' && PACKAGING_KIND_SET.has(value) ? (value as PackagingKind) : undefined
}
