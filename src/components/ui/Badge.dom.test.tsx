import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Badge } from './Badge'

test('chips and tags leave room for the marks below Vietnamese letters ("Giá trị tạm — chờ chốt")', () => {
  render(
    <>
      <Badge>Đã duyệt</Badge>
      <Badge shape="tag">Giá trị tạm — chờ chốt</Badge>
    </>,
  )
  expect(screen.getByText('Đã duyệt')).toHaveClass('h-[26px]', 'leading-4')
  expect(screen.getByText('Giá trị tạm — chờ chốt')).toHaveClass('h-5.5', 'leading-4')
})
