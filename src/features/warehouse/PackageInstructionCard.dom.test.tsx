import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { I18nProvider } from '@/lib/i18n'
import { seedScene } from '@/test/scene'
import { PackageInstructionCard } from './PackageInstructionCard'

/** Seam: thẻ hướng dẫn xếp một kiện trên máy tính bảng của kho mẫu. */
async function renderCard(extra: Partial<ScenePlacement>) {
  const scene = await seedScene()
  const placement: ScenePlacement = { ...scene.placements[0]!, handlingClass: undefined, packaging: undefined, ...extra }
  render(<I18nProvider><PackageInstructionCard placement={placement} placements={scene.placements} vehicle={scene.vehicle} stops={scene.stops} /></I18nProvider>)
}

const factOf = (name: string) => screen.queryAllByRole('term').find((term) => term.textContent === name)?.nextElementSibling?.textContent

test('the card names the handling class and the declared packaging of the package to load', async () => {
  await renderCard({ handlingClass: 'FRAGILE', packaging: 'CARTON_5PLY' })
  expect(factOf('Loại hàng')).toBe('Dễ vỡ')
  expect(factOf('Bao bì')).toBe('Carton 5 lớp')
})

test('nothing is said about what the package does not declare', async () => {
  await renderCard({ handlingClass: 'HIGH_VALUE' })
  expect(factOf('Loại hàng')).toBe('Giá trị cao')
  expect(factOf('Bao bì')).toBeUndefined()
})
