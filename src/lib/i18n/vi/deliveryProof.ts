/** Thẻ "Bằng chứng giao hàng" và hộp xem ảnh ở Chi tiết chuyến máy chủ (`features/trips/DeliveryProofCard`). */
export const deliveryProof = {
  title: 'Bằng chứng giao hàng',
  description: 'Ảnh và chữ ký người nhận tài xế ghi ở điểm giao.',
  count: { one: '{count} điểm', other: '{count} điểm' },
  recipient: 'Người nhận: {name}',
  noRecipient: 'Không ghi tên người nhận',
  captured: '{name} ghi lúc {time} {date}',
  unknownDriver: 'Tài xế',
  photos: { one: '{count} ảnh', other: '{count} ảnh' },
  signature: 'Chữ ký',
  view: 'Xem',
  viewLabel: 'Xem bằng chứng điểm {number}',
  error: 'Chưa đọc được bằng chứng giao hàng.',
  retry: 'Tải lại',
  dialog: {
    title: 'Bằng chứng giao hàng — điểm {number}',
    photo: 'Ảnh {index} ở điểm {number}',
    signature: 'Chữ ký người nhận ở điểm {number}',
    loading: 'Đang tải ảnh',
    failed: 'Chưa tải được ảnh này.',
    close: 'Đóng',
  },
} as const
