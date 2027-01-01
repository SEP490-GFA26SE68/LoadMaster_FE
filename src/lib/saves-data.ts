/** Người dùng bật tiết kiệm dữ liệu ở trình duyệt: không tải trước, không tải phần nặng khi chưa cần. */
export function savesData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return connection?.saveData === true
}
