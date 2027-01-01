import { zodResolver } from '@hookform/resolvers/zod'
import { UserPen, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { SelectField } from '@/components/ui/SelectField'
import { FieldMessage } from '@/components/ui/field-styles'
import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, useT, type MessageKey } from '@/lib/i18n'
import type { UserScope } from '@/lib/mock-db'
import { REGIONS } from '@/lib/mock-db/region-model'
import type { Role, User } from '@/types/user'
import { useNavigate } from 'react-router'
import type { AccountBlock } from './account-guards'
import {
  companyError,
  translateUserFormError,
  userFormSchema,
  needsRegion,
  type UserFormInput,
  type UserFormValues,
} from './user-form.schema'
import { userDepotAvailable, userFormRoles, type CompanyOption } from './useUsersQuery'

/** Câu mô tả dưới tiêu đề: theo thêm / sửa, tài khoản nền tảng hay công ty, và form có ô kho không. */
const DESCRIPTION = {
  create: {
    platform: 'admin.users.form.createDescriptionPlatform',
    company: 'admin.users.form.createDescription',
    companyNoDepot: 'admin.users.form.createDescription',
  },
  edit: {
    platform: 'admin.users.form.editDescriptionPlatform',
    company: 'admin.users.form.editDescription',
    companyNoDepot: 'admin.users.form.editDescriptionNoDepot',
  },
} as const satisfies Record<'create' | 'edit', Record<'platform' | 'company' | 'companyNoDepot', MessageKey>>

/** Vai trò chọn sẵn của form thêm mới, theo phạm vi của người quản trị. */
const DEFAULT_ROLE: Record<UserScope, Role> = { platform: 'systemSupporter', company: 'dispatcher' }

function emptyValues(scope: UserScope): UserFormInput {
  return { fullName: '', email: '', phone: '', role: DEFAULT_ROLE[scope], depot: '', companyId: '' }
}

function toFormValues(user: User): UserFormInput {
  return {
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    region: user.role === 'companyManager' ? '' : user.region ?? '',
    depot: user.depot ?? '',
    companyId: user.companyId ?? '',
  }
}

/**
 * Thêm hoặc sửa người dùng. Truyền `user` để sửa, bỏ trống để thêm mới. Nơi gọi chỉ gắn hộp thoại khi mở (kèm `key` theo người
 * dùng), nên mỗi lần mở là form mới với dữ liệu của đúng người đó. `onSubmit` ghi vào kho; kho từ chối (email trùng, quản trị viên
 * cuối…) thì câu lỗi hiện ngay trong hộp thoại và dữ liệu đang nhập giữ nguyên. `roleBlock`: vai trò chỉ xem, kèm lý do.
 *
 * `scope` là phạm vi của người quản trị đang mở form (FE-0-08): `platform` (quản trị hệ thống) chỉ mời ba vai trò nền tảng và không có ô
 * kho — tài khoản nền tảng không thuộc kho hay công ty nào (FE-0-03); `company` (quản trị công ty) chỉ mời năm vai trò công ty, kho /
 * chi nhánh bắt buộc, và kho gán công ty của người quản trị cho tài khoản mới. Form không mời thứ kho sẽ từ chối.
 */
