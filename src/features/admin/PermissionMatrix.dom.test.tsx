import { PERMISSIONS } from '@/features/auth/permissions'
import { PERMISSION_GROUPS } from './permission-groups'
import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PermissionMatrix } from './PermissionMatrix'

/**
 * Tab "Ma trận quyền" (LM-092, FE-0-01, FE-0-06): bảng chỉ đọc dựng từ `ROLE_PERMISSIONS`. Kỳ vọng chép tay từ ma trận của PRD v2 mục
 * 5.2, không đọc lại bảng quyền.
 */
function renderMatrix() {
  render(<I18nProvider><PermissionMatrix /></I18nProvider>)
  return screen.getByRole('table')
}

/** Các ô vai trò ("Có" / "Không") của dòng có nhãn bắt đầu bằng `label`, theo thứ tự cột. */
function cellsOf(matrix: HTMLElement, label: string) {
  const row = within(matrix).getAllByRole('row').find((item) => item.textContent?.startsWith(label))
  if (!row) throw new Error(`Không có dòng quyền ${label}`)
  return within(row).getAllByRole('cell').slice(1).map((cell) => cell.textContent)
}

const NO = 'Không'
const YES = 'Có'

test('tám cột vai trò theo thứ tự nền tảng → công ty, 40 dòng quyền, không mã nội bộ; không còn nhà sản xuất, logistics và quyền của họ', () => {
  const matrix = renderMatrix()
  expect(within(matrix).getAllByRole('columnheader').map((cell) => cell.textContent)).toStrictEqual([
    'Quyền', 'Quản trị hệ thống', 'Quản lý nền tảng', 'Hỗ trợ khách hàng', 'Quản trị công ty', 'Quản lý công ty', 'Điều phối viên',
    'Nhân viên kho', 'Tài xế',
  ])
  // Một dòng tiêu đề, các khu vực (có companyWarehouses), mọi quyền (payroll.manage + payroll.viewOwn), một dòng tổng
  expect(within(matrix).getAllByRole('row')).toHaveLength(2 + PERMISSION_GROUPS.length + PERMISSIONS.length)
  // Dòng quyền có chín ô (tên + tám vai trò); dòng khu vực chỉ một ô, dòng tổng tám ô
  const permissionRows = within(matrix).getAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length === 9)
  expect(permissionRows).toHaveLength(40)
  // Dòng đầu và dòng cuối của ma trận; mã quyền (`trips.edit`) không hiện ở đâu
  const labels = permissionRows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)
  expect([labels[0], labels.at(-1)]).toStrictEqual(['Tạo và quản lý công ty khách hàng', 'Giao hàng'])
  expect(labels.filter((label) => /[a-zA-Z]+\.[a-zA-Z]+/.test(label ?? '') && !label?.includes('.xlsx'))).toStrictEqual([])
  expect(labels).toContain('Xem giám sát chuyến đang chạy')
  expect(screen.getByText('Màn và nút của quyền không có sẽ được ẩn khỏi vai trò đó.')).toBeInTheDocument()
  // Phiếu lương thuộc khu vực lương; hỗ trợ gọi ngắn
  for (const group of ['Bảng lương', 'Hỗ trợ và liên hệ']) expect(within(matrix).getByText(group)).toBeInTheDocument()
})

