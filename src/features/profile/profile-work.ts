/** Phép tính thuần của thẻ "Công việc của bạn" (Hồ sơ). */

/** Kỳ lương "YYYY-MM" của một ngày, theo giờ của máy như màn Phiếu lương. */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function previousMonth(period: string): string {
  const [year = 0, month = 1] = period.split('-').map(Number)
  return monthOf(new Date(year, month - 2, 1))
}

/** Danh sách chưa đọc xong thì chưa có số. */
export function countWhere<T>(items: readonly T[] | undefined, matches: (item: T) => boolean): number | undefined {
  return items?.filter(matches).length
}

export function isOpenTicket({ status }: { readonly status: string }): boolean {
  return status !== 'RESOLVED' && status !== 'CLOSED'
}

/** Bước của đơn dùng thử đang chờ chính vai trò này: quản lý nền tảng duyệt, quản trị hệ thống tạo tài khoản. */
export function trialStatusFor(role: 'systemManager' | 'systemAdmin') {
  return role === 'systemManager' ? ('PENDING' as const) : ('PENDING_ADMIN_CREATION' as const)
}
