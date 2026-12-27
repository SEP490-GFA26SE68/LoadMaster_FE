import type { Dictionary } from '../types'
import type {warehouseCustomers as source} from '../vi/warehouseCustomers'
export const warehouseCustomers = {
  title: 'Shipping customers',
  description: 'Track package receiving progress by delivery requirement.',
  requirementCount: '{count} delivery requirements',
  requirement: 'Delivery requirement #{id}',
  packageCount: '{received} / {expected} packages',
  receivedOf: '{received} / {expected} packages received',
  receivedCount: '{count} packages received',
  remaining: '{count} packages expected',
  complete: 'Expected package count reached',
  exceeded: '{count} packages above expected count',
  noExpected: 'No expected package count',
  unknownCustomer: 'Unnamed customer',
  loading: 'Loading customers...',
  loadError: 'Unable to load customer data',
  retry: 'Try again',
  empty: 'No customers with delivery requirements yet.',
} satisfies Dictionary<typeof source>