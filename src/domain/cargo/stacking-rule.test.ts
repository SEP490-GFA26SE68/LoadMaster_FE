import { expect, test } from 'vitest'
import { isFragile, stackingOf, topLoadOf, UNLIMITED_TOP_LOAD_KG } from '@/domain/cargo'

test('a blank top load means no limit; zero means nothing goes on top', () => {
  expect(stackingOf({ fragile: false, topLoadKg: null })).toStrictEqual({ fragilityLevel: 'NONE', stackable: true, maxTopLoadKg: 50_000 })
  expect(stackingOf({ fragile: false, topLoadKg: 0 })).toStrictEqual({ fragilityLevel: 'NONE', stackable: false, maxTopLoadKg: 0 })
  expect(stackingOf({ fragile: false, topLoadKg: 45 })).toStrictEqual({ fragilityLevel: 'NONE', stackable: true, maxTopLoadKg: 45 })
})

test('nothing ever goes on top of a fragile package, whatever its top load says', () => {
  for (const topLoadKg of [null, 0, 45]) {
    expect(stackingOf({ fragile: true, topLoadKg })).toStrictEqual({ fragilityLevel: 'HIGH', stackable: false, maxTopLoadKg: 0 })
  }
  expect(topLoadOf({ fragilityLevel: 'HIGH', stackable: true, maxTopLoadKg: 30 })).toBe(0)
})

test('reading back gives what was typed; a package that must not be stacked reads as zero', () => {
  for (const topLoadKg of [null, 0, 45, 37.5]) expect(topLoadOf(stackingOf({ fragile: false, topLoadKg }))).toBe(topLoadKg)
  expect(topLoadOf({ fragilityLevel: 'NONE', stackable: false, maxTopLoadKg: UNLIMITED_TOP_LOAD_KG })).toBe(0)
})

test('only the high level counts as fragile', () => {
  expect((['NONE', 'LOW', 'MEDIUM', 'HIGH'] as const).filter((fragilityLevel) => isFragile({ fragilityLevel }))).toStrictEqual(['HIGH'])
})
