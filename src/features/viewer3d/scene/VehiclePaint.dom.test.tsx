import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RimMaterial } from './RimMaterial'
import { matteShade, VehicleMatteContext } from './vehicle-env-context'
import { VehiclePaint } from './VehiclePaint'

/** Vật liệu là phần tử của R3F; ngoài canvas React dựng chúng thành phần tử lạ cùng tên, đủ để biết màn chọn vật liệu nào. */
const drawnWith = (matte: boolean) => {
  const { container } = render(<VehicleMatteContext value={matte}>
    <VehiclePaint roughness={0.5} metalness={0.35} reflect={0.6} />
    <RimMaterial range={[0.2, 0.8]} roughness={0.1} metalness={0.4} reflect={1} />
  </VehicleMatteContext>)
  return [...container.children].map((element) => element.tagName.toLowerCase())
}

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined) })
afterEach(() => vi.restoreAllMocks())

test('paints and glazes the vehicle without metal where the browser may be drawing on the processor', () => {
  expect(drawnWith(true)).toEqual(['meshlambertmaterial', 'meshlambertmaterial'])
})

test('keeps the metallic paint and glass elsewhere', () => {
  expect(drawnWith(false)).toEqual(['meshstandardmaterial', 'meshstandardmaterial'])
})

test('takes out of the paint what the metal used to take', () => {
  expect(matteShade(0.35).toArray()).toEqual([0.65, 0.65, 0.65])
  expect(matteShade(0).toArray()).toEqual([1, 1, 1])
})
