import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import type { RequirementRow } from '@/features/requirements/backend/requirements-api'
import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'
import { RequirementStatusBadge } from '@/features/requirements/requirement-look'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type CustomerGroup = { id: string; name: string | null; requirements: RequirementRow[] }

/** Gom yêu cầu giao theo khách gửi; yêu cầu chưa có khách đứng riêng từng dòng. */
function groupByCustomer(rows: readonly RequirementRow[]): CustomerGroup[] {
  const groups = new Map<string, CustomerGroup>()
  for (const row of rows) {
    const { requirement } = row
    const id = requirement.customerId ?? `unknown-${requirement.id}`
    const group = groups.get(id) ?? { id, name: requirement.customerName ?? null, requirements: [] }
    group.requirements.push(row)
    groups.set(id, group)
  }
  return [...groups.values()]
}

/** Số kiện đã nhận của khách; có dự kiến khi mọi yêu cầu của khách đều khai số kiện dự kiến. */
function receivedOf(rows: readonly RequirementRow[]) {
  const received = rows.reduce((sum, { requirement }) => sum + (requirement.receivedPackageCount ?? 0), 0)
  const planned = rows.every(({ requirement }) => requirement.expectedPackageCount !== undefined && requirement.expectedPackageCount !== null)
  return { received, expected: planned ? rows.reduce((sum, { requirement }) => sum + (requirement.expectedPackageCount ?? 0), 0) : null }
}

/** Khách gửi hàng của kho: số kiện đã nhận so với dự kiến theo từng yêu cầu giao. Vùng cuộn dọc là `main`, thẻ khách cuộn cùng trang. */
export function WarehouseCustomersPage() {
  const t = useT()
  const query = useRequirementsQuery()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const customers = useMemo(() => groupByCustomer(query.data ?? []), [query.data])

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PageHero title={t('warehouseCustomers.title')} description={t('warehouseCustomers.description')} />
      <main
        aria-label={t('warehouseCustomers.title')}
        tabIndex={0}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto px-shell py-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <Card className="overflow-hidden">
          {query.isPending ? (
            <div role="status" aria-label={t('warehouseCustomers.loading')} className="grid place-items-center py-12"><Spinner /></div>
          ) : query.isError ? (
            <div role="alert">
              <EmptyState
                mascot="error"
                title={t('warehouseCustomers.loadError')}
                description={dataErrorMessage(query.error, t)}
                action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('warehouseCustomers.retry')}</Button>}
              />
            </div>
          ) : customers.length === 0 ? (
            <EmptyState mascot="empty" title={t('warehouseCustomers.empty')} />
          ) : (
            <div className="divide-y divide-line-soft">
              {customers.map((customer) => (
                <CustomerSection
                  key={customer.id}
                  customer={customer}
                  expanded={expandedId === customer.id}
                  onToggle={() => setExpandedId(expandedId === customer.id ? null : customer.id)}
                />
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}

function CustomerSection({ customer, expanded, onToggle }: { customer: CustomerGroup; expanded: boolean; onToggle: () => void }) {
  const t = useT()
  const { received, expected } = receivedOf(customer.requirements)
  return (
    <section>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex min-h-14 w-full items-center justify-between gap-4 px-4.5 py-3 text-left hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className="min-w-0">
          <span className="block font-semibold break-words text-ink-strong">{customer.name ?? t('warehouseCustomers.unknownCustomer')}</span>
          <span className="block text-small text-ink-3 pointer-coarse:text-body-lg">
            {t('warehouseCustomers.requirementCount', { count: customer.requirements.length })}
            {' · '}
            {expected === null
              ? t('warehouseCustomers.receivedCount', { count: received })
              : t('warehouseCustomers.receivedOf', { received, expected })}
          </span>
        </span>
        <ChevronDown aria-hidden className={cn('size-5 flex-none text-ink-3', expanded && 'rotate-180')} strokeWidth={1.5} />
      </button>
      {expanded ? (
        <ul className="flex flex-col gap-5 border-t border-line-soft bg-surface px-4.5 py-4">
          {customer.requirements.map((row) => <RequirementProgress key={row.requirement.id} row={row} />)}
        </ul>
      ) : null}
    </section>
  )
}

function RequirementProgress({ row }: { row: RequirementRow }) {
  const t = useT()
  const { requirement } = row
  const received = requirement.receivedPackageCount ?? 0
  const expected = requirement.expectedPackageCount ?? null
  const label = t('warehouseCustomers.requirement', { id: requirement.id })
  const note = expected === null
    ? t('warehouseCustomers.noExpected')
    : received > expected
      ? t('warehouseCustomers.exceeded', { count: received - expected })
      : received === expected
        ? t('warehouseCustomers.complete')
        : t('warehouseCustomers.remaining', { count: expected - received })

  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 font-medium break-words text-ink-strong">{requirement.address}</span>
        <RequirementStatusBadge status={row.status} />
      </div>
      <p className="text-small text-ink-3 pointer-coarse:text-body-lg">{label}</p>
      {expected !== null && expected > 0 ? (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuenow={Math.min(received, expected)}
          aria-valuemin={0}
          aria-valuemax={expected}
          className="h-2 overflow-hidden rounded-full bg-n-100"
        >
          <div className="h-full rounded-full bg-(image:--meter-fill)" style={{ width: `${Math.min((received / expected) * 100, 100)}%` }} />
        </div>
      ) : null}
      <p className="text-small text-ink-2 pointer-coarse:text-body-lg">
        <span className="font-semibold tabular-nums">
          {expected === null ? t('warehouseCustomers.receivedCount', { count: received }) : t('warehouseCustomers.packageCount', { received, expected })}
        </span>
        {' · '}
        {note}
      </p>
    </li>
  )
}
