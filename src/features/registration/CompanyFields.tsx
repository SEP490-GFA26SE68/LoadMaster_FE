import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { FieldDone, FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { Input } from '@/components/ui/Input'
import { PHONE_COUNTRIES, PhoneInput } from '@/components/ui/PhoneInput'
import { AUTH_FIELD } from '@/features/auth/auth-controls'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { completedFields, taxCodeInput, type GuestInfoValues } from './company-info-form'

/** Ô công ty và người quản trị, dùng chung cho đăng ký dùng ngay và dùng thử; khác nhau ở nhãn và gợi ý của mã công ty (`companyCode`). */
export function CompanyFields({ companyCode }: { companyCode: { label: string; hint: string; required: boolean } }) {
  const t = useT()
  const { control, register, formState: { errors } } = useFormContext<GuestInfoValues>()
  const done = completedFields(useWatch({ control }) as GuestInfoValues)

  return (
    <>
      <div className="sm:col-span-2">
        <Input
          id="companyName"
          label={t('guestRegistration.fields.companyName')}
          required
          autoComplete="organization"
          error={errors.companyName?.message}
          done={done.companyName}
          className={AUTH_FIELD}
          {...register('companyName')}
        />
      </div>

      <Controller
        control={control}
        name="taxCode"
        render={({ field }) => (
          <Input
            id="taxCode"
            label={t('guestRegistration.fields.taxCode')}
            hint={t('guestRegistration.fields.taxCodeHint')}
            required
            inputMode="numeric"
            error={errors.taxCode?.message}
            done={done.taxCode}
            className={cn(AUTH_FIELD, 'font-mono')}
            {...field}
            onChange={(event) => field.onChange(taxCodeInput(event.target.value))}
          />
        )}
      />

      <Controller
        control={control}
        name="companyCode"
        render={({ field }) => (
          <Input
            id="companyCode"
            label={companyCode.label}
            hint={companyCode.hint}
            required={companyCode.required}
            autoComplete="off"
            error={errors.companyCode?.message}
            done={done.companyCode}
            className={cn(AUTH_FIELD, 'font-mono uppercase')}
            {...field}
            onChange={(event) => field.onChange(event.target.value.toUpperCase())}
          />
        )}
      />

      <div className="sm:col-span-2">
        <Input
          id="companyAddress"
          label={t('guestRegistration.fields.companyAddress')}
          autoComplete="street-address"
          done={done.companyAddress}
          className={AUTH_FIELD}
          {...register('companyAddress')}
        />
      </div>

      <Input
        id="fullName"
        label={t('guestRegistration.fields.fullName')}
        required
        autoComplete="name"
        error={errors.fullName?.message}
        done={done.fullName}
        className={AUTH_FIELD}
        {...register('fullName')}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="phoneNumber" required>{t('guestRegistration.fields.phoneNumber')}</FieldLabel>
            <FieldDone done={done.phone}>
              <PhoneInput
                id="phoneNumber"
                ref={field.ref}
                country={field.value.country}
                onCountryChange={(country) => field.onChange({ ...field.value, country })}
                value={field.value.number}
                onChange={(number) => field.onChange({ ...field.value, number })}
                // Chỉ cách viết trong nước: ô hẹp không đủ chỗ cho cả hai cách.
                placeholder={PHONE_COUNTRIES.find((spec) => spec.code === field.value.country)?.placeholder.split(' / ')[0]}
                invalid={Boolean(errors.phone?.number)}
                describedBy={errors.phone?.number ? 'phoneNumber-mo-ta' : undefined}
                className={cn(AUTH_FIELD, 'max-lg:[&_input]:text-body-lg pointer-coarse:[&_input]:text-body-lg')}
              />
            </FieldDone>
            <FieldMessage id="phoneNumber-mo-ta" error={errors.phone?.number?.message} />
          </div>
        )}
      />

      <div className="sm:col-span-2">
        <Input
          id="email"
          type="email"
          label={t('guestRegistration.fields.email')}
          required
          autoComplete="email"
          error={errors.email?.message}
          done={done.email}
          className={AUTH_FIELD}
          {...register('email')}
        />
      </div>
    </>
  )
}
