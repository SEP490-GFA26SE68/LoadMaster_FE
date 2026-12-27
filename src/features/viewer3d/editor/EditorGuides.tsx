import { useMemo } from 'react'
import { readToken } from '@/lib/tokens'
import type { VehicleConfig } from '@/domain/models'
import { floorGridPoints } from './floor-grid'

/** Major grid every ten snap cells: a single draw, readable at container scale. */
export function EditorFloorGrid({ vehicle }: { vehicle: VehicleConfig }) {
  const points = useMemo(() => floorGridPoints(vehicle), [vehicle])
  return <lineSegments raycast={() => null}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry>
    <lineBasicMaterial color={readToken('--bg')} transparent opacity={0.22} depthWrite={false} />
  </lineSegments>
}
