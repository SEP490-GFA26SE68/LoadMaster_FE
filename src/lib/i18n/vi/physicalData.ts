/**
 * Số liệu vật lý của loại xe khi nối máy chủ (tải trọng sàn, lệch trọng tâm ngang), câu lỗi của ô số có hai chữ số lẻ (form loại kiện dùng
 * chung) và cảnh báo thiếu dữ liệu của lần chạy tối ưu (hộp chạy ở Thiết lập tối ưu và màn So sánh theo lần chạy).
 */
export const physicalData = {
  vehicle: {
    floorLoad: 'Tải trọng sàn',
    floorLoadHint: 'Khối lượng tối đa trên mỗi m² sàn thùng. Để trống là không kiểm tải sàn.',
    cogY: 'Lệch trọng tâm ngang tối đa',
    cogYHint: 'Theo % chiều rộng lòng thùng. Để trống là dùng cùng ngưỡng lệch dọc.',
  },
  errors: {
    nonNegative: 'Nhập số từ 0 trở lên.',
    positive: 'Nhập số lớn hơn 0.',
    decimalScale: 'Tối đa hai chữ số sau dấu thập phân.',
    cannotClear: 'Máy chủ chưa xoá được giá trị đã lưu: nhập giá trị mới, hoặc giữ giá trị cũ.',
  },
  warnings: {
    title: 'Dữ liệu kiện còn thiếu',
    PACKAGE_TYPE_MISSING: {
      one: '{count} kiện chưa gắn loại kiện nên không được xoay khi xếp.',
      other: '{count} kiện chưa gắn loại kiện nên không được xoay khi xếp.',
    },
    codes: 'Kiện: {codes}',
    more: {
      one: '{count} kiện khác',
      other: '{count} kiện khác',
    },
    openPackages: 'Mở Kho kiện',
    openPackageTypes: 'Mở Loại kiện',
  },
} as const
