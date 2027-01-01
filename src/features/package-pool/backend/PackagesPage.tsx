import { FileUp, PackagePlus, ScanLine, Shapes } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useListUrlState } from '@/components/useListUrlState'
import { useCan } from '@/features/auth/useCan'
import { useT } from '@/lib/i18n'

import { PackageFormDialog } from './PackageFormDialog'
import { PackageImportDialog } from './PackageImportDialog'
import { serverSort } from './package-list-query'
import { packageStatusLabel } from './package-status'
import type { CargoPackage } from './packages-api'
import {
  CARGO_PACKAGE_TABS,
  CLASS_FILTER,
  LOOKUP_PATH,
  STATUS_FILTER,
  cargoFiltersFromUrl,
  cargoPackageRows,
  cargoSlugFromTab,
  cargoTabFromSlug,
} from './packages-list'
import { PackagesTable } from './PackagesTable'
import { useCargoPackagesQuery } from './usePackagePoolQuery'

/**
 * Kho kiện `/kien-hang` của máy chủ. Vòng quay chỉ có ở lần đọc đầu; đổi trang, lọc hay sắp xếp giữ dòng cũ và số ở tiêu đề tới khi trang
 * mới về. "Kho trống" chỉ nói khi máy chủ vừa trả đúng là rỗng, không theo dòng của lần đọc trước.
 */
export function PackagesPage() {
  const t = useT()
  const can = useCan()
  const canManage = can('packages.manage')
  const [openId, setOpenId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(),
  )

  // Các bộ lọc giữ trên URL.
  const list = useListUrlState({
    filters: [STATUS_FILTER, CLASS_FILTER] as const,
  })

  const tab = cargoTabFromSlug(list.filters[STATUS_FILTER])
  const packagesQuery = useCargoPackagesQuery(list.pageIndex, list.pageSize, {
    search: list.query,
    status: tab === 'all' ? undefined : tab,
    ...cargoFiltersFromUrl(list.filters),
    ...serverSort(list.sorting, 'packages'),
  })
  const [dialog, setDialog] = useState<'add' | 'import' | null>(null)
  const rows = useMemo(() => cargoPackageRows(packagesQuery.data?.data ?? []), [packagesQuery.data])

  const totalElements = packagesQuery.data?.totalElements ?? 0
  const poolEmpty = packagesQuery.isSuccess && !packagesQuery.isPlaceholderData && totalElements === 0 && !list.isFiltering

  function handleAdded(created: CargoPackage[]) {
    setDialog(null)
    list.clearAll()

    if (created.length === 0) return

    if (created.length === 1) {
      const pkg = created[0]

      if (pkg) {
        toast.success(
          t('sourcing.packages.added', {
            code: pkg.packageCode || `PKG-${pkg.id}`,
          }),
        )
      }

      return
    }

    toast.success(
      t('sourcing.packages.addedMany', {
        count: created.length,
      }),
    )
  }

  const addButton = canManage ? (
    <Button
      variant="primary"
      onClick={() => setDialog('add')}
    >
      <PackagePlus strokeWidth={1.5} />
      {t('sourcing.packages.add')}
    </Button>
  ) : null

  const lookupLink = can('packages.lookup') ? (
    <Button variant="glass" asChild>
      <Link to={LOOKUP_PATH}>
        <ScanLine strokeWidth={1.5} />
        {t('sourcing.packages.lookup')}
      </Link>
    </Button>
  ) : null

  const secondary = canManage ? (
    <>
      <Button variant="glass" asChild>
        <Link to="/loai-kien">
          <Shapes strokeWidth={1.5} />
          {t('sourcing.packageTypes.title')}
        </Link>
      </Button>

      <Button
        variant="glass"
        onClick={() => setDialog('import')}
      >
        <FileUp strokeWidth={1.5} />
        {t('sourcing.packages.import')}
      </Button>
    </>
  ) : null

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        const nextTab =
          CARGO_PACKAGE_TABS.find(
            (key) => key === value,
          ) ?? 'all'

        list.setFilter(
          STATUS_FILTER,
          cargoSlugFromTab(nextTab),
        )
      }}
      className="flex min-w-0 flex-1 flex-col"
    >
      <PageHero
        title={t('sourcing.packages.title')}
        meta={
          packagesQuery.isSuccess
            ? t('sourcing.packages.count', { count: totalElements })
            : undefined
        }
        description={t('pageHero.packages')}
        actions={
          <>
            {lookupLink}
            {secondary}
            {addButton}
          </>
        }
      >
        {!poolEmpty ? (
          <TabsList
            tone="sky"
            aria-label={t('sourcing.packages.tabs.label')}
          >
            {CARGO_PACKAGE_TABS.map((key) => (
              <TabsTrigger
                key={key}
                value={key}
              >
                {key === 'all'
                  ? t('sourcing.packages.tabs.all')
                  : packageStatusLabel(key, t)}
              </TabsTrigger>
            ))}
          </TabsList>
        ) : null}
      </PageHero>

      <main
        className="min-h-0 flex-1 overflow-auto px-shell py-6"
      >
        {poolEmpty ? (
          <EmptyState
            mascot="empty"
            title={t('sourcing.packages.empty')}
            description={
              canManage
                ? t('sourcing.packages.emptyDescription')
                : t('sourcing.packages.emptyReadOnly')
            }
            action={addButton ?? undefined}
          />
        ) : (
          <TabsContent
            value={tab}
            className="flex flex-col gap-3 outline-none"
          >
            <PackagesTable
              rows={rows}
              pending={packagesQuery.isPending}
              isRefreshing={packagesQuery.isPlaceholderData}
              error={packagesQuery.error}
              onRetry={() => void packagesQuery.refetch()}
              list={list}
              totalElements={totalElements}
              tabbed={tab !== 'all'}
              openId={openId}
              onOpenChange={setOpenId}
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
            />
          </TabsContent>
        )}
      </main>

      {canManage && dialog === 'add' ? (
        <PackageFormDialog
          onClose={() => setDialog(null)}
          onDone={handleAdded}
        />
      ) : null}

      {canManage && dialog === 'import' ? (
        <PackageImportDialog
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null)
          }}
        />
      ) : null}
    </Tabs>
  )
}
