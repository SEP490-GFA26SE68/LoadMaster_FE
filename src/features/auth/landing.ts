import type { Role } from '@/types/user'

/**
 * Màn chính của từng vai trò: nơi đăng nhập xong mở ra khi người dùng chưa định vào trang cụ thể, cũng là đích của nút "Về màn chính"
 * (403, 404), logo và nút thoát — nên phải là màn vai trò đó mở được.
 */
export const ROLE_HOME: Readonly<Record<Role, string>> = {
  // PRD v2 mục 5.1 đặt `/nen-tang/cong-ty`, `/nen-tang/goi`, `/ho-tro`: quản trị hệ thống mở màn Công ty (FE-8-06), quản lý nền tảng mở danh mục gói
  // cước (FE-8-02), Hỗ trợ khách hàng mở màn yêu cầu hỗ trợ (FE-8-07). Quản trị công ty mở màn Người dùng.
  systemAdmin: '/nen-tang/cong-ty',
  systemManager: '/nen-tang/goi',
  systemSupporter: '/ho-tro',
  companyAdmin: '/nguoi-dung',
  companyManager: '/tong-quan',
  dispatcher: '/chuyen',
  warehouse: '/tra-cuu-kien',
  driver: '/tai-xe',
}

/** Trang giới thiệu công khai: khách chưa đăng nhập mở gốc `/` thì tới đây thay cho màn đăng nhập (`RequireAuth`). */
export const PUBLIC_HOME = '/gioi-thieu'
/** Bảng giá công khai — cùng đầu trang, chân trang với trang giới thiệu. */
export const PUBLIC_PRICING = '/bang-gia'
/** Chính sách bảo mật công khai — nói dữ liệu nào app thu, gửi đi đâu, lưu ở đâu; mở từ form liên hệ và chân trang. */
export const PUBLIC_PRIVACY = '/chinh-sach-bao-mat'
/** Điều khoản sử dụng công khai — cùng khung với chính sách bảo mật (`marketing/legal`); mở từ chân trang và từ trang kia. */
export const PUBLIC_TERMS = '/dieu-khoan-su-dung'
/** Phương án mẫu toàn màn hình: khung 3D xoay được của chuyến mẫu trang giới thiệu, trạng thái nằm trên URL để chia sẻ; ngoài `RequireAuth`. */
export const PUBLIC_SAMPLE_PLAN = '/phuong-an-mau'
/** Ba trang đăng ký công khai (chỉ khi nhóm `registration` nối backend; kho mẫu chuyển về trang giới thiệu); ngoài `RequireAuth`. */
export const TRIAL_REGISTRATION = '/dang-ky-trai-nghiem'
export const GUEST_REGISTRATION = '/dang-ky'
export const REGISTRATION_SUCCESS = '/dang-ky-thanh-cong'
/** Đặt mật khẩu mới bằng mã gửi qua email (chỉ khi đăng nhập bằng máy chủ); ngoài `RequireAuth`. */
export const PASSWORD_RESET = '/quen-mat-khau'

/** Trang đặt mật khẩu mới, điền sẵn email đang gõ ở màn đăng nhập hay email của hồ sơ. */
export function passwordResetPath(email: string): string {
  const trimmed = email.trim()
  return trimmed === '' ? PASSWORD_RESET : `${PASSWORD_RESET}?email=${encodeURIComponent(trimmed)}`
}

/**
 * Trang mở sau khi đăng nhập. `from` là trang định vào trước khi bị chuyển tới màn đăng nhập (kèm query).
 * Gốc `/`, `/gioi-thieu` và chính màn đăng nhập không phải lựa chọn của người dùng — mở ứng dụng luôn đi qua đó — nên đổi thành
 * màn của vai trò, giữ nguyên query (ví dụ `?lang=en`). Liên kết sâu khác được giữ.
 */
export function landingPath(role: Role, from?: string): string {
  if (!from) return ROLE_HOME[role]
  const queryStart = from.search(/[?#]/)
  const path = queryStart === -1 ? from : from.slice(0, queryStart)
  if (path !== '/' && path !== '/gioi-thieu' && path !== '/dang-nhap') return from
  return ROLE_HOME[role] + (queryStart === -1 ? '' : from.slice(queryStart))
}
