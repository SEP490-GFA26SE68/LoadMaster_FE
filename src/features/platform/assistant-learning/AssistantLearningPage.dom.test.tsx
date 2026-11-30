import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { AssistantLearningPage } from './AssistantLearningPage'

/** Kho mẫu không có bảng học (D-20): mở thẳng đường dẫn thì về màn chính của vai trò, không vẽ màn rỗng và không gọi mạng. */
test('without the assistant on the server the screen sends the reader to their home screen', async () => {
  signedInAs('systemSupporter')
  render(
    <I18nProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={['/nen-tang/lumo-hoc']}>
          <Routes>
            <Route path="/nen-tang/lumo-hoc" element={<AssistantLearningPage />} />
            <Route path="/ho-tro" element={<p>Màn chính</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  )
  expect(await screen.findByText('Màn chính')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Lumo học' })).not.toBeInTheDocument()
})
