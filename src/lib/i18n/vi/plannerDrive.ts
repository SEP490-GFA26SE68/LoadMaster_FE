/** Chạy giả định của Planner (`features/viewer3d/drive`): thanh chạy, câu theo pha và câu cho trình đọc màn hình. */
export const plannerDrive = {
  /** Nút và thanh chạy "Chạy giả định" của Planner: xe chở đúng hàng của phương án đi qua từng điểm giao. */
  start: 'Chạy giả định',
  loadFailed: 'Chưa mở được chạy giả định. Kiểm tra mạng rồi bấm lại.',
  region: 'Chạy giả định',
  exit: 'Thoát chạy giả định',
  play: 'Chạy tiếp',
  pause: 'Dừng',
  again: 'Chạy lại',
  previous: 'Điểm trước',
  next: 'Điểm kế',
  follow: 'Theo xe',
  speed: 'Tốc độ hình',
  preparing: 'Đang chuẩn bị xe…',
  /** Câu theo pha. Khúc cua và cú phanh là phép thử ổn định, nên câu bắt đầu bằng "Nếu". */
  phase: {
    depart: 'Xe rời kho',
    toStop: 'Đang tới điểm {number}, {name}',
    corner: 'Nếu vào cua gấp',
    brake: 'Nếu phanh gấp',
    unload: 'Đang dỡ {done} / {total} kiện',
    restore: 'Đặt lại {count} kiện đã dời',
    done: 'Đã giao hết hàng',
  },
  atRisk: '{count} / {total} kiện dễ đổ hoặc dễ trượt',
  onBoard: 'Còn trên xe {count} / {total} kiện',
  illustration: 'Hình chạy nhanh hơn thực tế, độ dài các chặng không theo tỉ lệ. Khúc cua và cú phanh là phép thử ổn định, không phải vị trí thật trên đường.',
  /** Câu cho trình đọc màn hình: một câu mỗi lần xe rời kho, tới điểm, rời điểm, giao xong. */
  announce: {
    depart: 'Xe rời kho với {count} kiện. Điểm kế tiếp: {number}, {name}.',
    arrive: 'Tới điểm {number}, {name}. Dỡ {count} kiện.',
    left: 'Còn {count} kiện trên xe.',
    done: 'Đã giao hết hàng ở {count} điểm.',
  },
} as const
