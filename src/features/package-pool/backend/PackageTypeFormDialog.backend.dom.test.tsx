import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'

import { PackageTypeFormDialog } from './PackageTypeFormDialog'
import { fetchPackageType, savePackageType, type PackageType, type PackageTypeInput } from './package-types-api'

/**
 * Form loại kiện của máy chủ: một ô "Hàng dễ vỡ" và một ô "Tải trên tối đa" — để trống là không giới hạn, 0 là không đặt gì lên trên. Máy chủ bỏ
 * qua `null` khi sửa nên xoá giá trị đã lưu đi bằng `clearFields`.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages',
}))

const TYPE: PackageType = {
  id: '61', companyId: '1', typeCode: 'BOX-60', name: 'Thùng 60 × 40', lengthCm: 60, widthCm: 40, heightCm: 40, weightKg: 8,
  maxStackWeightKg: 120, isFragile: false, rotationAllowed: true, allowRotateX: true, allowRotateY: true,
  allowRotateZ: true,
}

const TYPE_DTO = {
  id: 61, companyId: 1, typeCode: 'BOX-60', name: 'Thùng 60 × 40', length: 60, width: 40, height: 40, weightKg: 8, maxStackingWeightKg: '416.56',
  isFragile: false, rotationAllowed: true, allowRotateX: true, allowRotateY: true, allowRotateZ: true,
}

beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => {
  vi.unstubAllGlobals()
  connectApiAuth(() => Promise.resolve(null))
})

function renderDialog(type?: PackageType) {
  const onSubmit = vi.fn<(input: PackageTypeInput) => Promise<void>>(() => Promise.resolve())
  render(
    <I18nProvider>
      <PackageTypeFormDialog type={type} onClose={vi.fn()} onSubmit={onSubmit} />
    </I18nProvider>,
  )
  return onSubmit
}

async function replace(user: ReturnType<typeof userEvent.setup>, name: string, value: string) {
  const input = screen.getByRole('spinbutton', { name })
  await user.clear(input)
  await user.type(input, value)
}

const TOP_LOAD = 'Tải trên tối đa'

test('thêm loại kiện để trống tải trên: gửi null (không giới hạn), không điền giá trị mặc định', async () => {
  const onSubmit = renderDialog()
  const user = userEvent.setup()

  const topLoad = screen.getByRole('spinbutton', { name: TOP_LOAD })
  expect(topLoad).toHaveValue(null)
  expect(topLoad).toHaveAccessibleDescription(/Để trống.*không giới hạn.*0/)
  await user.type(screen.getByRole('textbox', { name: 'Tên loại kiện' }), 'Thùng nước suối')
  await user.click(screen.getByRole('button', { name: 'Thêm loại kiện' }))

  await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  const input = onSubmit.mock.calls[0]?.[0]
  expect(input).toMatchObject({ name: 'Thùng nước suối', maxStackWeightKg: null, isFragile: false })
  expect(input).not.toHaveProperty('clearFields')
  expect(input).not.toHaveProperty('topLoadCapacityKgM2')
})

test('tải trên 0 giữ là 0, và loại dễ vỡ gửi isFragile', async () => {
  const onSubmit = renderDialog(TYPE)
  const user = userEvent.setup()
  await replace(user, TOP_LOAD, '0')
  await user.click(screen.getByRole('switch', { name: 'Hàng dễ vỡ' }))
  await user.click(screen.getByRole('button', { name: 'Lưu loại kiện' }))
  await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ maxStackWeightKg: 0, isFragile: true })
})

test('sửa loại kiện: xoá tải trên đã lưu thì nêu trường cần xoá', async () => {
  const onSubmit = renderDialog(TYPE)
  const user = userEvent.setup()

  const topLoad = screen.getByRole('spinbutton', { name: TOP_LOAD })
  expect(topLoad).toHaveValue(120)
  await user.clear(topLoad)
  await user.click(screen.getByRole('button', { name: 'Lưu loại kiện' }))

  await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ maxStackWeightKg: null, clearFields: ['maxStackingWeightKg'] })
})

test('quá hai chữ số lẻ là lỗi của ô, không gửi', async () => {
  const onSubmit = renderDialog(TYPE)
  const user = userEvent.setup()

  await replace(user, TOP_LOAD, '12.345')
  await user.click(screen.getByRole('button', { name: 'Lưu loại kiện' }))
  expect(await screen.findByText('Tối đa hai chữ số sau dấu thập phân.')).toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
})

test('không còn ô sức chịu nén theo mét vuông và phần ước tính thùng carton', () => {
  renderDialog(TYPE)
  expect(screen.queryByRole('spinbutton', { name: /Sức chịu nén/ })).not.toBeInTheDocument()
  expect(screen.queryByText('Ước tính cho thùng carton')).not.toBeInTheDocument()
})

test('API loại kiện: gửi tải trên và clearFields khi lưu, đọc BigDecimal dạng chuỗi, vắng là null', async () => {
  const backend = stubBackend({
    'PUT /api/package-types/61': { body: envelope(TYPE_DTO) },
    'GET /api/package-types/62': { body: envelope({ ...TYPE_DTO, id: 62, maxStackingWeightKg: null }) },
  })

  const { id: _id, companyId: _company, ...input } = TYPE
  const saved = await savePackageType({ ...input, maxStackWeightKg: null, clearFields: ['maxStackingWeightKg'] }, '61')

  expect(backend.calls[0]?.body).toMatchObject({ length: 60, width: 40, maxStackingWeightKg: null, clearFields: ['maxStackingWeightKg'] })
  expect(backend.calls[0]?.body).not.toHaveProperty('topLoadCapacityKgM2')
  expect(saved.maxStackWeightKg).toBe(416.56)
  expect((await fetchPackageType('62')).maxStackWeightKg).toBeNull()
})
