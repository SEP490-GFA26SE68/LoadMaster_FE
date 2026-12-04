import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PageHero } from './PageHero'

/**
 * Nút quay lại của dải trời: màn con không truyền `back` thì đích là mục cuối của đường dẫn có liên kết; `back` truyền tường minh thắng,
 * `back={false}` tắt. Tên truy cập khác chữ của mục đường dẫn ("Quay lại Chuyến hàng", không phải "Chuyến hàng").
 */
function renderHero(props: Partial<ComponentProps<typeof PageHero>>) {
  render(
    <I18nProvider>
      <MemoryRouter>
        <PageHero title="So sánh phương án" {...props} />
      </MemoryRouter>
    </I18nProvider>,
  )
}

test('derives the back link from the last breadcrumb that has a link', () => {
  renderHero({
    crumbs: [
      { label: 'Chuyến hàng', to: '/chuyen' },
      { label: 'TRIP-2026-0914', to: '/chuyen/TRIP-2026-0914', mono: true },
      { label: 'So sánh phương án' },
    ],
  })
  const back = screen.getByRole('link', { name: 'Quay lại TRIP-2026-0914' })
  expect(back).toHaveAttribute('href', '/chuyen/TRIP-2026-0914')
  expect(back).toHaveAttribute('title', 'Quay lại TRIP-2026-0914')
  // Mục đường dẫn giữ đúng tên của nó: test tìm liên kết "Chuyến hàng" bằng chữ nguyên vẫn chỉ thấy một liên kết
  expect(screen.getByRole('link', { name: 'Chuyến hàng' })).toHaveAttribute('href', '/chuyen')
  expect(screen.getByRole('link', { name: 'TRIP-2026-0914' })).toHaveAttribute('href', '/chuyen/TRIP-2026-0914')
})

test('skips a last breadcrumb without a link and uses the one before it', () => {
  renderHero({ crumbs: [{ label: 'Chuyến hàng', to: '/chuyen' }, { label: 'TRIP-2026-0914', mono: true }] })
  expect(screen.getByRole('link', { name: 'Quay lại Chuyến hàng' })).toHaveAttribute('href', '/chuyen')
})

test('an explicit back wins over the breadcrumbs', () => {
  renderHero({
    back: { to: '/doi-xe', label: 'Quay lại đội xe' },
    crumbs: [{ label: 'Đội xe', to: '/doi-xe/khac' }, { label: 'VEHICLE-002', mono: true }],
  })
  expect(screen.getByRole('link', { name: 'Quay lại đội xe' })).toHaveAttribute('href', '/doi-xe')
  expect(screen.queryByRole('link', { name: 'Quay lại Đội xe' })).not.toBeInTheDocument()
})

test('back={false} turns the derived back link off', () => {
  renderHero({ back: false, crumbs: [{ label: 'Chuyến hàng', to: '/chuyen' }, { label: 'TRIP-2026-0914' }] })
  expect(screen.queryByRole('link', { name: /^Quay lại/ })).not.toBeInTheDocument()
})

test('no breadcrumbs and no back: no back link', () => {
  renderHero({ description: 'Mô tả' })
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

test('breadcrumbs without any link: no back link', () => {
  renderHero({ crumbs: [{ label: 'Chuyến hàng' }] })
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

test('the back link sits in the same header as the title, outside the breadcrumb navigation and the heading', () => {
  renderHero({ crumbs: [{ label: 'Chuyến hàng', to: '/chuyen' }, { label: 'TRIP-2026-0914' }] })
  const back = screen.getByRole('link', { name: 'Quay lại Chuyến hàng' })
  const heading = screen.getByRole('heading', { level: 1, name: 'So sánh phương án' })
  expect(back.closest('header')).toBe(heading.closest('header'))
  expect(back.closest('nav')).toBeNull()
  expect(heading).not.toContainElement(back)
})
