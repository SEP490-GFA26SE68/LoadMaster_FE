import '@/index.css'
import { installEmbed } from './EmbedRoot'

/** Điểm vào của bản nhúng khung 3D kho cho app mobile (`pnpm build:embed`): trang của WebView chỉ có `#root` cùng hai file đã dựng. */
function rootElement(): HTMLElement {
  const existing = document.getElementById('root')
  if (existing) return existing
  const created = document.createElement('div')
  created.id = 'root'
  document.body.append(created)
  return created
}

installEmbed(rootElement())