test('quản trị hệ thống và quản trị công ty quản lý người dùng; ba vai trò nền tảng không có quyền vận hành', () => {
  const matrix = renderMatrix()
  // Cột: quản trị hệ thống, quản lý nền tảng, hỗ trợ, quản trị công ty, quản lý, điều phối, kho, tài xế
  expect(cellsOf(matrix, 'Tạo và quản lý công ty khách hàng')).toStrictEqual([YES, YES, NO, NO, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Xem và sửa thông tin công ty của mình')).toStrictEqual([NO, NO, NO, YES, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Quản lý người dùng')).toStrictEqual([YES, NO, NO, YES, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Xem nhật ký hệ thống')).toStrictEqual([YES, NO, NO, YES, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Tạo, sửa gói cước và chính sách credit')).toStrictEqual([NO, YES, NO, NO, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Xử lý yêu cầu hỗ trợ')).toStrictEqual([NO, NO, YES, NO, NO, NO, NO, NO])
  // Duyệt kiến thức Lumo học từ câu trả lời yếu: quản trị hệ thống và hỗ trợ khách hàng; số đếm xu hướng vẫn của hai vai trò quản trị / quản lý nền tảng
  expect(cellsOf(matrix, 'Xem câu trả lời yếu của Lumo, soạn và duyệt kiến thức cho Lumo')).toStrictEqual([YES, NO, YES, NO, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Xem số đếm xu hướng của trợ lý Lumo')).toStrictEqual([YES, YES, NO, NO, NO, NO, NO, NO])
  expect(cellsOf(matrix, 'Gửi yêu cầu hỗ trợ')).toStrictEqual([NO, NO, NO, YES, YES, YES, YES, YES])
  expect(cellsOf(matrix, 'Xem chuyến hàng')).toStrictEqual([NO, NO, NO, NO, YES, YES, NO, NO])
  expect(cellsOf(matrix, 'Xếp hàng tại kho')).toStrictEqual([NO, NO, NO, NO, NO, NO, YES, NO])
  expect(cellsOf(matrix, 'Giao hàng')).toStrictEqual([NO, NO, NO, NO, NO, NO, NO, YES])
  // Bảng lương (tài xế, điều phối, kho) do quản lý công ty quản lý, như các controller lương của công ty (hasRole MANAGER) ở backend
  expect(cellsOf(matrix, 'Quản lý cấu hình và tính bảng lương tài xế, điều phối, kho')).toStrictEqual([NO, NO, NO, NO, YES, NO, NO, NO])
  // Điều phối viên và nhân viên kho đọc phiếu lương của chính mình (/api/dispatcher/payroll, /api/warehouse/payroll)
  expect(cellsOf(matrix, 'Xem phiếu lương của mình')).toStrictEqual([NO, NO, NO, NO, NO, YES, YES, NO])
})

test('chỉ quản lý công ty xuất báo cáo; điều phối chạy tối ưu, chỉnh sửa và duyệt phương án (FE-0-07)', () => {
  const matrix = renderMatrix()
  expect(cellsOf(matrix, 'Xuất báo cáo .xlsx')).toStrictEqual([NO, NO, NO, NO, YES, NO, NO, NO])
  expect(cellsOf(matrix, 'Chỉnh sửa và duyệt phương án')).toStrictEqual([NO, NO, NO, NO, NO, YES, NO, NO])
  expect(cellsOf(matrix, 'Xem phương án 3D và so sánh')).toStrictEqual([NO, NO, NO, NO, YES, YES, NO, NO])
  expect(cellsOf(matrix, 'Chạy tối ưu')).toStrictEqual([NO, NO, NO, NO, NO, YES, NO, NO])
  // Yêu cầu giao (FE-4b-02): quản lý công ty và điều phối viên xem, chỉ điều phối viên tạo và sửa
  expect(cellsOf(matrix, 'Xem yêu cầu giao')).toStrictEqual([NO, NO, NO, NO, YES, YES, NO, NO])
  expect(cellsOf(matrix, 'Tạo, sửa yêu cầu giao')).toStrictEqual([NO, NO, NO, NO, NO, YES, NO, NO])
  // FE-0-06: ghi vào kho kiện, loại kiện và in nhãn theo quyền quản lý kho kiện của nhân viên kho (như backend)
  expect(cellsOf(matrix, 'Nhập file, thêm kiện, loại kiện, gỡ cờ kiện')).toStrictEqual([NO, NO, NO, NO, NO, NO, YES, NO])
  expect(cellsOf(matrix, 'Xem kho kiện')).toStrictEqual([NO, NO, NO, NO, YES, YES, YES, NO])
})
