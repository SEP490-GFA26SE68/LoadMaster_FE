/**
 * "Tính thế nào?" trên các con số của trang công khai (nút `components/HowComputed`, chữ của nút ở `common.howComputed`): khung 3D mở đầu, "Thử với hàng của bạn" (thẻ
 * phương án, tab Tải trục) và trang `/phuong-an-mau`. Mỗi câu nói công thức bằng lời thường, tham số là số đã tính của chính lần chạy.
 * Không tên thuật toán; trang công khai gọi là "bộ tối ưu mô phỏng".
 */
export const landingHow = {
  source: 'Mọi số do bộ tối ưu mô phỏng của LoadMaster tính trên trình duyệt của bạn, từ đúng lần chạy này.',
  packed: {
    label: 'Kiện xếp được',
    text: 'Đếm kiện có chỗ trong thùng: {placed} trên {total} kiện của lần chạy.',
  },
  volume: {
    label: 'Lấp đầy thể tích',
    text: 'Tổng thể tích {placed} kiện đã xếp ({used}) ÷ thể tích lòng thùng ({total}) = {value}.',
  },
  payload: {
    label: 'Tải trọng đã dùng',
    text: 'Tổng khối lượng {placed} kiện đã xếp ({used}) ÷ tải trọng xe ({max}) = {value}.',
  },
  usedLength: {
    label: 'Chiều dài dùng',
    text: 'Từ vách trước tới mặt sau của kiện xa nhất ({used}) ÷ chiều dài thùng ({body}) = {value}. Càng ngắn hàng càng gọn, càng còn chỗ ở cửa sau.',
  },
  stopOverlap: {
    label: 'Chồng lấn điểm giao',
    text: 'Đo đoạn thùng mà hàng của từng điểm giao chiếm, tính từ vách trước: {spans}. Cộng phần mà hai điểm giao liền nhau nằm chung = {value}.',
    span: 'điểm {number} từ {start} tới {end}',
  },
  weightHeight: {
    label: 'Chiều cao trọng lượng',
    text: 'Khối lượng × độ cao đặt của từng kiện, cộng {placed} kiện đã xếp = {value}. Số nhỏ là hàng nặng nằm thấp.',
  },
  /** Tab Tải trục: mô hình đòn bẩy trên hai trục của xe mẫu. */
  axle: {
    shareLabel: 'Hàng chia cho hai trục',
    share: 'Trục sau nhận {mass} × khoảng cách từ trọng tâm tới trục trước ({arm}) ÷ khoảng cách hai trục ({wheelbase}) = {rear}. Phần còn lại, {front}, dồn lên trục trước.',
    shareLift: 'Trục sau nhận {mass} × khoảng cách từ trọng tâm tới trục trước ({arm}) ÷ khoảng cách hai trục ({wheelbase}) = {rear}. Trọng tâm nằm sau trục sau nên hàng nhấc bớt {front} khỏi trục trước.',
    frontLabel: 'Tải trục trước',
    rearLabel: 'Tải trục sau',
    load: 'Tải khi xe rỗng {empty} + phần hàng {cargo} = {value}; giới hạn của trục là {limit}.',
  },
} as const
