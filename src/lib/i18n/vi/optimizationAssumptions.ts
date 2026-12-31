/** "Giả định khi tính" của Thiết lập tối ưu bản máy chủ (`features/optimization/SetupAssumptions`). */
export const optimizationAssumptions = {
  title: 'Giả định khi tính',
  items: {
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
