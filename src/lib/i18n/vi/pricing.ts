/**
 * Bảng giá công khai `/bang-gia` (`features/marketing`): thẻ của các gói đang bán. Tên gói theo hạng (`planNames`) — không dùng tên của
 * danh mục máy chủ (chữ tiếng Việt cố định); tên cũng dùng ở phần Gói cước của trang giới thiệu, form liên hệ và trợ lý. Mỗi thẻ nói gói
 * được gì bằng số tính từ giá và credit của gói (`figures`), thùng xe lấp theo số lần chạy trên thanh kéo (`hero`, `load`), ô hạng thuật toán
 * (`edgeLabel`, `edge`: câu ngắn có tên thuật toán — đây là chỗ khách so gói),
 * rồi khối chung "Gói nào cũng có" (`essentials`). Kho mẫu không có nút đăng ký hay mua gói: tài khoản công ty do đội LoadMaster mở sau
 * khi khách gửi yêu cầu liên hệ (`signUpNote`). Khi nối backend khách tự đăng ký — nút của thẻ gói dùng chữ của `landing.header`, ghi chú
 * là `signUpNoteSelf`.
 */
export const pricing = {
  title: 'Bảng giá',
  lede: 'Các gói khác nhau ở số lần tối ưu mỗi tháng và hạng thuật toán. Gói nào cũng có tối ưu xếp hàng 3D, tối ưu tuyến và Planner 3D.',
  cta: 'Nhận tư vấn',
  /** Thanh kéo trên dải trời: số lần chạy mỗi tháng → thùng xe của từng gói lấp theo credit cần. */
  hero: {
    question: 'Bạn chạy tối ưu bao nhiêu lần mỗi tháng?',
    math: {
      one: '{count} × {cost} credit = {credits} credit mỗi tháng',
      other: '{count} × {cost} credit = {credits} credit mỗi tháng',
    },
  },
  /** Chữ dưới thùng xe của thẻ gói — cùng con số với hình. */
  load: {
    used: 'Dùng {percent}% credit',
    tiny: 'Dùng dưới 1% credit',
    over: 'Không đủ — cần {credits} credit',
    unlimited: 'Không giới hạn credit',
    capacity: '{credits} credit / tháng',
    overlay: 'Không giới hạn',
  },
  creditNote: {
    one: 'Một lần chạy tối ưu xếp hàng 3D dùng {count} credit và cho ra tối đa ba phương án để so sánh. Tối ưu tuyến không tốn credit.',
    other: 'Một lần chạy tối ưu xếp hàng 3D dùng {count} credit và cho ra tối đa ba phương án để so sánh. Tối ưu tuyến không tốn credit.',
  },
  /** Nguồn của các số trên thẻ gói. */
  figuresNote: {
    one: 'Số lần tối ưu và giá mỗi lần tính từ giá và credit tháng của gói, {count} credit một lần chạy.',
    other: 'Số lần tối ưu và giá mỗi lần tính từ giá và credit tháng của gói, {count} credit một lần chạy.',
  },
  /** Tên gói theo hạng, theo ngôn ngữ đang chọn. */
  planNames: { BASIC: 'Gói Cơ bản', PRO: 'Gói Chuyên nghiệp', ULTIMATE: 'Gói Toàn diện AI' },
  /** Sau giá của gói: "490.000 ₫ / tháng". */
  perMonth: '/ tháng',
  /** Con số lớn đầu thẻ: số lần chạy tối ưu 3D mỗi tháng. */
  figures: {
    runsLabel: 'lần tối ưu 3D mỗi tháng',
    unlimited: 'Không giới hạn lần tối ưu',
    perRun: '≈ {price} mỗi lần tối ưu',
    reruns: { one: 'hoặc {count} lần chạy lại', other: 'hoặc {count} lần chạy lại' },
  },
  credits: 'Credit mỗi tháng',
  algorithm: 'Hạng thuật toán',
  /** Hạng thuật toán của gói, ba mức. */
  tiers: { EP_DBLF: 'Tiêu chuẩn', EP_DBLF_GA: 'Nâng cao', EP_DBLF_GA_AI: 'AI (Lumo Ultimate)' },
  /** Nhãn hạng trên chip cạnh tên gói khi tên đã nói hạng (bản tiếng Anh). */
  tierShort: { EP_DBLF: 'Tiêu chuẩn', EP_DBLF_GA: 'Nâng cao', EP_DBLF_GA_AI: 'AI' },
  /** Điểm khác của gói theo hạng thuật toán — ô tô nổi trên thẻ. */
  edgeLabel: 'Hạng thuật toán',
  edge: {
    EP_DBLF: 'EP-DBLF: xếp nhanh từng kiện vào chỗ trống sâu và thấp nhất.',
    EP_DBLF_GA: 'Thêm SA tìm cách xếp tốt hơn cho từng phương án A · B · C.',
    EP_DBLF_GA_AI: 'Thêm Lumo Ultimate AI học từ dữ liệu, SA làm dự phòng.',
  },
  /** Chỉ ở kho mẫu: bộ tối ưu mô phỏng chạy một hạng cho mọi gói. */
  tierNote: 'Bản demo hiện tối ưu ở hạng Tiêu chuẩn cho mọi gói.',
  /** Khối chung dưới các thẻ: mọi gói đều có. */
  essentials: {
    title: 'Gói nào cũng có',
    items: {
      candidates: 'Tối đa ba phương án mỗi lần chạy tối ưu 3D, kèm bảng chỉ số để so sánh',
      route: 'Tối ưu tuyến giao hàng, không tốn credit',
      planner: 'Planner 3D: xem từng bước xếp, chỉnh tay và duyệt phương án',
      pins: 'Ghim kiện ở Planner 3D, chạy lại vẫn giữ nguyên chỗ các kiện đã ghim',
      scan: 'Màn kho và màn tài xế quét mã QR đối chiếu từng kiện',
      assistant: 'Trợ lý AI Lumo trong ứng dụng',
    },
  },
  /** Nút của thẻ gói: chữ hiện ra, rồi tên gói chỉ cho trình đọc màn hình — tên truy cập "Liên hệ tư vấn Gói Chuyên nghiệp". */
  contactPlan: 'Liên hệ tư vấn',
  /** Bản ngắn khi hai nút chung một hàng (gói Cơ bản khi khách tự đăng ký được). */
  consult: 'Tư vấn',
  trial: 'Dùng thử',
  contactPlanName: '{name}',
  manage: 'Quản lý gói của công ty',
  signUpNote: 'Muốn dùng một gói? Gửi yêu cầu liên hệ, đội LoadMaster mở tài khoản công ty sau khi trao đổi với bạn.',
  /** Thay `signUpNote` khi khách tự đăng ký được (nối backend). */
  signUpNoteSelf: 'Muốn dùng một gói? Bạn tự đăng ký tài khoản công ty: đăng ký dùng ngay rồi chọn gói và thanh toán, hoặc đăng ký trải nghiệm Gói Cơ bản — đội LoadMaster duyệt đơn dùng thử trước khi mở tài khoản.',
  loading: 'Đang tải bảng giá',
  empty: 'Hiện chưa có gói nào đang bán.',
  error: 'Không tải được bảng giá.',
  retry: 'Thử lại',
} as const
