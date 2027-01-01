
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { CoordinatePicker, parseCoordinates, type CoordinateText } from '@/components/map'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import {
  previewWarehouseRegion,
  type CompanyWarehouse,
  type CompanyWarehouseInput,
} from './company-warehouses-api'

import {
  useCreateCompanyWarehouseMutation,
  useUpdateCompanyWarehouseMutation,
} from './useCompanyWarehousesQuery'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  warehouse?: CompanyWarehouse | null
}

export function CompanyWarehouseFormDialog(props: Props) {
  return props.open ? <WarehouseForm key={props.warehouse?.id ?? 'new'} {...props} /> : null
}

function useWarehouseLocation({ lat, lng }: CoordinateText) {
  const parsed = parseCoordinates(lat, lng)
  const latitude = parsed.kind === 'ok' ? parsed.lat : null
  const longitude = parsed.kind === 'ok' ? parsed.lng : null
  const [settled, setSettled] = useState<{ latitude: number; longitude: number } | null>(null)

  useEffect(() => {
    if (latitude === null || longitude === null) return
    const timer = setTimeout(() => setSettled({ latitude, longitude }), 450)
    return () => clearTimeout(timer)
  }, [latitude, longitude])

  // Hide the previous point immediately, including while the next one is still being typed.
  const point = settled?.latitude === latitude && settled.longitude === longitude ? settled : null
  const preview = useQuery({
    queryKey: ['warehouse-region', point],
    queryFn: () => previewWarehouseRegion(point!),
    enabled: point !== null,
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  })
  return {
    result: point && preview.isSuccess ? preview.data : null,
    loading: parsed.kind === 'ok' && (!point || preview.isFetching),
    failed: point && preview.isError && !preview.isFetching,
    retry: preview.refetch,
  }
}

function WarehouseForm({ open, onOpenChange, warehouse }: Props) {
  const t = useT()
  const format = useFormat()
  const [addressText, setAddressText] = useState(
    warehouse?.address ? { value: warehouse.address, manual: false } : null,
  )
  const create = useCreateCompanyWarehouseMutation()
  const update = useUpdateCompanyWarehouseMutation()

  const [name, setName] = useState(warehouse?.warehouseName ?? '')
  const [coordinates, setCoordinates] = useState({
    lat: warehouse?.latitude?.toString() ?? '',
    lng: warehouse?.longitude?.toString() ?? '',
  })

  const preview = useWarehouseLocation(coordinates)
  const address = addressText?.value ?? preview.result?.locality ?? ''
  const mismatch = Boolean(warehouse?.region && preview.result && warehouse.region !== preview.result.region)
  const pending = create.isPending || update.isPending
  const canSave = Boolean(preview.result && !mismatch && !preview.loading && name.trim() && address.trim())

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    const point = parseCoordinates(coordinates.lat, coordinates.lng)
    if (pending || !canSave || point.kind !== 'ok' || name.trim().length > 255 || address.trim().length > 500) {
      toast.error(t('companyWarehouses.invalidInput'))
      return
    }

    const input: CompanyWarehouseInput = {
      warehouseName: name.trim(),
      address: address.trim(),
      latitude: point.lat,
      longitude: point.lng,
    }

    try {
      if (warehouse) {
        await update.mutateAsync({
          warehouseId: warehouse.id,
          input,
        })
      } else {
        await create.mutateAsync(input)
      }

      toast.success(
        warehouse
          ? t('companyWarehouses.updated')
          : t('companyWarehouses.created'),
      )

      onOpenChange(false)
    } catch (error) {
      toast.error(dataErrorMessage(error, t))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-24px)] max-w-4xl flex-col overflow-hidden p-0">
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <DialogHeader
            title={t(
              warehouse
                ? 'companyWarehouses.edit'
                : 'companyWarehouses.add',
            )}
            description={t('companyWarehouses.formDescription')}
          />

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('companyWarehouses.name')}
                value={name}
                maxLength={255}
                required
                onChange={event => setName(event.target.value)}
              />
              <Input
                label={t('companyWarehouses.address')}
                placeholder={t('companyWarehouses.addressPlaceholder')}
                value={address}
                maxLength={500}
                required
                onChange={event => setAddressText({ value: event.target.value, manual: true })}
              />
            </div>

            <div aria-live="polite" className="text-small text-text-2">
              {preview.loading ? (
                <p role="status">{t('companyWarehouses.locating')}</p>
              ) : preview.failed ? (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-danger">
                  {t('apiErrors.APIBOX_LOOKUP_FAILED')}
                  <Button type="button" size="sm" variant="secondary" onClick={() => void preview.retry()}>
                    {t('companyWarehouses.retry')}
                  </Button>
                </div>
              ) : preview.result ? (
                <div className="space-y-1 rounded-lg bg-primary/10 px-3 py-2">
                  <p className="font-medium text-primary">
                    {t('companyWarehouses.wagePreview', {
                      region: preview.result.region, amount: format.currency(preview.result.monthly),
                    })}
                  </p>
                  {preview.result.locality && <p>{preview.result.locality}</p>}
                  {mismatch && <p role="alert" className="text-danger">{t('companyWarehouses.regionMismatch')}</p>}
                </div>
              ) : (
                <p>{warehouse?.region
                  ? t('companyWarehouses.regionLocked', { region: warehouse.region })
                  : t('companyWarehouses.areaHint')}</p>
              )}
            </div>

            <CoordinatePicker
              label={t('companyWarehouses.coordinates')}
              value={coordinates}
              onChange={next => {
                setCoordinates(next)
                setAddressText(current => current?.manual ? current : null)
              }}
              onPlacePicked={place => setAddressText({ value: place.address, manual: false })}
              hint={t('companyWarehouses.coordinatesHint')}
            />
          </div>

          <DialogFooter className="shrink-0 border-t border-border px-5 py-4">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              {t('companyWarehouses.cancel')}
            </Button>

            <Button type="submit" loading={pending} disabled={!canSave}>
              {t('companyWarehouses.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
