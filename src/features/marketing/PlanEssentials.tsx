import { Box, Columns3, MessageCircle, Pin, Route, ScanLine, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import { usesBackend } from '@/lib/backend-config'
import { Reveal } from './reveal'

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

/** Khối "Gói nào cũng có" dưới lưới thẻ gói của Bảng giá: một lần cho mọi gói, mỗi dòng một icon. */
export function PlanEssentials() {
  const t = useT()
  return (
    <Card role="group" aria-labelledby="plan-essentials" className="flex flex-col gap-4 p-5 lg:p-6">
      <h2 id="plan-essentials" className="m-0 font-display text-h2 leading-7 font-[650] text-ink-strong font-stretch-106%">
        {t('pricing.essentials.title')}
      </h2>
      <ul className="m-0 grid list-none gap-x-6 gap-y-3 p-0 text-body text-ink-1 sm:grid-cols-2 lg:grid-cols-3 pointer-coarse:text-body-lg">
        {ESSENTIALS.map(({ key, icon: Icon }, index) => (
          <Reveal as="li" key={key} kind="fade" index={index} className="flex items-start gap-3">
            <span className="flex size-8 flex-none items-center justify-center rounded-md bg-tint-blue text-tint-blue-fg">
              <Icon aria-hidden className="size-4" strokeWidth={1.5} />
            </span>
            <span className="pt-1">{t(`pricing.essentials.items.${key}`)}</span>
          </Reveal>
        ))}
      </ul>
    </Card>
  )
}
