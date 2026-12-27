import { createColumnHelper } from '@tanstack/react-table'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DataTable, type BaseTableFeatures } from '@/components/DataTable'
import { EmptyState } from '@/components/EmptyState'
import { FilterBar } from '@/components/FilterBar'
import { PageHero } from '@/components/PageHero'
import { useListUrlState } from '@/components/useListUrlState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { NewCustomerFields } from '@/features/requirements/backend/NewCustomerFields'
import type { Customer, CreateCustomerInput } from '@/features/requirements/backend/customers-api'
import { ServerOnly } from '@/app/ServerOnly'
import { usesBackend } from '@/lib/backend-config'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { useCustomerPage, useSaveCustomer } from './useCustomerManagement'

const helper = createColumnHelper<BaseTableFeatures, Customer>()
const EMPTY: CreateCustomerInput = { name: '', contactPhone: '', address: '' }

/** Danh bạ khách hàng của công ty: chỉ máy chủ có, kho mẫu về màn chính. */
export function CustomersPage() {
  return usesBackend('trips') ? <CustomerManagement /> : <ServerOnly feature="trips">{null}</ServerOnly>
}

function CustomerManagement() {
  const t = useT()
  const list = useListUrlState()
  const query = useCustomerPage(list.query, list.pageIndex, list.pageSize)
  const save = useSaveCustomer()
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined)
  const [value, setValue] = useState<CreateCustomerInput>(EMPTY)
  function open(customer: Customer | null) {
    save.reset()
    setValue(customer ? { name: customer.name, contactPhone: customer.contactPhone, address: customer.address } : EMPTY)
    setEditing(customer)
  }
  function close() { if (!save.isPending) setEditing(undefined) }
  function submit() {
    if (save.isPending) return
    const input = { name: value.name.trim(), contactPhone: value.contactPhone.trim(), address: value.address.trim() }
    if (!input.name || !input.contactPhone || !input.address || input.name.length > 150 || input.contactPhone.length > 20 || input.address.length > 255) {
      toast.error(t('requirements.customer.invalid'))
      return
    }
    save.mutate({ id: editing?.id, input }, { onSuccess: () => {
      setEditing(undefined)
      toast.success(t('requirements.customerManagement.saved'))
    } })
  }
  const columns = helper.columns([
    helper.accessor('name', { header: t('requirements.customer.name'), meta: { width: '32%' }, cell: ({ getValue }) =>
      <span className="line-clamp-2 font-medium text-ink-strong">{getValue()}</span> }),
    helper.accessor('contactPhone', { header: t('requirements.customer.phone'), meta: { width: '190px' }, cell: ({ getValue }) =>
      <span className="font-mono text-ink-2 tabular-nums">{getValue()}</span> }),
    helper.accessor('address', { header: t('requirements.customer.address'), cell: ({ getValue }) =>
      <span className="line-clamp-2 text-ink-2">{getValue()}</span> }),
    helper.display({ id: 'actions', header: t('requirements.columns.actions'), meta: { width: '100px', align: 'right' }, cell: ({ row }) =>
      <Button variant="ghost" size="icon" onClick={() => open(row.original)} aria-label={`${t('requirements.customerManagement.edit')}: ${row.original.name}`}><Pencil className="size-4" strokeWidth={1.5} /></Button> }),
  ])
  return <div className="flex min-w-0 flex-1 flex-col">
    <PageHero title={t('requirements.customerManagement.title')} description={t('requirements.customerManagement.description')}
      actions={<Button onClick={() => open(null)}><Plus className="size-4" />{t('requirements.customerManagement.add')}</Button>} />
    <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
      <Card className="relative flex-none overflow-hidden">
        <FilterBar className="min-h-14 border-b border-border px-4 py-2" query={list.query} onQueryChange={list.setQuery} searchLabel={t('requirements.customerManagement.search')} onClear={list.clearAll} layout="toolbar" />
        {query.isPending ? <div role="status" className="grid place-items-center py-12"><Spinner /></div> : query.isError ?
          <EmptyState mascot="error" title={dataErrorMessage(query.error, t)} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('requirements.customerManagement.retry')}</Button>} /> :
          query.data.totalElements === 0 && !list.isFiltering ? <EmptyState mascot="empty" title={t('requirements.customerManagement.empty')} /> :
          <DataTable appearance="paper" density="roomy" data={query.data.data} columns={columns} getRowId={(row) => String(row.id)} serverPagination totalRows={query.data.totalElements}
            pagination={{ pageIndex: list.pageIndex, pageSize: list.pageSize, onPageChange: list.setPage, onPageSizeChange: list.setPageSize }}
            emptyMessage={t('requirements.customerManagement.empty')} isFiltering={list.isFiltering} onClearFilters={list.clearAll} />}
      </Card>
    </div>
    <Dialog open={editing !== undefined} onOpenChange={(next) => { if (!next) close() }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader title={t(editing ? 'requirements.customerManagement.edit' : 'requirements.customerManagement.add')} />
        <div className="p-6"><NewCustomerFields value={value} onChange={setValue} pending={save.isPending} error={save.error} onSave={submit} onCancel={close} /></div>
      </DialogContent>
    </Dialog>
  </div>
}
