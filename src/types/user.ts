import type { Region } from '@/lib/mock-db/region-model'

export const ROLES = [
  'systemAdmin',
  'systemManager',
  'systemSupporter',
  'companyAdmin',
  'companyManager',
  'dispatcher',
  'warehouse',
  'driver',
] as const

export type Role = (typeof ROLES)[number]

export const PLATFORM_ROLES = [
  'systemAdmin',
  'systemManager',
  'systemSupporter',
] as const satisfies readonly Role[]

export function requiresWorkRegion(role: Role): boolean {
  return role === 'dispatcher' || role === 'warehouse' || role === 'driver'
}

export function isPlatformRole(role: Role): boolean {
  return PLATFORM_ROLES.some((item) => item === role)
}

export const COMPANY_ROLES = [
  'companyAdmin',
  'companyManager',
  'dispatcher',
  'warehouse',
  'driver',
] as const satisfies readonly Role[]

/** Các vai trò được phép đăng nhập ở app di động. */
export const MOBILE_ROLES = ['driver', 'warehouse', 'companyManager', 'dispatcher'] as const satisfies readonly Role[]

export type MobileRole = (typeof MOBILE_ROLES)[number]

export function isMobileRole(role: string | null | undefined): role is MobileRole {
  return MOBILE_ROLES.some((mobileRole) => mobileRole === role)
}

export const BACKEND_ROLE_CODES = {
  systemAdmin: 'SYSTEM_ADMIN',
  systemManager: 'SYSTEM_MANAGER',
  systemSupporter: 'SYSTEM_SUPPORTER',

  companyAdmin: 'ADMIN',
  companyManager: 'MANAGER',

  dispatcher: 'DISPATCHER',
  warehouse: 'WAREHOUSE_WORKER',
  driver: 'DRIVER',
} as const satisfies Record<Role, string>

export type BackendRoleCode =
  (typeof BACKEND_ROLE_CODES)[Role]

export const ROLE_FROM_BACKEND = {
  SYSTEM_ADMIN: 'systemAdmin',
  SYSTEM_MANAGER: 'systemManager',
  SYSTEM_SUPPORTER: 'systemSupporter',

  ADMIN: 'companyAdmin',
  MANAGER: 'companyManager',

  DISPATCHER: 'dispatcher',
  WAREHOUSE_WORKER: 'warehouse',
  DRIVER: 'driver',
} as const satisfies Record<BackendRoleCode, Role>

export const USER_STATUSES = [
  'active',
  'suspended',
  'flagged',
] as const

export type UserStatus =
  (typeof USER_STATUSES)[number]

export type User = {
  id: string
  fullName: string
  email: string
  phone: string
  role: Role
  status: UserStatus

  depot?: string
  region?: Region

  /** Tên đăng nhập của máy chủ, chỉ khi khác email. */
  username?: string

  lastActiveAt: string | null

  companyId?: string
  companyName?: string
  companyCode?: string
  companyTaxCode?: string
  companyBillingEmail?: string
  companyStatus?: string
  userType?: 'TRIAL' | 'OFFICIAL'
  subscriptionExpired?: boolean
}

/** Chữ đầu của hai từ cuối trong tên; bỏ qua từ không bắt đầu bằng chữ cái ("(demo)", "-"). */
export function initialsOf(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))

  const picked = parts.slice(-2)

  return (
    picked
      .map((part) =>
        part[0]?.toUpperCase() ?? '',
      )
      .join('') || '?'
  )
}
