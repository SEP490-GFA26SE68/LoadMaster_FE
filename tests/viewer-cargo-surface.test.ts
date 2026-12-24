import { ShaderLib, type MeshStandardMaterial } from 'three'
import { expect, test } from 'vitest'
import { laneBoxGeometry } from '@/features/viewer3d/landing/diorama-geometry'
import { GRAIN_PERIOD } from '@/features/viewer3d/scene/cargo-atlas'
import { MARK_BOX } from '@/features/viewer3d/scene/cargo-mark-shapes'
import { PLAIN_SURFACE } from '@/features/viewer3d/scene/cargo-marks'
import { applyCargoSurface, CARGO_SURFACE_KEY } from '@/features/viewer3d/scene/cargo-surface'
import { PACKAGING_KINDS } from '@/types/packaging-kind'

/** Vá chuỗi shader theo tên chunk của three: nâng three mà chunk đổi tên thì bản vá lặng lẽ mất — test này đỏ thay vì khung 3D mất hình. */
function patched() {
  const { vertexShader, fragmentShader } = ShaderLib.physical
  const shader = { vertexShader, fragmentShader, uniforms: {} }
  const compile = applyCargoSurface as unknown as (this: MeshStandardMaterial | undefined, value: typeof shader) => void
  compile.call(undefined, shader)
  return shader
}
/** Thân của một hàm GLSL ở cấp ngoài cùng. */
function body(source: string, name: string) {
  const start = source.search(new RegExp(`^\\w+ ${name}\\(`, 'm'))
  return start < 0 ? '' : source.slice(start, source.indexOf('\n}', start))
}

test('every varying is written by the vertex shader and read by the fragment shader', () => {
  const { vertexShader, fragmentShader } = patched()
  for (const name of ['vFace', 'vFaceU', 'vFaceV', 'vLid', 'vSurface']) {
    expect(vertexShader, name).toMatch(new RegExp(`\\b${name}(\\.\\w+)? = `))
    expect(fragmentShader.match(new RegExp(`\\b${name}\\b`, 'g'))?.length ?? 0, name).toBeGreaterThan(1)
  }
  expect(vertexShader).toContain('attribute vec4 packageSurface;')
})

test('the white plates go on after the stop colour, so the colour does not tint them', () => {
  const { fragmentShader } = patched()
  const colour = fragmentShader.indexOf('#include <color_fragment>')
  const plates = fragmentShader.indexOf('mix(CARGO_INK, CARGO_PAPER')
  expect(colour).toBeGreaterThan(fragmentShader.indexOf('CargoLook look = '))
  expect(plates).toBeGreaterThan(colour)
  expect(plates).toBeLessThan(fragmentShader.indexOf('#include <lights_fragment_begin>'))
})

test('the fake bevel bends the normal after the normal maps, before lighting, and adds no geometry', () => {
  const { fragmentShader } = patched()
  const bevel = fragmentShader.indexOf('vec2 bevel = ')
  expect(bevel).toBeGreaterThan(fragmentShader.indexOf('#include <normal_fragment_maps>'))
  expect(bevel).toBeLessThan(fragmentShader.indexOf('#include <lights_fragment_begin>'))
  expect(fragmentShader.match(/CARGO_BEVEL\[7\] = float\[7\]\(([^)]+)\)/)?.[1].split(',')).toHaveLength(PLAIN_SURFACE + 1)
})

test('a package without a declared packaging gets no tape, no grain and no address label', () => {
  const { fragmentShader } = patched()
  const taped = ['cargoCarton', 'cargoCrate', 'cargoPallet', 'cargoFoam', 'cargoBag'].filter((name) => body(fragmentShader, name).includes('cargoTape('))
  expect(taped).toEqual(['cargoCarton', 'cargoFoam'])
  const look = body(fragmentShader, 'cargoLook')
  // Sáu loại bao bì đi qua năm hàm (hai loại carton chung một hàm); số còn lại rơi vào nhánh mặt trơn
  expect([...look.matchAll(/surface < (\d\.5)/g)].map(([, limit]) => Number(limit))).toEqual([1.5, 2.5, 3.5, 4.5, 5.5])
  expect(PACKAGING_KINDS).toEqual(['CARTON_3PLY', 'CARTON_5PLY', 'WOOD_CRATE', 'PALLET', 'FOAM_BOX', 'SOFT_BAG'])
  expect(look).toMatch(/else look\.grainGain = 0\.0;/)
  expect(body(fragmentShader, 'cargoPlate')).toContain(`if (surface.x > ${(PLAIN_SURFACE - 0.5).toFixed(4)}`)
})

test('a pixel reads the atlas once: either the plate it is on or the grain of the packaging', () => {
  const { fragmentShader } = patched()
  expect(fragmentShader.match(/textureLod\(\s*map/g)).toHaveLength(1)
  // Truyền đạo hàm và đọc dị hướng là cách đọc đắt nhất khi vẽ bằng CPU; mức thu nhỏ tính sẵn từ cỡ điểm ảnh trên mặt kiện
  expect(fragmentShader).not.toMatch(/textureGrad\(|texture2D\(\s*map/)
  const read = fragmentShader.indexOf('textureLod(')
  expect(read).toBeGreaterThan(fragmentShader.indexOf('bool onPlate = '))
  expect(fragmentShader.slice(read)).toMatch(/look\.shade \*= onPlate \? 1\.0 :/)
})

test('the deepest level the shader reads still fits in the margin around each cell of the atlas', () => {
  const deepest = Number(patched().fragmentShader.match(/float cargoLod = clamp\(log2\(.+\), 0\.0, (\d\.\d+)\);/)?.[1])
  expect(deepest).toBeGreaterThan(0)
  expect(2 ** deepest).toBeLessThanOrEqual((MARK_BOX - GRAIN_PERIOD) / 2)
})

test('the program key moves with the shader and the waiting lanes share its attribute', () => {
  expect(CARGO_SURFACE_KEY).toBe('cargo-surface-atlas-v6')
  const attribute = laneBoxGeometry(3).getAttribute('packageSurface')
  expect([attribute.itemSize, attribute.count]).toEqual([4, 3])
  expect([attribute.getX(2), attribute.getY(2), attribute.getZ(2), attribute.getW(2)]).toEqual([PLAIN_SURFACE, 0, 0, 1])
})
