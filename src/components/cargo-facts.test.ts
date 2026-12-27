import { expect, test } from 'vitest'
import { createTranslator, loadLocale } from '@/lib/i18n'
import { cargoFacts } from './cargo-facts'

/** Seam: dòng "Loại hàng" và "Bao bì" dùng chung cho thẻ kiện của Planner, hai thẻ của kho và dòng kiện của tài xế. */
const vi = createTranslator('vi')

test('names the handling class and the declared packaging, in that order', () => {
  expect(cargoFacts({ handlingClass: 'REFRIGERATED', packagingKind: 'FOAM_BOX' }, vi)).toStrictEqual([
    { key: 'handlingClass', label: 'Loại hàng', value: 'Hàng lạnh' },
    { key: 'packaging', label: 'Bao bì', value: 'Thùng xốp' },
  ])
})

test('says nothing about a field the source left out', () => {
  expect(cargoFacts({}, vi)).toStrictEqual([])
  expect(cargoFacts({ handlingClass: 'STANDARD' }, vi)).toStrictEqual([{ key: 'handlingClass', label: 'Loại hàng', value: 'Thường' }])
  expect(cargoFacts({ handlingClass: undefined, packagingKind: 'PALLET' }, vi)).toStrictEqual([{ key: 'packaging', label: 'Bao bì', value: 'Pallet' }])
})

test('follows the chosen language', async () => {
  await loadLocale('en')
  expect(cargoFacts({ handlingClass: 'HAZARDOUS', packagingKind: 'WOOD_CRATE' }, createTranslator('en')).map((fact) => fact.label))
    .toStrictEqual(['Handling class', 'Packaging'])
})
