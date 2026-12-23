import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { InspectorShell } from './InspectorShell'

/**
 * Hộp "Chi tiết / Hiển thị" của Planner: từ 1.280 px không modal — nút khác bấm được ngay, hộp vẫn mở —, hẹp hơn là hộp modal. Đóng
 * hộp thì con trỏ về nút đã mở nó, trừ khi người dùng đã đưa con trỏ sang chỗ khác.
 */
const WIDE = '(min-width: 80rem)'
let media: MatchMediaControl | undefined
afterEach(() => { media?.restore(); media = undefined })

function renderShell({ wide }: { wide: boolean }) {
  media = installMatchMedia({ [WIDE]: wide })
  const onOther = vi.fn()
  function Harness() {
    const [open, setOpen] = useState(false)
    return <I18nProvider>
      <button type="button" data-inspector-toggle aria-expanded={open} onClick={() => setOpen(!open)}>Mở hộp</button>
      <button type="button" onClick={onOther}>Nút khác</button>
      <InspectorShell open={open} onClose={() => setOpen(false)}><button type="button">Trong hộp</button></InspectorShell>
    </I18nProvider>
  }
  render(<Harness />)
  return { onOther, user: userEvent.setup() }
}

const box = () => screen.queryByRole('dialog', { name: 'Thông tin phương án' })

test('on a wide screen the box is not modal: another button works on the first press and the box stays', async () => {
  const { onOther, user } = renderShell({ wide: true })
  await user.click(screen.getByRole('button', { name: 'Mở hộp' }))
  expect(box()).toBeVisible()
  expect(box()).not.toHaveAttribute('aria-modal')
  // Không phủ, không ẩn phần còn lại khỏi trình đọc màn hình
  await user.click(screen.getByRole('button', { name: 'Nút khác' }))
  expect(onOther).toHaveBeenCalledOnce()
  expect(box()).toBeVisible()
  // Con trỏ đang ở nút khác: đóng hộp không kéo con trỏ đi
  await user.click(screen.getByRole('button', { name: 'Mở hộp' }))
  expect(box()).toBeNull()
  expect(screen.getByRole('button', { name: 'Mở hộp' })).toHaveFocus()
})

test.each([{ wide: true, screenKind: 'wide' }, { wide: false, screenKind: 'narrow' }])('Esc and "Đóng" close the box and give focus back to the button that opened it ($screenKind)', async ({ wide }) => {
  const { user } = renderShell({ wide })
  const toggle = screen.getByRole('button', { name: 'Mở hộp' })
  await user.click(toggle)
  expect(box()!.contains(document.activeElement)).toBe(true)
  await user.keyboard('{Escape}')
  expect(box()).toBeNull()
  expect(toggle).toHaveFocus()

  await user.click(toggle)
  await user.click(screen.getByRole('button', { name: 'Đóng' }))
  expect(box()).toBeNull()
  expect(toggle).toHaveFocus()
})

test('on a narrow screen the box is modal: the rest of the page is hidden from assistive technology', async () => {
  const { user } = renderShell({ wide: false })
  await user.click(screen.getByRole('button', { name: 'Mở hộp' }))
  expect(box()).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Nút khác' })).toBeNull()
})
