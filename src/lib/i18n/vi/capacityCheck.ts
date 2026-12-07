/**
 * Kiểm sức chở của chuyến (Thiết lập tối ưu bản máy chủ, màn So sánh theo lần chạy): thẻ "Sức chở", lý do chặn chạy, lời từ chối
 * `MUST_LOAD_EXCEEDS_VEHICLE`, và lý do có thể của lần chạy "Không có lời giải".
 */
export const capacityCheck = {
  title: 'Sức chở',
  description: 'Hàng của chuyến so với xe {vehicle}, theo dữ liệu hiện tại của chuyến.',
  descriptionNoVehicle: 'Hàng của chuyến so với xe của chuyến, theo dữ liệu hiện tại của chuyến.',
  rows: {
    cargo: { one: 'Tổng hàng · {count} kiện', other: 'Tổng hàng · {count} kiện' },
    mustLoad: { one: 'Bắt buộc xếp · {count} kiện', other: 'Bắt buộc xếp · {count} kiện' },
    nonStackable: { one: 'Không chồng được · {count} kiện', other: 'Không chồng được · {count} kiện' },
  },
  volume: 'Thể tích',
  weight: 'Khối lượng',
  floor: 'Diện tích sàn',
  volumeValue: '{cargo} / {vehicle} m³',
  weightValue: '{cargo} / {vehicle}',
  floorValue: '{cargo} / {vehicle} m²',
  mustLoadFloor: 'Trong đó bắt buộc xếp: {area} m²',
  over: 'Vượt',
  issues: {
    MUST_LOAD_VOLUME_EXCEEDS: 'Hàng bắt buộc xếp chiếm {cargo} m³, lớn hơn thùng xe ({vehicle} m³).',
    MUST_LOAD_WEIGHT_EXCEEDS: 'Hàng bắt buộc xếp nặng {cargo}, hơn tải trọng của xe ({vehicle}).',
    MUST_LOAD_FLOOR_EXCEEDS: 'Kiện bắt buộc xếp mà không chồng được cần {cargo} m² sàn, sàn thùng chỉ có {vehicle} m².',
    CARGO_VOLUME_EXCEEDS: 'Tổng hàng chiếm {cargo} m³, lớn hơn thùng xe ({vehicle} m³).',
    CARGO_WEIGHT_EXCEEDS: 'Tổng hàng nặng {cargo}, hơn tải trọng của xe ({vehicle}).',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Kiện không chồng được cần {cargo} m² sàn, sàn thùng chỉ có {vehicle} m².',
  },
  /** Cùng mã khi máy chủ không gửi đủ số. */
  issuesPlain: {
    MUST_LOAD_VOLUME_EXCEEDS: 'Hàng bắt buộc xếp lớn hơn thể tích thùng xe.',
    MUST_LOAD_WEIGHT_EXCEEDS: 'Hàng bắt buộc xếp nặng hơn tải trọng của xe.',
    MUST_LOAD_FLOOR_EXCEEDS: 'Kiện bắt buộc xếp mà không chồng được cần nhiều sàn hơn sàn thùng.',
    CARGO_VOLUME_EXCEEDS: 'Tổng hàng lớn hơn thể tích thùng xe.',
    CARGO_WEIGHT_EXCEEDS: 'Tổng hàng nặng hơn tải trọng của xe.',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Kiện không chồng được cần nhiều sàn hơn sàn thùng.',
  },
  blocked: 'Chưa chạy được: hàng bắt buộc xếp vượt sức chở của xe.',
  fixHeading: 'Cách sửa',
  fixes: {
    split: 'Chia hàng ra nhiều chuyến, hoặc đổi sang xe lớn hơn.',
    mustLoad: 'Bỏ "Bắt buộc xếp" ở các kiện không nhất thiết đi chuyến này.',
    stack: 'Bật "Cho phép xếp chồng", hoặc nhập σ thật cho kiện chịu được hàng đè lên.',
  },
  warning: 'Hàng vượt sức chở của xe: vẫn chạy được, nhưng sẽ ra phương án một phần — một số kiện ở lại.',
  rejection: {
    title: 'Chưa chạy: hàng bắt buộc xếp vượt sức chở của xe {vehicle}. Lần chạy không được tạo, không trừ credit.',
    titleNoVehicle: 'Chưa chạy: hàng bắt buộc xếp vượt sức chở của xe. Lần chạy không được tạo, không trừ credit.',
  },
  noSolution: {
    heading: 'Lý do có thể (theo dữ liệu hiện tại của chuyến):',
    generic: 'Theo dữ liệu hiện tại của chuyến, hàng không vượt sức chở của xe. Thử bỏ "Bắt buộc xếp" ở các kiện không cần, hoặc cho phép xếp chồng.',
  },
} as const
