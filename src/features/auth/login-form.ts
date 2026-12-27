import { z } from 'zod'
import type { MessageKey, TFunction } from '@/lib/i18n'
import { AuthError, type AuthErrorCode } from './auth-api'

/**
 * Schema giữ key từ điển thay vì câu chữ; màn dịch lúc hiển thị, nên đổi ngôn ngữ
 * khi lỗi đang hiện thì lỗi cũng đổi theo mà không phải kiểm tra lại form.
 */
const FIELD_ERRORS = {
  emailRequired: 'auth.login.emailRequired',
  emailInvalid: 'auth.login.emailInvalid',
  passwordRequired: 'auth.login.passwordRequired',
} as const satisfies Record<string, MessageKey>

export const loginSchema = z.object({
  email: z.string().min(1, FIELD_ERRORS.emailRequired).email(FIELD_ERRORS.emailInvalid),
  password: z.string().min(1, FIELD_ERRORS.passwordRequired),
})

export type LoginValues = z.infer<typeof loginSchema>

export function translateFieldError(t: TFunction, message: string | undefined): string | undefined {
  const key = Object.values(FIELD_ERRORS).find((candidate) => candidate === message)
  return key ? t(key) : undefined
}

export const AUTH_ERRORS = {
  'invalid-credentials': 'auth.login.invalidCredentials',
  'account-suspended': 'auth.login.accountSuspended',
  'role-unknown': 'auth.login.roleUnknown',
  'password-change-required': 'auth.login.passwordChangeRequired',
  'login-not-enabled': 'auth.login.loginNotEnabled',
  'account-not-linked': 'auth.login.accountNotLinked',
  'session-rejected': 'auth.login.sessionRejected',
} as const satisfies Record<AuthErrorCode, MessageKey>

export type LoginErrorKey = (typeof AUTH_ERRORS)[AuthErrorCode] | 'auth.login.serverUnreachable'

/** Lỗi có mã thì hiện câu của mã; lỗi khác (mạng, máy chủ) hiện câu chung "không kết nối được". */
export const errorKeyOf = (error: unknown): LoginErrorKey =>
  error instanceof AuthError ? AUTH_ERRORS[error.code] : 'auth.login.serverUnreachable'
