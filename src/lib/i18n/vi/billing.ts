import { agreement } from './billing-agreement'

/**
 * Gói cước và credit của công ty `/goi-cuoc` (FE-8-03, D-89, D-94): quản trị công ty xem gói, số dư, lịch sử credit và thanh toán, đăng
 * ký, huỷ gói và nạp credit. Hạng gói, "Giá trị tạm", "Không giới hạn" ở `common`; trang thanh toán giả lập ở `payment`.
 */
export const billing = {
  agreement,
  title: 'Gói cước và credit',
  loading: 'Đang tải gói cước',
  retry: 'Thử lại',
  topUp: 'Nạp credit',
  pay: 'Trả',
  payFor: 'Trả giao dịch {code}',
  paymentSuccess: 'Thanh toán thành công qua VNPay! Gói cước và số dư credit đã được cập nhật.',
  paymentFailed: 'Giao dịch thanh toán không thành công hoặc đã bị huỷ.',
  /** Banner của thanh toán đăng ký / gia hạn đang chờ trả. */
  pending: {
    RENEWAL: 'Thanh toán gia hạn gói {plan} ({amount}) đang chờ. Gói hết hạn ngày {date} nếu chưa trả.',
    SUBSCRIBE: 'Thanh toán đăng ký gói {plan} ({amount}) chưa hoàn tất.',
    /** Chỉ khi nối backend: thanh toán gia hạn của gói đã hết hạn. */
    RENEWAL_LAPSED: 'Thanh toán gia hạn gói {plan} ({amount}) đang chờ. Gói đã hết hạn ngày {date}; trả xong thì gói hoạt động lại.',
  },
  /** Chỉ khi nối backend: gói đã hết hạn gia hạn đúng gói đó, kể cả gói đã ngừng bán. */
  renewal: {
    lapsed: 'Gói {plan} đã hết hạn ngày {date}. Gia hạn đúng gói này ({amount} một kỳ) hoặc chọn gói khác bên dưới; số dư credit được giữ lại.',
    notOnSale: 'Gói {plan} đã ngừng bán nhưng công ty đang dùng vẫn gia hạn được.',
    renew: 'Gia hạn gói {plan}',
  },
  plan: {
    title: 'Gói hiện tại',
    status: { ACTIVE: 'Đang hiệu lực', CANCELLED: 'Đã huỷ — còn hiệu lực', EXPIRED: 'Đã hết hạn', TRIAL: 'Dùng thử' },
    started: 'Bắt đầu',
    expires: 'Hết hạn',
    autoRenew: 'Tự gia hạn',
    autoRenewOn: 'Bật',
    autoRenewOff: 'Tắt',
    price: 'Giá mỗi tháng',
    yearlyPrice: 'Giá gia hạn năm',
    credits: 'Credit mỗi tháng',
    upgradeTrial: 'Nâng cấp tài khoản chính thức',
    /** Chỉ khi nối backend: tự gia hạn đúng gói đang dùng. */
    renew: 'Gia hạn thêm một kỳ',
    renewYear: 'Gia hạn theo năm',
    expiredNote: 'Gói đã hết hạn nên chưa chạy tối ưu được. Số dư credit được giữ lại, chọn gói mới để dùng tiếp.',
    trialNote: 'Gói dùng thử có hiệu lực đến hết ngày {date}.',
    cancel: 'Huỷ gói',
    cancelledNote: 'Đã huỷ gia hạn, dùng được tới {date}',
  },
  /** Câu về phí khớp Điều khoản sử dụng (`terms`). */
  cancelDialog: {
    title: 'Huỷ gói {plan}?',
    description:
      'Gói và credit vẫn dùng được tới hết {date}. Sau đó gói hết hạn, không tự gia hạn. Phí đã thanh toán không được hoàn lại, trừ trường hợp lỗi kỹ thuật từ phía LoadMaster.',
    cancel: 'Giữ gói',
    confirm: 'Huỷ gói',
  },
  noPlan: {
    title: 'Công ty chưa có gói cước',
    description: 'Chọn một gói để chạy tối ưu 3D. Credit đã nạp được giữ lại khi gói hết hạn.',
    /** Máy chủ không trả tên hay ngày của gói đã hết hạn. */
    lapsedTitle: 'Gói cước của công ty đã hết hạn',
    lapsedDescription: 'Chọn một gói để chạy tối ưu 3D tiếp. Số dư credit được giữ lại.',
  },
  choose: {
    title: 'Chọn gói',
    trialHighlightTitle: 'Nâng cấp tài khoản chính thức',
    trialHighlightDesc: 'Doanh nghiệp đang trong giai đoạn dùng thử. Chọn một gói cước bên dưới để nâng cấp chính thức và kích hoạt toàn bộ nhân sự.',
    subscribe: 'Đăng ký',
    subscribeTo: 'Đăng ký gói {name}',
    upgrade: 'Nâng cấp',
    upgradeTo: 'Nâng cấp lên gói {name}',
    credits: '{credits} credit mỗi tháng',
    none: 'Hiện chưa có gói nào đang bán.',
    requestUpgrade: 'Gửi yêu cầu nâng cấp',
    requestUpgradeTo: 'Gửi yêu cầu nâng cấp lên gói {name}',
  },
  upgradeDialog: {
    title: 'Nâng cấp lên gói {plan}?',
    trialTitle: 'Nâng cấp lên tài khoản chính thức: Gói {plan}',
    description: 'Cảnh báo: Bạn đang còn {months} tháng trong gói {currentPlan}. Bạn có chắc chắn muốn đổi sang gói {plan} không? Số dư credit hiện tại đang còn dư sẽ được reset về 0, không quy đổi hay cộng dồn. Sau khi thanh toán thành công, công ty sẽ nhận định mức credit của gói {plan} và bắt đầu chu kỳ mới.',
    trialDescription: 'Bạn đang nâng cấp từ tài khoản Dùng thử lên tài khoản Chính thức gói {plan}. Toàn bộ tài khoản quản trị và nhân viên của công ty sẽ được kích hoạt chính thức. Định mức credit của gói {plan} sẽ được cấp mới ngay sau khi thanh toán thành công.',
    cycleLabel: 'Chọn chu kỳ thanh toán',
    monthly: 'Theo tháng (1 tháng)',
    yearly: 'Theo năm (12 tháng)',
    total: 'Tổng thanh toán: {amount}',
    cancel: 'Huỷ',
    confirm: 'Tiếp tục nâng cấp',
  },
  /** Nút trên dải tiêu đề: gửi yêu cầu hỗ trợ (nâng cấp gói, thanh toán). */
  support: 'Yêu cầu hỗ trợ',
  agreementCard: {
    title: 'Thoả thuận dịch vụ',
    signedBy: 'Ký bởi {name}',
    deadline: 'Hạn ký {date}',
    sign: 'Ký ngay',
    view: 'Xem văn bản',
  },
  credit: {
    balance: 'Số dư',
    /** Đứng ngay sau số dư: "3.200 / 10.000 credit của kỳ". */
    ofPeriod: '/ {credits} credit của kỳ',
    /** Đứng ngay sau số dư khi không có kỳ nào đang chạy: "9.972 credit". */
    unit: 'credit',
    /** Số lần chạy đủ credit, làm tròn xuống. */
    runsLeft: { one: '≈ còn {count} lần chạy tối ưu', other: '≈ còn {count} lần chạy tối ưu' },
    runsNone: 'Không đủ credit cho một lần chạy tối ưu',
    aboveQuota: 'Nhiều hơn mức của kỳ {credits} credit',
    low: 'Sắp hết credit',
    note: 'Mỗi lần chạy tối ưu dùng {cost} credit.',
    noteWithRerun: 'Mỗi lần chạy tối ưu dùng {cost} credit, chạy lại dùng {rerunCost} credit.',
    unlimitedNote: 'Gói không giới hạn nên số dư không bị trừ khi chạy tối ưu.',
  },
  /** Gói miễn phí: máy chủ kích hoạt ngay, không qua thanh toán. */
  activated: 'Đã kích hoạt gói {plan}',
  agreementSigned: 'Đã ký thoả thuận dịch vụ',
  topUpDialog: {
    title: 'Nạp credit',
    description: '{price} mỗi credit. Bạn sang trang thanh toán để hoàn tất; credit chỉ được cộng khi thanh toán thành công.',
    monthlyResetWarning: 'Cảnh báo: Credit mua lẻ chỉ xài trong tháng hiện tại, qua tháng mới vẫn sẽ reset về định mức credit ban đầu của gói bạn đã mua.',
    pack: '{credits} credit',
    /** Chỉ khi nối backend: nạp số credit tuỳ ý trong trần số dư của hạng gói. */
    custom: 'Số credit muốn nạp',
    total: 'Thành tiền: {amount}',
    cap: 'Hạng {tier}: số dư tối đa {max} credit, còn nạp được {left}.',
    noCap: 'Hạng {tier}: không giới hạn số dư.',
    overCap: 'Số dư sau khi nạp ({total} credit) vượt trần {max} credit của hạng {tier}.',
    cancel: 'Huỷ',
    confirm: 'Tiếp tục thanh toán',
    loading: 'Đang tải giá credit',
    /** Chỉ khi nối backend: máy chủ không cho nạp khi gói đã hết hạn. */
    notAllowed: 'Gói cước đã hết hạn nên chưa nạp được credit. Gia hạn hoặc chọn gói mới trước.',
  },
  history: {
    title: 'Lịch sử',
    tabs: { credit: 'Credit', payments: 'Thanh toán', invoices: 'Hoá đơn', usage: 'Trừ / Hoàn credit' },
  },
  ledger: {
    columns: { time: 'Thời gian', type: 'Loại', amount: 'Số credit', note: 'Ghi chú' },
    /** Hiện khi rê chuột lên dòng: mã lần chạy hoặc mã giao dịch. */
    reference: 'Tham chiếu: {reference}',
    types: { MONTHLY_GRANT: 'Cấp theo tháng', PURCHASE: 'Mua', USAGE: 'Dùng', REFUND: 'Hoàn' },
    usage: { RESERVED: 'Đang giữ', DEDUCTED: 'Đã trừ', REFUNDED: 'Đã hoàn' },
    empty: 'Chưa có giao dịch credit nào.',
  },
  payments: {
    columns: { time: 'Thời gian', code: 'Mã giao dịch', purpose: 'Nội dung', amount: 'Số tiền', status: 'Trạng thái', actions: 'Thao tác' },
    purposes: { SUBSCRIBE: 'Đăng ký gói', RENEWAL: 'Gia hạn gói', TOPUP: 'Nạp credit' },
    statuses: { PENDING: 'Chờ thanh toán', SUCCESS: 'Thành công', FAILED: 'Thất bại' },
    empty: 'Chưa có thanh toán nào.',
  },
  /** Hoá đơn của công ty (chỉ khi nối backend). */
  invoices: {
    columns: { time: 'Ngày lập', number: 'Số hoá đơn', period: 'Kỳ', plan: 'Gói', amount: 'Số tiền', status: 'Trạng thái' },
    statuses: { UNPAID: 'Chưa trả', PAID: 'Đã trả', FAILED: 'Thất bại', VOID: 'Đã huỷ' },
    empty: 'Chưa có hoá đơn nào.',
  },
} as const
