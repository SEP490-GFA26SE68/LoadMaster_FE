import { transfers } from './en/transfers'
import type { Dictionary } from './types'
import type { vi } from './vi'
import { language } from './en/language'
import { nav } from './en/nav'
import { roles } from './en/roles'
import { auth } from './en/auth'
import { notFound } from './en/notFound'
import { common } from './en/common'
import { status } from './en/status'
import { manager } from './en/manager'
import { deliveryProof } from './en/deliveryProof'
import { driver } from './en/driver'
import { fleet } from './en/fleet'
import { issues } from './en/issues'
import { optimization } from './en/optimization'
import { optimizationAssumptions } from './en/optimizationAssumptions'
import { trips } from './en/trips'
import { tripClaims } from './en/tripClaims'
import { assistantStats } from './en/assistantStats'
import { assistantLearning } from './en/assistantLearning'
import { warehouse } from './en/warehouse'
import { viewer } from './en/viewer'
import { plannerRecovery } from './en/plannerRecovery'
import { plannerPhysics } from './en/plannerPhysics'
import { plannerDrive } from './en/plannerDrive'
import { fields } from './en/fields'
import { admin } from './en/admin'
import { designSystem } from './en/designSystem'
import { apiErrors } from './en/apiErrors'
import { dataErrors } from './en/dataErrors'
import { audit } from './en/audit'
import { profile } from './en/profile'
import { notifications } from './en/notifications'
import { search } from './en/search'
import { titles } from './en/titles'
import { pageHero } from './en/pageHero'
import { qr } from './en/qr'
import { sourcing } from './en/sourcing'
import { requirements } from './en/requirements'
import { readiness } from './en/readiness'
import { stopOrder } from './en/stopOrder'
import { vehicleTypes } from './en/vehicleTypes'
import { tripReport } from './en/tripReport'
import { planMetrics } from './en/planMetrics'
import { runs } from './en/runs'
import { lookup } from './en/lookup'
import { map } from './en/map'
import { monitoring } from './en/monitoring'
import { platform } from './en/platform'
import { billing } from './en/billing'
import { payroll } from './en/payroll'
import { payment } from './en/payment'
import { companies } from './en/companies'
import { companyProfile } from './en/companyProfile'
import { support } from './en/support'
import { contacts } from './en/contacts'
import { landing } from './en/landing'
import { landingFaq } from './en/landingFaq'
import { landingFooter } from './en/landingFooter'
import { landingHow } from './en/landingHow'
import { landingJourney } from './en/landingJourney'
import { landingMotion } from './en/landingMotion'
import { landingRoles } from './en/landingRoles'
import { landingStage } from './en/landingStage'
import { landingStory } from './en/landingStory'
import { landingTry } from './en/landingTry'
import { samplePlan } from './en/samplePlan'
import { landingWhy } from './en/landingWhy'
import { pricing } from './en/pricing'
import { privacy } from './en/privacy'
import { terms } from './en/terms'
import { legal } from './en/legal'
import { seo } from './en/seo'
import { warehouseCustomers } from './en/warehouseCustomers'
import { backendTripRoute } from './en/backendTripRoute'
import { serverPlans } from './en/serverPlans'
import { serverRun } from './en/serverRun'
import { companyWarehouses } from './en/companyWarehouses'
import { tripWarehouse } from './en/tripWarehouse'
import { serverAudit } from './en/serverAudit'
import { serverWarehouse } from './en/serverWarehouse'
import { trialRegistration } from './en/trialRegistration'
import { guestRegistration } from './en/guestRegistration'
import { physicalData } from './en/physicalData'
import { packingSuggestion } from './en/packingSuggestion'
import { capacityCheck } from './en/capacityCheck'
import { vehicleSuggest } from './en/vehicleSuggest'
import { assistant } from './en/assistant'

/** Bản tiếng Anh: mỗi nhánh một file trong `en/`, kiểm thiếu/thừa key theo nhánh nguồn `vi/`. */
export const en = {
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
} satisfies Dictionary<typeof vi>
