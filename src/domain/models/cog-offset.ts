/**
 * Độ lệch trọng tâm hàng tối đa so với giữa thùng, tính bằng tỷ lệ chiều dài (dọc) và chiều rộng (ngang) lòng thùng (D-79). Xe không
 * khai — không gắn loại xe — dùng mặc định này. Trọng tâm không thể lệch quá nửa thùng nên tỷ lệ nằm trong (0, 0,5].
 *
 * Đứng riêng, không cùng tệp với schema: luồng phụ của "Chạy giả định" cần hằng số này mà không cần zod.
 */
export const DEFAULT_MAX_COG_OFFSET_RATIO = 0.15
export const MAX_COG_OFFSET_RATIO_CEILING = 0.5
