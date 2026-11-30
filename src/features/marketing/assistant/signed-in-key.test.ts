import { expect, test } from 'vitest'
import { signedInKey } from './signed-in-key'

/**
 * Khoá để biết "cùng một người" của trợ lý. Ở chế độ Keycloak `User.id` là mã của tài khoản mẫu cùng vai trò (`userFromBackend`), nên hai
 * người thật cùng vai trò dùng chung một mã: mã một mình không phân biệt được họ, email thì có.
 */
const A = { id: 'US-0002', email: 'an.nguyen@longbinh.vn' }

test('nobody signed in has no key', () => {
  expect(signedInKey(null)).toBeNull()
  expect(signedInKey(undefined)).toBeNull()
})

test('two people with the same stand-in id but other emails have other keys', () => {
  expect(signedInKey(A)).not.toBe(signedInKey({ id: 'US-0002', email: 'binh.tran@khac.vn' }))
})

test('the same email under another id is another key too', () => {
  expect(signedInKey(A)).not.toBe(signedInKey({ id: 'US-0003', email: A.email }))
})

test('the same person is the same key however the email is written, and whatever else of the profile changed', () => {
  expect(signedInKey({ ...A, email: '  An.Nguyen@LongBinh.vn ' })).toBe(signedInKey(A))
  expect(signedInKey({ ...A, fullName: 'Tên đã sửa', phone: '0900000000' } as typeof A)).toBe(signedInKey(A))
})

test.each([[''], ['   '], [undefined], [null]])('without an email (%j) the id alone tells the person', (email) => {
  const key = signedInKey({ id: 'US-0002', email })
  expect(key).not.toBeNull()
  expect(key).toBe(signedInKey({ id: 'US-0002' }))
  expect(key).not.toBe(signedInKey({ id: 'US-0003', email }))
  expect(key).not.toBe(signedInKey(A))
})

test('an id and an email that run together the same way are still two different people', () => {
  expect(signedInKey({ id: 'a', email: 'b|c' })).not.toBe(signedInKey({ id: 'a|b', email: 'c' }))
  expect(signedInKey({ id: 'a', email: 'b\nc' })).not.toBe(signedInKey({ id: 'a\nb', email: 'c' }))
})
