import type { Dictionary } from '../types'
import type { trialRegistration as source } from '../vi/trialRegistration'

export const trialRegistration = {
  steps: {
    info: 'Company details',
    otp: 'Confirmation code',
    review: 'Review',
  },
  step1: {
    title: 'Start a 14-day trial',
    description: 'Nothing to pay. The LoadMaster team reviews your request, then sends the account to your email.',
    companyCode: 'Short company code (optional)',
    companyCodeHint: 'Leave it empty and we will create one',
    note: 'What do you want to try first?',
    noteHint: 'For example how many trucks you have, your goods or your hardest load. Optional.',
    submit: 'Send the code',
    submitting: 'Sending the code…',
  },
  step2: {
    submit: 'Send the trial request',
    submitting: 'Sending the request…',
  },
  slip: {
    period: '14-day trial',
    price: 'Cost',
    free: 'Free',
    note: 'The LoadMaster team reviews your request, then emails you the account.',
  },
  success: {
    title: 'Your trial request is on its way',
    description: 'The LoadMaster team is reviewing the request from {company}. Once approved, the administrator account goes to {email}.',
    backHome: 'Back to the home page',
    toLogin: 'Sign in',
  },
  rejected: {
    title: 'Your trial request was not accepted',
    description: 'We checked the details you sent and could not accept this request yet.',
    reasonHeader: 'Reason',
    defaultReason: 'The tax code or email is already in the system.',
    emailNote: 'We also emailed you the reason. If you have questions, contact the LoadMaster team.',
    editInfo: 'Edit details',
    contactSupport: 'Contact the LoadMaster team',
  },
  toasts: {
    otpResent: 'We sent the code again.',
  },
  validation: {
    companyNameRequired: 'Enter the company name',
    companyCodeInvalid: 'The company code has 3 to 50 characters: letters without accents, digits, hyphens or underscores',
    taxCodeRequired: 'Enter the tax code',
    taxCodeInvalid: 'The tax code must have 10 or 13 digits (for example 0101234567 or 0101234567-001)',
    fullNameRequired: 'Enter the administrator’s full name',
    emailRequired: 'Enter the email for the account',
    emailInvalid: 'This email address is not valid',
  },
} satisfies Dictionary<typeof source>