export function UserFormDialog({
  scope,
  user,
  companies = [],
  roleBlock = null,
  onClose,
  onSubmit,
}: {
  scope: UserScope
  user?: User
  companies?: CompanyOption[]
  roleBlock?: AccountBlock | null
  onClose: () => void
  onSubmit: (values: UserFormValues) => Promise<void>
}) {
  const t = useT()
  const navigate = useNavigate()
  const isEdit = Boolean(user)
  const [serverError, setServerError] = useState<unknown>(null)

  const platform = scope === 'platform'
  // Tài khoản nền tảng không thuộc kho nào; nối backend thì máy chủ chưa lưu kho — cả hai không có ô kho
  const withDepot = !platform && userDepotAvailable
  const roles = userFormRoles(scope)
  const schema = useMemo(() => userFormSchema(scope, { depot: withDepot, roles }), [scope, withDepot, roles])

  const form = useForm<UserFormInput, unknown, UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: user ? toFormValues(user) : emptyValues(scope),
  })

  const errors = form.formState.errors
  const role = useWatch({ control: form.control, name: 'role' })
  const showRegion = needsRegion(scope, role)
  const descriptions = isEdit ? DESCRIPTION.edit : DESCRIPTION.create
  const description = isEdit && role === 'companyManager'
    ? 'admin.users.form.managerDescription'
    : descriptions[platform ? 'platform' : withDepot ? 'company' : 'companyNoDepot']
  const roleOptions = roles.map((value) => ({ value, label: t(`roles.${value}`) }))
  // Nối backend: quản trị hệ thống mời Quản trị công ty thì chọn công ty của người đó (`userFormRoles`)
  const needsCompany = platform && role === 'companyAdmin'
  const companyOptions = companies.map((company) => ({ value: company.id, label: company.name }))

  async function handleValid(values: UserFormValues) {
    setServerError(null)
    try {
      await onSubmit(values)
    } catch (error) {
      setServerError(error)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open || form.formState.isSubmitting ? undefined : onClose())}>
      <DialogContent className="w-140">
        <form noValidate onSubmit={form.handleSubmit(handleValid)}>
          <DialogHeader
            icon={isEdit ? UserPen : UserPlus}
            title={isEdit ? t('admin.users.form.editTitle') : t('admin.users.form.createTitle')}
            description={t(description)}
          />
          <div className="flex flex-col gap-5 px-7 pt-5 pb-6">
            <div className="grid grid-cols-2 gap-4">
              <Input required label={t('admin.users.form.fullName')} placeholder={t('admin.users.form.fullNamePlaceholder')} error={translateUserFormError(t, errors.fullName?.message)} {...form.register('fullName')} />
              <Input required label={t('admin.users.form.phone')} placeholder="0901 234 567" className="font-mono" error={translateUserFormError(t, errors.phone?.message)} {...form.register('phone')} />
              <Input required label={t('admin.users.form.email')} type="email" placeholder={t('admin.users.form.emailPlaceholder')} error={translateUserFormError(t, errors.email?.message)} {...form.register('email')} />
              {withDepot ? (
                <Input
                  required
                  label={t('admin.users.form.depot')}
                  placeholder={t('admin.users.form.depotPlaceholder')}
                  error={translateUserFormError(t, errors.depot?.message)}
                  {...form.register('depot')}
                />
              ) : null}
              {roleBlock ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-body font-medium text-text">{t('admin.users.form.role')}</span>
                  <span className="flex h-10 items-center rounded-md border border-border bg-surface px-3 text-body text-text-2">
                    {t(`roles.${role}`)}
                  </span>
                  <span className="text-caption text-text-3">{t(`admin.users.blocked.${roleBlock}`)}</span>
                </div>
              ) : (
                <SelectField
                  control={form.control}
                  name="role"
                  label={t('admin.users.form.role')}
                  options={roleOptions}
                  hint={t('admin.users.form.device', { device: t(`admin.users.devices.${role}`) })}
                />
              )}
              {showRegion ? (
                <SelectField
                  required
                  control={form.control}
                  name="region"
                  label={t('admin.users.form.workRegion')}
                  placeholder={t('admin.users.form.regionPlaceholder')}
                  options={REGIONS.map((value) => ({ value, label: t('admin.users.form.regionOption', { region: value }) }))}
                  error={translateUserFormError(t, errors.region?.message)}
                  className={withDepot ? undefined : 'col-span-2'}
                />
              ) : null}
              {needsCompany ? (
                <div className="col-span-2 flex flex-col gap-1.5">
                  <SelectField required control={form.control} name="companyId" label={t('admin.users.form.company')} options={companyOptions} />
                  {/* Lỗi của ô chọn công ty mang khoá riêng: `SelectField` in thẳng message, còn schema trả key từ điển */}
                  <FieldMessage error={translateUserFormError(t, companyError(errors))} />
                </div>
              ) : null}
            </div>

            {serverError ? (
              <div role="alert" className="flex flex-col gap-2 rounded-md border border-badge-danger-border bg-badge-danger-bg p-3 text-body text-badge-danger-fg">
                <p>{dataErrorMessage(serverError, t)}</p>
                {isApiError(serverError) && serverError.code === 'AGREEMENT_REQUIRED' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-fit"
                    onClick={() => {
                      onClose()
                      void navigate('/goi-cuoc')
                    }}
                  >
                    {t('billing.agreementCard.sign')}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              {/* Đang lưu thì không huỷ được: thao tác không dừng giữa chừng, huỷ chỉ làm người dùng tưởng chưa lưu */}
              <Button type="button" variant="secondary" disabled={form.formState.isSubmitting}>{t('admin.users.form.cancel')}</Button>
            </DialogClose>
            <Button type="submit" variant="primary" loading={form.formState.isSubmitting}>
              {isEdit ? t('admin.users.form.save') : t('admin.users.form.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
