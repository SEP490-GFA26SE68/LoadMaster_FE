import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { expect, test, onTestFinished, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { PackageVerify, type VerifyCandidate, type VerifyOutcome } from './PackageVerify'

/**
 * Hộp đối chiếu kiện ba mức (FE-6-03, D-83). jsdom không có BarcodeDetector: hộp mở thẳng ở mức 2, như trên trình duyệt không quét
 * được bằng camera. Hộp chỉ gửi mã / kiện đã chọn cho nơi gọi — kiện nào đúng là việc của kho (`verify.test.ts`).
 */
const CANDIDATES: readonly VerifyCandidate[] = [
  { packageInstanceId: 'PKG-002-01', name: 'Tủ lạnh Aqua 186 L', description: 'Dỡ thứ 1', reprintHref: '/kien-hang/nhan?kien=PK-T00012&tu=kho&phien=TRIP-011' },
  { packageInstanceId: 'PKG-002-02', name: 'Máy giặt Toshiba 9 kg', description: 'Dỡ thứ 2' },
]

function renderVerify(props: { candidates?: readonly VerifyCandidate[]; result?: VerifyOutcome | null; pending?: boolean } = {}) {
  const onVerify = vi.fn()
  const onManual = vi.fn()
  const onOpenChange = vi.fn()
  render(
    <I18nProvider>
      <MemoryRouter>
        <PackageVerify
          open
          onOpenChange={onOpenChange}
          title="Đối chiếu kiện dỡ tại điểm 1"
          description="Quét nhãn QR của từng kiện khi đưa xuống xe, hoặc gõ mã in trên nhãn."
          onVerify={onVerify}
          onManual={onManual}
          candidates={CANDIDATES}
          {...props}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
  const dialog = within(screen.getByRole('dialog', { name: 'Đối chiếu kiện dỡ tại điểm 1' }))
  return { onVerify, onManual, onOpenChange, dialog }
}

test('three levels as tabs with 56 px targets; without a camera the dialog opens on the typed code with focus in its field', async () => {
  const { dialog } = renderVerify()
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Quét nhãn QR của từng kiện khi đưa xuống xe, hoặc gõ mã in trên nhãn.')
  const tabs = within(dialog.getByRole('tablist', { name: 'Cách đối chiếu' })).getAllByRole('tab')
  expect(tabs.map((tab) => [tab.textContent, tab.getAttribute('aria-selected')])).toStrictEqual([['Quét QR', 'false'], ['Gõ mã', 'true'], ['Xác nhận tay', 'false']])
  for (const tab of tabs) expect(tab).toHaveClass('h-14', 'text-body-lg')
  const code = dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })
  expect(code).toHaveFocus()
  expect(code).toHaveClass('h-14', 'text-body-lg')
  const submit = dialog.getByRole('button', { name: 'Đối chiếu mã' })
  expect(submit).toHaveClass('h-14')
  expect(dialog.getByRole('button', { name: 'Đóng' })).toHaveClass('h-14')
  expect(submit.closest('form')).toBeNull()
  expect(dialog.getByRole('button', { name: 'Đóng' }).parentElement).toContainElement(submit)
  expect(screen.getByRole('dialog').parentElement).not.toHaveClass('place-items-end')

  // Mức 1 trên máy không quét được: nói rõ lý do, không dựng khung camera
  await userEvent.click(dialog.getByRole('tab', { name: 'Quét QR' }))
  expect(dialog.getByRole('status')).toHaveTextContent('Trình duyệt này không quét được mã QR bằng camera. Hãy gõ mã in dưới hình QR.')
  expect(document.querySelector('video')).toBeNull()
})

test('a caller with only the typed code (driver on the backend): no tab row, no other level, focus in the code field', async () => {
  const onVerify = vi.fn()
  render(
    <I18nProvider>
      <MemoryRouter>
        <PackageVerify open onOpenChange={vi.fn()} title="Đối chiếu kiện dỡ tại điểm 2" methods={['CODE']} onVerify={onVerify} onManual={vi.fn()} candidates={CANDIDATES} />
      </MemoryRouter>
    </I18nProvider>,
  )
  const dialog = within(screen.getByRole('dialog', { name: 'Đối chiếu kiện dỡ tại điểm 2' }))
  expect(dialog.queryByRole('tablist')).toBeNull()
  expect(dialog.queryByRole('tab')).toBeNull()
  const code = dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })
  expect(code).toHaveFocus()
  await userEvent.type(code, 'LB-PK-0007')
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  expect(onVerify).toHaveBeenCalledExactlyOnceWith({ method: 'CODE', code: 'LB-PK-0007' })
})

