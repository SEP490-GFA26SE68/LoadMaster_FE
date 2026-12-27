import { expect, test } from 'vitest'
import { PACKAGING_KINDS } from '@/types/packaging-kind'
import { packagingSurface } from './scene-packaging'

test('each declared packaging maps to a surface the scene can draw', () => {
  expect(PACKAGING_KINDS.map((kind) => [kind, packagingSurface(kind)])).toStrictEqual([
    ['CARTON_3PLY', 'carton'], ['CARTON_5PLY', 'carton'], ['WOOD_CRATE', 'crate'], ['PALLET', 'pallet'],
    // Chưa có mặt riêng cho thùng xốp và bao mềm: giữ mặt đang vẽ
    ['FOAM_BOX', 'carton'], ['SOFT_BAG', 'carton'],
  ])
})

test('a package without a declared packaging keeps the surface every package has had so far', () => {
  expect(packagingSurface(undefined)).toBe('carton')
})
