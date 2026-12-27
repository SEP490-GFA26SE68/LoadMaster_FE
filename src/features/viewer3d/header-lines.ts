/**
 * Chữ của khối tiêu đề trên thanh Planner. `<h1>` là tên tuyến từ 1.680 px; hẹp hơn, hoặc chuyến không có tên riêng, là mã chuyến. Dòng
 * dưới chỉ ghi mã mà `<h1>` ở bề rộng đó chưa nói (`wide` từ 1.680 px, `narrow` hẹp hơn); `null` là không có gì để ghi. Tên trống hoặc
 * chính là mã chuyến không phải tên riêng.
 */
export function headerLines(tripId: string, title: string | undefined, revisionId: string | null): {
  route: string | null; wide: string | null; narrow: string | null
} {
  const name = title?.trim() ?? ''
  const route = name === '' || name.toLowerCase() === tripId.trim().toLowerCase() ? null : name
  if (route === null) return { route, wide: revisionId, narrow: revisionId }
  return { route, wide: revisionId === null ? tripId : `${tripId} · ${revisionId}`, narrow: revisionId }
}
