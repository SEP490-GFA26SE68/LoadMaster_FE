import { PAYROLL_CAPABILITIES } from '@/features/payroll/payroll-api'
import { TRIAL_REQUESTS_SOURCE } from '@/features/platform/trial-requests-api'
import { usesBackend } from '@/lib/backend-config'

/** Dòng nào của "Công việc của bạn" có nguồn đọc: kho mẫu không có bảng lương, kho của công ty và đơn dùng thử nên các dòng đó không hiện. */
export const PROFILE_WORK_SOURCES = {
  payroll: PAYROLL_CAPABILITIES.server,
  companyWarehouses: usesBackend('companies'),
  trialRequests: TRIAL_REQUESTS_SOURCE.available,
  serverTrips: usesBackend('trips'),
  serverWarehouse: usesBackend('warehouse'),
} as const
