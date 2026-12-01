import { FileImage } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { useT } from '@/lib/i18n'
import type { DeliveryProof, ProofFile } from './delivery-proof-api'
import { useProofImageQuery } from './useDeliveryProofQuery'

/** Ảnh và chữ ký của một điểm giao. File chỉ tải khi hộp thoại mở, bằng token của phiên. */
export function DeliveryProofDialog({ tripId, proof, onClose }: { tripId: string; proof: DeliveryProof | null; onClose: () => void }) {
  const t = useT()
  return (
    <Dialog open={proof !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      {proof === null ? null : (
        <DialogContent className="flex max-h-[calc(100dvh-4rem)] w-180 flex-col">
          <DialogHeader
            icon={FileImage}
            title={t('deliveryProof.dialog.title', { number: proof.stopNumber })}
            description={proof.recipientName === null ? t('deliveryProof.noRecipient') : t('deliveryProof.recipient', { name: proof.recipientName })}
          />
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-7 py-5 sm:grid-cols-2">
            {proof.files.map((file, index) => (
              <ProofImage key={file.id} tripId={tripId} file={file} alt={altOf(file, index)} />
            ))}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{t('deliveryProof.dialog.close')}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )

  function altOf(file: ProofFile, index: number): string {
    const number = proof?.stopNumber ?? 0
    return file.kind === 'SIGNATURE' ? t('deliveryProof.dialog.signature', { number }) : t('deliveryProof.dialog.photo', { index: index + 1, number })
  }
}

function ProofImage({ tripId, file, alt }: { tripId: string; file: ProofFile; alt: string }) {
  const t = useT()
  const query = useProofImageQuery(tripId, file.id)
  return (
    <figure className={file.kind === 'SIGNATURE' ? 'm-0 flex flex-col gap-1.5 sm:col-span-2' : 'm-0 flex flex-col gap-1.5'}>
      <div className="grid min-h-40 place-items-center overflow-hidden rounded-lg border border-border bg-bg">
        {query.data ? (
          <img src={query.data} alt={alt} className={file.kind === 'SIGNATURE' ? 'max-h-48 w-full object-contain p-3' : 'max-h-120 w-full object-contain'} />
        ) : query.isError ? (
          <div className="flex flex-col items-center gap-2 p-4">
            <p role="alert" className="m-0 text-body text-danger">{t('deliveryProof.dialog.failed')}</p>
            <Button variant="secondary" size="sm" loading={query.isFetching} onClick={() => void query.refetch()}>{t('deliveryProof.retry')}</Button>
          </div>
        ) : (
          <div role="status" aria-label={t('deliveryProof.dialog.loading')}>
            <Spinner />
          </div>
        )}
      </div>
      <figcaption className="text-small text-ink-2">{alt}</figcaption>
    </figure>
  )
}
