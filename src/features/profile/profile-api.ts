/**
 * Hàm → endpoint backend (FE-0-09), theo nguồn của phiên đang đăng nhập (kho mẫu hay máy chủ).
 *   saveProfile    → PUT /api/users/me
 *   changePassword → POST /api/users/me/change-password
 *   isIncorrectPassword → không gọi BE (đọc mã lỗi)
 */

import { api, isApiError } from '@/lib/api-client'
import type { AuthSource } from '@/lib/backend-config'
import { getMockDb, isMockDbError } from '@/lib/mock-db'
import { phoneDigits } from '@/lib/phone'

/**
 * Lớp gọi API của màn Hồ sơ (LM-096, D-42) — nơi duy nhất của màn biết về kho và máy chủ. Cả hai sửa đúng người của phiên đang
 * đăng nhập, không nhận mã người dùng từ màn.
 */

/** `phoneChanged`: số điện thoại trong form khác số đang có — máy chủ chỉ nhận số khi người dùng thật sự sửa nó. */
export type ProfileEdit = { fullName: string; phone: string; phoneChanged: boolean }
export type SavedProfile = { fullName: string; phone: string }

// PUT /api/users/me
export async function saveProfile({ fullName, phone, phoneChanged }: ProfileEdit, source: AuthSource): Promise<SavedProfile> {
  if (source === 'mock') return getMockDb().updateProfile({ fullName, phone })
  // Máy chủ: số `null` là giữ nguyên số đang có, kể cả số lưu ở dạng app không kiểm được
  await api().put('/api/users/me', { body: { fullName, phoneNumber: phoneChanged ? phoneDigits(phone) : null } })
  return { fullName, phone }
}

export type PasswordChange = { currentPassword: string; nextPassword: string }

// POST /api/users/me/change-password
export async function changePassword({ currentPassword, nextPassword }: PasswordChange, source: AuthSource): Promise<void> {
  if (source === 'mock') return getMockDb().changePassword(currentPassword, nextPassword)
  await api().post('/api/users/me/change-password', { body: { currentPassword, newPassword: nextPassword } })
}

/** Mật khẩu hiện tại sai: màn báo lỗi tại ô "Mật khẩu hiện tại", không báo chung. */
// không gọi BE (đọc mã lỗi)
export function isIncorrectPassword(error: unknown): boolean {
  return (isMockDbError(error) || isApiError(error)) && error.code === 'PASSWORD_INCORRECT'
}
