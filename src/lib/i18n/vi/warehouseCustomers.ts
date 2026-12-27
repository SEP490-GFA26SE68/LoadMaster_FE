
export const warehouseCustomers = {
  title: 'Khách hàng gửi hàng',
  description: 'Theo dõi tiến độ tiếp nhận kiện theo từng yêu cầu giao.',
  requirementCount: '{count} yêu cầu giao',
  requirement: 'Yêu cầu giao #{id}',
  packageCount: '{received} / {expected} kiện',
  receivedOf: 'Đã nhận {received} / {expected} kiện',
  receivedCount: 'Đã nhận {count} kiện',
  remaining: 'Còn {count} kiện dự kiến',
  complete: 'Đã nhận đủ số kiện dự kiến',
  exceeded: 'Vượt dự kiến {count} kiện',
  noExpected: 'Không có số kiện dự kiến',
  unknownCustomer: 'Chưa có tên khách hàng',
  loading: 'Đang tải dữ liệu khách hàng...',
  loadError: 'Không tải được dữ liệu',
  retry: 'Thử lại',
  empty: 'Chưa có khách hàng nào có yêu cầu giao.',
} as const
