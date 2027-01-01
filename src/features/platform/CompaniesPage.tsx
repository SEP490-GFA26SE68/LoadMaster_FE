import { Plus, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { DataTable } from '@/components/DataTable'
import { TableScroll } from '@/components/TableScroll'
import { EmptyState } from '@/components/EmptyState'
import { FilterBar } from '@/components/FilterBar'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useListUrlState } from '@/components/useListUrlState'
import { TemporaryPasswordDialog } from '@/features/admin/TemporaryPasswordDialog'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { Company, CompanyOverview, TemporaryPassword } from '@/lib/mock-db'
import { COMPANY_FILTERS, filterCompanies, planStatusField, type CompanyFilter } from './company-list'
import { toCompanyInfo, toNewCompany } from './company-form'
import { CompanyFormDialog } from './CompanyFormDialog'
import { CompaniesTableContext, createCompanyColumns, type CompaniesTableValue } from './companies-table'
import { ServerCompaniesPage } from './ServerCompaniesPage'
import { companiesOnServer, useCompaniesQuery, useCreateCompanyMutation, useUpdateCompanyMutation } from './useCompaniesQuery'
import { useCompanyWriter } from './useCompanyWriter'

type Dialog = { kind: 'create' } | { kind: 'edit'; company: Company } | { kind: 'password'; result: TemporaryPassword }

/** Bản nối backend có cột khác (mã số thuế, email thanh toán, trạng thái công ty; không có kho xuất phát) nên là màn riêng. */
export function CompaniesPage() {
  return companiesOnServer ? <ServerCompaniesPage /> : <MockCompaniesPage />
}

/**
 * Công ty `/nen-tang/cong-ty` (FE-8-06, D-65) — màn chính của quản trị hệ thống (`companies.manage`). Bảng công ty: tên, gói, trạng thái
 * gói, số người dùng; sửa thông tin và kho xuất phát ở `CompanyFormDialog`. Một nút chính: "Tạo công ty" — tạo công ty chưa có gói cùng
 * Quản trị công ty đầu tiên, rồi hiện mật khẩu tạm của tài khoản đó đúng một lần (`TemporaryPasswordDialog`, như màn Người dùng).
 * Quản lý nền tảng chỉ xem: không có nút tạo, sửa (`useCompanyWriter`).
 */
function MockCompaniesPage() {
  const t = useT()
  const query = useCompaniesQuery()
  const create = useCreateCompanyMutation()
  const update = useUpdateCompanyMutation()
  const canWrite = useCompanyWriter()
  const [dialog, setDialog] = useState<Dialog | null>(null)

  const rows = useMemo(() => query.data ?? [], [query.data])
  const listState = useListUrlState<CompanyFilter>({ filters: COMPANY_FILTERS })
  const { query: search, filters } = listState
  const shown = useMemo(() => filterCompanies(rows, { query: search, filters }), [rows, search, filters])
  const fields = useMemo(() => [planStatusField(t, 'mock')], [t])
  const columns = useMemo(() => createCompanyColumns(t, canWrite), [t, canWrite])
  const context: CompaniesTableValue = { canWrite, onEdit: (row: CompanyOverview) => setDialog({ kind: 'edit', company: row.company }) }

  const addButton = (
    <Button variant="primary" onClick={() => setDialog({ kind: 'create' })}>
      <Plus strokeWidth={1.5} aria-hidden />
      {t('companies.add')}
    </Button>
  )

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('companies.title')}
        meta={query.isSuccess ? t('companies.count', { count: rows.length }) : undefined}
        description={t(canWrite ? 'pageHero.companies' : 'pageHero.companiesView')}
        actions={canWrite ? addButton : undefined}
      />
      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {query.isPending ? (
          <div role="status" aria-label={t('companies.loading')} className="flex justify-center py-16"><Spinner /></div>
        ) : query.isError ? (
          <EmptyState
            mascot="error"
            title={dataErrorMessage(query.error, t)}
            action={<Button variant="secondary" onClick={() => void query.refetch()}><RotateCcw strokeWidth={1.5} />{t('companies.retry')}</Button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState mascot="empty" title={t('companies.empty')} description={canWrite ? t('companies.emptyDescription') : undefined} />
        ) : (
          <CompaniesTableContext value={context}>
            <Card className="relative flex-none overflow-hidden">
              <FilterBar
                layout="toolbar"
                className="min-h-14 border-b border-border px-4 py-2"
                query={listState.query}
                onQueryChange={listState.setQuery}
                searchLabel={t('companies.search')}
                fields={fields}
                values={listState.filters}
                onValueChange={listState.setFilter}
                onClear={listState.clearAll}
              />
              <TableScroll className="[&>table]:min-w-200">
                <DataTable
                  data={shown}
                  columns={columns}
                  getRowId={(row) => row.company.id}
                  density="spacious"
                  appearance="paper"
                  isFiltering={listState.isFiltering}
                  onClearFilters={listState.clearAll}
                  noMatchMessage={t('companies.noMatch')}
                />
              </TableScroll>
            </Card>
          </CompaniesTableContext>
        )}
      </div>

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <CompanyFormDialog
          key={dialog.kind === 'edit' ? dialog.company.id : 'new'}
          company={dialog.kind === 'edit' ? dialog.company : undefined}
          onClose={() => setDialog(null)}
          onSubmit={async (values) => {
            if (dialog.kind === 'edit') {
              const company = await update.mutateAsync({ id: dialog.company.id, input: toCompanyInfo(values) })
              toast.success(t('companies.saved', { name: company.name }))
              setDialog(null)
              return
            }
            const { company, ...result } = await create.mutateAsync(toNewCompany(values))
            toast.success(t('companies.created', { name: company.name }))
            setDialog({ kind: 'password', result })
          }}
        />
      ) : null}
      <TemporaryPasswordDialog
        result={dialog?.kind === 'password' ? dialog.result : undefined}
        reason="created"
        onClose={() => setDialog(null)}
      />
    </div>
  )
}
