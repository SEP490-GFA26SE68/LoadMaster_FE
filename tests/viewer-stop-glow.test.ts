import { ShaderLib, Vector2 } from 'three'
import { expect, test } from 'vitest'
import { applyCargoSurface, cargoSurfacePatch } from '@/features/viewer3d/scene/cargo-surface'

const compile = (patch: typeof applyCargoSurface) => {
  const { vertexShader, fragmentShader } = ShaderLib.standard
  const shader = { uniforms: {} as Record<string, { value: Vector2 }>, vertexShader, fragmentShader }
  patch(shader as never, null as never)
  return shader
}

test('one uniform makes every package of a stop glow in its own colour', () => {
  const pulse = { value: new Vector2(3, 0.5) }
  const { uniforms, vertexShader, fragmentShader } = compile(cargoSurfacePatch(pulse))
  expect(uniforms.uStopPulse).toBe(pulse)
  expect(vertexShader).toContain('attribute float packageStop;')
  expect(vertexShader).toMatch(/vStopGlow = abs\(packageStop - uStopPulse\.x\) < 0\.5 \? uStopPulse\.y : 0\.0;/)
  // Đứng ngoài nhánh có ảnh bề mặt: sáng cả khi vật liệu không có `map`
  expect(vertexShader.indexOf('vStopGlow = abs')).toBeLessThan(vertexShader.indexOf('#ifdef USE_MAP', vertexShader.indexOf('#include <uv_vertex>')))
  expect(fragmentShader).toMatch(/#include <emissivemap_fragment>\s+totalEmissiveRadiance \+= diffuseColor\.rgb \* vStopGlow/)
})

test('a scene without the glow keeps the uniform at zero', () => {
  expect(compile(applyCargoSurface).uniforms.uStopPulse!.value.toArray()).toEqual([0, 0])
})
