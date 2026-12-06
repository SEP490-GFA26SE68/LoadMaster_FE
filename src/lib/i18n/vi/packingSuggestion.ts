/**
 * Gợi ý quy tắc xếp hàng ở form thêm / sửa kiện của máy chủ (kiện không gắn loại kiện): chọn bao bì và hàng bên trong, điền sẵn các ô bằng
 * số ước tính theo luật cố định, lý do dưới từng ô, và cảnh báo khi các ô tự mâu thuẫn.
 */
export const packingSuggestion = {
  title: 'Gợi ý quy tắc xếp hàng',
  description: 'Chọn bao bì và hàng bên trong rồi bấm "Điền gợi ý". Các ô bên dưới được điền bằng số ước tính theo luật cố định — kiểm lại và sửa nếu cần; chưa lưu cho tới khi bấm Lưu.',
  packaging: 'Bao bì',
  contents: 'Hàng bên trong',
  fill: 'Điền gợi ý',
  needInputs: 'Nhập dài, rộng, cao và khối lượng của kiện trước khi điền gợi ý.',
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
    FRAGILITY: '{contents} → mức {level}',
    STACKABLE: '{packaging} chịu được hàng đè lên',
    NOT_STACKABLE: '{packaging} không chịu được hàng đè lên',
    SIGMA_MCKEE: '{packaging}: công thức McKee, ECT {ect} N/m, tấm {thickness} mm, hệ số an toàn {safety} (ước tính)',
    SIGMA_MCKEE_FRAGILE: '{packaging}: công thức McKee, ECT {ect} N/m, tấm {thickness} mm, hệ số an toàn {safety}, giảm một nửa vì hàng dễ vỡ (ước tính)',
    SIGMA_FIXED: 'Số ước tính cho {packaging}',
    SIGMA_NONE: '{packaging} không có sức chịu nén mặt trên — để trống',
    TOP_LOAD: '{packaging} {dimensions} → khoảng {load} đè lên được (ước tính)',
    TOP_LOAD_FRAGILE: '{packaging} {dimensions} → khoảng {load} đè lên được, đã giảm một nửa vì hàng dễ vỡ (ước tính)',
    TOP_LOAD_NONE: '{packaging} không xếp chồng → 0 kg',
    LAYERS: '{load} đè lên ÷ {weight} mỗi kiện, cộng kiện dưới cùng → {layers} tầng',
    LAYERS_NONE: 'Không xếp chồng → 1 tầng',
    SUPPORT_DEFAULT: 'Mức chung của ứng dụng: đáy kiện được đỡ ít nhất {ratio}',
  },
  /** Cảnh báo theo đội xe (không chặn lưu), so với xe lớn nhất của công ty. */
  fleet: {
    tooHeavy: 'Kiện nặng {weight}, hơn tải trọng của mọi xe trong đội. Xe chở nặng nhất: {vehicle} ({payload}).',
    tooLarge: 'Không hướng đặt nào cho kiện {size} lọt lòng thùng của xe nào trong đội. Xe có lòng thùng lớn nhất: {vehicle} ({space}).',
  },
  /** Cảnh báo không chặn lưu khi các ô tự mâu thuẫn. */
  warnings: {
    UPRIGHT_LYING: '"Giữ thẳng đứng" đang bật nhưng Hướng đặt còn hướng nằm (khác 0 và 2).',
    TOP_LOAD_NOT_STACKABLE: 'Không cho xếp chồng nhưng "Tải đặt phía trên tối đa" lớn hơn 0.',
    LAYERS_NOT_STACKABLE: 'Không cho xếp chồng nhưng "Số tầng tối đa" lớn hơn 1.',
    ZERO_TOP_LOAD: 'σ hoặc tải đặt phía trên bằng 0 nghĩa là kiện này không chịu được hàng đè lên, dù vẫn cho xếp chồng. Để trống nếu chưa biết số đo.',
  },
} as const
