/**
 * Dòng mô tả dưới tiêu đề màn (`components/PageHero.tsx`, V2). Một câu nói màn dùng để làm gì — không số liệu, không
 * trạng thái: những thứ đó nằm trong nội dung màn và phải truy được về kho (AGENTS mục 6).
 */
export const pageHero = {
  breadcrumb: 'Vị trí trang',
  /** Tên (và chú thích) của nút quay lại cạnh tiêu đề; `place` là chữ của nơi tới: mục đường dẫn, màn chính của vai trò. */
  backTo: 'Quay lại {place}',
  trips: 'Chuyến trong kỳ, trạng thái phương án và việc cần xử lý trước khi bàn giao kho.',
  tripForm: 'Nhập thông tin chuyến, chọn xe và sắp thứ tự điểm giao.',
  fleet: 'Trạng thái đội xe và xe đang phục vụ chuyến nào.',
  dashboard: 'Chuyến, tỷ lệ lấp đầy và khối lượng đã giao trong kỳ đang xem.',
  users: 'Tài khoản, vai trò và quyền trong hệ thống.',
  audit: 'Ai đã làm gì, lúc nào.',
  profile: 'Thông tin cá nhân, việc của bạn và mật khẩu đăng nhập.',
  // Review 1 (LM-104)
  packageTypes: 'Khuôn kích thước, khối lượng và cách xếp gắn cho kiện của kho kiện.',
  packages: 'Mọi kiện hàng của công ty: tìm, lọc và xem kiện đang ở đâu.',
  labels: 'Nhãn QR của kiện trong kho kiện, in để dán lên từng kiện.',
  lookup: 'Quét hoặc gõ mã để xem kiện đang ở trạng thái nào, thuộc chuyến nào và in lại nhãn.',
  requirements: 'Việc cần giao, theo hạn gần nhất.',
  monitoring: 'Xe đang vận chuyển trên bản đồ, giờ đến dự kiến so với hạn giao và sự cố trên đường.',
  vehicleTypes: 'Kích thước lòng thùng và tải trọng theo loại xe.',
  vehicleTransfers: 'Chuyển xe giữa các kho: tạo yêu cầu, theo dõi xe rời kho nguồn và đến kho đích.',
  warehouseVehicles: 'Xác nhận xe của công ty đang có mặt tại kho được phân công và theo dõi xe điều chuyển đi, đến.',
  tripReport: 'Kiện đã giao, sự cố và thời gian xếp, giao của chuyến.',
  subscriptionPlans: 'Danh mục gói cước bán cho công ty: giá, credit mỗi tháng và hạng thuật toán của từng gói.',
  billing: 'Gói cước của công ty, số dư credit, lịch sử và thanh toán.',
  payroll: 'Đặt đơn giá, tính lương cho tài xế, điều phối viên và nhân viên kho, rồi chốt từng tháng.',
  warehousePayroll: 'Xem lương cứng, số kg đã xếp và KPI tháng của bạn sau khi quản lý chốt bảng lương.',
  dispatcherPayroll: 'Xem lương cứng, tiền tăng ca và KPI tháng của bạn sau khi quản lý tính bảng lương.',
  payment: 'Hoàn tất hoặc huỷ một giao dịch đăng ký gói, gia hạn hay nạp credit.',
  paymentResult: 'Xác nhận thanh toán đăng ký gói hoặc nạp credit của công ty.',
  /** `companies` và `companiesServer` cho người tạo, sửa được công ty (`useCompanyWriter`); quản lý nền tảng chỉ xem nên đọc `companiesView`. */
  companiesView: 'Theo dõi gói cước và số người dùng của từng công ty.',
  companies: 'Theo dõi gói cước và số người dùng của từng công ty; tạo công ty kèm quản trị đầu tiên.',
  companiesServer: 'Theo dõi gói cước và số người dùng của từng công ty, sửa thông tin thanh toán.',
  companyProfile: 'Sửa tên và thông tin liên hệ của công ty bạn.',
  support: 'Yêu cầu hỗ trợ của mọi công ty: trả lời và đổi trạng thái.',
  /** `/ho-tro` khi nối backend: chưa có trao đổi và thông tin công ty. */
  supportStatusOnly: 'Yêu cầu hỗ trợ của mọi công ty: đọc nội dung và đổi trạng thái.',
  contacts: 'Yêu cầu khách gửi từ trang giới thiệu: nhận việc, đổi trạng thái và ghi chú nội bộ.',
  assistantStats: 'Khách hỏi Lumo điều gì và chủ đề nào nên sửa câu soạn sẵn.',
  assistantLearning: 'Xem những câu Lumo trả lời yếu, soạn nháp kiến thức từ đó và duyệt trước khi Lumo dùng để trả lời khách.',
} as const
