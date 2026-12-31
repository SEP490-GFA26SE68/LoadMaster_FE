/**
 * Khối "Cách hệ thống tính" (`features/optimization/OptimizationMethod`) ở Thiết lập tối ưu và hộp đang chạy của máy chủ: ba bước, luật bắt
 * buộc, giả định. Chỉ ghi luật bộ tối ưu thật sự kiểm.
 */
export const optimizationMethod = {
  title: 'Cách hệ thống tính',
  groups: { steps: 'Ba bước của một lần chạy', rules: 'Luật bắt buộc', assumptions: 'Giả định' },
  /** Bước 2 và 3 nói theo hạng thuật toán của gói: không tìm thêm (`basic`), có tìm thêm (`search`), hạng chưa biết (`any`). */
  steps: {
    build: {
      label: '1. Dựng nhanh nhiều cách xếp',
      text: 'Hệ thống xếp thử cả chuyến theo nhiều thứ tự và nhiều cách đặt khác nhau để có ngay các cách xếp ban đầu.',
    },
    improve: {
      label: '2. Tìm cách tốt hơn',
      basic: 'Gói Cơ bản không có bước này: kết quả lấy thẳng từ các cách xếp vừa dựng.',
      search: 'Trong thời gian tính của gói, hệ thống tiếp tục đổi các cách xếp và giữ lại cách tốt hơn.',
      any: 'Gói có tìm kiếm thì hệ thống tiếp tục đổi các cách xếp trong thời gian tính của gói và giữ lại cách tốt hơn. Gói Cơ bản không có bước này.',
    },
    select: {
      label: '3. Kiểm lại rồi chọn',
      basic: 'Cách xếp được kiểm lại theo mọi luật bắt buộc trước khi lưu. Gói Cơ bản trả một phương án.',
      search: 'Mỗi cách xếp được kiểm lại theo mọi luật bắt buộc, rồi hệ thống chọn tối đa ba phương án khác nhau. Không cách nào xếp đủ kiện thì chỉ có một phương án tốt nhất.',
      any: 'Mỗi cách xếp được kiểm lại theo mọi luật bắt buộc trước khi lưu. Một lần chạy cho tối đa ba phương án, tuỳ gói và tuỳ hàng.',
    },
  },
  rules: {
    inside: { label: 'Nằm trong thùng', text: 'Kiện nằm trọn trong lòng thùng và không cắt vào vật cản đã khai.' },
    overlap: { label: 'Không chồng lấn', text: 'Hai kiện không được chiếm cùng một chỗ.' },
    rotation: { label: 'Hướng đặt', text: 'Kiện chỉ xoay theo các hướng được phép; kiện phải giữ thẳng đứng thì không lật.' },
    payload: { label: 'Tải trọng xe', text: 'Tổng khối lượng hàng không vượt tải trọng của xe.' },
    support: { label: 'Đỡ đáy', text: 'Ít nhất {percent}% diện tích đáy của kiện phải được đỡ, trừ khi kiện khai mức khác.' },
    balance: { label: 'Đứng vững', text: 'Tâm đáy kiện nằm trong vùng được đỡ, nên kiện không tự đổ khi xe đứng yên.' },
    topLoad: { label: 'Tải đè lên kiện', text: 'Khối lượng đè lên không vượt mức kiện khai chịu được; kiện không khai thì không giới hạn. Hàng dễ vỡ không cho gì đè lên.' },
    door: { label: 'Lọt cửa xe', text: 'Kiện phải đưa lọt cửa sau của xe.' },
    unload: { label: 'Dỡ được theo thứ tự giao', text: 'Hệ thống thử dỡ cả phương án: tới điểm nào thì hàng của điểm đó ra được mà không phải dời hàng của điểm sau.' },
  },
  assumptions: {
    shape: {
      label: 'Hình dạng kiện',
      text: 'Kiện là hình hộp chữ nhật cứng, cạnh song song với thùng xe; chỉ xoay theo sáu hướng vuông góc, trong các hướng kiện được phép.',
    },
    weight: {
      label: 'Số đo kiện',
      text: 'Kích thước và khối lượng khai đúng; khối lượng phân bố đều nên trọng tâm kiện ở giữa hộp.',
    },
    stacking: {
      label: 'Hàng đè lên nhau',
      text: 'Hàng không biến dạng. Tải đè truyền thẳng xuống qua mặt tiếp xúc, chia theo tỉ lệ diện tích.',
    },
    vehicle: {
      label: 'Thùng xe',
      text: 'Thùng xe là hình hộp. Cửa sau nằm giữa bề rộng thùng, mép dưới cửa ở sàn. Vật cản trong thùng là hình hộp do người dùng khai.',
    },
    unloading: {
      label: 'Khi dỡ hàng',
      text: 'Kiện chỉ được dịch ngang, nâng lên và kéo thẳng ra cửa; không hạ xuống, không xoay. Không tính người bốc hay xe nâng.',
    },
    motion: {
      label: 'Khi xe chạy',
      text: 'Luật bắt buộc chỉ xét cân bằng lúc xe đứng yên. Lực khi phanh ({braking} g) và vào cua ({cornering} g), theo tiêu chuẩn EN 12195-1, chỉ dùng để cảnh báo kiện dễ đổ hoặc dễ trượt, không chặn phương án. Mọi kiện dùng chung hệ số ma sát giả định {friction}. Không xét xóc.',
    },
    order: {
      label: 'Thứ tự giao',
      text: 'Thứ tự điểm giao được chốt trước và giữ cố định trong lần tối ưu.',
    },
    oneVehicle: {
      label: 'Một chuyến một xe',
      text: 'Hàng của chuyến chỉ xếp lên một xe của chuyến đó, không chia sang xe khác.',
    },
    axle: {
      label: 'Trọng tâm và tải trục',
      text: 'Là ước lượng tham khảo. Tải trục chỉ có khi xe khai đủ thông số trục.',
    },
  },
} as const
