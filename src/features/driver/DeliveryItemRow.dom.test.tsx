import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { DeliveryItemRow } from './DeliveryItemRow'
import type { DeliveryItem } from './driver-plan'

/** Seam: một dòng kiện của điểm giao trên điện thoại tài xế. */
const item: DeliveryItem = { id: 'PKG-001-01', packageId: 'PKG-001', name: 'Bình gas mini', weightKg: 12, unloadingOrder: 1 }

const renderRow = (extra: Partial<DeliveryItem> = {}) =>
  render(<I18nProvider><ul><DeliveryItemRow item={{ ...item, ...extra }} done={false} /></ul></I18nProvider>)

test('the row says what kind of cargo it is and how it is packed, when the plan says so', () => {
  renderRow({ handlingClass: 'HAZARDOUS', packagingKind: 'WOOD_CRATE' })
  expect(screen.getByRole('listitem')).toHaveTextContent('Loại hàng: Nguy hiểm · Bao bì: Thùng gỗ')
})

test('a package without a name of its own shows its code once', () => {
  renderRow({ id: '1010', label: 'LB-0001', name: 'LB-0001' })
  expect(screen.getAllByText(/LB-0001/)).toHaveLength(1)
  expect(screen.getByText('12 kg')).toBeInTheDocument()
})

test('ordinary cargo says nothing about its kind; packaging nobody declared is left out', () => {
  const { unmount } = renderRow({ handlingClass: 'STANDARD' })
  expect(screen.getByRole('listitem')).not.toHaveTextContent('Loại hàng')
  unmount()
  renderRow({ handlingClass: 'FRAGILE' })
  expect(screen.getByRole('listitem')).toHaveTextContent('Loại hàng: Dễ vỡ')
  expect(screen.getByRole('listitem')).not.toHaveTextContent('Bao bì')
})
