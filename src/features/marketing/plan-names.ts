import type { TFunction } from '@/lib/i18n'
import { PLAN_TIERS, type SubscriptionPlan } from '@/lib/mock-db/billing-model'

/**
 * Tên gói trên các trang công khai (Bảng giá, Gói cước của trang giới thiệu, form liên hệ, trợ lý): tên theo hạng ở từ điển
 * (`pricing.planNames`) — tên của máy chủ là chữ tiếng Việt cố định ("Gói Cơ Bản (Basic)"), khách đọc bản tiếng Anh thấy sai ngôn ngữ.
 * Hạng app không biết thì giữ tên của danh mục. Màn trong ứng dụng (gói cước của công ty, danh mục gói) vẫn dùng tên của danh mục.
 */
export function publicPlanName(plan: Pick<SubscriptionPlan, 'name' | 'tier'>, t: TFunction): string {
  return PLAN_TIERS.includes(plan.tier) ? t(`pricing.planNames.${plan.tier}`) : plan.name
}

/**
 * Nhãn hạng đặt cạnh tên gói, hoặc `null` khi tên đã chứa đúng hạng đó ("Basic" · "Ultimate AI" ở bản tiếng Anh): hiện cả hai là lặp chữ.
 * Bản tiếng Việt tên là "Gói Cơ bản" nên nhãn "Basic" cạnh nó nối tên với hạng mà khách gặp ở chỗ khác (trợ lý, hoá đơn).
 */
export function publicTierTag(plan: Pick<SubscriptionPlan, 'name' | 'tier'>, t: TFunction): string | null {
  if (!PLAN_TIERS.includes(plan.tier)) return null
  const tier = t(`common.planTiers.${plan.tier}`)
  return publicPlanName(plan, t).toLocaleLowerCase('vi').includes(tier.toLocaleLowerCase('vi')) ? null : tier
}

/** Ba giọng của nhãn gói gợi ý theo thanh kéo — mỗi hạng một chữ (`landing.plans.advisor.fits`, `pick`). */
export type AdviceVoice = 'BASIC' | 'PRO' | 'ULTIMATE'

/**
 * Chữ của gói được gợi ý theo hạng của chính gói đó: Basic "Rẻ nhất đủ dùng", Pro "Phù hợp nhu cầu", Ultimate "Tối đa hiệu năng". Luật
 * chọn gói không đổi (gói rẻ nhất đủ credit — `advise`), chỉ đổi chữ. Hạng app không biết dùng chữ của Basic.
 */
export function adviceVoice(plan: Pick<SubscriptionPlan, 'tier'>): AdviceVoice {
  return plan.tier === 'PRO' || plan.tier === 'ULTIMATE' ? plan.tier : 'BASIC'
}