test('level 2: a typed code is sent as typed, marked CODE; an empty one is refused in place', async () => {
  const { dialog, onVerify } = renderVerify()
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  expect(await dialog.findByText('Nhập mã trước khi đối chiếu.')).toBeInTheDocument()
  expect(onVerify).not.toHaveBeenCalled()

  // Mã của bên gửi giữ nguyên chữ người dùng gõ (chỉ bỏ khoảng trắng hai đầu): kho mới biết nó có duy nhất trong chuyến hay không
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), '  kh-778 ')
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  expect(onVerify).toHaveBeenCalledExactlyOnceWith({ method: 'CODE', code: 'kh-778' })
})

test('level 1: a detected QR code is sent normalized, marked QR, and not sent again while it stays in the frame', async () => {
  let detect: () => Promise<{ rawValue: string }[]> = () => Promise.resolve([])
  vi.stubGlobal('BarcodeDetector', class {
    detect() {
      return detect()
    }
  })
  const stream = { getTracks: () => [{ stop: vi.fn() }] }
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(() => Promise.resolve(stream)) } })
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const readyState = vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4)
  try {
    const { dialog, onVerify } = renderVerify()
    // Có camera: hộp mở ở mức 1, con trỏ đứng ở hộp thoại để bàn phím ảo không che khung hình
    expect(dialog.getByRole('tab', { name: 'Quét QR' })).toHaveAttribute('aria-selected', 'true')
    expect(await dialog.findByText('Camera đang quét. Đưa mã QR vào giữa khung hình.')).toHaveAttribute('role', 'status')
    detect = () => Promise.resolve([{ rawValue: 'lm-7k3f-9xq2-m4td' }])
    await vi.waitFor(() => expect(onVerify).toHaveBeenCalledWith({ method: 'QR', code: 'LM-7K3F-9XQ2-M4TD' }), { timeout: 2000 })
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(onVerify).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'mediaDevices')
    play.mockRestore()
    readyState.mockRestore()
  }
})

test('level 3: pick a package and a reason; "Khác" needs a note; the warehouse can reprint the label of the picked package', async () => {
  const { dialog, onManual } = renderVerify()
  await userEvent.click(dialog.getByRole('tab', { name: 'Xác nhận tay' }))
  expect(dialog.getByText(/^Dùng khi nhãn rách, mất hoặc không đọc được\. Điều phối viên phải duyệt/)).toBeInTheDocument()
  const packages = within(dialog.getByRole('group', { name: 'Kiện' }))
  expect(packages.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toStrictEqual([
    'PKG-002-01Tủ lạnh Aqua 186 L · Dỡ thứ 1', 'PKG-002-02Máy giặt Toshiba 9 kg · Dỡ thứ 2',
  ])
  const reasons = within(dialog.getByRole('group', { name: 'Lý do' })).getAllByRole('radio')
  expect(reasons.map((radio) => radio.closest('label')?.textContent)).toStrictEqual(['Nhãn rách / mất', 'QR không đọc được', 'Khác'])
  for (const option of [...packages.getAllByRole('radio'), ...reasons]) expect(option.closest('label')).toHaveClass('min-h-14')

  // Chưa chọn gì: lỗi tại chỗ, không gửi
  await userEvent.click(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }))
  expect(await dialog.findByText('Chọn kiện cần xác nhận.')).toBeInTheDocument()
  expect(dialog.getByText('Chọn lý do.')).toBeInTheDocument()
  expect(onManual).not.toHaveBeenCalled()

  // Nút in lại nhãn theo kiện đang chọn — chỉ kiện có đường dẫn in (kho)
  expect(dialog.queryByRole('link', { name: /^In lại nhãn/ })).not.toBeInTheDocument()
  await userEvent.click(packages.getByRole('radio', { name: /PKG-002-01/ }))
  expect(dialog.getByRole('link', { name: 'In lại nhãn PKG-002-01' })).toHaveAttribute('href', '/kien-hang/nhan?kien=PK-T00012&tu=kho&phien=TRIP-011')
  await userEvent.click(packages.getByRole('radio', { name: /PKG-002-02/ }))
  expect(dialog.queryByRole('link', { name: /^In lại nhãn/ })).not.toBeInTheDocument()

  await userEvent.click(dialog.getByRole('radio', { name: 'Khác' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }))
  expect(await dialog.findByText('Chọn Khác thì cần ghi chú.')).toBeInTheDocument()
  expect(onManual).not.toHaveBeenCalled()
  await userEvent.type(dialog.getByRole('textbox', { name: 'Ghi chú' }), ' Nhãn dính nước ')
  await userEvent.click(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }))
  expect(onManual).toHaveBeenCalledExactlyOnceWith({ packageInstanceId: 'PKG-002-02', reason: 'OTHER', note: 'Nhãn dính nước' })
})

