/**
 * Lịch sử gói cước `/nen-tang/lich-su-goi` (`platform/SubscriptionHistoryPage`): bảng hợp đồng gói cước của mọi công ty và hộp chi
 * tiết hợp đồng. Gắn vào nhánh `platform.subscriptionHistory`.
 */
export const subscriptionHistory = {
  title: 'Lịch sử gói cước',
  count: { one: '{count} hợp đồng', other: '{count} hợp đồng' },
  description: 'Tra cứu các gói cước đã kích hoạt cho từng công ty trên nền tảng.',
  loading: 'Đang tải lịch sử gói cước',
  retry: 'Thử lại',
  empty: 'Chưa có hợp đồng gói cước nào',
  emptyDescription: 'Gói cước được kích hoạt cho các công ty sẽ hiện ở đây.',
  noMatch: 'Không có hợp đồng nào khớp bộ lọc.',

  search: 'Tìm theo công ty, mã công ty, gói',
  filters: { status: 'Trạng thái', allStatuses: 'Mọi trạng thái' },
  status: { ACTIVE: 'Đang hiệu lực', TRIAL: 'Dùng thử', EXPIRED: 'Đã hết hạn', CANCELLED: 'Đã huỷ', unknown: 'Không rõ' },
  columns: { company: 'Công ty', plan: 'Gói cước', price: 'Giá', period: 'Hiệu lực', status: 'Trạng thái' },
  cycle: { MONTHLY: '/ tháng', YEARLY: '/ năm' },
  open: 'Xem hợp đồng gói của {name}',
  detail: {
    description: 'Hợp đồng gói cước của công ty',
    plan: 'Gói cước',
    planName: 'Tên gói',
    price: 'Giá',
    cycle: 'Chu kỳ',
    cycles: { MONTHLY: 'Hằng tháng', YEARLY: 'Hằng năm' },
    credits: 'Credit được cấp',
    unlimited: 'Không giới hạn',
    autoRenew: 'Tự gia hạn',
    autoRenewOn: 'Có',
    autoRenewOff: 'Không',
    company: 'Công ty',
    companyCode: 'Mã công ty',
    admin: 'Quản trị công ty',
    email: 'Email',
    phone: 'Số điện thoại',
    period: 'Hiệu lực',
    start: 'Bắt đầu',
    end: 'Hết hạn',
    status: 'Trạng thái',
    close: 'Đóng',
  },
} as const
