import { cleanup, render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { I18nProvider } from '@/lib/i18n'
import { sceneBox } from '@/test/scene'
import { CargoMarkLegend } from './CargoMarkLegend'

/** Seam: chú giải dấu trên kiện ở hộp Hiển thị — chỉ nói dấu mà phương án đang xem có. */
function renderLegend(placements: readonly ScenePlacement[], drawn = true) {
  render(<I18nProvider><CargoMarkLegend placements={placements} drawn={drawn} /></I18nProvider>)
  return screen.queryByRole('region', { name: 'Dấu trên kiện' })
}

const fragile = sceneBox('A-01', 0, 0, 0, { handlingClass: 'FRAGILE', fragile: true })
const hazardous = sceneBox('A-02', 20, 0, 0, { handlingClass: 'HAZARDOUS' })
const upright = sceneBox('A-03', 40, 0, 0, { handlingClass: 'STANDARD', keepUpright: true, orientation: 'WLH' })

test('lists each mark the plan has once, in a fixed order, with its name in words', () => {
  const legend = renderLegend([upright, hazardous, fragile, sceneBox('A-04', 60, 0, 0, { handlingClass: 'HAZARDOUS' })])
  expect(within(legend!).getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual(['Dễ vỡ', 'Nguy hiểm', 'Giữ thẳng đứng'])
  // Hình chỉ là minh hoạ, chữ mới là nghĩa
  for (const drawing of legend!.querySelectorAll('svg')) expect(drawing).toHaveAttribute('aria-hidden', 'true')
  expect(legend!.querySelectorAll('svg')).toHaveLength(3)
})

test('a plan without a mark has no legend at all', () => {
  expect(renderLegend([sceneBox('A-01'), sceneBox('A-02', 20, 0, 0, { handlingClass: 'STANDARD' })])).toBeNull()
  cleanup()
  expect(renderLegend([], false)).toBeNull()
})

test('the light scene draws no marks: the legend says where to read the class instead of listing drawings that are not there', () => {
  const legend = renderLegend([fragile], false)
  expect(within(legend!).queryAllByRole('listitem')).toHaveLength(0)
  expect(legend).toHaveTextContent('Hình nhẹ không vẽ dấu trên kiện; xem loại hàng ở thẻ kiện.')
})
