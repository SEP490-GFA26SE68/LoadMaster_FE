import { useAuthSafe } from '@/features/auth/AuthProvider'

/** Chỉ quản trị hệ thống tạo, sửa công ty và tài khoản quản trị của công ty; quản lý nền tảng mở cùng màn để xem. */
export function useCompanyWriter(): boolean {
  return useAuthSafe()?.user?.role === 'systemAdmin'
}
