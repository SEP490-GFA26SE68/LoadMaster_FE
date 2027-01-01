import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DataTable } from '@/components/DataTable'
import { EmptyState } from '@/components/EmptyState'
import { FilterBar } from '@/components/FilterBar'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useListUrlState } from '@/components/useListUrlState'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { serverSort } from './package-list-query'
import { PackageTypeActionsContext, packageTypeColumns, type PackageTypeRow } from './package-type-columns'
import { PackageTypeFormDialog } from './PackageTypeFormDialog'
import { useDeletePackageTypeMutation, usePackageTypesQuery, useSavePackageTypeMutation } from './usePackagePoolQuery'
import type { PackageTypeInput } from './package-types-api'

type Editing = { kind: 'create' } | { kind: 'edit'; row: PackageTypeRow } | null

/**
 * Danh mục loại kiện `/loai-kien` của máy chủ (mở từ màn Kho kiện): kích thước, khối lượng, dễ vỡ, hướng đặt, xếp chồng; thêm / sửa trong
 * hộp thoại, xoá qua hộp thoại xác nhận. Máy chủ không trả số kiện đang dùng loại nên nút xoá không mờ trước được: loại còn kiện dùng thì
 * máy chủ từ chối `PACKAGE_TYPE_IN_USE` và câu lỗi hiện ngay trong hộp xác nhận.
 */
export function PackageTypesPage() {
  const t = useT()
  const canEdit = useCan()('packages.manage')
  const save = useSavePackageTypeMutation()
  const remove = useDeletePackageTypeMutation()
  const list = useListUrlState({
    defaultSort: {
      id: 'name',
      desc: false,
    },
  })

  const typesQuery = usePackageTypesQuery(
    list.pageIndex,
    list.pageSize,
    { search: list.query, ...serverSort(list.sorting, 'types') },
  )
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<PackageTypeRow | null>(null)
  const rows = useMemo(() => typesQuery.data?.data ?? [], [typesQuery.data])
  const columns = useMemo(() => packageTypeColumns(t, canEdit), [t, canEdit])
  const actions = useMemo(() => ({ onEdit: (row: PackageTypeRow) => setEditing({ kind: 'edit', row }), onDelete: setDeleting }), [])

  const totalElements = typesQuery.data?.totalElements ?? 0
  const listEmpty = typesQuery.isSuccess && !typesQuery.isPlaceholderData && totalElements === 0 && !list.isFiltering

  async function handleSubmit(input: PackageTypeInput) {
    const id = editing?.kind === 'edit' ? editing.row.id : undefined
    const saved = await save.mutateAsync({ input, id })
    toast.success(t(id ? 'sourcing.packageTypes.saved' : 'sourcing.packageTypes.created', { name: saved.name }))
    setEditing(null)
  }

  function handleDelete() {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(t('sourcing.packageTypes.deleted', { name: deleting.name }))
        setDeleting(null)
      },
    })
  }

  const addButton = canEdit ? (
    <Button variant="primary" onClick={() => setEditing({ kind: 'create' })}>
      <Plus strokeWidth={1.5} />
      {t('sourcing.packageTypes.add')}
    </Button>
  ) : null

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('sourcing.packageTypes.title')}
        meta={
          typesQuery.isSuccess
            ? t('sourcing.packageTypes.count', { count: totalElements })
            : undefined
        }
        description={t('pageHero.packageTypes')}
        back={{ to: '/kien-hang', label: t('sourcing.labels.back') }}
        actions={addButton}
      />
      <main className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {listEmpty ? (
          <EmptyState mascot="empty" title={t('sourcing.packageTypes.empty')} description={t('sourcing.packageTypes.emptyDescription')} action={addButton ?? undefined} />
        ) : (
          <div className="flex flex-col gap-3">
            <section className="relative flex-none overflow-hidden rounded-lg border border-border bg-bg shadow-card">
              <FilterBar
                layout="toolbar"
                className="min-h-14 border-b border-border px-4 py-2"
                query={list.query}
                onQueryChange={list.setQuery}
                searchLabel={t('sourcing.packageTypes.search')}
                onClear={list.clearAll}
              />
              <div className="relative overflow-x-auto">
                <div className="min-w-240">
                  <PackageTypeActionsContext value={actions}>
                    {typesQuery.isPending ? <div role="status" className="flex justify-center py-16"><Spinner /></div>
                      : typesQuery.error ? (
                        <div className="p-4">
                          <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" onClick={() => void typesQuery.refetch()}>{t('sourcing.server.retry')}</Button>}>
                            {dataErrorMessage(typesQuery.error, t)}
                          </Banner>
                        </div>
                      ) : <DataTable
                      isRefreshing={typesQuery.isPlaceholderData}
                      data={rows}
                      columns={columns}
                      getRowId={(row) => row.id}
                      density="roomy"
                      appearance="paper"
                      serverPagination
                      serverSorting
                      totalRows={totalElements}
                      pagination={{
                        pageIndex: list.pageIndex,
                        pageSize: list.pageSize,
                        onPageChange: list.setPage,
                        onPageSizeChange: list.setPageSize,
                      }}
                      sorting={list.sorting}
                      onSortingChange={list.setSorting}
                      isFiltering={list.isFiltering}
                      onClearFilters={list.clearAll}
                    />}
                  </PackageTypeActionsContext>
                </div>
              </div>
            </section>

          </div>
        )}
      </main>

      {editing ? (
        <PackageTypeFormDialog
          key={editing.kind === 'edit' ? editing.row.id : 'new'}
          type={editing.kind === 'edit' ? editing.row : undefined}
          onClose={() => setEditing(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) {
            setDeleting(null)
            remove.reset()
          }
        }}
        title={t('sourcing.packageTypes.deleteDialog.title', { name: deleting?.name ?? '' })}
        // Kiện vừa được thêm ở phiên khác cũng giữ loại kiện: kho từ chối `PACKAGE_TYPE_IN_USE`, câu lỗi thay mô tả
        description={remove.error ? dataErrorMessage(remove.error, t) : t('sourcing.packageTypes.deleteDialog.description')}
        cancelLabel={t('sourcing.packageTypes.deleteDialog.cancel')}
        confirmLabel={t('sourcing.packageTypes.deleteDialog.confirm')}
        danger
        pending={remove.isPending}
        onConfirm={handleDelete}
      />
    </div>
  )
}
