import { expect, test } from 'vitest'
import { ROLES, type User } from '@/types/user'
import { isActiveOnBackend, roleOfBackend, userFromBackend, type BackendUserProfile } from './backend-user'

/** Tám mã vai trò backend đang cấp (enum `UserRole` của backend), và vai trò FE tương ứng. */
const BACKEND_ROLES = [
  ['SYSTEM_ADMIN', 'systemAdmin'],
  ['SYSTEM_MANAGER', 'systemManager'],
  ['SYSTEM_SUPPORTER', 'systemSupporter'],
  ['ADMIN', 'companyAdmin'],
  ['MANAGER', 'companyManager'],
  ['DISPATCHER', 'dispatcher'],
  ['WAREHOUSE_WORKER', 'warehouse'],
  ['DRIVER', 'driver'],
] as const

test.each(BACKEND_ROLES)('backend role %s is the app role %s', (code, role) => {
  expect(roleOfBackend(code)).toBe(role)
})

test('every app role is reachable from a backend role', () => {
  expect(new Set(BACKEND_ROLES.map(([, role]) => role))).toStrictEqual(new Set(ROLES))
})

test('the two company roles are also accepted under the names of the shared spec; anything else is unknown', () => {
  expect(roleOfBackend('COMPANY_ADMIN')).toBe('companyAdmin')
  expect(roleOfBackend('COMPANY_MANAGER')).toBe('companyManager')
  expect(roleOfBackend('offline_access')).toBeNull()
  expect(roleOfBackend('')).toBeNull()
})

test('only ACTIVE can sign in', () => {
  expect(isActiveOnBackend('ACTIVE')).toBe(true)
  expect(isActiveOnBackend('LOCKED')).toBe(false)
  expect(isActiveOnBackend('INACTIVE')).toBe(false)
  expect(isActiveOnBackend('FLAGGED')).toBe(false)
})

test('FLAGGED user from backend receives status flagged', () => {
  const standIn: User = {
    id: 'US-0002', fullName: 'Sample Admin', email: 'admin@trial.vn', phone: '0901 000 000', role: 'companyAdmin', status: 'active',
    lastActiveAt: null, companyId: 'LOG-002',
  }
  const profile: BackendUserProfile = {
    id: 7, keycloakId: 'kc-7', username: 'admin@trial.vn', email: 'admin@trial.vn', fullName: 'Trial Admin', phoneNumber: '0912345678', companyId: 3,
    userRoleType: 'ADMIN', status: 'FLAGGED',
  }
  expect(userFromBackend(profile, 'companyAdmin', standIn)).toMatchObject({
    fullName: 'Trial Admin',
    status: 'flagged',
  })
})

test('identity comes from the backend; id and company stay those of the sample account, its depot is dropped (the backend has none)', () => {
  const standIn: User = {
    id: 'US-0001', fullName: 'Trần Thị Hoa', email: 'dieuphoi@loadmaster.vn', phone: '0901 234 567', role: 'dispatcher', status: 'active',
    depot: 'Kho Long Bình', lastActiveAt: '2026-09-14T01:00:00.000Z', companyId: 'LOG-001',
  }
  const profile: BackendUserProfile = {
    id: 6, keycloakId: 'kc-6', username: 'an@fastmove.vn', email: 'an@fastmove.vn', fullName: 'Nguyễn Hoài An', phoneNumber: null, companyId: 2,
    userRoleType: 'DISPATCHER', status: 'ACTIVE',
  }
  expect(userFromBackend(profile, 'dispatcher', standIn)).toStrictEqual({
    id: 'US-0001', fullName: 'Nguyễn Hoài An', email: 'an@fastmove.vn', phone: '', role: 'dispatcher', status: 'active',
    lastActiveAt: '2026-09-14T01:00:00.000Z', companyId: 'LOG-001', userType: 'OFFICIAL', subscriptionExpired: false,
  })
})

test('a trial account of a company whose plan has expired keeps both flags from the backend', () => {
  const standIn: User = {
    id: 'US-0001', fullName: 'Trần Thị Hoa', email: 'dieuphoi@loadmaster.vn', phone: '', role: 'dispatcher', status: 'active',
    lastActiveAt: '2026-09-14T01:00:00.000Z', companyId: 'LOG-001',
  }
  const profile: BackendUserProfile = {
    id: 6, keycloakId: 'kc-6', username: 'an@fastmove.vn', email: 'an@fastmove.vn', fullName: 'Nguyễn Hoài An', phoneNumber: null, companyId: 2,
    userRoleType: 'DISPATCHER', status: 'ACTIVE', userType: 'TRIAL', subscriptionExpired: true,
  }
  expect(userFromBackend(profile, 'dispatcher', standIn)).toMatchObject({ userType: 'TRIAL', subscriptionExpired: true })
})

test('a user name other than the email is kept, and the company comes from the backend only — never from the sample account', () => {
  const standIn: User = {
    id: 'US-0001', fullName: 'Trần Thị Hoa', email: 'dieuphoi@loadmaster.vn', phone: '', role: 'dispatcher', status: 'active',
    lastActiveAt: null, companyId: 'LOG-001', companyName: 'Công ty của tài khoản mẫu', companyCode: 'LOG-001', companyTaxCode: '0300000000', region: 'I',
  }
  const profile: BackendUserProfile = {
    id: 6, keycloakId: 'kc-6', username: 'an.nguyen', email: 'an@fastmove.vn', fullName: 'Nguyễn Hoài An', phoneNumber: null, companyId: 2,
    companyName: 'FastMove', companyTaxCode: null, userRoleType: 'DISPATCHER', status: 'ACTIVE',
  }
  const user = userFromBackend(profile, 'dispatcher', standIn)
  expect(user).toMatchObject({ username: 'an.nguyen', companyName: 'FastMove' })
  expect(user).not.toHaveProperty('companyCode')
  expect(user).not.toHaveProperty('companyTaxCode')
  expect(user).not.toHaveProperty('region')
  expect(userFromBackend({ ...profile, region: null }, 'dispatcher', standIn)).not.toHaveProperty('region')
  expect(userFromBackend({ ...profile, region: 'V' }, 'dispatcher', standIn)).not.toHaveProperty('region')
  expect(userFromBackend({ ...profile, region: 'IV' }, 'dispatcher', standIn).region).toBe('IV')
})
