import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { DemoAccounts } from './DemoAccounts'

/** Danh sách tài khoản dùng thử thu gọn sau một nút: màn đăng nhập vừa một màn hình 1366 × 768, danh sách mở ra tự cuộn trong khung. */
function renderAccounts() {
  const onPick = vi.fn()
  render(
    <I18nProvider>
      <DemoAccounts onPick={onPick} />
    </I18nProvider>,
  )
  return { onPick, user: userEvent.setup(), toggle: screen.getByRole('button', { name: 'Tài khoản dùng thử' }) }
}

test('the demo accounts start folded behind one button and open in place', async () => {
  const { user, toggle } = renderAccounts()
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('group')).not.toBeInTheDocument()

  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const list = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
  expect(list).toContainElement(screen.getByRole('group', { name: 'Nền tảng' }))
  expect(screen.getByText('Mật khẩu chung: loadmaster')).toBeInTheDocument()

  await user.click(toggle)
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('picking an account fills the form and keeps the list open to try another role', async () => {
  const { user, toggle, onPick } = renderAccounts()
  await user.click(toggle)
  await user.click(screen.getByRole('button', { name: /dieuphoi@loadmaster\.vn/ }))
  expect(onPick).toHaveBeenCalledWith('dieuphoi@loadmaster.vn', 'loadmaster')
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
})
