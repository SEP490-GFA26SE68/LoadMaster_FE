import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Checkbox } from './Checkbox'

const iconOf = (box: HTMLElement) => box.querySelector('svg')?.getAttribute('class') ?? ''

test('chọn một phần: trình đọc màn hình nghe "một phần", hình là gạch ngang trên nền đã chọn', () => {
  render(<Checkbox label="Chọn cả trang" checked="indeterminate" />)
  const box = screen.getByRole('checkbox', { name: 'Chọn cả trang' })
  expect(box).toHaveAttribute('aria-checked', 'mixed')
  expect(iconOf(box)).toContain('lucide-minus')
  expect(box.className).toContain('data-[state=indeterminate]:bg-primary')
})

test('chọn hết là dấu tích, bỏ chọn thì không có hình', () => {
  const { rerender } = render(<Checkbox label="Chọn" checked />)
  expect(iconOf(screen.getByRole('checkbox'))).toContain('lucide-check')
  rerender(<Checkbox label="Chọn" checked={false} />)
  expect(iconOf(screen.getByRole('checkbox'))).toBe('')
})
