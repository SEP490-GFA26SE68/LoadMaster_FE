import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'
import { openRateDialog } from '@/test/open-rate-dialog'
import { envelope, stubBackend } from '@/test/fake-backend'

import { PayrollPage } from './PayrollPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['payroll']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'payroll',
}))

afterEach(() => vi.unstubAllGlobals())

const reply = (data: unknown) => ({ body: envelope(data) })
const notFound = { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } }

function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function renderPayroll() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/bang-luong']}>
          <PayrollPage />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('manager calculates warehouse payroll, locks it, then reads a worker statement with the trips loaded', async () => {
  const user = userEvent.setup()
  const period = currentMonth()
  const worker = {
    workerId: 15,
    workerName: 'Lê Văn Hải',
    baseSalaryVnd: 7_000_000,
    loadedPackages: 120,
    loadedKg: 1840.5,
    loadedAmountVnd: 184_050,
    kpiAchieved: true,
    kpiBonusVnd: 500_000,
    totalSalaryVnd: 7_684_050,
  }
  let payrollPeriod: { period: string; status: string; workers: (typeof worker)[] } | null = null
  const rate = {
    id: 3,
    effectiveFrom: `${period}-01`,
    baseSalaryVnd: 7_000_000,
    rateVndPerKg: 100,
    kpiTargetKg: 1500,
    kpiBonusVnd: 500_000,
    periodStatus: null as string | null,
  }
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: notFound,
    'GET /api/company/warehouse-payroll/settings': () => reply([{ ...rate, periodStatus: payrollPeriod?.status ?? null }]),
    [`GET /api/company/warehouse-payroll/periods/${period}`]: () => (payrollPeriod ? reply(payrollPeriod) : notFound),
    [`POST /api/company/warehouse-payroll/periods/${period}/calculate`]: () => {
      payrollPeriod = { period, status: 'DRAFT', workers: [worker] }
      return reply(payrollPeriod)
    },
    [`POST /api/company/warehouse-payroll/periods/${period}/lock`]: () => {
      payrollPeriod = { period, status: 'LOCKED', workers: [worker] }
      return reply(payrollPeriod)
    },
    [`GET /api/company/warehouse-payroll/periods/${period}/workers/15`]: () => reply({
      calculated: true,
      period,
      status: 'LOCKED',
      workerId: 15,
      workerName: 'Lê Văn Hải',
      baseSalaryVnd: 7_000_000,
      loadedPackages: 120,
      loadedKg: 1840.5,
      rateVndPerKg: 100,
      loadedAmountVnd: 184_050,
      kpiTargetKg: 1500,
      kpiAchieved: true,
      kpiBonusVnd: 500_000,
      totalSalaryVnd: 7_684_050,
      trips: [{ tripId: 42, tripCode: 'TRIP-2026-1105', loadedDate: `${period}-05`, loadedPackages: 80, loadedKg: 1200 }],
    }),
  })

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Kho' }))
  expect(await screen.findByRole('group', { name: 'Mức lương nhân viên kho' })).toBeInTheDocument()
  expect(screen.queryByLabelText(/Lương cứng mỗi/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Tự động lấy lương theo vùng làm việc/)).not.toBeInTheDocument()
  expect(await screen.findByText('Tháng này chưa chốt lương')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Tính bảng lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
    `POST /api/company/warehouse-payroll/periods/${period}/calculate`,
  ))
  expect(await screen.findByRole('button', { name: 'Lê Văn Hải' })).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
  const draftRow = screen.getByRole('button', { name: 'Lê Văn Hải' }).closest('tr')
  expect(draftRow).toHaveTextContent('Đạt: 500.000 ₫')
  expect(within(draftRow as HTMLElement).queryByRole('combobox')).not.toBeInTheDocument()

  await user.click(await screen.findByRole('button', { name: 'Chốt bảng lương' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chốt bảng lương' }))

  const row = (await screen.findByRole('button', { name: 'Lê Văn Hải' })).closest('tr')
  expect(row).not.toBeNull()
  expect(row).toHaveTextContent('120')
  expect(row).toHaveTextContent('7.684.050 ₫')
  expect(screen.getByRole('columnheader', { name: 'Thưởng KPI' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Lê Văn Hải' }))
  const details = await screen.findByRole('dialog', { name: /Chi tiết lương · Lê Văn Hải/ })
  expect(await within(details).findByText('TRIP-2026-1105')).toBeInTheDocument()
  expect(details).toHaveTextContent('Tiền theo kg =')
  expect(within(details).getByRole('heading', { name: 'Điều chỉnh lương riêng' })).toBeInTheDocument()
  await user.click(within(details).getByRole('button', { name: 'Đóng' }))

  await openRateDialog(user)
  await user.click(screen.getByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const versions = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })
  expect(within(versions).getByRole('button', { name: `Chọn phiên bản ${period}` })).toBeInTheDocument()
  await user.click(within(versions).getByRole('button', { name: `Chọn phiên bản ${period}` }))
  expect(screen.queryByRole('dialog', { name: 'Các phiên bản đã lưu' })).not.toBeInTheDocument()
  expect(screen.getByLabelText(/Áp dụng từ tháng/)).toHaveValue(`${period.slice(5)}/${period.slice(0, 4)}`)
})

function warehousePenaltyRoutes(status: 'DRAFT' | 'LOCKED', penaltyVnd: number, penaltyNote: string | null, achieved = true) {
  const period = currentMonth()
  const worker = (penalty: number, note: string | null) => ({
    workerId: 15,
    workerName: 'Lê Văn Hải',
    baseSalaryVnd: 7_000_000,
    loadedPackages: 120,
    loadedKg: achieved ? 1840.5 : 1400,
    loadedAmountVnd: achieved ? 184_050 : 140_000,
    kpiAchieved: achieved,
    kpiBonusVnd: achieved ? 500_000 : 0,
    penaltyVnd: penalty,
    penaltyNote: note,
    totalSalaryVnd: (achieved ? 7_684_050 : 7_140_000) - penalty,
  })
  return {
    period,
    routes: {
      'GET /api/company/payroll/settings': reply([]),
      [`GET /api/company/payroll/periods/${period}`]: notFound,
      'GET /api/company/warehouse-payroll/settings': reply([{
        id: 3, effectiveFrom: `${period}-01`, baseSalaryVnd: 7_000_000, rateVndPerKg: 100,
        kpiTargetKg: 1500, kpiBonusVnd: 500_000, periodStatus: status,
      }]),
      [`GET /api/company/warehouse-payroll/periods/${period}`]: reply({
        period, status, workers: [worker(penaltyVnd, penaltyNote)],
      }),
      [`PUT /api/company/warehouse-payroll/periods/${period}/workers/15/penalty`]: (call: { body: unknown }) => {
        const body = call.body as { penaltyVnd: number; note: string | null }
        return reply({ period, status, workers: [worker(body.penaltyVnd, body.note)] })
      },
    },
  }
}

test('manager enters a penalty with its reason for one warehouse worker in a draft payroll', async () => {
  const user = userEvent.setup()
  const { period, routes } = warehousePenaltyRoutes('DRAFT', 0, null)
  const { calls } = stubBackend(routes)

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Kho' }))
  await user.click(await screen.findByRole('button', { name: /^Nhập tiền phạt của Lê Văn Hải, hiện / }))
  const dialog = await screen.findByRole('dialog', { name: 'Tiền phạt · Lê Văn Hải' })
  await user.type(within(dialog).getByLabelText('Tiền phạt'), '50000')
  await user.type(within(dialog).getByLabelText('Lý do phạt'), 'Làm rơi kiện')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tiền phạt' }))

  await waitFor(() => expect(calls.find((call) => call.method === 'PUT' && String(call.path).endsWith('/penalty'))?.body).toEqual({
    penaltyVnd: 50_000, note: 'Làm rơi kiện',
  }))
  expect(calls.find((call) => call.method === 'PUT' && String(call.path).endsWith('/penalty'))?.path)
    .toBe(`/api/company/warehouse-payroll/periods/${period}/workers/15/penalty`)
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Tiền phạt · Lê Văn Hải' })).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: /^Nhập tiền phạt của Lê Văn Hải, hiện 50.000/ })).toHaveTextContent(/50\.000/)
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
})

test('a locked warehouse payroll shows the penalty but does not let anyone change it', async () => {
  const { routes } = warehousePenaltyRoutes('LOCKED', 50_000, 'Làm rơi kiện')
  stubBackend(routes)

  renderPayroll()
  await userEvent.setup().click(await screen.findByRole('tab', { name: 'Kho' }))
  expect(await screen.findByRole('button', { name: 'Lê Văn Hải' })).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Nhập tiền phạt của Lê Văn Hải, hiện / })).not.toBeInTheDocument()
  expect(screen.getByText(/^50\.000/)).toBeInTheDocument()
})

