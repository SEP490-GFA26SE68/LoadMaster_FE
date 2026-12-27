import { Plus } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMyAgreementQuery } from '@/features/billing/useAgreementQuery'
import { useT } from '@/lib/i18n'
import { userScopeOf } from '@/lib/mock-db'
import { accountGuards } from './account-guards'
import { PermissionMatrix } from './PermissionMatrix'
import { TemporaryPasswordDialog } from './TemporaryPasswordDialog'
import { UserFormDialog } from './UserFormDialog'
import { UsersTable } from './UsersTable'
import { userDistinct } from './user-summary'
import { useUserActions } from './useUserActions'
import { userDepotAvailable, useUserCompanyNamesQuery, useUsersQuery } from './useUsersQuery'

/** `?tab=` của Ma trận quyền; vắng là tab Tài khoản. */
const PERMISSIONS_TAB = 'ma-tran-quyen'

/**
 * Quản trị người dùng (LM-092, D-41, D-42): danh sách đọc từ kho qua `useUsersQuery` (tìm, lọc, sắp xếp, phân trang trên URL), menu
 * thao tác mỗi dòng, mật khẩu tạm hiện một lần, và tab "Ma trận quyền" chỉ đọc. Hành động chính duy nhất: thêm người dùng.
 * Bố cục V2: tab Tài khoản có ba ô số liệu trên một thẻ gồm thanh tìm/lọc và bảng; mỗi tab tự cuộn dưới thanh tab.
 *
 * Một màn, hai phạm vi theo vai trò của người đăng nhập (D-65, FE-0-08) — kho trả danh sách và từ chối thao tác ngoài phạm vi, màn chỉ
 * làm mờ trước kèm lý do (`accountGuards`). Quản trị hệ thống: mọi tài khoản, cột và bộ lọc công ty; tạo, sửa, xoá tài khoản nền tảng;
 * khoá, mở khoá, đặt lại mật khẩu mọi người. Quản trị công ty: người của công ty mình, với năm vai trò công ty.
 */
