import { expect, test } from 'vitest'
import { userFormSchema, type UserFormInput } from './user-form.schema'

/**
 * Form người dùng (LM-092): schema trả key từ điển làm message. FE-0-08: form theo phạm vi của người quản trị — quản trị công ty chỉ có
 * vai trò công ty và kho bắt buộc; quản trị hệ thống chỉ có vai trò nền tảng và không có kho.
 */
const VALID: UserFormInput = { fullName: 'Vương Thị Bích Ngọc', email: 'ngoc.vuong@loadmaster.vn', phone: '0926971238', role: 'dispatcher', depot: 'Kho Long Bình', region: 'II' }

/** Lỗi của schema dạng `ô: key`. */
function errorsOf(scope: 'platform' | 'company', input: UserFormInput) {
  const result = userFormSchema(scope).safeParse(input)
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
}

test('a valid account is normalised: text trimmed, phone stored in its display form', () => {
  expect(userFormSchema('company').parse({ ...VALID, fullName: '  Vương Thị Bích Ngọc ', depot: ' Kho Long Bình ' })).toStrictEqual({
    fullName: 'Vương Thị Bích Ngọc', email: 'ngoc.vuong@loadmaster.vn', phone: '0926 971 238', role: 'dispatcher', depot: 'Kho Long Bình', region: 'II',
  })
})

test('requires a valid work region for new and existing operational staff', () => {
  for (const role of ['dispatcher', 'warehouse', 'driver'] as const) {
    for (const region of [undefined, '', 'V']) {
      expect(errorsOf('company', { ...VALID, role, region })).toStrictEqual(['region: admin.users.errors.regionRequired'])
    }
    for (const region of ['I', 'II', 'III', 'IV']) {
      expect(userFormSchema('company').parse({ ...VALID, role, region })).toHaveProperty('region', region)
    }
  }
  expect(userFormSchema('company').parse({ ...VALID, role: 'companyAdmin' })).not.toHaveProperty('region')
  expect(userFormSchema('company').parse({ ...VALID, role: 'companyManager' })).not.toHaveProperty('region')
  expect(errorsOf('company', { ...VALID, role: 'companyManager', region: undefined })).toStrictEqual([])
  expect(errorsOf('company', { ...VALID, role: 'companyAdmin', region: undefined })).toStrictEqual([])
  expect(userFormSchema('company').safeParse({ ...VALID, region: '' }).success).toBe(false)
})

test('the company form takes the five company roles, and each needs a depot; a blank one is reported at the depot field', () => {
  for (const role of ['companyAdmin', 'companyManager', 'dispatcher', 'warehouse', 'driver'] as const) {
    expect(errorsOf('company', { ...VALID, role }), role).toStrictEqual([])
    expect(errorsOf('company', { ...VALID, role, depot: '   ' }), role).toStrictEqual(['depot: admin.users.errors.depotRequired'])
  }
})

test('the platform form takes the three platform roles and no depot, so a blank one is accepted', () => {
  for (const role of ['systemAdmin', 'systemManager', 'systemSupporter'] as const) {
    expect(errorsOf('platform', { ...VALID, role, depot: '' }), role).toStrictEqual([])
  }
})

test('a company form without a depot field (the server keeps no depot) accepts a blank depot', () => {
  for (const role of ['companyAdmin', 'companyManager', 'dispatcher', 'warehouse', 'driver'] as const) {
    expect(userFormSchema('company', { depot: false }).safeParse({ ...VALID, role, depot: '' }).success, role).toBe(true)
  }
})

test('a role outside the scope of the form is refused at the role field', () => {
  for (const role of ['systemAdmin', 'systemManager', 'systemSupporter'] as const) {
    expect(errorsOf('company', { ...VALID, role }), role).toStrictEqual(['role: admin.users.errors.roleRequired'])
  }
  for (const role of ['companyAdmin', 'companyManager', 'dispatcher', 'warehouse', 'driver'] as const) {
    expect(errorsOf('platform', { ...VALID, role }), role).toStrictEqual(['role: admin.users.errors.roleRequired'])
  }
})

test('every broken field is reported together, the depot included', () => {
  expect(errorsOf('company', { fullName: '', email: 'khong-phai-email', phone: '12345', role: 'driver', depot: '' })).toStrictEqual([
    'fullName: admin.users.errors.fullNameRequired',
    'email: admin.users.errors.emailInvalid',
    'phone: admin.users.errors.phoneInvalid',
    'depot: admin.users.errors.depotRequired',
    'region: admin.users.errors.regionRequired',
  ])
})

test('validates Vietnamese mobile phone prefixes (03x, 05x, 07x, 08x, 09x) and rejects invalid prefixes', () => {
  // Invalid prefixes
  for (const invalidPhone of ['0123456789', '02438234567', '0412345678', '0612345678', '09999999']) {
    expect(errorsOf('company', { ...VALID, phone: invalidPhone })).toStrictEqual(['phone: admin.users.errors.phoneInvalid'])
  }

  // Valid prefixes (Viettel, Vinaphone, Mobifone, Vietnamobile, Itelecom, Wintel)
  for (const validPhone of ['0326971238', '0562971238', '0702971238', '0862971238', '0912971238', '+84912971238']) {
    expect(errorsOf('company', { ...VALID, phone: validPhone })).toStrictEqual([])
  }
})

test('with the server roles, a company admin invited by the platform needs a company; the chosen one is kept', () => {
  const roles = ['systemAdmin', 'systemManager', 'systemSupporter', 'companyAdmin'] as const
  const schema = userFormSchema('platform', { roles })
  const input = { ...VALID, role: 'companyAdmin' as const, companyId: '' }
  const missing = schema.safeParse(input)
  expect(missing.success ? [] : missing.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)).toStrictEqual([
    'company: admin.users.errors.companyRequired',
  ])
  expect(schema.parse({ ...input, companyId: '7' })).toHaveProperty('companyId', '7')
  expect(schema.parse({ ...input, role: 'systemManager' })).not.toHaveProperty('companyId')
})
