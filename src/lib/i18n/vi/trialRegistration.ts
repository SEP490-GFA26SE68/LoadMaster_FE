/** Đăng ký dùng thử `/dang-ky-trai-nghiem`. Nhãn ô và bước nhập mã lấy ở `guestRegistration`. */
export const trialRegistration = {
  steps: {
    info: 'Thông tin công ty',
    otp: 'Mã xác nhận',
    review: 'Duyệt đơn',
  },
  step1: {
    title: 'Đăng ký dùng thử 14 ngày',
    description: 'Không cần trả tiền. Đội LoadMaster duyệt đơn rồi gửi tài khoản về email của bạn.',
    companyCode: 'Mã công ty viết tắt (không bắt buộc)',
    companyCodeHint: 'Bỏ trống thì hệ thống tự đặt',
    note: 'Bạn muốn thử việc gì trước?',
    noteHint: 'Ví dụ số xe, loại hàng hay chuyến khó xếp nhất. Không bắt buộc.',
    submit: 'Gửi mã xác nhận',
    submitting: 'Đang gửi mã…',
  },
  step2: {
    submit: 'Gửi đơn dùng thử',
    submitting: 'Đang gửi đơn…',
  },
  slip: {
    period: 'Dùng thử 14 ngày',
    price: 'Chi phí',
    free: 'Miễn phí',
    note: 'Đội LoadMaster duyệt đơn rồi gửi tài khoản qua email.',
  },
  success: {
    title: 'Đơn dùng thử đã gửi đi',
    description: 'Đội LoadMaster đang xem đơn của {company}. Duyệt xong, tài khoản quản trị gửi về {email}.',
    backHome: 'Về trang giới thiệu',
    toLogin: 'Đăng nhập',
  },
  rejected: {
    title: 'Đơn dùng thử chưa được nhận',
    description: 'Hệ thống kiểm tra thông tin bạn gửi và chưa nhận được đơn này.',
    reasonHeader: 'Lý do',
    defaultReason: 'Mã số thuế hoặc email đã có trên hệ thống.',
    emailNote: 'Lý do cũng đã gửi về email của bạn. Cần hỏi thêm, bạn gửi yêu cầu cho đội LoadMaster.',
    editInfo: 'Sửa thông tin',
    contactSupport: 'Liên hệ đội LoadMaster',
  },
  toasts: {
    otpResent: 'Đã gửi lại mã xác nhận.',
  },
  validation: {
    companyNameRequired: 'Vui lòng nhập tên công ty',
    companyCodeInvalid: 'Mã công ty dài 3 đến 50 ký tự, chỉ gồm chữ không dấu, số, gạch ngang hoặc gạch dưới',
    taxCodeRequired: 'Vui lòng nhập mã số thuế',
    taxCodeInvalid: 'Mã số thuế phải có 10 hoặc 13 chữ số (ví dụ 0101234567 hoặc 0101234567-001)',
    fullNameRequired: 'Vui lòng nhập họ tên người quản trị',
    emailRequired: 'Vui lòng nhập email nhận tài khoản',
    emailInvalid: 'Email không đúng định dạng',
  },
} as const
