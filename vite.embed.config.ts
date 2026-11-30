import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'

/**
 * Bản nhúng khung 3D kho cho app mobile (`pnpm build:embed`, `src/embed/position`): đúng hai file tên cố định — `position-embed.js` (một
 * IIFE, mọi import động gộp vào, cả từ điển `en`) và `position-embed.css` (phông Archivo nằm trong CSS) — để app chép vào và chạy trong
 * WebView không cần mạng. `envPrefix` riêng: không biến `VITE_*` nào của máy dựng (địa chỉ máy chủ, khoá bản đồ) lọt vào bản nhúng.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  envPrefix: 'LM_EMBED_',
  publicDir: false,
  build: {
    outDir: 'dist-embed',
    emptyOutDir: true,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    reportCompressedSize: false,
    // Phông và ảnh nào cũng thành data URI: trang của WebView không tải gì từ ngoài
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: {
      input: path.resolve(import.meta.dirname, 'src/embed/position/main.tsx'),
      output: {
        format: 'iife',
        codeSplitting: false,
        entryFileNames: 'position-embed.js',
        assetFileNames: 'position-embed[extname]',
      },
    },
  },
})
