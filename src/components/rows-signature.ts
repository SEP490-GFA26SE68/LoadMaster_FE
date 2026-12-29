/** Mã của riêng dữ liệu khi bảng không khai `getRowId` — lúc đó mã dòng chỉ là vị trí, không nói được tập dòng đã đổi. */
function ownId(original: unknown): string | null {
  if (typeof original !== 'object' || original === null || !('id' in original)) return null
  return typeof original.id === 'string' || typeof original.id === 'number' ? String(original.id) : null
}

/**
 * Chữ ký của các dòng **đang hiện**, theo thứ tự: đổi trang, lọc, sắp xếp cho chữ ký khác; đọc lại cùng các dòng (dù là object mới, dù ô
 * bên trong đổi) thì không. `null` là không có mã nào đáng tin để so.
 */
export function rowsSignature(rows: readonly { id: string; original: unknown }[], keyed: boolean): string | null {
  const ids = rows.map((row) => (keyed ? row.id : ownId(row.original)))
  return ids.includes(null) ? null : JSON.stringify(ids)
}
