import type { TFunction } from '@/lib/i18n'

type Named = { readonly customerName?: string | null; readonly destinationName: string }

/**
 * Tên một yêu cầu giao của máy chủ trong toast và hộp thoại: "Nước Suối An Phú (Kho Dĩ An)". Mã của máy chủ là số nội bộ, người dùng
 * không thấy nó ở bảng nên không in ra; chưa có tên khách thì điểm đến đứng một mình.
 */
export function requirementName({ customerName, destinationName }: Named, t: TFunction): string {
  return !customerName || customerName === destinationName
    ? destinationName
    : t('requirements.server.name', { customer: customerName, destination: destinationName })
}
