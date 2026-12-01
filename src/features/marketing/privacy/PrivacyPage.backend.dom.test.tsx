import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { createTranslator, I18nProvider, loadLocale } from '@/lib/i18n'
import { TRIAL_AGREEMENT_HOURS, TRIAL_PURGE_DAYS } from '../legal/legal-facts'
import { PrivacyPage } from './PrivacyPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['contacts', 'assistant', 'driver']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => ['contacts', 'assistant', 'driver'].includes(feature),
}))

/**
 * Liên hệ của khách và trợ lý AI đi tới máy chủ: trang nói đúng các vai trò máy chủ cho đọc (cả quản lý nền tảng), việc trả lời qua Brevo và
 * việc câu hỏi cho trợ lý đi tới nhà cung cấp mô hình AI — không nêu tên nhà cung cấp.
 */
function renderPrivacy() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider source="mock">
          <MemoryRouter initialEntries={['/chinh-sach-bao-mat']}>
            <PrivacyPage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => sessionStorage.clear())
afterEach(() => sessionStorage.clear())

test('with contacts on the server the policy names the three roles the server lets read them, and says replies go out through Brevo', () => {
  renderPrivacy()
  const contact = screen.getByRole('region', { name: 'Form liên hệ' })
  expect(contact).toHaveTextContent(
    'Chỉ Hỗ trợ khách hàng, Quản lý nền tảng và Quản trị hệ thống của đội LoadMaster đọc và xử lý yêu cầu liên hệ.',
  )
  expect(contact).toHaveTextContent('Yêu cầu được gửi tới máy chủ của LoadMaster.')
  expect(contact).toHaveTextContent(/máy chủ gửi email tới địa chỉ bạn nhập qua Brevo/)
  expect(contact).not.toHaveTextContent(/Bản demo này chưa nối máy chủ/)
})

test('signed in through the server, the policy names Keycloak and the trial deadlines, read from the shared constants', () => {
  renderPrivacy()
  const account = screen.getByRole('region', { name: 'Tài khoản và đăng nhập' })
  expect(account).toHaveTextContent('ứng dụng gửi chúng thẳng tới Keycloak')
  // Thoả thuận dịch vụ thử nghiệm chỉ có khi nhóm `billing` nối máy chủ — ở đây chưa
  expect(account).not.toHaveTextContent('ký thoả thuận')
  const retention = screen.getByRole('region', { name: 'Thời gian lưu' })
  expect(retention).toHaveTextContent(
    `Tài khoản dùng thử chưa ký thoả thuận dịch vụ trong ${TRIAL_AGREEMENT_HOURS} giờ thì bị khoá, và bị xoá hẳn ${TRIAL_PURGE_DAYS} ngày sau khi hết hạn dùng thử.`,
  )
  expect(retention).toHaveTextContent('LoadMaster chưa ấn định thời hạn lưu')
})

test('with the AI assistant on the server, the policy says questions go through the server to the AI model provider and lists it as a recipient, without naming it', () => {
  renderPrivacy()
  const assistant = screen.getByRole('region', { name: 'Bản thử trên trang giới thiệu và trợ lý' })
  expect(assistant).toHaveTextContent('máy chủ lưu câu đó cùng cuộc trò chuyện và gửi nó, cùng các lượt trước của cuộc trò chuyện, tới nhà cung cấp mô hình AI của Lumo')
  // Câu cơ bản trả lời ở trình duyệt: máy chủ chỉ đếm mức và chủ đề, không nhận câu hỏi
  expect(assistant).toHaveTextContent('trang chỉ báo máy chủ đếm một lượt gồm mức trả lời')
  expect(assistant).toHaveTextContent('không kèm câu hỏi, mã cuộc trò chuyện hay tài khoản')
  expect(assistant).not.toHaveTextContent('câu bạn gõ không được gửi đi và mất khi tải lại trang')
  // Ô "Mô tả hàng bằng lời" của bản thử cũng gửi mô tả qua máy chủ tới nhà cung cấp mô hình AI
  expect(assistant).toHaveTextContent('mô tả bạn gõ đi tới máy chủ của LoadMaster, và máy chủ gửi nó tới nhà cung cấp mô hình AI của trợ lý để đọc ra số điền vào form')
  const recipients = screen.getByRole('region', { name: 'Bên thứ ba nhận dữ liệu' })
  expect(recipients).toHaveTextContent('Nhà cung cấp mô hình AI của trợ lý Lumo — soạn câu trả lời và đọc mô tả hàng của bản thử')
  expect(document.body).not.toHaveTextContent('Anthropic')
})

test('with the AI assistant on the server, the policy says support staff may review the questions, with email and phone numbers masked, in both languages and without naming the provider', async () => {
  renderPrivacy()
  const assistant = screen.getByRole('region', { name: 'Bản thử trên trang giới thiệu và trợ lý' })
  expect(assistant).toHaveTextContent('Câu hỏi bạn gửi cho Lumo có thể được đội hỗ trợ xem lại để cải thiện câu trả lời; email và số điện thoại trong câu hỏi đã được che.')

  await loadLocale('en')
  const english = createTranslator('en')('privacy.local.assistantReview', { name: 'Lumo' })
  expect(english).toBe('Questions you send to Lumo may be reviewed by the support team to improve its answers; emails and phone numbers in them are masked.')
  expect(english).not.toMatch(/Anthropic/i)
})

test('with drivers on the server, the policy covers proof of delivery, offline copies on the phone and push notifications', () => {
  renderPrivacy()
  const company = screen.getByRole('region', { name: 'Dữ liệu vận hành của công ty' })
  expect(company).toHaveTextContent('tài xế có thể ghi bằng chứng giao hàng bằng ứng dụng điện thoại: ảnh chụp, tên và chữ ký của người nhận')
  const device = screen.getByRole('region', { name: 'Vị trí và camera của thiết bị' })
  expect(device).toHaveTextContent('bản chép của chuyến bị xoá khi đăng xuất')
  const recipients = screen.getByRole('region', { name: 'Bên thứ ba nhận dữ liệu' })
  expect(recipients).toHaveTextContent('Expo và dịch vụ thông báo của Google hoặc Apple')
})

test('with drivers on the server, the policy says the phone app turns GPS on at departure and keeps sending in the background', () => {
  renderPrivacy()
  const device = screen.getByRole('region', { name: 'Vị trí và camera của thiết bị' })
  expect(device).toHaveTextContent('Trên bản web, tài xế tự bật "Dùng GPS thật"; tắt hoặc rời màn chuyến là dừng.')
  expect(device).toHaveTextContent(
    'Ứng dụng điện thoại tự bật GPS khi chuyến đang chạy và vẫn gửi khi khoá màn hình hoặc chuyển ứng dụng; tài xế tắt GPS, rời màn chuyến hoặc đóng hẳn ứng dụng là dừng.',
  )
  expect(device).toHaveTextContent('Thiết bị hỏi quyền định vị trước khi gửi.')
  expect(device).not.toHaveTextContent('Ở bản demo này')
})
