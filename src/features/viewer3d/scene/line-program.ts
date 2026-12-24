/**
 * Thuộc tính chung cho mọi `Line`, `Edges` của khung 3D để chúng dùng **một** chương trình shader, dịch sẵn lúc mở
 * (`WarmupMaterials`). three tính khoá chương trình theo cả "có trong suốt không" lẫn `defines`, nên một đường kẻ đặc là thêm một
 * shader, dịch ngay giữa lúc người dùng bấm.
 *
 * `USE_LINE_COLOR_ALPHA` là cờ `LineMaterial` tự thêm cho đường trong suốt **trong lúc dịch**, tức là sau khi khoá đã tính: lần
 * xét khoá kế tiếp ra khoá khác và đúng shader đó bị dịch lần nữa. Khai sẵn thì khoá đúng ngay từ đầu.
 *
 * Không dùng cho nét đứt (`dashed`): drei ghi thẳng `USE_DASH` vào `defines`, mà đối tượng này chung cho mọi đường.
 */
export const LINE_PROGRAM = { transparent: true, defines: { USE_LINE_COLOR_ALPHA: '1' } }
