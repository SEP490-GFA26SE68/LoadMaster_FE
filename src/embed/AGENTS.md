# Luật: bản nhúng cho app điện thoại (`src/embed/`)

Đọc khi sửa code trong `src/embed/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 3 · Cấu trúc thư mục

```
  embed/                bản nhúng cho app mobile (WebView), dựng riêng: `pnpm build:embed` (`vite.embed.config.ts` → `dist-embed/`, đúng hai file
                        tên cố định, không mạng, không biến `VITE_*`). `position/`: khung 3D kho (`PositionViewer showVehicle`) — app gửi lệnh qua
                        `window.__lmEmbed` (DTO thô, `embed-command.ts`), bản nhúng báo `ready` / `shown` / `select` / `unavailable` qua
                        `ReactNativeWebView.postMessage` (`embed-events.ts`); scene dựng bằng chính hàm của web (`embed-view.ts`)
```
