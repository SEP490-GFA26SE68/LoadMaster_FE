import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Checkbox } from '@/components/ui/Checkbox'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { StepActions } from './StepActions'
import { StepCard } from './StepCard'

const policySchema = z.object({ accepted: z.boolean().refine((value) => value) })
type PolicyValues = z.infer<typeof policySchema>

const TERMS = ['term1', 'term2', 'term3', 'term4'] as const

/** Bước 3 của đăng ký dùng ngay: đọc thoả thuận và đánh dấu đồng ý mới đi tiếp được. */
export function GuestPolicyStep({ companyName, busy, onBack, onSubmit }: { companyName: string; busy: boolean; onBack: () => void; onSubmit: () => void }) {
  const t = useT()
  const form = useForm<PolicyValues>({ resolver: zodResolver(policySchema), defaultValues: { accepted: false } })
  const accepted = useWatch({ control: form.control, name: 'accepted' })

  return (
    <StepCard title={t('guestRegistration.step3.title')} description={t('guestRegistration.step3.description')} focusTitle>
      <form onSubmit={form.handleSubmit(() => onSubmit())}>
        <div
          role="region"
          aria-label={t('guestRegistration.step3.title')}
          tabIndex={0}
          className="mt-5.5 flex max-h-52 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-surface px-4.5 py-4 text-body text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 max-lg:max-h-72 max-lg:text-body-lg pointer-coarse:text-body-lg"
        >
          {TERMS.map((term) => (
            <p key={term}>
              <strong className="font-semibold text-ink-strong">{t(`guestRegistration.step3.${term}Title`)}</strong> {t(`guestRegistration.step3.${term}`)}
            </p>
          ))}
        </div>

        <label
          htmlFor="policyCheck"
          className={cn(
            'mt-4 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-body text-ink-1 transition-colors duration-(--dur-fast) max-lg:text-body-lg pointer-coarse:text-body-lg',
            accepted ? 'border-primary bg-primary-bg' : 'border-border hover:border-cyan-300',
          )}
        >
          <Controller
            control={form.control}
            name="accepted"
            render={({ field }) => (
              <Checkbox id="policyCheck" checked={field.value} disabled={busy} onCheckedChange={(checked) => field.onChange(checked === true)} />
            )}
          />
          <span>{t('guestRegistration.step3.policyCheckbox', { company: companyName })}</span>
        </label>

        <StepActions
          back={{ label: t('guestRegistration.step3.back'), onClick: onBack }}
          submit={t('guestRegistration.step3.submit')}
          submitting={t('guestRegistration.step3.submitting')}
          busy={busy}
          disabled={!accepted}
        />
      </form>
    </StepCard>
  )
}
