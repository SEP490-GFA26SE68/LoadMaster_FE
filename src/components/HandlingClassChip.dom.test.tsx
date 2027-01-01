import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { HANDLING_CLASSES } from '@/domain/models'
import { I18nProvider } from '@/lib/i18n'
import { HandlingClassChip } from './HandlingClassChip'

/** Chip loại hàng (FE-3b-04): năm loại, nhãn lấy từ nhánh `common`, màu là tint theo nghĩa — không phải màu điểm giao. */
test('each of the five handling classes shows its Vietnamese label on a fixed-meaning tint', () => {
  render(
    <I18nProvider>
      {HANDLING_CLASSES.map((handlingClass) => <HandlingClassChip key={handlingClass} handlingClass={handlingClass} />)}
    </I18nProvider>,
  )
  const tintOf = (label: string) => [...screen.getByText(label).classList].filter((name) => name.startsWith('bg-') || /^text-(tint|badge)/.test(name))
  // Chỉ hai loại đổi cách xếp cả chuyến có màu riêng: nguy hiểm đỏ, hàng lạnh xanh lam; ba loại còn lại xám
  for (const label of ['Thường', 'Dễ vỡ', 'Giá trị cao']) {
    expect(tintOf(label)).toStrictEqual(['bg-tint-slate', 'text-tint-slate-fg'])
  }
  expect(tintOf('Hàng lạnh')).toStrictEqual(['bg-tint-azure', 'text-tint-azure-fg'])
  expect(tintOf('Nguy hiểm')).toStrictEqual(['bg-badge-danger-bg', 'text-badge-danger-fg'])
  expect(document.body.innerHTML).not.toMatch(/stop-\d|violet|purple/)
})