test('level 3 with a single candidate has it picked; a reason without a note is sent without one', async () => {
  const { dialog, onManual } = renderVerify({ candidates: CANDIDATES.slice(0, 1) })
  await userEvent.click(dialog.getByRole('tab', { name: 'Xác nhận tay' }))
  expect(dialog.getByRole('radio', { name: /PKG-002-01/ })).toBeChecked()
  await userEvent.click(dialog.getByRole('radio', { name: 'Nhãn rách / mất' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }))
  await vi.waitFor(() => expect(onManual).toHaveBeenCalledExactlyOnceWith({ packageInstanceId: 'PKG-002-01', reason: 'LABEL_DAMAGED' }))
})

test('the result is announced: an error as an alert, a recorded package as a status', () => {
  const failed = renderVerify({ result: { tone: 'error', message: 'Mã KH-778 trùng 2 kiện trong chuyến — gõ mã QR in dưới hình QR của kiện.' }, pending: true })
  expect(failed.dialog.getByRole('alert')).toHaveTextContent('Mã KH-778 trùng 2 kiện trong chuyến — gõ mã QR in dưới hình QR của kiện.')
  expect(failed.dialog.getByRole('alert')).toHaveClass('text-body-lg')
  expect(failed.dialog.getByRole('button', { name: /Đối chiếu mã/ })).toHaveAttribute('aria-busy', 'true')
})

test('a recorded package is a polite status; with nothing left to confirm the manual level says so; Close asks to close', async () => {
  const { dialog, onOpenChange } = renderVerify({ candidates: [], result: { tone: 'success', message: 'Vừa dỡ PKG-002-01 · Tủ lạnh Aqua 186 L.' } })
  expect(dialog.getByRole('status')).toHaveTextContent('Vừa dỡ PKG-002-01 · Tủ lạnh Aqua 186 L.')
  await userEvent.click(dialog.getByRole('tab', { name: 'Xác nhận tay' }))
  expect(dialog.getByText('Không có kiện nào để xác nhận tay ở bước này.')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Đóng' }))
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

test('a single candidate shows its name in the sheet, not as a code to copy into the field', () => {
  const { dialog } = renderVerify({ candidates: CANDIDATES.slice(0, 1) })
  expect(dialog.getByText('Kiện đang cầm: Tủ lạnh Aqua 186 L · Dỡ thứ 1')).toBeInTheDocument()
  expect(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })).toHaveValue('')
})

test('peeking hides the form without losing the typed code; resume puts it back', async () => {
  const { dialog } = renderVerify()
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), 'kh-778')
  await userEvent.click(dialog.getByRole('button', { name: 'Xem sơ đồ' }))
  expect(dialog.queryByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })).not.toBeInTheDocument()
  expect(dialog.getByText('Sơ đồ đang hiện. Chữ đã gõ được giữ lại.')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Tiếp tục đối chiếu' }))
  expect(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })).toHaveValue('kh-778')
})

test('typed code is kept after close and reopen of the same packages; a new package clears it', async () => {
  function Harness({ candidates }: { candidates: readonly VerifyCandidate[] }) {
    const [open, setOpen] = useState(true)
    return (
      <I18nProvider>
        <MemoryRouter>
          {open ? null : <button type="button" onClick={() => setOpen(true)}>Mở lại</button>}
          <PackageVerify open={open} onOpenChange={setOpen} title="Đối chiếu kiện dỡ tại điểm 1" onVerify={vi.fn()} onManual={vi.fn()} candidates={candidates} />
        </MemoryRouter>
      </I18nProvider>
    )
  }
  const { rerender } = render(<Harness candidates={CANDIDATES} />)
  const dialog = within(screen.getByRole('dialog', { name: 'Đối chiếu kiện dỡ tại điểm 1' }))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), 'kh-778')
  await userEvent.click(dialog.getByRole('button', { name: 'Đóng' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Mở lại' }))
  expect(within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })).toHaveValue('kh-778')

  rerender(<Harness candidates={CANDIDATES.slice(1)} />)
  expect(within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })).toHaveValue('')
})

