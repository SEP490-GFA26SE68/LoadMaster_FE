/** Màn 404 và trang lỗi chung của router. */
export const notFound = {
  errorCode: 'Lỗi',
  title: 'Không tìm thấy trang',
  description:
    'Đường dẫn không tồn tại hoặc đã bị đổi. Kiểm tra lại liên kết hoặc quay về màn chính.',
  errorTitle: 'Đã xảy ra lỗi',
  errorDescription:
    'Màn hình gặp sự cố khi tải. Thử tải lại trang; nếu vẫn lỗi, báo cho đội LoadMaster.',
  backHome: 'Về màn chính',
  reload: 'Tải lại trang',
  /** 403 — phân quyền giả lập ở FE (D-41). */
  forbiddenTitle: 'Không có quyền truy cập',
  forbiddenDescription: 'Tài khoản {role} không mở được màn này.',
  /** Ai giúp được: người công ty hỏi quản trị công ty của mình, quản trị công ty hỏi đội LoadMaster, nhân sự nền tảng hỏi quản trị hệ thống. */
  forbiddenHelp: {
    staff: 'Cần dùng màn này thì liên hệ quản trị công ty của bạn.',
    companyAdmin: 'Cần dùng màn này thì gửi yêu cầu hỗ trợ cho đội LoadMaster.',
    platform: 'Cần dùng màn này thì liên hệ quản trị hệ thống.',
  },
} as const
