import { useId } from 'react'
import { Controller, type UseFormReturn } from 'react-hook-form'

import { FieldLabel, FieldMessage } from '@/components/ui/field-styles'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { useT } from '@/lib/i18n'
import { PACKAGING_KINDS } from '@/types/packaging-kind'

import type { PackageFormValues } from './package-form-schema'

/** Giá trị canh của Radix Select (không nhận chuỗi trống) cho "chưa khai bao bì". */
const UNSET = '__unset__'

/** Ô "Bao bì" của kiện: tuỳ chọn, để trống là chưa khai. Khối gợi ý quy tắc xếp hàng đọc đúng ô này. */
export function PackagingKindField({ form }: { form: UseFormReturn<PackageFormValues> }) {
  const t = useT()
  const id = useId()
  const messageId = `${id}-message`
  return (
    <Controller
      control={form.control}
      name="packagingKind"
      render={({ field, fieldState }) => (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={id}>{t('packingSuggestion.packaging')}</FieldLabel>
          <Select value={field.value ?? UNSET} onValueChange={(value) => field.onChange(value === UNSET ? null : value)}>
            <SelectTrigger
              id={id}
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={fieldState.error ? true : undefined}
              aria-describedby={fieldState.error ? messageId : undefined}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNSET}>{t('sourcing.server.import.packingUnset')}</SelectItem>
              {PACKAGING_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>{t(`packingSuggestion.packagings.${kind}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldMessage id={messageId} error={fieldState.error?.message} />
        </div>
      )}
    />
  )
}
