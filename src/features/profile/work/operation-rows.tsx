import { PackageCheck, Route, Truck, Warehouse } from 'lucide-react'
import { useMyTripsQuery } from '@/features/driver/useDriverQueries'
import { useTripsPageQuery, useTripsQuery } from '@/features/trips/useTripsQuery'
import { useServerWarehouseTripsQuery } from '@/features/warehouse/useServerWarehouseQuery'
import { useWarehouseTripsQuery } from '@/features/warehouse/useWarehouseQueries'
import { useT } from '@/lib/i18n'
import { countWhere } from '../profile-work'
import { PROFILE_WORK_SOURCES } from '../profile-work-sources'
import { useCountText } from './useCountText'
import { allOf, type WorkQuery } from './work-query'
import { WorkRow } from './WorkRow'

/** Đọc một trang một dòng: chỉ cần tổng số chuyến của trạng thái, không tải cả danh sách. */
function useTripTotal(status: 'DRAFT' | 'PLANNED' | 'IN_TRANSIT') {
  return useTripsPageQuery({ page: 0, size: 1, status })
}

export function PlanningTripsRow() {
  return PROFILE_WORK_SOURCES.serverTrips ? <ServerPlanningTripsRow /> : <MockPlanningTripsRow />
}

function ServerPlanningTripsRow() {
  const t = useT()
  const text = useCountText()
  const draft = useTripTotal('DRAFT')
  const planned = useTripTotal('PLANNED')
  const total = draft.data && planned.data ? draft.data.totalElements + planned.data.totalElements : undefined
  return (
    <WorkRow
      icon={Route}
      label={t('profile.work.planningTrips')}
      query={allOf(draft, planned)}
      value={text(total)}
      todo={total}
      note={t('profile.work.planningTripsNote')}
      to="/chuyen"
    />
  )
}

function MockPlanningTripsRow() {
  const t = useT()
  const text = useCountText()
  const query = useTripsQuery()
  const waiting = countWhere(query.data, ({ sub }) => sub?.kind === 'awaitingApproval' || sub?.kind === 'stale')
  return (
    <WorkRow
      icon={Route}
      label={t('profile.work.tripsToHandle')}
      query={query}
      value={text(waiting)}
      todo={waiting}
      note={t('profile.work.tripsToHandleNote')}
      to="/chuyen"
    />
  )
}

export function RunningTripsRow() {
  return PROFILE_WORK_SOURCES.serverTrips ? <ServerRunningTripsRow /> : <MockRunningTripsRow />
}

function ServerRunningTripsRow() {
  const query = useTripTotal('IN_TRANSIT')
  return <RunningTrips query={query} count={query.data?.totalElements} />
}

function MockRunningTripsRow() {
  const query = useTripsQuery()
  return <RunningTrips query={query} count={countWhere(query.data, ({ status }) => status === 'IN_TRANSIT')} />
}

function RunningTrips({ query, count }: { query: WorkQuery; count: number | undefined }) {
  const t = useT()
  const text = useCountText()
  return <WorkRow icon={Truck} label={t('profile.work.runningTrips')} query={query} value={text(count)} to="/giam-sat" />
}

export function WarehouseTripsRow() {
  return PROFILE_WORK_SOURCES.serverWarehouse ? <ServerWarehouseTripsRow /> : <MockWarehouseTripsRow />
}

function ServerWarehouseTripsRow() {
  const query = useServerWarehouseTripsQuery()
  return <WarehouseTrips query={query} trips={query.data} />
}

function MockWarehouseTripsRow() {
  const query = useWarehouseTripsQuery()
  return <WarehouseTrips query={query} trips={query.data} />
}

type StagedTrip = { readonly stage: string }

function WarehouseTrips({ query, trips }: { query: WorkQuery; trips: readonly StagedTrip[] | undefined }) {
  const t = useT()
  const text = useCountText()
  const waiting = countWhere(trips, ({ stage }) => stage === 'waiting' || stage === 'loading')
  return (
    <WorkRow
      icon={Warehouse}
      label={t('profile.work.warehouseTrips')}
      query={query}
      value={text(waiting)}
      todo={waiting}
      note={t('profile.work.warehouseTripsNote')}
      to="/kho"
    />
  )
}

export function DriverTripsRows() {
  const t = useT()
  const text = useCountText()
  const query = useMyTripsQuery()
  const driving = query.data?.inTransit.length
  return (
    <>
      <WorkRow icon={Truck} label={t('profile.work.drivingTrips')} query={query} value={text(driving)} todo={driving} to="/tai-xe" />
      <WorkRow
        icon={PackageCheck}
        label={t('profile.work.deliveredTrips')}
        query={query}
        value={text(query.data?.recent.length)}
        note={t('profile.work.deliveredTripsNote')}
        to="/tai-xe"
      />
    </>
  )
}
