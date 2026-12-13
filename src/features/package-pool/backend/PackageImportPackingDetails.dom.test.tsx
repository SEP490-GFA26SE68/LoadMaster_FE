import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PackageImportPackingDetails } from './PackageImportPackingDetails'
import { PackageImportDialog } from './PackageImportDialog'
import type { ImportPreviewResultApi, PackageImportRowApi } from './package-import-api'

const state = vi.hoisted(() => ({
  preview: { data: undefined as ImportPreviewResultApi | undefined, isPending: false, error: null, reset: vi.fn(), mutate: vi.fn() },
  confirm: { isPending: false, error: null, mutate: vi.fn(), reset: vi.fn() },
  template: { isPending: false, error: null, mutate: vi.fn() },
  requirements: [] as { requirement: Record<string, unknown> }[],
  downloadExcel: vi.fn(() => Promise.resolve(new Blob(['xlsx'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))),
}))
vi.mock('./usePackagePoolQuery', () => ({ usePreviewPackageImportMutation: () => state.preview,
  useConfirmPackageImportMutation: () => state.confirm, useDownloadImportTemplateMutation: () => state.template }))
vi.mock('@/features/requirements/backend/useRequirementsQuery', () => ({ useRequirementsQuery: () => ({ data: state.requirements, isPending: false, isError: false }) }))
vi.mock('@/features/requirements/backend/requirement-writes-api', () => ({ downloadRequirementExcel: state.downloadExcel }))
const legacy: PackageImportRowApi = { rowIndex: 2, packageCode: 'SYNTHETIC', lengthCm: 10, widthCm: 20, heightCm: 30,
  weightKg: 4.5, handlingClass: 'STANDARD', destination: 'Test' }
const full: PackageImportRowApi = { ...legacy, quantity: 2, orientation: '0,2', uprightOnly: false,
  priority: 5, packingGroup: '0001' }
beforeEach(() => {
  vi.clearAllMocks()
  state.preview.data = undefined
  state.requirements = []
  state.downloadExcel.mockResolvedValue(new Blob(['xlsx'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
})
const renderDetails = (row: PackageImportRowApi) => render(<I18nProvider><PackageImportPackingDetails row={row} /></I18nProvider>)
const value = (label: string) => screen.getByText(label).nextElementSibling?.textContent

test('preview expands remaining packing fields after committee drop', async () => {
  renderDetails(full)
  await userEvent.setup().click(screen.getByText('Thông số xếp hàng'))
  expect(value('Hướng đặt (orientation)')).toBe('0,2')
  expect(value('Giữ thẳng đứng (uprightOnly)')).toBe('Không')
  expect(value('Độ ưu tiên (priority)')).toBe('5')
  expect(value('Nhóm kiện (packingGroup)')).toBe('0001')
  expect(value('Số lượng (quantity)')).toBe('2')
  expect(screen.queryByText('Cho xếp chồng (stackable)')).not.toBeInTheDocument()
  expect(screen.queryByText('Mức dễ vỡ (fragilityLevel)')).not.toBeInTheDocument()
  expect(screen.queryByText('Sức chịu nén mặt trên (kg/m²)')).not.toBeInTheDocument()
  expect(screen.queryByText('Bắt buộc xếp (mustLoad)')).not.toBeInTheDocument()
  expect(state.preview.mutate).not.toHaveBeenCalled()
})
test('legacy responses and explicit null stay unconfigured, never false or zero', async () => {
  renderDetails({ ...legacy, uprightOnly: null, priority: null })
  const user=userEvent.setup(); await user.click(screen.getByText('Thông số xếp hàng'))
  await screen.findAllByText('Chưa cấu hình')
  expect(value('Giữ thẳng đứng (uprightOnly)')).toBe('Chưa cấu hình')
  expect(value('Độ ưu tiên (priority)')).toBe('Chưa cấu hình')
  await user.click(screen.getByText('Thông số xếp hàng'))
  await vi.waitFor(() => expect(screen.queryByText('Giữ thẳng đứng (uprightOnly)')).not.toBeInTheDocument())
})
test('actual server preview table includes compact packing details', async () => {
  state.preview.data={ totalRows:1, validCount:1, validRows:[full], errors:[], warnings:[] }
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  const row=screen.getByText('SYNTHETIC').closest('tr')!
  await userEvent.setup().click(within(row).getByText('Thông số xếp hàng'))
  expect(within(row).getByText('0001')).toBeInTheDocument()
  expect(within(row).getByText('0,2')).toBeInTheDocument()
  expect(screen.getByText('Kiện').nextElementSibling).toHaveTextContent('2')
  expect(screen.getByText(/sẽ nhập 2 kiện/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Xác nhận nhập 2 kiện' })).toBeInTheDocument()
  expect(state.confirm.mutate).not.toHaveBeenCalled()
})
test('orientation validation error preserves row/field and never displays raw server messages', () => {
  state.preview.data={ totalRows:1, validCount:0, validRows:[], warnings:[], errors:[{rowIndex:2,field:'orientation',
    errorCode:'ORIENTATION_INVALID', detail:null, message:'RAW SERVER MESSAGE'}] }
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  expect(screen.getByText(/Dòng 2.*Hướng đặt/)).toBeInTheDocument()
  expect(screen.queryByText('RAW SERVER MESSAGE')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Xác nhận/ })).toBeDisabled()
})
test('selecting a requirement with Excel loads that file for warehouse preview', async () => {
  state.requirements = [{
    requirement: {
      id: '741',
      customerName: 'Khách fixture',
      address: 'Địa chỉ máy chủ',
      status: 'PENDING',
      hasExcelFile: true,
      receivedPackageCount: 0,
      expectedPackageCount: 3,
    },
  }]
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  await userEvent.setup().click(screen.getByRole('combobox', { name: 'Yêu cầu giao cần tiếp nhận' }))
  await userEvent.setup().click(await screen.findByRole('option', { name: /#741/ }))
  await waitFor(() => expect(state.downloadExcel).toHaveBeenCalledWith('741'))
  await waitFor(() => expect(state.preview.mutate).toHaveBeenCalled())
  const file = state.preview.mutate.mock.calls[0]?.[0] as File
  expect(file.name).toBe('yeu-cau-giao.xlsx')
})

test('confirm keeps the dialog open with customer and system package codes', async () => {
  state.preview.data = { totalRows: 1, validCount: 1, validRows: [legacy], errors: [], warnings: [] }
  state.requirements = [{
    requirement: {
      id: '741',
      customerName: 'Khách fixture',
      address: 'Địa chỉ máy chủ',
      status: 'PENDING',
      hasExcelFile: false,
      receivedPackageCount: 0,
      expectedPackageCount: 1,
    },
  }]
  state.confirm.mutate = vi.fn((_input: unknown, opts?: { onSuccess?: (data: unknown) => void }) => {
    opts?.onSuccess?.({
      totalImported: 1,
      packageIds: [9],
      orderId: 1,
      packages: [{ id: 9, packageCode: 'PKG-AP-20261213-0001', customerPackageCode: 'KH-HCM-004' }],
    })
  })
  const onDone = vi.fn()
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={onDone} /></I18nProvider>)
  await userEvent.setup().click(screen.getByRole('combobox', { name: 'Yêu cầu giao cần tiếp nhận' }))
  await userEvent.setup().click(await screen.findByRole('option', { name: /#741/ }))
  const file = new File(['x'], 'packages.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  await userEvent.setup().upload(screen.getByLabelText('File kiện (.csv, .xlsx)'), file)
  await userEvent.setup().click(screen.getByRole('button', { name: /Xác nhận nhập/ }))
  expect(screen.getByText('PKG-AP-20261213-0001')).toBeInTheDocument()
  expect(screen.getByText('KH-HCM-004')).toBeInTheDocument()
  expect(onDone).not.toHaveBeenCalled()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Đóng' }))
  expect(onDone).toHaveBeenCalled()
})

test('CSV uses the existing preview mutation with the original file', async () => {
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  const input=screen.getByLabelText('File kiện (.csv, .xlsx)') as HTMLInputElement
  const file=new File(['code,length,width,height,weight,destination\nX,1,1,1,1,Test'], 'packages.csv', {type:'text/csv'})
  await userEvent.setup().upload(input,file)
  expect(state.preview.mutate).toHaveBeenCalledExactlyOnceWith(file)
  expect(state.confirm.mutate).not.toHaveBeenCalled()
})

afterEach(() => { window.history.replaceState({}, '', '/'); window.sessionStorage.clear() })
test('packing preview uses English labels and decimal formatting', async () => {
  window.history.replaceState({}, '', '/?lang=en')
  renderDetails(full)
  await userEvent.setup().click(screen.getByText('Packing details'))
  expect(value('Keep upright (uprightOnly)')).toBe('No')
  expect(value('Orientation (orientation)')).toBe('0,2')
  expect(screen.queryByText('Stackable (stackable)')).not.toBeInTheDocument()
})
