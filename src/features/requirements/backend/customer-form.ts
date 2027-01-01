import { z } from 'zod'

import type { createTranslator } from '@/lib/i18n'

/** Độ dài tối đa của từng ô, theo cột của máy chủ. */
export const CUSTOMER_LIMITS = { name: 150, contactPhone: 20, address: 255 } as const

/** Khách hàng: ba ô đều bắt buộc, bỏ khoảng trắng hai đầu; câu lỗi nằm ngay dưới ô. */
export function customerSchema(t: ReturnType<typeof createTranslator>) {
  const text = (required: string, max: number) =>
    z.string().trim().min(1, required).max(max, t('requirements.customer.errors.tooLong', { max }))
  return z.object({
    name: text(t('requirements.customer.errors.name'), CUSTOMER_LIMITS.name),
    contactPhone: text(t('requirements.customer.errors.phone'), CUSTOMER_LIMITS.contactPhone),
    address: text(t('requirements.customer.errors.address'), CUSTOMER_LIMITS.address),
  })
}
