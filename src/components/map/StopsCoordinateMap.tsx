import { Maximize2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { useLocale, useT } from '@/lib/i18n'
import { parseCoordinates, formatCoordinate, type CoordinateText, type Coordinates } from './coordinates'
import { goongMapTilesKey } from './map-style'
import type { CoordinateMapPoint } from './CoordinatePickerMap'

const CoordinatePickerMap = lazy(() => import('./CoordinatePickerMap'))

const HAS_WEBGL = typeof WebGLRenderingContext !== 'undefined'

/**
 * Một bản đồ cho nhiều điểm giao Excel: mốc đánh số, bấm bản đồ ghim điểm đang chọn.
 */
export function StopsCoordinateMap({
  stops,
  selectedIndex,
  onPick,
  onSelect,
}: {
  stops: readonly { name: string; coordinates: CoordinateText }[]
  selectedIndex: number
  onPick: (point: { lat: string; lng: string }) => void
  onSelect: (index: number) => void
}) {
  const t = useT()
  const { locale } = useLocale()
  const [mapUnavailable, setMapUnavailable] = useState(false)
  const [mapExpanded, setMapExpanded] = useState(false)
  const apiKey = goongMapTilesKey()
  const withMap = HAS_WEBGL && !mapUnavailable && apiKey !== undefined
  const points: CoordinateMapPoint[] = stops.flatMap((stop, index) => {
    const parsed = parseCoordinates(stop.coordinates.lat, stop.coordinates.lng)
    if (parsed.kind !== 'ok') return []
    return [{ lat: parsed.lat, lng: parsed.lng, number: index + 1, index, selected: index === selectedIndex, label: stop.name }]
  })

  function handlePick(point: Coordinates) {
    onPick({ lat: formatCoordinate(point.lat), lng: formatCoordinate(point.lng) })
  }

  if (!withMap) return null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-small font-semibold">{t('map.picker.stopsTitle')}</h4>
          <p className="text-caption text-ink-2">{t('map.picker.stopsHint')}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => setMapExpanded(true)}>
          <Maximize2 className="size-4" />
          {t('map.picker.expand')}
        </Button>
      </div>
      <Suspense fallback={null}>
        <CoordinatePickerMap
          key={locale}
          apiKey={apiKey}
          points={points}
          heightClassName="h-64 sm:h-72"
          onPick={handlePick}
          onSelectPoint={onSelect}
          onUnavailable={() => setMapUnavailable(true)}
        />
      </Suspense>
      <Dialog open={mapExpanded} onOpenChange={setMapExpanded}>
        <DialogContent className="flex h-[85dvh] w-[95vw] max-w-6xl flex-col overflow-hidden p-4">
          <div className="shrink-0">
            <h2 className="font-display text-h2 font-[650]">{t('map.picker.stopsTitle')}</h2>
            <p className="text-body text-ink-3">{t('map.picker.stopsHint')}</p>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg">
            <Suspense fallback={null}>
              <CoordinatePickerMap
                key={`expanded-${locale}`}
                apiKey={apiKey}
                points={points}
                heightClassName="h-full min-h-0 flex-1"
                onPick={(point) => {
                  handlePick(point)
                  setMapExpanded(false)
                }}
                onSelectPoint={onSelect}
                onUnavailable={() => {
                  setMapUnavailable(true)
                  setMapExpanded(false)
                }}
              />
            </Suspense>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
