import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { DeliveryItemList } from './DeliveryItemList'
import type { ItemProgress } from './delivery-progress'

/** Seam: danh sách kiện của điểm giao — gộp kiện giống nhau, kiện cần chú ý luôn hiện riêng, kiện đã dỡ thu gọn. */
const row = (order: number, extra: Partial<ItemProgress> = {}, item: Partial<ItemProgress['item']> = {}): ItemProgress => ({
  item: { id: `PKG-00${order}`, packageId: `P${order}`, name: 'Thùng nước 24 chai', weightKg: 12, unloadingOrder: order, handlingClass: 'STANDARD', ...item },
  unloaded: false,
  returned: false,
  ...extra,
} as ItemProgress)

const show = (items: ItemProgress[]) => render(<I18nProvider><DeliveryItemList items={items} stopName="Kho Dĩ An" /></I18nProvider>)
const ids = () => [...document.querySelectorAll('li[data-package-id]')].map((element) => element.getAttribute('data-package-id'))

test('identical packages are one line until the driver opens it; an unloaded package folds away at the end', async () => {
  show([row(1), row(2), row(3), row(4, { unloaded: true })])
  const group = screen.getByRole('button', { name: /^3 × Thùng nước 24 chai/ })
  expect(group).toHaveTextContent('12 kg mỗi kiện · Dỡ thứ 1–3')
  expect(group).toHaveAttribute('aria-expanded', 'false')
  expect(ids()).toStrictEqual([])
  await userEvent.click(group)
  expect(ids()).toStrictEqual(['PKG-001', 'PKG-002', 'PKG-003'])
  await userEvent.click(group)
  await userEvent.click(screen.getByRole('button', { name: 'Đã dỡ 1 kiện' }))
  expect(ids()).toStrictEqual(['PKG-004'])
})

test('a package with an issue stays on its own line, and special cargo is named while the group is folded', () => {
  show([
    row(1, {}, { handlingClass: 'HAZARDOUS' }),
    row(2, {}, { handlingClass: 'HAZARDOUS' }),
    row(3, { issue: { kind: 'damaged' } as ItemProgress['issue'] }),
  ])
  expect(ids()).toStrictEqual(['PKG-003'])
  expect(within(document.querySelector('li[data-package-id="PKG-003"]') as HTMLElement).getByText(/^Sự cố: /)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^2 × Thùng nước 24 chai/ })).toHaveTextContent('Nguy hiểm · ')
})

test('the pager counts lines when packages are grouped, and a newly reported package brings its page into view', async () => {
  const different = (order: number, extra: Partial<ItemProgress> = {}) => row(order, extra, { name: `Kiện ${order}` })
  const twins = [row(100), row(101)]
  const list = (reported?: number) => (
    <I18nProvider>
      <DeliveryItemList
        items={[...Array.from({ length: 11 }, (_, index) => different(index + 1, index + 1 === reported ? { issue: { kind: 'damaged' } as ItemProgress['issue'] } : {})), ...twins]}
        stopName="Kho Dĩ An"
      />
    </I18nProvider>
  )
  const { rerender } = render(list())
  expect(screen.getByText('Trang 1 / 2 · dòng 1–10 / 12')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(ids()).toStrictEqual(['PKG-0011'])

  rerender(list(11))
  expect(screen.getByText('Trang 1 / 2 · dòng 1–10 / 12')).toBeInTheDocument()
  expect(ids()[0]).toBe('PKG-0011')
})
