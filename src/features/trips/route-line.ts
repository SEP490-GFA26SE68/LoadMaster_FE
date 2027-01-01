import { cn } from '@/lib/utils'

/**
 * Đường nối từ kho qua từng điểm giao, chạy sau lưng ô số: mỗi dòng của danh sách vẽ một đoạn, dòng kho bắt đầu từ giữa, dòng cuối dừng ở
 * ô số. Nét nằm dưới nội dung của dòng (dòng là ngữ cảnh xếp lớp riêng) nên dòng đang kéo mang theo đoạn của nó. Nơi gọi đặt chỗ ngang
 * bằng `[&>li]:before:left-*`, đúng giữa ô số.
 */
export const ROUTE_LINE = cn(
  '[&>li]:before:absolute [&>li]:before:-top-px [&>li]:before:-bottom-px [&>li]:before:-z-1 [&>li]:before:w-0.5 [&>li]:before:bg-n-300',
  '[&>li:first-child]:before:top-1/2 [&>li:last-child]:before:bottom-auto [&>li:last-child]:before:h-6',
)
