/**
 * Lần chạy tối ưu (luồng 3 Review 1, LM-104; một tới ba phương án mỗi lần chạy): tên của từng loại phương án, thuật toán đã
 * chạy, trạng thái và lý do lần chạy không ra kết quả. Mã do kho lưu (`PLAN_OBJECTIVES`, `OPTIMIZATION_ALGORITHMS`,
 * `RUN_FAILURE_CODES`), key trùng mã. Dùng ở Thiết lập tối ưu (bảng "Lần chạy tối ưu"), So sánh phương án và nhật ký. Tên thuật toán là
 * từ vựng thuật toán — chỉ ở màn so sánh / thiết lập nâng cao; mock chạy dưới tên "EP + DBLF" nên luôn kèm chữ "(mock)".
 */
export const runs = {
  title: 'Lần chạy tối ưu',
  algorithm: 'Thuật toán',
  objectives: {
    GON_NHAT: 'Gọn nhất',
    GOM_DIEM_GIAO: 'Gom theo điểm giao',
    VUNG_NHAT: 'Vững nhất',
  },
  algorithms: {
    EP_DBLF: 'EP + DBLF (mock)',
  },
  status: {
    COMPLETED: 'Có kết quả',
    FAILED: 'Không ra kết quả',
  },
  failures: {
    REQUEST_REJECTED: 'Dữ liệu gửi đi bị từ chối',
    SERVICE_UNAVAILABLE: 'Dịch vụ tối ưu không phản hồi',
  },
  /** Phần gập cuối thẻ lịch sử: thuật toán, giới hạn thời gian, seed và kiện ghim của từng lần chạy. */
  settings: 'Thiết lập đã dùng',
  approval: { pending: 'Chờ duyệt' },
  approvedPlans: 'Đã duyệt phương án {labels}',
  limitSeconds: { one: '{count} giây', other: '{count} giây' },
  /** Lần chạy giữ kiện đã ghim (FE-BL-02). */
  pinned: { one: 'Giữ {count} kiện đã ghim', other: 'Giữ {count} kiện đã ghim' },
  seed: 'seed {seed}',
  /** Lần chạy hỏng không có revision nên kho không có thiết lập hay số của nó. */
  noValue: '—',
  openPlan: 'Mở phương án {label} trong Planner',
  compare: 'So sánh',
} as const
