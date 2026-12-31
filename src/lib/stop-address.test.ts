import { expect, test } from 'vitest'
import { addressBesideName } from './stop-address'

test('an address that repeats the stop name is not shown, whatever the letter case and extra spaces', () => {
  expect(addressBesideName('Kho Tân Vạn', 'Kho Tân Vạn')).toBeNull()
  expect(addressBesideName('Kho Tân Vạn', '  kho  tân\tVẠN ')).toBeNull()
  expect(addressBesideName('Kho Tân Vạn'.normalize('NFD'), 'Kho Tân Vạn')).toBeNull()
})

test('a different address is shown, trimmed; other accents are another address', () => {
  expect(addressBesideName('Kho Tân Vạn', ' 1 Quốc lộ 1A ')).toBe('1 Quốc lộ 1A')
  expect(addressBesideName('Kho Tân Vạn', 'Kho Tan Van')).toBe('Kho Tan Van')
})

test('no name: the address is shown; no address: nothing', () => {
  expect(addressBesideName(null, '1 Quốc lộ 1A')).toBe('1 Quốc lộ 1A')
  expect(addressBesideName('', '1 Quốc lộ 1A')).toBe('1 Quốc lộ 1A')
  for (const empty of [null, undefined, '', '  ']) expect(addressBesideName('Kho Tân Vạn', empty)).toBeNull()
})
