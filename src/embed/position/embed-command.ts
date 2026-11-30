import type { Locale } from '@/lib/i18n'

/**
 * Lệnh app mobile gửi cho bản nhúng khung 3D kho qua `window.__lmEmbed(command)` (WebView). Nguồn dữ liệu là dữ liệu **thô**: DTO phiên
 * xếp của máy chủ (`GET /api/warehouse/tasks/{tripId}` hoặc `…/plan`) hay `ResultSceneSource` của kho mẫu — bản nhúng tự dựng scene bằng
 * chính hàm của web, nên app không phải chép lại phép đổi DTO → scene.
 */
export type EmbedSource =
  | { readonly kind: 'server'; readonly session: unknown }
  | { readonly kind: 'mock'; readonly trip: unknown; readonly revision: unknown; readonly vehicleBodyStyle?: string }

export type EmbedCommand = {
  readonly kind: 'render'
  readonly locale: Locale
  /** `loading`: phiên xếp, làm nổi kiện cần xếp; `preview`: xem phương án, chọn kiện. */
  readonly mode: 'loading' | 'preview'
  readonly source: EmbedSource
  /** `loading`: mã chỗ xếp máy chủ (server) hoặc mã kiện scene (mock); `preview` bỏ qua. */
  readonly currentId: string | null
  /** `loading` + mock: mã kiện scene bị bỏ lại kho; server tự suy từ kết quả `DAMAGED` của phiên. */
  readonly leftOutIds: readonly string[]
  /** `preview`: mã chỗ xếp máy chủ đang chọn. */
  readonly selectedId: string | null
}

/** `sourceKey`: chuỗi JSON của nguồn — hai lệnh cùng nguồn dùng lại scene đã dựng (không dựng lại, camera không nhảy). */
export type ParsedEmbedCommand = EmbedCommand & { readonly sourceKey: string }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isIdOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string'

function sourceOf(value: unknown): EmbedSource | null {
  if (!isObject(value)) return null
  if (value.kind === 'server') return { kind: 'server', session: value.session }
  if (value.kind !== 'mock') return null
  const style = typeof value.vehicleBodyStyle === 'string' ? { vehicleBodyStyle: value.vehicleBodyStyle } : {}
  return { kind: 'mock', trip: value.trip, revision: value.revision, ...style }
}

/** Lệnh sai dạng (dữ liệu từ ngoài trang) là `null`: bản nhúng bỏ qua, không ném lỗi. */
export function parseEmbedCommand(raw: unknown): ParsedEmbedCommand | null {
  if (!isObject(raw) || raw.kind !== 'render') return null
  const { locale, mode, currentId, selectedId, leftOutIds } = raw
  if (locale !== 'vi' && locale !== 'en') return null
  if (mode !== 'loading' && mode !== 'preview') return null
  if (!isIdOrNull(currentId) || !isIdOrNull(selectedId)) return null
  if (!Array.isArray(leftOutIds) || !leftOutIds.every((id): id is string => typeof id === 'string')) return null
  const source = sourceOf(raw.source)
  if (source === null) return null
  return { kind: 'render', locale, mode, source, currentId, selectedId, leftOutIds, sourceKey: JSON.stringify(raw.source) }
}