export function UsersPage() {
  const t = useT()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { user: currentUser } = useAuth()
  const query = useUsersQuery()
  const actions = useUserActions()
  const { data: agreement } = useMyAgreementQuery()
  const users = query.data ?? []
  // Chưa biết người xem (màn luôn nằm sau `RequireAuth`) thì theo phạm vi hẹp hơn
  const scope = currentUser ? userScopeOf(currentUser.role) : 'company'
  const isCompany = scope === 'company'
  const companies = useUserCompanyNamesQuery(scope === 'platform')
  const { dialog } = actions
  const editing = dialog?.kind === 'edit' ? dialog.user : undefined
  // Dòng số đếm dưới tiêu đề: đếm trên danh sách kho trả cho người xem (quản trị hệ thống thấy công ty, quản trị công ty thấy kho)
  const distinct = userDistinct(users)
  const countText = isCompany
    ? t('admin.employees.count', { count: users.length })
    : t('admin.users.count', { count: users.length })
  // Nối backend thì máy chủ chưa có kho của tài khoản: không đếm kho
  const heroCounts = [
    countText,
    t('admin.users.heroCount.roles', { count: distinct.roles }),
    ...(scope === 'platform'
      ? [t('admin.users.heroCount.companies', { count: distinct.companies })]
      : userDepotAvailable ? [t('admin.users.heroCount.depots', { count: distinct.depots })] : []),
  ].join(' · ')

  function handleTab(next: string) {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      if (next === 'permissions') nextParams.set('tab', PERMISSIONS_TAB)
      else nextParams.delete('tab')
      return nextParams
    }, { replace: true })
  }

  return (
    <Tabs value={params.get('tab') === PERMISSIONS_TAB ? 'permissions' : 'accounts'} onValueChange={handleTab} className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={isCompany ? t('admin.employees.title') : t('admin.users.title')}
        description={query.data ? heroCounts : t('pageHero.users')}
        actions={
          <Button variant="primary" onClick={actions.openCreate}>
            <Plus strokeWidth={1.5} aria-hidden />
            {isCompany ? t('admin.employees.form.createTitle') : t('admin.users.form.createTitle')}
          </Button>
        }
      >
        {/* V2.3: tab nằm trong dải trời, dưới tiêu đề */}
        <TabsList tone="sky">
          <TabsTrigger value="accounts">{isCompany ? t('admin.employees.tabs.accounts') : t('admin.users.tabs.accounts')}</TabsTrigger>
          <TabsTrigger value="permissions">{t('admin.users.tabs.permissions')}</TabsTrigger>
        </TabsList>
      </PageHero>

        <TabsContent value="accounts" className="min-h-0 flex-1 overflow-auto px-shell py-6">
          {isCompany && agreement?.status === 'PENDING' ? (
            <Banner tone="warning" className="mb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{t('admin.users.agreementPendingNotice')}</span>
                <Button size="sm" variant="secondary" onClick={() => void navigate('/goi-cuoc')}>
                  {t('billing.agreementCard.sign')}
                </Button>
              </div>
            </Banner>
          ) : null}
          {query.isPending ? (
            <div role="status" aria-label={t('admin.users.loading')} className="flex h-24 items-center justify-center"><Spinner /></div>
          ) : query.isError ? (
            <EmptyState
              mascot="error"
              title={t('admin.users.errorTitle')}
              description={t('admin.users.errorDescription')}
              action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('admin.users.retry')}</Button>}
            />
          ) : (
            <UsersTable users={users} viewer={currentUser} companies={companies.data} scope={scope} onAction={actions.handleAction} />
          )}
        </TabsContent>
        <TabsContent value="permissions" className="min-h-0 flex-1 overflow-auto px-shell py-6">
          <PermissionMatrix users={query.data} scope={scope} />
        </TabsContent>

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <UserFormDialog
          key={editing?.id ?? 'new'}
          scope={scope}
          user={editing}
          companies={companies.data ?? []}
          roleBlock={editing ? accountGuards(editing, currentUser, users).role : null}
          onClose={actions.close}
          onSubmit={(values) => (editing ? actions.submitEdit(editing, values) : actions.submitCreate(values))}
        />
      ) : null}
      <TemporaryPasswordDialog
        result={dialog?.kind === 'password' ? dialog.result : undefined}
        reason={dialog?.kind === 'password' ? dialog.reason : 'created'}
        onClose={actions.close}
      />
      {dialog?.kind === 'reset' ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || actions.resetPending ? undefined : actions.close())}
          title={t('admin.users.reset.title', { name: dialog.user.fullName })}
          description={t('admin.users.reset.description')}
          cancelLabel={t('admin.users.reset.cancel')}
          confirmLabel={t('admin.users.reset.confirm')}
          pending={actions.resetPending}
          onConfirm={() => actions.confirmReset(dialog.user)}
        />
      ) : null}
      {dialog?.kind === 'lock' ? (
        <ConfirmDialog
          open
          danger
          onOpenChange={(open) => (open || actions.lockPending ? undefined : actions.close())}
          title={isCompany ? t('admin.employees.lockConfirm.title', { name: dialog.user.fullName }) : t('admin.users.lockConfirm.title', { name: dialog.user.fullName })}
          description={isCompany ? t('admin.employees.lockConfirm.description') : t('admin.users.lockConfirm.description')}
          cancelLabel={t('admin.users.lockConfirm.cancel')}
          confirmLabel={t('admin.users.lockConfirm.confirm')}
          pending={actions.lockPending}
          onConfirm={() => actions.confirmLock(dialog.user)}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <ConfirmDialog
          open
          danger
          onOpenChange={(open) => (open || actions.deletePending ? undefined : actions.close())}
          title={isCompany ? t('admin.employees.remove.title', { name: dialog.user.fullName }) : t('admin.users.remove.title', { name: dialog.user.fullName })}
          description={isCompany ? t('admin.employees.remove.description') : t('admin.users.remove.description')}
          cancelLabel={t('admin.users.remove.cancel')}
          confirmLabel={t('admin.users.remove.confirm')}
          pending={actions.deletePending}
          onConfirm={() => actions.confirmDelete(dialog.user)}
        />
      ) : null}
    </Tabs>
  )
}
