import type { Dictionary } from '../types'
import type { subscriptionHistory as source } from '../vi/platform-subscription-history'

/** Plan history `/nen-tang/lich-su-goi` (`platform/SubscriptionHistoryPage`): plan contracts of every company and the contract details. */
export const subscriptionHistory = {
  title: 'Plan history',
  count: { one: '{count} contract', other: '{count} contracts' },
  description: 'Look up the plans activated for each company on the platform.',
  loading: 'Loading plan history',
  retry: 'Try again',
  empty: 'No plan contracts yet',
  emptyDescription: 'Plans activated for companies will appear here.',
  noMatch: 'No contracts match the filters.',

  search: 'Search by company, company code, plan',
  filters: { status: 'Status', allStatuses: 'All statuses' },
  status: { ACTIVE: 'In effect', TRIAL: 'Trial', EXPIRED: 'Expired', CANCELLED: 'Cancelled', unknown: 'Unknown' },
  columns: { company: 'Company', plan: 'Plan', price: 'Price', period: 'Valid', status: 'Status' },
  cycle: { MONTHLY: '/ month', YEARLY: '/ year' },
  open: 'View the plan contract of {name}',
  detail: {
    description: 'Plan contract of the company',
    plan: 'Plan',
    planName: 'Plan name',
    price: 'Price',
    cycle: 'Billing cycle',
    cycles: { MONTHLY: 'Monthly', YEARLY: 'Yearly' },
    credits: 'Credits granted',
    unlimited: 'Unlimited',
    autoRenew: 'Auto-renew',
    autoRenewOn: 'Yes',
    autoRenewOff: 'No',
    company: 'Company',
    companyCode: 'Company code',
    admin: 'Company administrator',
    email: 'Email',
    phone: 'Phone number',
    period: 'Validity',
    start: 'Starts',
    end: 'Expires',
    status: 'Status',
    close: 'Close',
  },
} satisfies Dictionary<typeof source>
