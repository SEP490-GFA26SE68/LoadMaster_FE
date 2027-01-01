import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { Toaster } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CurrentSubscriptionDto, PlanDto } from '@/lib/billing-backend-api'
import { I18nProvider } from '@/lib/i18n'
import { envelope, useFakeBackend } from '@/test/billing-backend-fetch'
import { BillingPage } from './BillingPage'

/** Huỷ gói ở máy chủ: `POST /api/subscription/cancel` chỉ tắt tự gia hạn, gói vẫn `ACTIVE` tới hết kỳ. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['billing']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'billing',
}))
vi.mock('@/features/auth/AuthProvider', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth/AuthProvider')>()),
  useAuthSafe: () => ({ user: { role: 'companyAdmin' } }),
}))

const backend = useFakeBackend()
const SLOW = { timeout: 5000 }
const CANCEL = 'POST /api/subscription/cancel'
const DONE = { success: true, code: null, message: 'ok', data: null }

const PRO: PlanDto = {
  id: 2, planCode: 'PRO', name: 'Pro', priceVnd: 1490000, tier: 'PRO', monthlyCredits: 500, algorithmTier: 'EP_DBLF_GA',
  features: '["OPTIMIZATION_3D"]', billingCycle: 'MONTHLY', maxVehicles: 5, maxMonthlyJobs: 100, active: true, activeCompanyCount: 1,
}
const ACTIVE: CurrentSubscriptionDto = {
  subscriptionId: 1, planId: 2, planName: 'Pro', tier: 'PRO', status: 'ACTIVE', startedAt: '2026-10-01T08:00:00', expiresAt: '2026-11-01T08:00:00',
  autoRenew: true, creditsBalance: 1200, creditsMonthlyGrant: 500, algorithmTier: 'EP_DBLF_GA',
}

const serveCurrent = (current: CurrentSubscriptionDto) => { backend.routes['GET /api/subscription/current'] = envelope(current) }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-17T09:00:00+07:00'))
  backend.routes['GET /api/subscription/plans/2'] = PRO
  backend.routes['GET /api/subscription/plans'] = [PRO]
  serveCurrent(ACTIVE)
  backend.routes['GET /api/credits/balance'] = envelope({ companyId: 1, balance: 1200, isUnlimited: false })
  backend.routes['GET /api/credits/transactions?page=0&size=100'] = envelope({ content: [], last: true })
  backend.routes['GET /api/company/invoices'] = []
  backend.routes['GET /api/subscription/renewal'] = envelope({
    planId: 2, planName: 'Pro', tier: 'PRO', planActive: true, status: 'ACTIVE', expiresAt: '2026-11-01T08:00:00', amountVnd: 1490000,
    renewable: false, reason: 'NOT_DUE', renewalWindowDays: 3, pendingPayment: null,
  })
  backend.routes['GET /api/credits/pricing'] = envelope({
    tier: 'PRO', pricePerCreditVnd: 326, tierPrices: { BASIC: 400, PRO: 326, ULTIMATE: 263 }, optimizationCost: 2, rerunCost: 1,
    minTopUpCredits: 1, maxTopUpCredits: null, unlimited: false, topUpAllowed: true, lowBalanceThreshold: 10,
  })
})
afterEach(() => vi.useRealTimers())

const cancels = () => backend.calls.filter((call) => `${call.method} ${call.url.replace('http://be.test', '')}` === CANCEL)
const planRegion = () => within(screen.getByRole('region', { name: 'Gói hiện tại' }))

async function openDialog() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/goi-cuoc']}><BillingPage /></MemoryRouter>
        <Toaster />
      </I18nProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: 'Huỷ gói' }, SLOW))
  const dialog = await screen.findByRole('dialog', { name: 'Huỷ gói Pro?' })
  return { user, dialog, confirm: within(dialog).getByRole('button', { name: 'Huỷ gói' }) }
}

/** Máy chủ giữ yêu cầu huỷ tới khi test cho trả lời. */
function holdCancel() {
  const plain = globalThis.fetch
  let answer: (response: Response) => void = () => undefined
  vi.stubGlobal('fetch', (input: string, init: RequestInit) => {
    const sent = plain(input, init)
    return input.endsWith('/api/subscription/cancel') ? new Promise<Response>((resolve) => { answer = resolve }) : sent
  })
  return (body: unknown, status = 200) => answer(new Response(JSON.stringify(body), { status }))
}

test('the dialog says in plain words what cancelling does; "Giữ gói" sends nothing', async () => {
  const { user, dialog } = await openDialog()
  expect(dialog).toHaveTextContent('Gói và credit vẫn dùng được tới hết 01/11/2026. Sau đó gói hết hạn, không tự gia hạn.')
  // Cùng nội dung với Điều khoản sử dụng: không hoàn phí, trừ lỗi kỹ thuật của LoadMaster
  expect(dialog).toHaveTextContent('Phí đã thanh toán không được hoàn lại, trừ trường hợp lỗi kỹ thuật từ phía LoadMaster.')
  await user.click(within(dialog).getByRole('button', { name: 'Giữ gói' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(cancels()).toHaveLength(0)
})

test('two clicks in the same tick send one request; the dialog cannot be closed while sending', async () => {
  const { user, dialog, confirm } = await openDialog()
  const answer = holdCancel()
  act(() => {
    confirm.click()
    confirm.click()
  })
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Giữ gói' })).toBeDisabled())
  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  serveCurrent({ ...ACTIVE, autoRenew: false })
  act(() => answer(DONE))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), SLOW)
  expect(cancels()).toHaveLength(1)
  expect(await planRegion().findByText('Đã huỷ gia hạn, dùng được tới 01/11/2026', {}, SLOW)).toBeInTheDocument()
  // Gói vẫn là gói đang hiệu lực: không chip "Đã huỷ", vẫn gia hạn được
  expect(planRegion().getByText('Đang hiệu lực')).toBeInTheDocument()
  expect(planRegion().queryByRole('button', { name: 'Huỷ gói' })).toBeNull()
  expect(planRegion().getByRole('button', { name: 'Gia hạn thêm một kỳ' })).toBeEnabled()
})

test('a refused request shows its reason inside the dialog, which stays open for another try', async () => {
  const { user, dialog, confirm } = await openDialog()
  backend.routes[CANCEL] = () => new Response(JSON.stringify({ success: false, code: 'NO_ACTIVE_SUBSCRIPTION', message: 'raw server text' }), { status: 404 })
  await user.click(confirm)
  const alert = await within(dialog).findByRole('alert', {}, SLOW)
  expect(alert).toHaveTextContent('Công ty chưa có gói')
  expect(dialog).not.toHaveTextContent('raw server text')

  backend.routes[CANCEL] = DONE
  serveCurrent({ ...ACTIVE, autoRenew: false })
  await user.click(confirm)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), SLOW)
  expect(cancels()).toHaveLength(2)
})
