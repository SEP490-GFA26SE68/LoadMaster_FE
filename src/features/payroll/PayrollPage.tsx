import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useT } from '@/lib/i18n'

import { DispatcherPayrollPanel } from './DispatcherPayrollPanel'
import { DriverPayrollPanel } from './DriverPayrollPanel'
import { PAYROLL_CAPABILITIES } from './payroll-api'
import { RegionalPayrollPanel } from './RegionalPayrollPanel'
import { WarehousePayrollPanel } from './WarehousePayrollPanel'

/** Bảng lương `/bang-luong` của quản lý công ty: bốn tab trên dải trời — Tài xế, Điều phối, Kho, Lương vùng. */
export function PayrollPage() {
  const t = useT()
  if (!PAYROLL_CAPABILITIES.server) {
    return (
      <div className="flex min-w-0 flex-1 flex-col">
        <PageHero title={t('payroll.title')} description={t('pageHero.payroll')} />
        <main className="flex min-h-0 flex-1 items-center justify-center overflow-auto px-shell py-6">
          <EmptyState mascot="empty" title={t('payroll.unavailableTitle')} description={t('payroll.unavailableDescription')} />
        </main>
      </div>
    )
  }
  return (
    <Tabs defaultValue="drivers" className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('payroll.title')} description={t('pageHero.payroll')}>
        <TabsList tone="sky" aria-label={t('payroll.title')}>
          <TabsTrigger value="drivers">{t('payroll.tabs.drivers')}</TabsTrigger>
          <TabsTrigger value="dispatchers">{t('payroll.tabs.dispatchers')}</TabsTrigger>
          <TabsTrigger value="warehouse">{t('payroll.tabs.warehouse')}</TabsTrigger>
          <TabsTrigger value="regions">{t('payroll.tabs.regions')}</TabsTrigger>
        </TabsList>
      </PageHero>
      <main className="min-h-0 flex-1 overflow-auto px-shell py-6 max-sm:px-4">
        <TabsContent value="drivers"><DriverPayrollPanel /></TabsContent>
        <TabsContent value="dispatchers"><DispatcherPayrollPanel /></TabsContent>
        <TabsContent value="warehouse"><WarehousePayrollPanel /></TabsContent>
        <TabsContent value="regions"><RegionalPayrollPanel /></TabsContent>
      </main>
    </Tabs>
  )
}
