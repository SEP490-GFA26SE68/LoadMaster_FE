import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import pkg from './package.json' with { type: 'json' }
import { defineConfig, normalizePath, type Plugin } from 'vite'
import { resolveSiteUrl, robotsTxt, sitemapXml, withAbsoluteShareImage } from './src/lib/seo/site-files.ts'

// `.claude/` ở gốc repo chứa worktree tạm (bản sao cả repo, có file .html): tạo hay đổi nhánh một worktree làm dev server
// báo tải lại trang hàng loạt. Chỉ bỏ qua `.claude` của chính gốc này — dev server chạy bên trong một worktree vẫn theo dõi
// code của nó (mẫu `**/.claude/**` sẽ khớp cả đường dẫn của worktree đó).
const LOCAL_WORKTREES = `${normalizePath(path.resolve(import.meta.dirname, '.claude'))}/**`

/**
 * Phần SEO của bản build (hàm thuần ở `src/lib/seo/site-files.ts`): `robots.txt` luôn có; `sitemap.xml` và dòng `Sitemap:` chỉ khi
 * bản cài đặt khai `VITE_SITE_URL` — code không viết tên miền nào —, lúc đó ảnh chia sẻ trong `index.html` cũng thành địa chỉ tuyệt
 * đối. Thẻ theo trang (mô tả, canonical, robots) do app ghi lúc chạy (`app/route-title.ts`).
 */
function seoPlugin(): Plugin {
  let siteUrl: string | null = null
  return {
    name: 'loadmaster-seo',
    configResolved(config) {
      siteUrl = resolveSiteUrl(config.env.VITE_SITE_URL as string | undefined)
    },
    transformIndexHtml(html) {
      return withAbsoluteShareImage(html, siteUrl)
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(siteUrl) })
      if (siteUrl !== null) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(siteUrl) })
    },
  }
}

/**
 * `src/domain` chỉ khai hằng, schema và hàm thuần: không dùng tới gì của một tệp thì bỏ cả tệp đó. Không khai thì `import` một hằng số từ
 * `@/domain/models` kéo theo mọi schema và cả zod vào các luồng phụ (worker) không kiểm schema nào.
 */
const treeshake = { moduleSideEffects: [{ test: /[\\/]src[\\/]domain[\\/]/, sideEffects: false }] }

/** Lõi Three.js thành một gói riêng: sửa code của app thì trình duyệt giữ nguyên gói lõi đã lưu, chỉ tải lại phần đổi. */
const threeCore = { name: 'three-core', test: /[\\/]node_modules[\\/]three[\\/]build[\\/]/ }

export default defineConfig({
  plugins: [react(), tailwindcss(), seoPlugin()],
  // Phiên bản của web lấy từ `version` trong package.json — đổi số ở đó, không ở code (`lib/app-version.ts`)
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: { rolldownOptions: { treeshake, output: { codeSplitting: { groups: [threeCore] } } } },
  worker: { rolldownOptions: { treeshake } },
  server: {
    // Vite đã bỏ qua `test-results`; báo cáo Playwright bị xoá/tạo lại giữa các lượt chạy
    // làm watcher trên Windows ném lỗi scandir và dừng dev server của `pnpm test:e2e`.
    watch: { ignored: ['**/playwright-report/**', '**/blob-report/**', '**/docs/reports/**', LOCAL_WORKTREES] },
  },
})
