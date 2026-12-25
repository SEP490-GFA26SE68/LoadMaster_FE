/**
 * Đóng hộp chạy thì con trỏ về chỗ bấm tiếp được của màn: nút hay liên kết của dải một dòng (`RunBackgroundBar`), không có dải thì nút đầu
 * tiên còn bấm được của vùng. Hộp chạy không có `Dialog.Trigger` nên Radix không trả con trỏ về đâu cả, và nút đã mở hộp thường đang mờ.
 */
export function returnToRunControls(event: Event, region: HTMLElement | null) {
  const next = region?.querySelector<HTMLElement>('[data-run-bar] button, [data-run-bar] a') ?? region?.querySelector<HTMLElement>('button:enabled')
  if (!next) return
  event.preventDefault()
  next.focus()
}
