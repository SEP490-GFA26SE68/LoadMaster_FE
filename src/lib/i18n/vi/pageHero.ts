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
  audit: 'Sự kiện ghi lại từ các thao tác có ghi dữ liệu.',
  profile: 'Thông tin cá nhân, việc của bạn và mật khẩu đăng nhập.',
  // Review 1 (LM-104)
  packageTypes: 'Khuôn kích thước, khối lượng và cách xếp gắn cho kiện của kho kiện.',
  packages: 'Kiện của công ty: thêm lẻ hoặc nhập file, in nhãn QR, theo dõi trạng thái tới khi giao.',
  labels: 'Nhãn QR của kiện trong kho kiện, in để dán lên từng kiện.',
  lookup: 'Quét hoặc gõ mã để xem kiện đang ở trạng thái nào, thuộc chuyến nào và in lại nhãn.',
  requirements: 'Việc cần giao: kiện từ kho kiện tới một điểm đến trước hạn, chờ điều phối viên đưa vào chuyến.',
  monitoring: 'Xe đang vận chuyển trên bản đồ, giờ đến dự kiến so với hạn giao và sự cố trên đường.',
  vehicleTypes: 'Kích thước lòng thùng và tải trọng theo loại xe.',
  vehicleTransfers: 'Chuyển xe giữa các kho: tạo yêu cầu, theo dõi xe rời kho nguồn và đến kho đích.',
  warehouseVehicles: 'Xác nhận xe của công ty đang có mặt tại kho được phân công và theo dõi xe điều chuyển đi, đến.',
  tripReport: 'Kiện đã giao, sự cố và thời gian xếp, giao của chuyến.',
  subscriptionPlans: 'Danh mục gói cước bán cho công ty: giá, credit mỗi tháng và hạng thuật toán của từng gói.',
  billing: 'Gói cước của công ty, số dư credit, lịch sử và thanh toán.',
  payroll: 'Cấu hình mức lương công ty, tính lương tài xế theo chuyến, lương điều phối (cứng, tăng ca, KPI) và lương kho theo kg đã xếp, rồi chốt từng tháng.',
  warehousePayroll: 'Xem lương cứng, số kg đã xếp và KPI tháng của bạn sau khi quản lý chốt bảng lương.',
  dispatcherPayroll: 'Xem lương cứng, tiền tăng ca và KPI tháng của bạn sau khi quản lý tính bảng lương.',
  payment: 'Hoàn tất hoặc huỷ một giao dịch đăng ký gói, gia hạn hay nạp credit.',
  paymentResult: 'Xác nhận thanh toán đăng ký gói hoặc nạp credit với máy chủ.',
  companies: 'Công ty dùng LoadMaster: gói cước, số người dùng, kho xuất phát và quản trị công ty đầu tiên.',
  companiesServer: 'Công ty dùng LoadMaster: thông tin thanh toán, gói cước, số người dùng và quản trị công ty đầu tiên.',
  companyProfile: 'Tên, liên hệ và thông tin thanh toán của công ty bạn.',
  support: 'Yêu cầu hỗ trợ của mọi công ty: trả lời, đổi trạng thái và xem gói, credit của công ty đó.',
  /** `/ho-tro` khi nối backend: chưa có trao đổi và thông tin công ty. */
  supportStatusOnly: 'Yêu cầu hỗ trợ của mọi công ty: đọc nội dung và đổi trạng thái.',
  contacts: 'Yêu cầu khách gửi từ trang giới thiệu: nhận việc, đổi trạng thái và ghi chú nội bộ.',
  assistantStats: 'Khách hỏi Lumo gì ở trang công khai, bao nhiêu câu trả lời ngay không cần mô hình, và chủ đề nào nên sửa câu soạn sẵn.',
  assistantLearning: 'Xem những câu Lumo trả lời yếu, soạn nháp kiến thức từ đó và duyệt trước khi Lumo dùng để trả lời khách.',
} as const
