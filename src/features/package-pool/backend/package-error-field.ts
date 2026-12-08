import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, type TFunction } from '@/lib/i18n'
import type { PackageFormValues } from './package-form-schema'

const FIELDS: Readonly<Record<string, keyof PackageFormValues>> = {
  PACKAGE_CODE_ALREADY_EXISTS: 'packageCode', IMPORT_DUPLICATE_GENERATED_CODE: 'packageCode',
  IMPORT_DUPLICATE_CODE: 'packageCode', IMPORT_BLANK_PACKAGE_CODE: 'packageCode', PACKAGE_CODE_TOO_LONG: 'packageCode',
  IMPORT_INVALID_FRAGILITY_LEVEL: 'fragilityLevel', IMPORT_INVALID_PRIORITY: 'priority',
  DELIVERY_REQUIREMENT_NOT_FOUND: 'deliveryRequirementId', INVALID_DELIVERY_REQUIREMENT_TRANSITION: 'deliveryRequirementId',
  PACKAGE_TYPE_NOT_FOUND: 'packageTypeId', IMPORT_PACKAGE_TYPE_NOT_FOUND: 'packageTypeId',
  IMPORT_INVALID_QUANTITY: 'quantity', IMPORT_INVALID_MAX_LAYERS: 'maxLayers',
  IMPORT_INVALID_MAX_TOP_LOAD: 'maxTopLoadKg', IMPORT_INVALID_MIN_SUPPORT_RATIO: 'minSupportRatio',
  IMPORT_BLANK_DESTINATION: 'destination', IMPORT_INVALID_ORIENTATION: 'orientation',
  IMPORT_INVALID_PACKING_GROUP: 'packingGroup', IMPORT_INVALID_PACKAGE_NAME: 'packageName',
}
export function packageErrorField(error: unknown): keyof PackageFormValues | undefined {
  if (!isApiError(error)) return undefined
  if (Object.hasOwn(FIELDS, error.code)) return FIELDS[error.code]
  if (error.code !== 'VALIDATION_ERROR' || typeof error.params.field !== 'string') return undefined
  return Object.hasOwn(SERVER_FIELDS, error.params.field) ? SERVER_FIELDS[error.params.field] : undefined
}

// Only trust known field names, never arbitrary server-provided paths or messages.
const SERVER_FIELDS: Readonly<Record<string, keyof PackageFormValues>> = {
  packageCode: 'packageCode', packageName: 'packageName', quantity: 'quantity',
  packageTypeId: 'packageTypeId', deliveryRequirementId: 'deliveryRequirementId',
  actualLength: 'lengthCm', actualWidth: 'widthCm', actualHeight: 'heightCm', actualWeightKg: 'weightKg',
  handlingClass: 'handlingClass', destination: 'destination', orientation: 'orientation',
  fragilityLevel: 'fragilityLevel', maxTopLoadKg: 'maxTopLoadKg', topLoadCapacityKgM2: 'topLoadCapacityKgM2',
  maxLayers: 'maxLayers', minSupportRatio: 'minSupportRatio', priority: 'priority', packingGroup: 'packingGroup',
}
export function packageErrorMessage(error: unknown, t: TFunction): string {
  if (isApiError(error) && error.code === 'VALIDATION_ERROR' && packageErrorField(error)) {
    switch (error.params.validation) {
      case 'Size': return t('sourcing.form.textTooLong')
      case 'Digits': return t(error.params.field === 'minSupportRatio' ? 'sourcing.form.supportRange' : 'sourcing.server.form.decimalScale')
      case 'Positive': return t('sourcing.form.positiveNumber')
      case 'NotBlank': return error.params.field === 'destination'
        ? t('sourcing.form.destinationRequired') : t('sourcing.form.packageCodeRequired')
      case 'DecimalMin': return t('physicalData.errors.nonNegative')
    }
  }
  return dataErrorMessage(error, t)
}
