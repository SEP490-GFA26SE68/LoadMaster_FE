import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { AccountMenu } from './AccountMenu'
import { AuthProvider } from './AuthProvider'

vi.mock('@/lib/backend-config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/backend-config')>()),
  usesBackend: (feature: string) => feature === 'payroll',
}))

/** Nhân viên kho mở phiếu lương của mình từ màn kho (thanh điều hướng không có ở `/kho`) khi bảng lương nối máy chủ. */
test('a warehouse worker opens their payslip from the account menu once payroll is on the server', async () => {
  const user = userEvent.setup()
  signedInAs('warehouse')
  render(<I18nProvider><AuthProvider><MemoryRouter initialEntries={['/kho']}><AccountMenu /></MemoryRouter></AuthProvider></I18nProvider>)
  await user.click(screen.getByRole('button', { name: 'Tài khoản Lê Văn Hải' }))
  const menu = within(await screen.findByRole('menu'))
  expect(menu.getByRole('menuitem', { name: 'Phiếu lương' })).toHaveAttribute('href', '/phieu-luong')
})
