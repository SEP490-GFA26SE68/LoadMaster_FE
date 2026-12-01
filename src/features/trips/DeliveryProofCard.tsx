import { useId, useState } from 'react'
import { StopDot } from '@/components/StopChip'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { DeliveryProof } from './delivery-proof-api'
import { DeliveryProofDialog } from './DeliveryProofDialog'
import { useDeliveryProofsQuery } from './useDeliveryProofQuery'

/**
 * "Bằng chứng giao hàng" ở Chi tiết chuyến máy chủ: từng điểm tài xế đã ghi ảnh hoặc chữ ký bằng app di động — người nhận, ai ghi, lúc
 * nào. Ảnh chỉ tải khi bấm "Xem". Chưa điểm nào có (hoặc máy chủ chưa có phần này) thì không có thẻ. Bằng chứng là tuỳ chọn, nên điểm
 * không có không bị coi là thiếu.
 */
export function DeliveryProofCard({ tripId, live = false }: { tripId: string; live?: boolean }) {
  const t = useT()
  const titleId = useId()
  const query = useDeliveryProofsQuery(tripId, live)
  const [viewing, setViewing] = useState<DeliveryProof | null>(null)
  const proofs = query.data ?? []
  if (proofs.length === 0 && !query.isError) return null

  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle id={titleId}>{t('deliveryProof.title')}</CardTitle>
        {proofs.length === 0 ? null : <Badge>{t('deliveryProof.count', { count: proofs.length })}</Badge>}
        <CardMeta className="basis-full">{t('deliveryProof.description')}</CardMeta>
      </CardHeader>
      {proofs.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 px-4.5 py-3">
          <p role="alert" className="m-0 text-body text-danger">{t('deliveryProof.error')}</p>
          <Button variant="secondary" size="sm" loading={query.isFetching} onClick={() => void query.refetch()}>{t('deliveryProof.retry')}</Button>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-line-soft">
          {proofs.map((proof) => <ProofRow key={proof.stopId} proof={proof} onView={() => setViewing(proof)} />)}
        </ul>
      )}
      <DeliveryProofDialog tripId={tripId} proof={viewing} onClose={() => setViewing(null)} />
    </Card>
  )
}

function ProofRow({ proof, onView }: { proof: DeliveryProof; onView: () => void }) {
  const t = useT()
  const format = useFormat()
  const photos = proof.files.filter(({ kind }) => kind === 'PHOTO').length
  const signed = proof.files.some(({ kind }) => kind === 'SIGNATURE')
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4.5 py-3">
      <StopDot stop={proof.stopNumber} />
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-0.5">
        <span className="text-body font-semibold text-ink-strong">
          {t('common.stop', { number: proof.stopNumber })}
          {proof.stopName === '' ? null : <> · {proof.stopName}</>}
        </span>
        <span className="text-small text-ink-1">
          {proof.recipientName === null ? t('deliveryProof.noRecipient') : t('deliveryProof.recipient', { name: proof.recipientName })}
        </span>
        <span className="text-small text-ink-2">
          {t('deliveryProof.captured', {
            name: proof.capturedByName ?? t('deliveryProof.unknownDriver'),
            time: format.time(proof.capturedAt),
            date: format.dayMonth(proof.capturedAt),
          })}
        </span>
      </div>
      <span className="text-small text-ink-2">
        {format.list([...(photos > 0 ? [t('deliveryProof.photos', { count: photos })] : []), ...(signed ? [t('deliveryProof.signature')] : [])])}
      </span>
      {proof.files.length === 0 ? null : (
        <Button variant="secondary" size="sm" aria-label={t('deliveryProof.viewLabel', { number: proof.stopNumber })} onClick={onView}>
          {t('deliveryProof.view')}
        </Button>
      )}
    </li>
  )
}
