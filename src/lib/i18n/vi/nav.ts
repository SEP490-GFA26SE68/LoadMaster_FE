/** Thanh điều hướng và menu tài khoản (`app/NavRail.tsx`); mục nào hiện với vai trò nào khai ở `app/nav-items.ts`. */
export const nav = {
  customers: 'Khách hàng',
  label: 'Điều hướng chính',
  dashboard: 'Bảng điều khiển',
  trips: 'Chuyến hàng',
  /** Chuyến trong ngày dựng thành các cửa xuất hàng (`/san-kho`): điều phối viên và quản lý công ty. */
  dockYard: 'Sân kho',
  tripClaims: 'Phiếu xin chuyến',
  warehouseVehicles: "Xe trong kho",
  warehouse: 'Kho',
  driver: 'Tài xế',
  fleet: 'Đội xe',
  users: 'Người dùng',
  employees: 'Nhân viên',
  audit: 'Nhật ký',
  // Kho kiện (FE-3b-03): điều phối viên quản lý, quản lý công ty chỉ đọc. Yêu cầu giao (FE-4b-02): quản lý công ty lập, điều phối viên xem
  packages: 'Kho kiện',
  requirements: 'Yêu cầu giao',
  // Giám sát chuyến đang vận chuyển (FE-6-10): điều phối viên và quản lý công ty
  monitoring: 'Giám sát',
  // Gói cước (FE-8-02, FE-8-03): quản lý nền tảng quản lý danh mục gói, quản trị công ty xem gói và credit của công ty
  plans: 'Gói cước',
  subscriptionHistory: 'Lịch sử gói cước',
  trialRequests: 'Yêu cầu dùng thử',
  /** Số đếm xu hướng của trợ lý Lumo ở trang công khai: hai vai trò nền tảng, chỉ khi nhóm `assistant` nối máy chủ. */
  assistantStats: 'Trợ lý Lumo',
  /** Duyệt kiến thức của Lumo từ câu trả lời yếu: quản trị hệ thống, hỗ trợ khách hàng; chỉ khi nhóm `assistant` nối máy chủ. */
  assistantLearning: 'Lumo học',
  billing: 'Gói và credit',
  payroll: 'Bảng lương',
  payrollOwn: 'Phiếu lương',
  // Công ty (FE-8-06): quản trị hệ thống. Hỗ trợ (FE-8-07): Hỗ trợ khách hàng; mục menu tài khoản của người dùng công ty
  companies: 'Công ty',
  // Thông tin công ty của chính mình: quản trị công ty
  companyProfile: 'Thông tin công ty',
  support: 'Hỗ trợ',
  supportRequests: 'Yêu cầu hỗ trợ',
  // Kho của công ty (`/quan-ly-kho`): quản lý công ty; cùng tên với tiêu đề màn
  companyWarehouses: 'Quản lý kho',
  // Liên hệ của khách: yêu cầu khách chưa có tài khoản gửi từ trang giới thiệu; quản trị hệ thống và hỗ trợ khách hàng
  contacts: 'Liên hệ của khách',
  /** Nút cuối khay khi thanh không đủ chỗ cho mọi mục (`NavTray`): mở menu các mục còn lại. */
  more: 'Thêm',
  moreItems: { one: 'Thêm {count} mục', other: 'Thêm {count} mục' },
  /** Mục đang mở nằm trong "Thêm": nút mang tên mục đó. */
  moreCurrent: { one: 'Thêm {count} mục — đang mở: {label}', other: 'Thêm {count} mục — đang mở: {label}' },
  account: 'Tài khoản {name}',
  signOut: 'Đăng xuất',
  /** Mục của menu tài khoản, mở `/ho-so` (LM-096). */
  profile: 'Hồ sơ cá nhân',
  /** Nhãn cho logo ở đầu thanh điều hướng, đưa về màn chính. */
  home: 'LoadMaster — về màn chính',
} as const
