import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { User } from '@/types/user'
import type { UserFormValues } from './user-form.schema'
import { UserFormDialog } from './UserFormDialog'
import { UsersTable } from './UsersTable'

/**
 * Màn Người dùng khi người dùng đã nối backend (`users`): tài khoản của máy chủ không có kho / chi nhánh và lần hoạt động gần nhất, nên
 * bảng, panel và form bỏ chúng — không ghi "Chưa đăng nhập" cho mọi người, không đòi nhập kho mà máy chủ không lưu.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['users']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'users',
}))

/** Tài khoản như `users-api.ts` dựng từ máy chủ: không kho, không lần hoạt động. */
const ADMIN: User = {
  id: '7', fullName: 'Lý Thanh Tâm', email: 'qtcongty@loadmaster.vn', phone: '0909 111 222', role: 'companyAdmin', status: 'active',
  lastActiveAt: null, companyId: '1',
}
const DISPATCHER: User = {
  id: '9', fullName: 'Trần Minh Khoa', email: 'dieuphoi@loadmaster.vn', phone: '0909 333 444', role: 'dispatcher', status: 'active',
  lastActiveAt: null, companyId: '1',
}

test('the table and the detail panel leave out the depot and the last activity the server does not keep', async () => {
  const user = userEvent.setup()
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={['/nguoi-dung']}>
        <UsersTable users={[ADMIN, DISPATCHER]} viewer={ADMIN} onAction={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )
  const headers = within(screen.getByRole('table')).getAllByRole('columnheader').map((cell) => cell.textContent)
  expect(headers).toStrictEqual(expect.arrayContaining(['Người dùng', 'Điện thoại', 'Vai trò', 'Trạng thái']))
  expect(headers).not.toContain('Kho / chi nhánh')
  expect(headers).not.toContain('Hoạt động gần nhất')
  expect(screen.queryByText('Chưa đăng nhập')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Trần Minh Khoa' }))
  const panel = screen.getByRole('complementary', { name: 'Chi tiết tài khoản Trần Minh Khoa' })
  const info = within(within(panel).getByRole('region', { name: 'Thông tin cá nhân' }))
  expect(info.getAllByRole('term').map((term) => term.textContent)).toStrictEqual(['Mã tài khoản', 'Điện thoại'])
  expect(info.getAllByRole('definition').map((value) => value.textContent)).toStrictEqual(['9', '0909 333 444'])
})

test('company admin selects a required work region before creating a dispatcher without a depot', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn<(values: UserFormValues) => Promise<void>>().mockResolvedValue(undefined)
  render(<I18nProvider><MemoryRouter><UserFormDialog scope="company" onClose={() => {}} onSubmit={onSubmit} /></MemoryRouter></I18nProvider>)
  const form = within(screen.getByRole('dialog', { name: 'Thêm người dùng' }))
  const region = form.getByRole('combobox', { name: 'Vùng làm việc' })
  expect(region).toHaveTextContent('Chọn vùng làm việc')
  expect(region).toBeRequired()
  expect(form.queryByLabelText(/^Kho . chi nhánh/)).toBeNull()
  await user.type(form.getByLabelText(/^Họ và tên/), DISPATCHER.fullName)
  await user.type(form.getByLabelText(/^Số điện thoại/), DISPATCHER.phone)
  await user.type(form.getByLabelText(/^Email/), DISPATCHER.email)
  const submit = form.getByRole('button', { name: 'Thêm người dùng' })
  await user.click(submit)
  expect(region).toHaveAccessibleDescription('Vui lòng chọn vùng làm việc')
  expect(onSubmit).not.toHaveBeenCalled()
  await user.click(region)
  expect((await screen.findAllByRole('option')).map((option) => option.textContent))
    .toStrictEqual(['Vùng I', 'Vùng II', 'Vùng III', 'Vùng IV'])
  await user.click(screen.getByRole('option', { name: 'Vùng II' }))
  await user.click(submit)
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ role: 'dispatcher', region: 'II' }))
})

