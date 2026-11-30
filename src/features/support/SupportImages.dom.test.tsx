import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { SupportImages } from './SupportImagePicker'

/** Ảnh đính kèm của yêu cầu hỗ trợ: một hàng ảnh nhỏ nằm ngang, bấm một ảnh thì mở ảnh lớn, đi qua lại được giữa các ảnh. */
const IMAGES = [1, 2, 3, 4, 5].map((n) => `data:image/png;base64,AAA${n}`)

function renderImages() {
  render(
    <I18nProvider>
      <SupportImages images={IMAGES} />
    </I18nProvider>,
  )
}

test('attachments sit in one horizontal row of same-size thumbnails', () => {
  renderImages()
  const list = screen.getByRole('list', { name: 'Ảnh đính kèm' })
  expect(list.className).toContain('flex-nowrap')
  expect(list.className).toContain('overflow-x-auto')
  expect(within(list).getAllByRole('button')).toHaveLength(5)
  expect(within(list).getByRole('img', { name: 'Ảnh đính kèm 1' })).toBeInTheDocument()
})

test('clicking a thumbnail opens it large, with previous / next and a counter', async () => {
  const user = userEvent.setup()
  renderImages()
  await user.click(screen.getByRole('button', { name: 'Xem ảnh 3 cỡ lớn' }))

  const viewer = await screen.findByRole('dialog', { name: 'Ảnh đính kèm 3' })
  expect(within(viewer).getByRole('img', { name: 'Ảnh đính kèm 3' })).toHaveAttribute('src', IMAGES[2])
  expect(within(viewer).getByText('3/5')).toBeInTheDocument()

  await user.click(within(viewer).getByRole('button', { name: 'Ảnh sau' }))
  expect(within(viewer).getByRole('img', { name: 'Ảnh đính kèm 4' })).toHaveAttribute('src', IMAGES[3])

  await user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(within(viewer).getByRole('img', { name: 'Ảnh đính kèm 2' })).toHaveAttribute('src', IMAGES[1])

  await user.click(within(viewer).getByRole('button', { name: 'Đóng' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('previous is disabled on the first image and next on the last', async () => {
  const user = userEvent.setup()
  renderImages()
  await user.click(screen.getByRole('button', { name: 'Xem ảnh 1 cỡ lớn' }))
  const viewer = await screen.findByRole('dialog')
  expect(within(viewer).getByRole('button', { name: 'Ảnh trước' })).toBeDisabled()
  await user.keyboard('{End}')
  expect(within(viewer).getByText('5/5')).toBeInTheDocument()
  expect(within(viewer).getByRole('button', { name: 'Ảnh sau' })).toBeDisabled()
})