test('warehouse KPI is shown as read-only with the bonus calculated by the server', async () => {
  const user = userEvent.setup()
  const { routes } = warehousePenaltyRoutes('DRAFT', 0, null)
  const { calls } = stubBackend(routes)

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Kho' }))
  const row = (await screen.findByRole('button', { name: 'Lê Văn Hải' })).closest('tr') as HTMLElement
  expect(row).toHaveTextContent('Đạt: 500.000 ₫')
  expect(within(row).queryByRole('combobox')).not.toBeInTheDocument()
  expect(calls.some((call) => call.method === 'PUT')).toBe(false)
})

test('warehouse KPI that was not reached is shown without an editable selector', async () => {
  const { routes } = warehousePenaltyRoutes('DRAFT', 0, null, false)
  stubBackend(routes)
  renderPayroll()
  await userEvent.setup().click(await screen.findByRole('tab', { name: 'Kho' }))

  const row = (await screen.findByRole('button', { name: 'Lê Văn Hải' })).closest('tr') as HTMLElement
  expect(row).toHaveTextContent('Chưa đạt')
  expect(within(row).queryByRole('combobox')).not.toBeInTheDocument()
})

test('warehouse KPI bonus input appears only when a valid target is entered', async () => {
  const user = userEvent.setup()
  const period = currentMonth()
  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: notFound,
    'GET /api/company/warehouse-payroll/settings': reply([]),
    [`GET /api/company/warehouse-payroll/periods/${period}`]: notFound,
  })

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Kho' }))
  await openRateDialog(user)
  const target = await screen.findByLabelText('Chỉ tiêu KPI (kg đã xếp/tháng)')
  expect(screen.queryByLabelText(/Tiền thưởng KPI/)).not.toBeInTheDocument()
  await user.type(target, '300')
  expect(screen.getByLabelText(/Tiền thưởng KPI/)).toBeInTheDocument()
  await user.clear(target)
  expect(screen.queryByLabelText(/Tiền thưởng KPI/)).not.toBeInTheDocument()
  await user.type(target, '0')
  expect(screen.queryByLabelText(/Tiền thưởng KPI/)).not.toBeInTheDocument()
})
