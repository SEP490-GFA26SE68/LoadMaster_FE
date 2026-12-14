export const tripWarehouse = {
  endpoints: 'Kho xuất phát và kho đích',
  originHint: 'Chọn kho xuất phát trong vùng làm việc để xem các xe đã được xác nhận tại kho.',
  destination: 'Chọn kho đích',
  destinationPlaceholder: 'Chọn kho kết thúc chuyến',
  destinationOption: '{name} — Vùng {region}',
  destinationHint: 'Sau khi hoàn thành chuyến, tài xế có thể xin chuyến mở trong vùng của kho đích.',
  destinationRetry: 'Không tải được kho đích. Thử tải lại',
  noDestination: 'Chưa có kho đích đang hoạt động, có tọa độ và vùng.',
  select: 'Chọn kho xuất phát',
  placeholder: 'Chọn một kho của công ty',
  default: 'Mặc định',
} as const
