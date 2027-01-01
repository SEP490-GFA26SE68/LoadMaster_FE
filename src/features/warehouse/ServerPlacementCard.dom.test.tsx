import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { ServerPlacementCard, ServerPlacementList } from './ServerPlacementCard'
import type { ServerLoadingRow } from './server-loading'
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

test('the code printed on the label is the biggest text; no internal number or raw axis is shown', () => {
  renderCard({ packageId: '99731', rotation: 4 })
  const code = screen.getByText('PK-0007')
  expect(code.className).toContain('text-[32px]')
  expect(document.body).not.toHaveTextContent('99731')
  expect(document.body).not.toHaveTextContent(/X 0|Y 0|Z 0/)
  expect(screen.getByText('Kiện cần xếp')).toBeInTheDocument()
})

test('position is told as distances, with the orientation figure of the package', () => {
  renderCard({ x: 120, y: 30, z: 45.5, rotation: 4 })
  expect(factOf('Cách vách trước')).toBe('120 cm')
  expect(factOf('Cách vách trái')).toBe('30 cm')
  expect(factOf('Cao so với sàn')).toBe('45,5 cm')
  expect(screen.getByRole('img', { name: /quay theo chiều dọc thùng/ })).toBeInTheDocument()
})

test('a package without a label code says so instead of an internal number', () => {
  renderCard({ packageCode: null, barcode: '', rotation: null })
  expect(screen.getByText('Chưa có mã trên nhãn')).toBeInTheDocument()
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})

test('the loading list marks only packages that need attention', () => {
  const row = (id: string, state: ServerLoadingRow['state'], manualPending = false): ServerLoadingRow =>
    ({ placement: { ...placement, id, name: `Kiện ${id}` }, state, manualPending })
  render(<I18nProvider><ServerPlacementList rows={[row('1', 'confirmed'), row('2', 'damaged'), row('3', 'current', true), row('4', 'pending')]} /></I18nProvider>)
  const items = screen.getAllByRole('listitem')
  expect(items[0]).toHaveTextContent('Đã xếp')
  expect(items[1]).toHaveTextContent('Hỏng · bỏ lại kho')
  expect(items[2]).toHaveTextContent('Xác nhận tay — chờ điều phối viên duyệt')
  expect(items[3]).not.toHaveTextContent('Chưa xếp')
})
