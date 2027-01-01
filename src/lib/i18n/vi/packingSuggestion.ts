/**
 * Gợi ý quy tắc xếp hàng ở form thêm / sửa kiện của máy chủ (kiện không gắn loại kiện): đọc bao bì của kiện và hàng bên trong, điền sẵn các
 * ô bằng số ước tính theo luật cố định, lý do dưới từng ô, và cảnh báo khi các ô tự mâu thuẫn. `packaging` và `packagings` còn là nhãn và
 * danh sách của ô "Bao bì" ở form kiện (cả hai nguồn).
 */
export const packingSuggestion = {
  title: 'Gợi ý quy tắc xếp hàng',
  description: 'Chọn "Bao bì" ở phần Thông tin cơ bản và hàng bên trong ở đây, rồi bấm "Điền gợi ý". Các ô bên dưới được điền bằng số ước tính theo luật cố định — kiểm lại và sửa nếu cần; chưa lưu cho tới khi bấm Lưu.',
  packaging: 'Bao bì',
  contents: 'Hàng bên trong',
  fill: 'Điền gợi ý',
  needInputs: 'Chọn bao bì và nhập dài, rộng, cao của kiện trước khi điền gợi ý.',
  filled: 'Đã điền gợi ý. Các số là ước tính — kiểm lại trước khi lưu.',
  packagings: {
    CARTON_3PLY: 'Carton 3 lớp',
    CARTON_5PLY: 'Carton 5 lớp',
    WOOD_CRATE: 'Thùng gỗ',
    PALLET: 'Pallet',
    FOAM_BOX: 'Thùng xốp',
    SOFT_BAG: 'Bao / túi mềm',
  },
  contentKinds: {
    STANDARD: 'Hàng thường',
    FRAGILE: 'Hàng dễ vỡ',
    LIQUID: 'Chất lỏng',
    HEAVY: 'Hàng nặng / máy móc',
  },
  /** Một dòng dưới ô vừa được điền. */
  reasons: {
    UPRIGHT: '{contents} → chỉ đặt đứng (hướng 0 và 2), giữ thẳng đứng',
    ANY_ORIENTATION: '{contents} → xoay được cả 6 hướng',
    FRAGILE: 'Hàng dễ vỡ → không đặt gì lên trên',
    NOT_FRAGILE: '{contents} → không phải hàng dễ vỡ',
    TOP_LOAD: '{packaging} {dimensions} → khoảng {load} đặt lên được (ước tính)',
    TOP_LOAD_CARTON: '{packaging} {dimensions} → khoảng {load} đặt lên được: công thức McKee, ECT {ect} N/m, tấm {thickness} mm, hệ số an toàn {safety} (ước tính)',
    TOP_LOAD_FRAGILE: 'Hàng dễ vỡ → 0 kg, không đặt gì lên trên',
    TOP_LOAD_NONE: '{packaging} không đỡ được hàng → 0 kg, không đặt gì lên trên',
  },
  /** Cảnh báo theo đội xe (không chặn lưu), so với xe lớn nhất của công ty. */
  fleet: {
    tooHeavy: 'Kiện nặng {weight}, hơn tải trọng của mọi xe trong đội. Xe chở nặng nhất: {vehicle} ({payload}).',
    tooLarge: 'Không hướng đặt nào cho kiện {size} lọt lòng thùng của xe nào trong đội. Xe có lòng thùng lớn nhất: {vehicle} ({space}).',
  },
  /** Cảnh báo không chặn lưu khi các ô tự mâu thuẫn. */
  warnings: {
    UPRIGHT_LYING: '"Giữ thẳng đứng" đang bật nhưng Hướng đặt còn hướng nằm (khác 0 và 2).',
    FRAGILE_TOP_LOAD: '"Hàng dễ vỡ" đang bật nên không đặt gì lên trên, dù "Tải trên tối đa" lớn hơn 0.',
  },
} as const
