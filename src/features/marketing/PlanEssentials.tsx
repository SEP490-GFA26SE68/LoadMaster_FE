import { Box, Columns3, MessageCircle, Pin, Route, ScanLine, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import { usesBackend } from '@/lib/backend-config'

type EssentialKey = 'candidates' | 'route' | 'planner' | 'pins' | 'scan' | 'assistant'

/**
 * Điều gói nào cũng có, theo đúng việc app đang làm. Trợ lý AI trong ứng dụng chỉ có khi nhóm `assistant` nối máy chủ (kho mẫu không có
 * nút trợ lý trong ứng dụng), nên dòng đó chỉ có lúc ấy.
 */
const ESSENTIALS: readonly { key: EssentialKey; icon: LucideIcon }[] = [
  { key: 'candidates', icon: Columns3 },
  { key: 'route', icon: Route },
  { key: 'planner', icon: Box },
  { key: 'pins', icon: Pin },
  { key: 'scan', icon: ScanLine },
  ...(usesBackend('assistant') ? [{ key: 'assistant' as const, icon: MessageCircle }] : []),
]

/** Khối "Gói nào cũng có" dưới lưới thẻ gói của Bảng giá: một lần cho mọi gói, card nền đặc tách khỏi ghi chú bên dưới — icon và chữ, hai tới ba cột. */
export function PlanEssentials() {
  const t = useT()
  return (
    <Card role="group" aria-labelledby="plan-essentials" className="flex flex-col gap-4 p-5 lg:p-6">
      <h2 id="plan-essentials" className="m-0 font-display text-h3 leading-6 font-[650] text-ink-strong font-stretch-106%">
        {t('pricing.essentials.title')}
      </h2>
      <ul className="m-0 grid list-none gap-x-8 gap-y-3 p-0 text-body text-ink-1 sm:grid-cols-2 lg:grid-cols-3 pointer-coarse:text-body-lg">
        {ESSENTIALS.map(({ key, icon: Icon }) => (
          <li key={key} className="flex items-start gap-3">
            <Icon aria-hidden className="mt-0.5 size-5 flex-none text-primary" strokeWidth={1.5} />
            <span>{t(`pricing.essentials.items.${key}`)}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
