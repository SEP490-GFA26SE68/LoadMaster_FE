import { ShaderLib, type MeshStandardMaterial } from 'three'
import { expect, test } from 'vitest'
import { applyCargoSurface } from '@/features/viewer3d/scene/cargo-surface'

/** Vá chuỗi shader theo tên chunk của three: nâng three mà chunk đổi tên thì bản vá lặng lẽ mất — test này đỏ thay vì khung 3D mất hình. */
function patched() {
  const { vertexShader, fragmentShader } = ShaderLib.physical
  const shader = { vertexShader, fragmentShader, uniforms: {} }
  const compile = applyCargoSurface as unknown as (this: MeshStandardMaterial | undefined, value: typeof shader) => void
  compile.call(undefined, shader)
  return shader
}

test('every face varying is written by the vertex shader and read by the fragment shader', () => {
  const { vertexShader, fragmentShader } = patched()
  for (const name of ['vFace', 'vFaceSize', 'vFaceU', 'vFaceV', 'vTape', 'vCarton', 'vFlute']) {
    expect(vertexShader, name).toMatch(new RegExp(`\\b${name} = `))
    expect(fragmentShader.match(new RegExp(`\\b${name}\\b`, 'g'))?.length ?? 0, name).toBeGreaterThan(1)
  }
})

test('the fake bevel bends the normal after the normal maps, before lighting, and adds no geometry', () => {
  const { fragmentShader } = patched()
  const bevel = fragmentShader.indexOf('vec2 bevel = ')
  expect(bevel).toBeGreaterThan(fragmentShader.indexOf('#include <normal_fragment_maps>'))
  expect(bevel).toBeLessThan(fragmentShader.indexOf('#include <lights_fragment_begin>'))
})
