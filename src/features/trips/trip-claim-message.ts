import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, type TFunction } from '@/lib/i18n'

export function claimDecisionMessage(decision: unknown, name: unknown, t: TFunction): string | undefined {
  if (typeof name !== 'string' || !name.trim()) return undefined
  if (decision === 'APPROVED') return t('tripClaims.approvedBy', { name })
  if (decision === 'REJECTED') return t('tripClaims.rejectedBy', { name })
  return undefined
}

export function claimErrorMessage(error: unknown, t: TFunction): string {
  if (isApiError(error) && error.code === 'TRIP_CLAIM_ALREADY_DECIDED') {
    return claimDecisionMessage(error.params.decision, error.params.decidedByName, t) ?? dataErrorMessage(error, t)
  }
  return dataErrorMessage(error, t)
}
