/** Trạng thái đọc của một dòng "Công việc của bạn". */
export type WorkQuery = { readonly isPending: boolean; readonly error: unknown }

/** Dòng đọc nhiều truy vấn: còn một lượt đang tải là đang tải, một lượt lỗi là lỗi. */
export function allOf(...queries: readonly WorkQuery[]): WorkQuery {
  const error = queries.find((query) => query.error)?.error ?? null
  return { isPending: error === null && queries.some((query) => query.isPending), error }
}
