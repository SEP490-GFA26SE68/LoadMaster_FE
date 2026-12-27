/**
 * Kiểm sức chở của chuyến (Thiết lập tối ưu bản máy chủ, màn So sánh theo lần chạy): thẻ "Sức chở", lời từ chối
 * ` */
export const capacityCheck = {
  title: 'Sức chở',
  description: 'Hàng của chuyến so với xe {vehicle}, theo dữ liệu hiện tại của chuyến.',
  descriptionNoVehicle: 'Hàng của chuyến so với xe của chuyến, theo dữ liệu hiện tại của chuyến.',
  rows: {
    cargo: { one: 'Tổng hàng · {count} kiện', other: 'Tổng hàng · {count} kiện' },
    nonStackable: { one: 'Không chồng được · {count} kiện', other: 'Không chồng được · {count} kiện' },
  },
  volume: 'Thể tích',
  weight: 'Khối lượng',
  floor: 'Diện tích sàn',
  volumeValue: '{cargo} / {vehicle} m³',
  weightValue: '{cargo} / {vehicle}',
  floorValue: '{cargo} / {vehicle} m²',
  over: 'Vượt',
  issues: {
    CARGO_VOLUME_EXCEEDS: 'Tổng hàng chiếm {cargo} m³, lớn hơn thùng xe ({vehicle} m³).',
    CARGO_WEIGHT_EXCEEDS: 'Tổng hàng nặng {cargo}, hơn tải trọng của xe ({vehicle}).',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Kiện không chồng được cần {cargo} m² sàn, sàn thùng chỉ có {vehicle} m².',
  },
  /** Cùng mã khi máy chủ không gửi đủ số. */
  issuesPlain: {
    CARGO_VOLUME_EXCEEDS: 'Tổng hàng lớn hơn thể tích thùng xe.',
    CARGO_WEIGHT_EXCEEDS: 'Tổng hàng nặng hơn tải trọng của xe.',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Kiện không chồng được cần nhiều sàn hơn sàn thùng.',
  },
  fixHeading: 'Cách sửa',
  fixes: {
    split: 'Chia hàng ra nhiều chuyến, hoặc đổi sang xe lớn hơn.',
    stack: 'Để trống "Tải trên tối đa" ở những kiện chịu được hàng đặt lên.',
  },
  warning: 'Hàng vượt sức chở của xe: vẫn chạy được, nhưng phương án sẽ thiếu kiện và chưa duyệt được.',
  rejection: {
    title: 'Chưa chạy: hàng vượt sức chở của xe {vehicle}. Lần chạy không được tạo, không trừ credit.',
    titleNoVehicle: 'Chưa chạy: hàng vượt sức chở của xe. Lần chạy không được tạo, không trừ credit.',
  },
  noSolution: {
    heading: 'Lý do có thể (theo dữ liệu hiện tại của chuyến):',
    generic: 'Theo dữ liệu hiện tại của chuyến, hàng không vượt sức chở của xe. Kiểm lại kích thước kiện, hướng đặt và tải trên tối đa.',
  },
} as const