test('new manager needs no region even after a dispatcher region was selected', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn<(values: UserFormValues) => Promise<void>>().mockResolvedValue(undefined)
  render(<I18nProvider><MemoryRouter><UserFormDialog scope="company" onClose={() => {}} onSubmit={onSubmit} /></MemoryRouter></I18nProvider>)
  const form = within(screen.getByRole('dialog'))
  await user.click(form.getByRole('combobox', { name: 'Vùng làm việc' }))
  await user.click(screen.getByRole('option', { name: 'Vùng II' }))
  await user.click(form.getByRole('combobox', { name: 'Vai trò' }))
  await user.click(screen.getByRole('option', { name: 'Quản lý công ty' }))
  expect(form.queryByRole('combobox', { name: 'Vùng làm việc' })).toBeNull()
  await user.type(form.getByLabelText(/^Họ và tên/), 'Nguyễn An')
  await user.type(form.getByLabelText(/^Email/), 'an@example.com')
  await user.type(form.getByLabelText(/^Số điện thoại/), '0901234567')
  await user.click(form.getByRole('button', { name: 'Thêm người dùng' }))
  expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ role: 'companyManager' })
  expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty('region')
})

test('manager editing hides the legacy region and requires a new choice on switching to staff', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn<(values: UserFormValues) => Promise<void>>().mockResolvedValue(undefined)
  const manager = { ...DISPATCHER, role: 'companyManager' as const, region: 'IV' as const }
  render(<I18nProvider><MemoryRouter><UserFormDialog scope="company" user={manager} onClose={() => {}} onSubmit={onSubmit} /></MemoryRouter></I18nProvider>)
  const form = within(screen.getByRole('dialog', { name: 'Sửa người dùng' }))
  expect(form.queryByRole('combobox', { name: 'Vùng làm việc' })).toBeNull()
  await user.click(form.getByRole('combobox', { name: 'Vai trò' }))
  await user.click(screen.getByRole('option', { name: 'Tài xế' }))
  const region = form.getByRole('combobox', { name: 'Vùng làm việc' })
  expect(region).toBeRequired()
  expect(region).toHaveTextContent('Chọn vùng làm việc')
  await user.click(form.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(onSubmit).not.toHaveBeenCalled()
})

test('editing staff shows the saved region and submits its replacement', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn<(values: UserFormValues) => Promise<void>>().mockResolvedValue(undefined)
  render(<I18nProvider><MemoryRouter><UserFormDialog scope="company" user={{ ...DISPATCHER, region: 'I' }} onClose={() => {}} onSubmit={onSubmit} /></MemoryRouter></I18nProvider>)
  const form = within(screen.getByRole('dialog', { name: 'Sửa người dùng' }))
  const region = form.getByRole('combobox', { name: 'Vùng làm việc' })
  expect(region).toHaveTextContent('Vùng I')
  await user.click(region)
  await user.click(screen.getByRole('option', { name: 'Vùng IV' }))
  await user.click(form.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ role: 'dispatcher', region: 'IV' }))
})

test('editing a company account has no depot field and saves without a depot', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn<(values: UserFormValues) => Promise<void>>().mockResolvedValue(undefined)
  render(<I18nProvider><MemoryRouter><UserFormDialog scope="company" user={DISPATCHER} onClose={() => {}} onSubmit={onSubmit} /></MemoryRouter></I18nProvider>)
  const form = within(screen.getByRole('dialog', { name: 'Sửa người dùng' }))
  expect(form.getByRole('combobox', { name: 'Vùng làm việc' })).toHaveTextContent('Chọn vùng làm việc')
  expect(form.getByText('Sửa thông tin liên hệ, vai trò và vùng làm việc của tài khoản.')).toBeInTheDocument()
  expect(form.queryByLabelText(/^Kho . chi nhánh/)).toBeNull()

  await user.click(form.getByRole('combobox', { name: 'Vùng làm việc' }))
  await user.click(screen.getByRole('option', { name: 'Vùng III' }))
  await user.click(form.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(onSubmit).toHaveBeenCalledTimes(1)
  expect(onSubmit.mock.calls[0]?.[0]).toStrictEqual({
    fullName: 'Trần Minh Khoa', email: 'dieuphoi@loadmaster.vn', phone: '0909 333 444', role: 'dispatcher', depot: '', region: 'III',
  })
})
