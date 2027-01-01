/**
 * Hộp thoại chạy tối ưu xếp hàng của máy chủ (đồng hồ, các bước, số sống, đầu vào của lần chạy) và phần thêm của màn So sánh theo lần
 * chạy bản máy chủ (thời gian tính, số kiện xếp được, ảnh cách xếp). Số đều là số máy chủ trả hoặc của chuyến.
 */
export const serverRun = {
  /** Thời gian tính dễ đọc: dưới 1 giây ghi ms, từ 1 giây ghi giây một chữ số lẻ. */
  time: {
    ms: '{ms} ms',
    seconds: '{seconds} giây',
  },
  clock: {
    label: 'Thời gian đã chạy',
    limit: 'Giới hạn {limit}',
    finishing: 'Đã tới giới hạn thời gian — dịch vụ tối ưu đang hoàn tất…',
  },
  steps: {
    label: 'Các bước của lần chạy',
    queue: { label: 'Chờ tới lượt', note: 'Lần chạy đang đợi dịch vụ tối ưu nhận.' },
    compute: { label: 'Tính các phương án', note: 'Dịch vụ tối ưu đang xếp hàng của chuyến vào thùng xe.' },
    build: {
      label: 'Xếp thử các cách đầu tiên',
      note: 'Đang thử đặt kiện vào thùng theo nhiều cách khác nhau.',
      /** Chỉ khi máy chủ báo `layoutsPlanned` là 6. */
      noteOrders: 'Máy xếp cả chuyến theo sáu trình tự khác nhau để có điểm xuất phát tốt.',
    },
    improve: { label: 'Tìm cách xếp tốt hơn', note: 'Máy đổi chỗ, xoay và xếp lại từng nhóm kiện; cách nào chở được nhiều hơn hoặc gọn hơn thì giữ.' },
    select: { label: 'Chọn phương án', note: 'Chọn trong các cách đã giữ: gọn nhất, gom theo điểm giao, vững nhất.' },
    /** Hạng Cơ bản ra một phương án. */
    selectSingle: { label: 'Chọn phương án', note: 'Chọn phương án gọn nhất trong các cách đã xếp.' },
    smallerVehicle: { label: 'Thử thêm trên xe nhỏ hơn', note: 'Phương án đã chọn xong. Máy đang kiểm tra xe nhỏ hơn có chở đủ chuyến này không.' },
    save: { label: 'Kiểm lại và lưu kết quả', note: 'Kiểm lại luật an toàn của từng phương án rồi lưu.' },
    /** Điện thoại: các bước khác gộp thành một dòng, bấm mở. */
    position: 'Bước {index} / {count}',
  },
  algorithm: 'Thuật toán đang chạy',
  live: {
    layouts: 'Cách xếp đã thử',
    placed: 'Xếp được nhiều nhất',
    placedValue: '{placed} / {total} kiện',
    /** Số đang đếm lên và đơn vị đứng riêng: trên điện thoại đơn vị là chữ nhỏ. */
    placedCount: '{placed} / {total}',
    placedUnit: 'kiện',
    /** Của chính cách xếp đang nói tới (nhiều kiện nhất), không phải mức lấp đầy cao nhất từng gặp. */
    volume: 'Lấp đầy thùng',
    usedLength: 'Chiều dài thùng đã dùng',
    usedLengthHint: 'càng ngắn càng gọn',
    usedLengthValue: '{used} / {total}',
    evaluations: 'Lượt tìm kiếm',
    searchClock: '{elapsed} / {budget} giây tìm kiếm',
    noBetter: { one: 'Đã thử {count} lượt, chưa cách nào ngắn hơn.', other: 'Đã thử {count} lượt, chưa cách nào ngắn hơn.' },
  },
  /** Hình thùng xe: câu nói hình đang vẽ gì. */
  figure: {
    sample: 'Hình minh hoạ theo số kiện đã xếp được',
    real: 'Cách xếp tốt nhất tới lúc này',
    /** Hình còn là cách xếp thật lần trước, số đã là của cách tốt hơn vừa tìm được. */
    earlier: 'Cách xếp thật lúc trước; số là của cách tốt hơn vừa tìm được',
    capped: 'Vẽ {drawn} / {placed} kiện',
    legend: 'Màu theo điểm giao',
  },
  /** Đường kết quả theo thời gian; hai câu `*Summary` là nội dung tương đương cho trình đọc màn hình. */
  trace: {
    placed: 'Số kiện xếp được theo thời gian',
    length: 'Chiều dài đã dùng theo thời gian',
    placedSummary: 'Sau {seconds} giây, số kiện xếp được đi từ {from} tới {to}.',
    lengthSummary: 'Sau {seconds} giây, chiều dài đã dùng đi từ {from} tới {to}.',
  },
  offline: 'Mất kết nối, đang thử lại. Lần chạy vẫn tiếp tục ở máy chủ.',
  offlineStopped: 'Chưa đọc được trạng thái. Lần chạy vẫn tiếp tục ở máy chủ.',
  /** Dải nhỏ ở Thiết lập tối ưu khi hộp đã đóng mà lần chạy chưa xong. */
  background: {
    running: 'Đang chạy',
    open: 'Mở lại hộp chạy',
    loadFailed: 'Chưa mở được hộp chạy. Kiểm tra mạng rồi bấm lại.',
  },
  /** Thẻ phương án của cảnh kết. */
  finale: { volume: 'Lấp đầy {value}' },
  lastRunDone: 'Lần chạy gần nhất đã xong.',
  lastRunPartial: 'Lần chạy gần nhất đã xong, còn kiện chưa xếp được.',
  done: { one: 'Đã xong: {count} phương án. Đang mở màn So sánh.', other: 'Đã xong: {count} phương án. Đang mở màn So sánh.' },
  viewPlans: 'Xem các phương án',
  /** Lần chạy không ra phương án và máy chủ báo đã hoàn credit. */
  refunded: 'Lần chạy này không trừ credit.',
  /** Vì sao lần chạy hỏng, theo mã của máy chủ (`runFailureKey`); mã lạ thì không có câu nào. */
  failures: {
    interrupted: 'Dịch vụ tối ưu dừng giữa chừng nên lần chạy này không có kết quả. Bạn có thể chạy lại ngay.',
    notPickedUp: 'Dịch vụ tối ưu không nhận lần chạy này trong thời gian chờ. Bạn có thể chạy lại ngay.',
    engine: 'Dịch vụ tối ưu gặp lỗi khi tính. Bạn có thể chạy lại; nếu vẫn lỗi, gửi yêu cầu hỗ trợ kèm mã lần chạy.',
  },
  inputs: {
    title: 'Đầu vào của lần chạy',
    packages: 'Số kiện',
    stops: 'Điểm giao',
    vehicle: 'Xe',
    credit: 'Credit của lần chạy',
  },
  compare: {
    runComputation: 'Thời gian tính của lần chạy',
    details: 'Chi tiết lần chạy',
    all: 'Cả {plans} phương án xếp đủ {total} kiện',
    allOne: 'Xếp đủ {total} kiện',
    part: 'Mỗi phương án xếp được {placed} / {total} kiện',
    partOne: 'Xếp được {placed} / {total} kiện',
    range: 'Các phương án xếp được từ {min} tới {max} trong {total} kiện',
    thumbnail: 'Cách xếp của phương án {label}: {placed} / {total} kiện trong thùng, nhìn từ phía cửa sau',
  },
  /** Chạy lại tối ưu với hạt giống mới ở màn So sánh theo lần chạy (chỉ khi máy chủ có giá chạy lại). */
  rerun: {
    button: { one: 'Chạy lại tối ưu · {count} credit', other: 'Chạy lại tối ưu · {count} credit' },
    buttonFree: 'Chạy lại tối ưu',
    confirmTitle: 'Chạy lại tối ưu?',
    confirmBody: 'Máy chủ tính lại các phương án của chuyến với hạt giống ngẫu nhiên mới, để tìm cách xếp khác lần trước. Lần chạy đang xem vẫn được giữ và mở lại được.',
    confirmSame: 'Chuyến ít kiện hay dễ xếp thì kết quả có thể giống hệt lần trước.',
    cost: { one: 'Lần chạy lại dùng {count} credit · còn {left}', other: 'Lần chạy lại dùng {count} credit · còn {left}' },
    confirm: 'Chạy lại',
    cancel: 'Huỷ',
    busy: 'Chuyến đang có một lần chạy tối ưu chưa xong — chờ lần đó xong rồi mới chạy lại.',
    tag: 'Chạy lại với hạt giống mới',
  },
} as const
