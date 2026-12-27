import { createElement, type ComponentProps } from 'react'
import { useChunk } from '@/lib/useChunk'
import { loadPlanViewerChunk } from './load-plan-viewer-chunk'
import { ViewerSkeleton } from './ViewerSkeleton'

type LoadPlanViewerProps = ComponentProps<typeof import('./LoadPlanViewer').LoadPlanViewer>

/** Khung 3D của Planner, gói tải lười (`useChunk`: gói vừa về là dựng khung ngay); gói chưa về thì là khung xương. */
export function PlannerViewer(props: LoadPlanViewerProps) {
  const LoadPlanViewer = useChunk(loadPlanViewerChunk)
  const { placements, stops } = props.state.sceneModel
  return LoadPlanViewer ? createElement(LoadPlanViewer, props) : <ViewerSkeleton packageCount={placements.length} stopCount={stops.length} />
}
