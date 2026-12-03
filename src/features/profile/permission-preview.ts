/** Số quyền tối đa thẻ Quyền của Hồ sơ hiện trước khi phải bấm mở thêm. */
export const PREVIEW_LIMIT = 8

/** Các khu vực đầu vừa trong `PREVIEW_LIMIT` quyền (luôn có ít nhất một khu vực). */
export function leadingGroups<Group extends { readonly granted: readonly unknown[] }>(groups: readonly Group[]): readonly Group[] {
  let shown = 0
  const end = groups.findIndex(({ granted }, index) => {
    shown += granted.length
    return index > 0 && shown > PREVIEW_LIMIT
  })
  return end === -1 ? groups : groups.slice(0, end)
}
