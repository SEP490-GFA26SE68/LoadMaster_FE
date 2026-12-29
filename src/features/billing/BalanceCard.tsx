import { RollingValue } from '@/components/RollingValue'
import { Badge } from '@/components/ui/Badge'
import { Card, CardActions, CardHeader, CardTitle } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useFormat, useT } from '@/lib/i18n'
import type { CreditBalance } from '@/lib/mock-db'
import { BalanceTruck } from './BalanceTruck'
import type { TopUpTerms } from './billing-api'
import { balanceLoad, runsLeft } from './credit-view'

/**
 * Số dư credit của công ty (FE-8-03): thùng xe chất kiện theo phần credit còn lại của kỳ (`BalanceTruck`), cạnh nó là số dư trên mức của
 * kỳ và số lần chạy tối ưu còn đủ credit. Tới ngưỡng sắp hết thì có nhãn. Credit nạp thêm có thể đưa số dư quá mức của kỳ: thùng đầy có
 * kiện tràn, và một dòng nói dư bao nhiêu. Gói không giới hạn ghi "Không giới hạn" với thùng đầy; không có kỳ nào đang chạy (hết hạn,
 * chưa có gói) thì chỉ có số dư. Giá một lần chạy đọc từ bảng giá đang áp dụng, chưa đọc được thì không ghi gì.
 */
export function BalanceCard({ credit, monthlyCredits, terms, termsPending = false }: {
  credit: CreditBalance
  /** Credit gói cấp cho kỳ đang chạy; `null` khi không giới hạn, chưa có gói hoặc gói đã hết hạn. */
  monthlyCredits: number | null
  terms: TopUpTerms | undefined
  /** Bảng giá đang đọc: giữ chỗ cho hai dòng tính từ nó. */
  termsPending?: boolean
}) {
  const t = useT()
  const format = useFormat()
  const load = balanceLoad(credit, monthlyCredits)
  const quota = !credit.unlimited && load !== null ? monthlyCredits : null
  const low = quota !== null && terms != null && terms.lowThreshold !== null && credit.balance <= terms.lowThreshold
  const runs = quota !== null && terms ? runsLeft(credit.balance, terms.runCost) : null
  const cost = terms && (terms.rerunCost === null
    ? t('billing.credit.note', { cost: terms.runCost })
    : t('billing.credit.noteWithRerun', { cost: terms.runCost, rerunCost: terms.rerunCost }))
  const note = credit.unlimited ? t('billing.credit.unlimitedNote') : cost

  return (
    <Card role="group" aria-labelledby="billing-balance" className="flex flex-col">
      <CardHeader>
        <CardTitle as="h2" id="billing-balance">{t('billing.credit.balance')}</CardTitle>
        {low ? <CardActions><Badge tone="warning" dot="ring">{t('billing.credit.low')}</Badge></CardActions> : null}
      </CardHeader>
      <div className="flex flex-1 flex-col items-center gap-x-6 gap-y-4 p-4.5 sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-1 self-stretch sm:self-center">
          <p className="m-0 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-display font-bold text-ink-strong tabular-nums font-stretch-112%">
              {credit.unlimited ? t('common.unlimitedCredits') : <RollingValue value={format.integer(credit.balance)} />}
            </span>
            {credit.unlimited ? null : (
              <span className="text-ink-2 tabular-nums">
                {quota === null ? t('billing.credit.unit') : t('billing.credit.ofPeriod', { credits: format.integer(quota) })}
              </span>
            )}
          </p>
          {quota !== null && termsPending ? <Skeleton className="my-1 h-4 w-44" /> : null}
          {runs === null ? null : (
            <p className="m-0 font-medium text-ink-1 tabular-nums">
              {runs === 0 ? t('billing.credit.runsNone') : t('billing.credit.runsLeft', { count: runs })}
            </p>
          )}
          {quota !== null && credit.balance > quota ? (
            <p className="m-0 text-small text-ink-2 tabular-nums">{t('billing.credit.aboveQuota', { credits: format.integer(credit.balance - quota) })}</p>
          ) : null}
          {note ? <p className="m-0 mt-2 text-small text-ink-3">{note}</p> : termsPending ? <Skeleton className="mt-3 h-3.5 w-56 max-w-full" /> : null}
        </div>
        {load === null ? null : <div className="w-full max-w-72 flex-none sm:w-1/2"><BalanceTruck load={load} /></div>}
      </div>
    </Card>
  )
}
