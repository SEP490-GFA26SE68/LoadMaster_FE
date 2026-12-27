
import { useState } from 'react'
import { toast } from 'sonner'

import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { ClipboardList } from 'lucide-react'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cargoRefusalOf } from './vehicle-suggestions-api'
import { CargoRefusal } from './VehicleSuggestionParts'

import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'
import type { DeliveryRequirement } from '@/lib/mock-db'
import { useAssignBackendRequirementMutation } from './useBackendTripQuery'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripId: string
}

function countsOf(requirement: DeliveryRequirement) {
  const received = requirement.receivedPackageCount ?? requirement.packageIds.length
  const expected = requirement.expectedPackageCount
  return { received, expected }
}

function isReady(requirement: DeliveryRequirement): boolean {
  const { received, expected } = countsOf(requirement)
  return received > 0 && (expected == null || received >= expected)
}

export function BackendRequirementAssignDialog({
  open,
  onOpenChange,
  tripId,
}: Props) {
  const t = useT()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const requirements = useRequirementsQuery({ enabled: open })

  const assign = useAssignBackendRequirementMutation(tripId)
  const assignRefusal = assign.isError ? cargoRefusalOf(assign.error) : null
  const handleAssigned = () => {
    toast.success(t('trips.assign.success'))
    setSelectedId(null)
    onOpenChange(false)
  }

  const pending = (requirements.data ?? []).filter(({ requirement }) =>
    requirement.status === 'PENDING' &&
    !requirement.tripId
  )
  const unassigned = pending.filter(({ requirement }) => isReady(requirement))
  const assigned = (requirements.data ?? []).filter(({ requirement }) =>
    requirement.tripId === tripId
  )
  const notReady = pending.filter(({ requirement }) => !isReady(requirement))

  const busy = assign.isPending

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return
        if (!next) setSelectedId(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className="flex max-h-[85dvh] w-[calc(100vw-24px)] max-w-2xl flex-col overflow-hidden p-0">
        <DialogHeader
          icon={ClipboardList}
          title={t('trips.assign.title')}
          description={t('trips.assign.description')}
        />

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {requirements.isPending ? (
            <div className="grid min-h-32 place-items-center">
              <Spinner />
            </div>
          ) : requirements.isError ? (
            <Banner tone="danger">
              {dataErrorMessage(requirements.error, t)}
            </Banner>
          ) : (
            <>
              <section className="space-y-2" aria-labelledby="assign-unassigned">
                <h3 id="assign-unassigned" className="font-semibold">{t('trips.assign.unassignedTitle')}</h3>
                {unassigned.length === 0 ? (
                  <p className="text-body text-text-2">{t('trips.assign.unassignedEmpty')}</p>
                ) : (
                  unassigned.map(({ requirement }) => {
                    const { received, expected } = countsOf(requirement)
                    const selected = selectedId === requirement.id
                    return (
                      <button
                        key={requirement.id}
                        type="button"
                        disabled={busy}
                        aria-pressed={selected}
                        onClick={() => setSelectedId(requirement.id)}
                        className={[
                          'w-full rounded-lg border p-4 text-left transition-colors',
                          selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary',
                        ].join(' ')}
                      >
                        <RequirementSummary requirement={requirement} badge={`${received}/${expected ?? '—'} ${t('trips.assign.packages')}`} />
                        <div className="mt-3 text-body">{t('trips.assign.ready')}</div>
                      </button>
                    )
                  })
                )}
              </section>

              <section className="space-y-2" aria-labelledby="assign-assigned">
                <h3 id="assign-assigned" className="font-semibold">{t('trips.assign.assignedTitle')}</h3>
                {assigned.length === 0 ? (
                  <p className="text-body text-text-2">{t('trips.assign.assignedEmpty')}</p>
                ) : (
                  assigned.map(({ requirement }) => (
                    <div
                      key={requirement.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-n-50 p-4 text-ink-3"
                    >
                      <RequirementSummary requirement={requirement} muted />
                      <span className="shrink-0 rounded-md border border-border bg-bg px-2 py-1 text-caption font-medium text-ink-2">
                        {t('trips.assign.alreadyAssigned')}
                      </span>
                    </div>
                  ))
                )}
              </section>

              <section className="space-y-2" aria-labelledby="assign-not-ready">
                <h3 id="assign-not-ready" className="font-semibold">{t('trips.assign.notReadyTitle')}</h3>
                {notReady.length === 0 ? (
                  <p className="text-body text-text-2">{t('trips.assign.notReadyEmpty')}</p>
                ) : (
                  notReady.map(({ requirement }) => {
                    const { received, expected } = countsOf(requirement)
                    return (
                      <div
                        key={requirement.id}
                        className="rounded-lg border border-border bg-n-50 p-4 text-ink-3"
                      >
                        <RequirementSummary
                          requirement={requirement}
                          muted
                          badge={`${received}/${expected ?? '—'} ${t('trips.assign.packages')}`}
                        />
                        <div className="mt-3 text-body">{t('trips.assign.notReady')}</div>
                      </div>
                    )
                  })
                )}
              </section>
            </>
          )}

          {assign.isError ? (
            <Banner tone="danger">
              {dataErrorMessage(assign.error, t)}
              {/* Xe của chuyến không chở được hàng sau khi thêm (Review 3 giai đoạn 5): lý do của máy chủ */}
              {assignRefusal ? <div className="mt-2"><CargoRefusal reasons={assignRefusal} /></div> : null}
            </Banner>
          ) : null}
        </div>

        <DialogFooter className="shrink-0 border-t border-border px-5 py-3">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {t('requirements.form.cancel')}
          </Button>

          <Button
            type="button"
            disabled={!selectedId || busy}
            loading={assign.isPending}
            onClick={() => {
              if (selectedId) assign.mutate(selectedId, { onSuccess: handleAssigned })
            }}
          >
            {t('trips.assign.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RequirementSummary({
  requirement,
  badge,
  muted = false,
}: {
  requirement: DeliveryRequirement
  badge?: string
  muted?: boolean
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className={muted ? 'font-semibold text-ink-2' : 'font-semibold'}>
          #{requirement.id} — {requirement.customerName ?? '—'}
        </p>
        <p className={muted ? 'mt-1 text-body' : 'mt-1 text-body text-text-2'}>{requirement.address}</p>
      </div>
      {badge ? (
        <span className="shrink-0 rounded-md border border-border bg-bg px-2 py-1 text-caption font-medium text-ink-2">
          {badge}
        </span>
      ) : null}
    </div>
  )
}
