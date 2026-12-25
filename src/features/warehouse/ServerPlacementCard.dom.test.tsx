import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { ServerPlacementCard } from './ServerPlacementCard'
import type { ServerPlacement } from './warehouse-server-api'

/** Seam: thẻ kiện cần xếp của phiên máy chủ. */
const placement: ServerPlacement = {
  id: '71', packageId: '11', name: 'Bình gas mini', barcode: 'LB-PK-0007', packageCode: 'PK-0007', qrToken: null, x: 0, y: 0, z: 0,
  lengthCm: 60, widthCm: 40, heightCm: 40, rotation: 0, weightKg: 12, sequence: 1, stopSequence: 1, stopName: 'Kho Dĩ An',
}

const renderCard = (extra: Partial<ServerPlacement> = {}) =>
  render(<I18nProvider><ServerPlacementCard placement={{ ...placement, ...extra }} step={1} total={3}>{null}</ServerPlacementCard></I18nProvider>)

const factOf = (name: string) => screen.getAllByRole('term').find((term) => term.textContent === name)?.nextElementSibling?.textContent

test('the card names the handling class and the declared packaging the server sent', () => {
  renderCard({ handlingClass: 'HAZARDOUS', packagingKind: 'WOOD_CRATE' })
  expect(factOf('Loại hàng')).toBe('Nguy hiểm')
  expect(factOf('Bao bì')).toBe('Thùng gỗ')
})

test('an older server sends neither: the card has no such lines', () => {
  renderCard()
  expect(factOf('Loại hàng')).toBeUndefined()
  expect(factOf('Bao bì')).toBeUndefined()
})
