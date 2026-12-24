/**
 * Chiều cao vùng nội dung của hộp chạy từ 1.024 px, chung cho lúc đang chạy và cảnh kết nên hộp không nhảy: 472 px chứa được cột phải khi bước
 * đang làm có câu ba dòng và tên xe hai dòng, hộp vẫn dưới 680 px ở 1.366 × 768. Màn thấp hơn 720 px thì cao theo nội dung.
 */
export const RUN_BODY_HEIGHT = 'lg:min-h-[29.5rem] lg:[@media(max-height:719px)]:min-h-0'
