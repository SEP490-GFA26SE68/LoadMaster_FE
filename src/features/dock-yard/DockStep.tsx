import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'
import { tripPath, type NextStep } from './dock-next-step'
import { stepText } from './dock-text'

/** Việc tiếp theo của chuyến: một câu và nút chính duy nhất của màn. `null` là chưa biết (đang đọc phương án) — không đoán trước. */
export function DockStep({ code, step }: { code: string; step: NextStep | null }) {
  const t = useT()
  return (
    <section aria-labelledby="dock-next-step" className="rounded-xl border border-border-dark bg-panel-dark p-5 sm:p-6">
      <h3 id="dock-next-step" className="text-small font-semibold text-cyan-200 max-lg:text-body">{t('dockYard.focus.nextStep')}</h3>
      {step === null ? (
        <div role="status" className="mt-3">
          <span className="sr-only">{t('dockYard.focus.plansLoading')}</span>
          <Skeleton dark className="h-5 w-full" />
          <Skeleton dark className="mt-2 h-5 w-2/3" />
          <Skeleton dark className="mt-5 h-12 w-full" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-body-lg text-pretty text-sky-text">{stepText(step, t)}</p>
          <Button asChild size="lg" block className="mt-5 focus-visible:outline-cyan-300 pointer-coarse:h-14">
            <Link to={step.to}>
              {t(`dockYard.actions.${step.action}`)}
              <ArrowRight aria-hidden strokeWidth={1.5} />
            </Link>
          </Button>
          {step.action === 'detail' ? null : (
            <Button asChild variant="skyGhost" block className="mt-2 focus-visible:outline-cyan-300 pointer-coarse:h-14 pointer-coarse:text-body-lg">
              <Link to={tripPath(code)}>{t('dockYard.actions.detail')}</Link>
            </Button>
          )}
        </>
      )}
    </section>
  )
}
