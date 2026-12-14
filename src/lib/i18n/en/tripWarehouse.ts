import type { Dictionary } from '../types'
import type { tripWarehouse as source } from '../vi/tripWarehouse'

export const tripWarehouse = {
  endpoints: 'Departure and destination warehouses',
  originHint: 'Choose a departure warehouse in your region to see vehicles checked in there.',
  destination: 'Select destination warehouse',
  destinationPlaceholder: 'Choose the final warehouse',
  destinationOption: '{name} — Region {region}',
  destinationHint: 'After completing this trip, the driver can request open trips in the destination warehouse’s region.',
  destinationRetry: 'Could not load destinations. Retry',
  noDestination: 'No active destination has both coordinates and a region.',
  select: 'Select departure warehouse',
  placeholder: 'Select a company warehouse',
  default: 'Default',
} satisfies Dictionary<typeof source>
