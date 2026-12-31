import { transfers } from './vi/transfers'
import { language } from './vi/language'
import { nav } from './vi/nav'
import { roles } from './vi/roles'
import { auth } from './vi/auth'
import { notFound } from './vi/notFound'
import { common } from './vi/common'
import { status } from './vi/status'
import { manager } from './vi/manager'
import { deliveryProof } from './vi/deliveryProof'
import { driver } from './vi/driver'
import { fleet } from './vi/fleet'
import { issues } from './vi/issues'
import { optimization } from './vi/optimization'
import { optimizationAssumptions } from './vi/optimizationAssumptions'
import { trips } from './vi/trips'
import { tripClaims } from './vi/tripClaims'
import { assistantStats } from './vi/assistantStats'
import { assistantLearning } from './vi/assistantLearning'
import { warehouse } from './vi/warehouse'
import { viewer } from './vi/viewer'
import { plannerRecovery } from './vi/plannerRecovery'
import { plannerPhysics } from './vi/plannerPhysics'
import { plannerDrive } from './vi/plannerDrive'
import { fields } from './vi/fields'
import { admin } from './vi/admin'
import { designSystem } from './vi/designSystem'
import { apiErrors } from './vi/apiErrors'
import { dataErrors } from './vi/dataErrors'
import { audit } from './vi/audit'
import { profile } from './vi/profile'
import { notifications } from './vi/notifications'
import { search } from './vi/search'
import { titles } from './vi/titles'
import { pageHero } from './vi/pageHero'
import { qr } from './vi/qr'
import { sourcing } from './vi/sourcing'
import { requirements } from './vi/requirements'
import { readiness } from './vi/readiness'
import { stopOrder } from './vi/stopOrder'
import { vehicleTypes } from './vi/vehicleTypes'
import { tripReport } from './vi/tripReport'
import { planMetrics } from './vi/planMetrics'
import { runs } from './vi/runs'
import { lookup } from './vi/lookup'
import { map } from './vi/map'
import { monitoring } from './vi/monitoring'
import { platform } from './vi/platform'
import { billing } from './vi/billing'
import { payroll } from './vi/payroll'
import { payment } from './vi/payment'
import { companies } from './vi/companies'
import { companyProfile } from './vi/companyProfile'
import { support } from './vi/support'
import { contacts } from './vi/contacts'
import { landing } from './vi/landing'
import { landingFaq } from './vi/landingFaq'
import { landingFooter } from './vi/landingFooter'
import { landingHow } from './vi/landingHow'
import { landingJourney } from './vi/landingJourney'
import { landingMotion } from './vi/landingMotion'
import { landingRoles } from './vi/landingRoles'
import { landingStage } from './vi/landingStage'
import { landingStory } from './vi/landingStory'
import { landingTry } from './vi/landingTry'
import { samplePlan } from './vi/samplePlan'
import { landingWhy } from './vi/landingWhy'
import { pricing } from './vi/pricing'
import { privacy } from './vi/privacy'
import { terms } from './vi/terms'
import { legal } from './vi/legal'
import { seo } from './vi/seo'
import { warehouseCustomers } from './vi/warehouseCustomers'
import { backendTripRoute } from './vi/backendTripRoute'
import { serverPlans } from './vi/serverPlans'
import { serverRun } from './vi/serverRun'
import { companyWarehouses } from './vi/companyWarehouses'
import { tripWarehouse } from './vi/tripWarehouse'
import { serverAudit } from './vi/serverAudit'
import { serverWarehouse } from './vi/serverWarehouse'
import { trialRegistration } from './vi/trialRegistration'
import { guestRegistration } from './vi/guestRegistration'
import { physicalData } from './vi/physicalData'
import { packingSuggestion } from './vi/packingSuggestion'
import { capacityCheck } from './vi/capacityCheck'
import { vehicleSuggest } from './vi/vehicleSuggest'
import { assistant } from './vi/assistant'

/**
 * Từ điển nguồn. Mọi ngôn ngữ khác khai báo `satisfies Dictionary<typeof vi>`,
 * nên thêm key ở đây mà quên dịch là `tsc -b` báo lỗi.
 *
 * - Tham số viết `{ten}` và phải xuất hiện đủ trong mọi bản dịch.
 * - Câu đổi theo số lượng là object đúng hai key `one` / `other`, tham số `{count}`.
 * - Mỗi nhánh cấp 1 là một file trong `vi/` (LM-080): thêm nhánh = thêm file + một dòng ghép ở đây và ở `en.ts`.
 * - Tên riêng không dịch (LoadMaster, MOCK RESULT) thì để thẳng trong JSX, không đưa vào đây.
 */
export const vi = {
  language,
  nav,
  roles,
  auth,
  notFound,
  common,
  status,
  manager,
  deliveryProof,
  driver,
  fleet,
  issues,
  optimization,
  optimizationAssumptions,
  trips,
  tripClaims,
  assistantStats,
  assistantLearning,
  warehouse,
  viewer,
  plannerRecovery,
  plannerPhysics,
  plannerDrive,
  fields,
  admin,
  designSystem,
  dataErrors,
  apiErrors,
  audit,
  profile,
  notifications,
  search,
  titles,
  pageHero,
  qr,
  sourcing,
  requirements,
  readiness,
  stopOrder,
  vehicleTypes,
  tripReport,
  planMetrics,
  runs,
  lookup,
  map,
  monitoring,
  platform,
  billing,
  payroll,
  payment,
  companies,
  companyProfile,
  support,
  contacts,
  landing,
  landingFaq,
  landingFooter,
  landingHow,
  landingJourney,
  landingMotion,
  landingRoles,
  landingStage,
  landingStory,
  landingTry,
  samplePlan,
  landingWhy,
  pricing,
  privacy,
  terms,
  legal,
  seo,
  warehouseCustomers,
  backendTripRoute,
  serverPlans,
  serverRun,
  companyWarehouses,
  tripWarehouse,
  serverAudit,
  serverWarehouse,
  trialRegistration,
  guestRegistration,
  transfers,
  physicalData,
  packingSuggestion,
  capacityCheck,
  vehicleSuggest,

  assistant,
} as const
