import { expect, test } from 'vitest'
import { PACKAGING_KINDS, parsePackagingKind } from '@/types/packaging-kind'

test('the six kinds are the ones the server stores, in the order the form lists them', () => {
  expect(PACKAGING_KINDS).toStrictEqual(['CARTON_3PLY', 'CARTON_5PLY', 'WOOD_CRATE', 'PALLET', 'FOAM_BOX', 'SOFT_BAG'])
})

test('a server value outside the list, or none at all, reads as not declared', () => {
  expect(PACKAGING_KINDS.map(parsePackagingKind)).toStrictEqual([...PACKAGING_KINDS])
  for (const value of ['wood_crate', 'BARREL', '', null, undefined, 3]) expect(parsePackagingKind(value)).toBeUndefined()
})
