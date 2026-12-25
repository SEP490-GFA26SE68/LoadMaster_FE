/**
 * Chiều cao vùng nội dung của hộp chạy từ 1.024 px, chung cho lúc đang chạy và cảnh kết nên hộp không nhảy: 472 px chứa được cột phải khi bước
 * đang làm có câu ba dòng và tên xe hai dòng, hộp vẫn dưới 680 px ở 1.366 × 768. Màn thấp hơn 720 px thì cao theo nội dung.
 */
export const RUN_BODY_HEIGHT = 'lg:min-h-[29.5rem] lg:[@media(max-height:719px)]:min-h-0'

/** Chỗ giữ cao của cảnh kết trong lượt vẽ chỉ gỡ thân cũ (`RunBody`): một hàng thẻ từ 768 px, ba thẻ xếp dọc khi hẹp hơn. */
export const FINALE_HEIGHT = 'h-90 md:h-69 lg:[@media(max-height:719px)]:h-68'
