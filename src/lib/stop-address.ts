const comparable = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Địa chỉ cần in cạnh tên điểm giao: `null` khi địa chỉ trống hoặc trùng tên (không phân biệt hoa thường và khoảng trắng thừa). Máy chủ hay
 * lấy chính địa chỉ làm tên điểm; in cả hai là in một dòng hai lần. Khác dấu là khác chữ, vẫn in.
 */
export function addressBesideName(name: string | null | undefined, address: string | null | undefined): string | null {
  const shown = address?.trim() ?? ''
  return shown === '' || comparable(shown) === comparable(name ?? '') ? null : shown
}
