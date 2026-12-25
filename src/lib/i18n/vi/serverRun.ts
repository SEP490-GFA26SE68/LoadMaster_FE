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
    queue: { label: 'Chờ tới lượt', note: 'Lần chạy đang chờ dịch vụ tối ưu nhận việc.' },
    compute: { label: 'Tính các phương án', note: 'Dịch vụ tối ưu đang xếp hàng của chuyến vào thùng xe.' },
    build: { label: 'Xếp thử các cách đầu tiên', note: 'Đang thử đặt kiện vào thùng theo nhiều cách khác nhau.' },
    improve: { label: 'Tìm cách xếp tốt hơn', note: 'Đang tìm cách xếp được nhiều hàng hơn, gọn hơn từ các cách đã có.' },
    select: { label: 'Chọn phương án', note: 'Đang chọn phương án gọn nhất, gom theo điểm giao và vững nhất trong các cách đã xếp.' },
    save: { label: 'Kiểm lại và lưu kết quả', note: 'Đang kiểm lại ràng buộc của từng phương án rồi lưu.' },
  },
  algorithm: 'Thuật toán đang chạy',
  live: {
    layouts: 'Cách xếp đã thử',
    placed: 'Xếp được nhiều nhất',
    placedValue: '{placed} / {total} kiện',
    volume: 'Lấp đầy cao nhất',
  },
  inputs: {
    title: 'Đầu vào của lần chạy',
    packages: 'Số kiện',
    stops: 'Điểm giao',
    vehicle: 'Xe',
  },
  compare: {
    runComputation: 'Thời gian tính của lần chạy',
    placed: 'Kiện xếp được',
    placedValue: '{placed} / {total}',
    placedRange: '{min}–{max} / {total}',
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
