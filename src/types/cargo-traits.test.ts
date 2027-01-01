import { expect, test } from 'vitest'
import { cargoTraitsOf } from './cargo-traits'

test('reads the handling class, both physical flags and the packaging the server sends', () => {
  expect(cargoTraitsOf({ handlingClass: 'HAZARDOUS', fragile: true, keepUpright: true, packagingKind: 'WOOD_CRATE' }))
    .toStrictEqual({ handlingClass: 'HAZARDOUS', fragile: true, keepUpright: true, packagingKind: 'WOOD_CRATE' })
})

test('what the server does not say stays absent: an older server, null, false or an unknown code never becomes a guess', () => {
  expect(cargoTraitsOf({})).toStrictEqual({})
  expect(cargoTraitsOf({ handlingClass: null, fragile: null, keepUpright: null, packagingKind: null })).toStrictEqual({})
  expect(cargoTraitsOf({ handlingClass: 'LIVE_ANIMALS', fragile: false, keepUpright: false, packagingKind: 'BARREL' })).toStrictEqual({})
  expect(cargoTraitsOf({ handlingClass: 'fragile', packagingKind: '' })).toStrictEqual({})
})

test('reading traits that are already read changes nothing and copies no other field', () => {
  const placement = { id: '11', weightKg: 12, handlingClass: 'REFRIGERATED', keepUpright: true, packagingKind: 'FOAM_BOX' } as const
  expect(cargoTraitsOf(placement)).toStrictEqual({ handlingClass: 'REFRIGERATED', keepUpright: true, packagingKind: 'FOAM_BOX' })
})
