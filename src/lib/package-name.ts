/**
 * Tên riêng của kiện để hiện cạnh mã in trên nhãn. Kiện không có tên thì các lớp dữ liệu lấy chính mã làm tên; màn đã có mã rồi nên trả
 * `null` để không in một mã hai lần.
 */
export function ownPackageName(code: string | null, name: string | null | undefined): string | null {
  const own = name?.trim()
  if (!own || own.toLowerCase() === code?.trim().toLowerCase()) return null
  return own
}

/** "mã · tên", hoặc chỉ mã khi kiện không có tên riêng. */
export function packageText(code: string, name: string | null | undefined): string {
  const own = ownPackageName(code, name)
  return own === null ? code : `${code} · ${own}`
}
