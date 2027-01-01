import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, type KeyboardEvent } from 'react'
import { useForm } from 'react-hook-form'

import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

import { CUSTOMER_LIMITS, customerSchema } from './customer-form'
import type { CreateCustomerInput } from './customers-api'

/**
 * Ba ô của một khách hàng cùng nút lưu và huỷ: hộp thoại của màn Khách hàng, và khối "Thêm khách hàng mới" trong form yêu cầu giao. Khối
 * sau nằm trong `<form>` của yêu cầu nên ở đây không có thẻ `<form>` riêng: nút và phím Enter tự gọi lưu. Huỷ trả chữ đang gõ cho nơi gọi.
 */
export function NewCustomerFields({ defaultValues, onSave, onCancel, pending, error, className }: {
  defaultValues: CreateCustomerInput
  onSave: (input: CreateCustomerInput) => void
  onCancel: (typed: CreateCustomerInput) => void
  pending: boolean
  error: Error | null
  className?: string
}) {
  const t = useT()
  const schema = useMemo(() => customerSchema(t), [t])
  const { register, handleSubmit, getValues, formState } = useForm<CreateCustomerInput>({ resolver: zodResolver(schema), defaultValues })
  const { errors } = formState

  function handleSave() {
    if (!pending) void handleSubmit((input) => onSave(input))()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    handleSave()
  }

  return (
    <div className={cn('flex flex-col gap-3', className)} onKeyDown={handleKeyDown}>
      <Input required label={t('requirements.customer.name')} maxLength={CUSTOMER_LIMITS.name} error={errors.name?.message} {...register('name')} />
      <Input
        required
        type="tel"
        label={t('requirements.customer.phone')}
        maxLength={CUSTOMER_LIMITS.contactPhone}
        error={errors.contactPhone?.message}
        {...register('contactPhone')}
      />
      <Input
        required
        label={t('requirements.customer.address')}
        maxLength={CUSTOMER_LIMITS.address}
        error={errors.address?.message}
        {...register('address')}
      />

      {error ? <Banner tone="danger" role="alert">{dataErrorMessage(error, t)}</Banner> : null}

      <div className="flex gap-2">
        <Button type="button" loading={pending} onClick={handleSave}>
          {t('requirements.customer.save')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => onCancel(getValues())}>
          {t('requirements.form.cancel')}
        </Button>
      </div>
    </div>
  )
}