test('codes sent while the previous one is still with the store wait their turn: none is lost, each goes once, in order', async () => {
  const onVerify = vi.fn()
  const view = (pending: boolean) => (
    <I18nProvider>
      <MemoryRouter>
        <PackageVerify open onOpenChange={vi.fn()} title="Đối chiếu kiện dỡ tại điểm 1" onVerify={onVerify} onManual={vi.fn()} candidates={CANDIDATES} pending={pending} />
      </MemoryRouter>
    </I18nProvider>
  )
  const { rerender } = render(view(false))
  const dialog = within(screen.getByRole('dialog', { name: 'Đối chiếu kiện dỡ tại điểm 1' }))
  const box = dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })
  await userEvent.type(box, 'KT-A-008{Enter}')
  expect(onVerify).toHaveBeenLastCalledWith({ method: 'CODE', code: 'KT-A-008' })
  rerender(view(true))
  // Máy quét kiểu bàn phím: mã mới thay mã vừa gửi (ô đã chọn sẵn) rồi Enter, trong lúc kho chưa trả lời
  await userEvent.keyboard('KT-A-007{Enter}')
  await userEvent.keyboard('KT-A-006{Enter}')
  await userEvent.keyboard('KT-A-006{Enter}')
  expect(onVerify).toHaveBeenCalledTimes(1)
  rerender(view(false))
  await vi.waitFor(() => expect(onVerify).toHaveBeenLastCalledWith({ method: 'CODE', code: 'KT-A-007' }))
  rerender(view(true))
  rerender(view(false))
  await vi.waitFor(() => expect(onVerify).toHaveBeenLastCalledWith({ method: 'CODE', code: 'KT-A-006' }))
  rerender(view(true))
  rerender(view(false))
  expect(onVerify.mock.calls.map(([input]) => input.code)).toEqual(['KT-A-008', 'KT-A-007', 'KT-A-006'])
})

test('a recorded package clears its own code, never the next one already typed while the store was still answering', async () => {
  const view = (props: { candidates?: readonly VerifyCandidate[]; result?: VerifyOutcome | null; pending?: boolean }) => (
    <I18nProvider>
      <MemoryRouter>
        <PackageVerify open onOpenChange={vi.fn()} title="Đối chiếu kiện dỡ tại điểm 1" onVerify={vi.fn()} onManual={vi.fn()} candidates={CANDIDATES} {...props} />
      </MemoryRouter>
    </I18nProvider>
  )
  const { rerender } = render(view({}))
  const box = () => within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })
  await userEvent.type(box(), 'KT-A-008{Enter}')
  rerender(view({ pending: true }))
  await userEvent.keyboard('KT-A-007')
  // Phiên mới về trước (kiện vừa ghi rời danh sách), rồi mới tới lời báo đã ghi
  rerender(view({ pending: true, candidates: CANDIDATES.slice(1) }))
  expect(box()).toHaveValue('KT-A-007')
  rerender(view({ candidates: CANDIDATES.slice(1), result: { tone: 'success', message: 'Đã soạn KT-A-008' } }))
  expect(box()).toHaveValue('KT-A-007')

  // Không gõ gì thêm thì ô trống sẵn cho mã kế tiếp
  await userEvent.keyboard('{Enter}')
  rerender(view({ candidates: [], result: { tone: 'success', message: 'Đã soạn KT-A-007' } }))
  expect(box()).toHaveValue('')
})

test('with a camera, recording a package does not switch back to scanning while the next code is being typed', async () => {
  vi.stubGlobal('BarcodeDetector', class { detect = () => Promise.resolve([]) })
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(() => new Promise(() => undefined)) } })
  onTestFinished(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'mediaDevices')
  })
  const view = (candidates: readonly VerifyCandidate[], pending = false) => (
    <I18nProvider>
      <MemoryRouter>
        <PackageVerify open onOpenChange={vi.fn()} title="Đối chiếu kiện dỡ tại điểm 1" onVerify={vi.fn()} onManual={vi.fn()} candidates={candidates} pending={pending} />
      </MemoryRouter>
    </I18nProvider>
  )
  const { rerender } = render(view(CANDIDATES))
  await userEvent.click(screen.getByRole('tab', { name: 'Gõ mã' }))
  const box = () => within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' })
  await userEvent.type(box(), 'KT-A-008{Enter}')
  rerender(view(CANDIDATES, true))
  await userEvent.keyboard('KT-A-007')
  rerender(view(CANDIDATES.slice(1)))
  expect(box()).toHaveValue('KT-A-007')
})
