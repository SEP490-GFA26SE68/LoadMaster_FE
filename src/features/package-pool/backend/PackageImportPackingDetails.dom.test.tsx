import { render, screen, within } from '@testing-library/react'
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
}))
vi.mock('./usePackagePoolQuery', () => ({ usePreviewPackageImportMutation: () => state.preview,
  useConfirmPackageImportMutation: () => state.confirm, useDownloadImportTemplateMutation: () => state.template }))
vi.mock('@/features/requirements/backend/useRequirementsQuery', () => ({ useRequirementsQuery: () => ({ data: [], isPending: false, isError: false }) }))
const legacy: PackageImportRowApi = { rowIndex: 2, packageCode: 'SYNTHETIC', lengthCm: 10, widthCm: 20, heightCm: 30,
  weightKg: 4.5, handlingClass: 'STANDARD', destination: 'Test' }
const full: PackageImportRowApi = { ...legacy, quantity: 2, orientation: '0,2', uprightOnly: false, stackable: true,
  maxTopLoadKg: 0, fragilityLevel: 0, topLoadCapacityKgM2: '12.34', maxLayers: 2, minSupportRatio: '0.1234',
  priority: 5, mustLoad: false, packingGroup: '0001' }
beforeEach(() => { vi.clearAllMocks(); state.preview.data = undefined })
const renderDetails = (row: PackageImportRowApi) => render(<I18nProvider><PackageImportPackingDetails row={row} /></I18nProvider>)
const value = (label: string) => screen.getByText(label).nextElementSibling?.textContent

test('preview expands all eleven packing fields without changing zero/false or precision', async () => {
  renderDetails(full)
  expect(screen.queryByText('Sức chịu nén mặt trên (kg/m²)')).not.toBeInTheDocument()
  await userEvent.setup().click(screen.getByText('Thông số xếp hàng'))
  await screen.findByText('Sức chịu nén mặt trên (kg/m²)')
  expect(value('Hướng đặt (orientation)')).toBe('0,2')
  expect(value('Giữ thẳng đứng (uprightOnly)')).toBe('Không')
  expect(value('Cho xếp chồng (stackable)')).toBe('Có')
  expect(value('Tải đè tối đa (maxTopLoadKg)')).toBe('0')
  expect(value('Mức dễ vỡ (fragilityLevel)')).toBe('0')
  expect(value('Sức chịu nén mặt trên (kg/m²)')).toBe('12,34')
  expect(value('Số tầng tối đa (maxLayers)')).toBe('2')
  expect(value('Tỷ lệ đỡ tối thiểu (minSupportRatio)')).toBe('0,1234')
  expect(value('Độ ưu tiên (priority)')).toBe('5')
  expect(value('Bắt buộc xếp (mustLoad)')).toBe('Không')
  expect(value('Nhóm kiện (packingGroup)')).toBe('0001')
  expect(value('Số lượng (quantity)')).toBe('2')
  expect(state.preview.mutate).not.toHaveBeenCalled()
})
test('legacy responses and explicit null stay unconfigured, never false or zero', async () => {
  renderDetails({ ...legacy, stackable: null, maxTopLoadKg: null })
  const user=userEvent.setup(); await user.click(screen.getByText('Thông số xếp hàng'))
  await screen.findAllByText('Chưa cấu hình')
  expect(value('Cho xếp chồng (stackable)')).toBe('Chưa cấu hình')
  expect(value('Tải đè tối đa (maxTopLoadKg)')).toBe('Chưa cấu hình')
  await user.click(screen.getByText('Thông số xếp hàng'))
  await vi.waitFor(() => expect(screen.queryByText('Tải đè tối đa (maxTopLoadKg)')).not.toBeInTheDocument())
})
test('actual server preview table includes compact packing details', async () => {
  state.preview.data={ totalRows:1, validCount:1, validRows:[full], errors:[], warnings:[] }
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  const row=screen.getByText('SYNTHETIC').closest('tr')!
  await userEvent.setup().click(within(row).getByText('Thông số xếp hàng'))
  await screen.findByText('12,34')
  expect(within(row).getByText('0001')).toBeInTheDocument()
  expect(state.confirm.mutate).not.toHaveBeenCalled()
})
test('sigma validation error preserves row/field and never displays raw server messages', () => {
  state.preview.data={ totalRows:1, validCount:0, validRows:[], warnings:[], errors:[{rowIndex:2,field:'topLoadCapacityKgM2',
    errorCode:'IMPORT_INVALID_TOP_LOAD_CAPACITY', detail:null, message:'RAW SERVER MESSAGE'}] }
  render(<I18nProvider><PackageImportDialog onClose={vi.fn()} onDone={vi.fn()} /></I18nProvider>)
  expect(screen.getByText(/Dòng 2.*Sức chịu nén/)).toBeInTheDocument()
  expect(screen.queryByText('RAW SERVER MESSAGE')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Xác nhận/ })).toBeDisabled()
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
  await screen.findByText('Top load capacity (kg/m²)')
  expect(value('Top load capacity (kg/m²)')).toBe('12.34')
  expect(value('Keep upright (uprightOnly)')).toBe('No')
  expect(value('Stackable (stackable)')).toBe('Yes')
})
