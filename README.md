<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="design/brand/logo-horizontal-dark.png">
    <img src="design/brand/logo-horizontal.png" alt="LoadMaster" width="380">
  </picture>
</p>

<p align="center"><b>Plan smarter. Load further.</b></p>

<p align="center">Ứng dụng web của LoadMaster: một codebase cho 8 vai trò, từ bàn điều phối tới trang giới thiệu cho khách.</p>

<p align="center">
  <a href="https://github.com/SEP490-GFA26SE68/LoadMaster_FE/actions/workflows/ci.yml"><img src="https://github.com/SEP490-GFA26SE68/LoadMaster_FE/actions/workflows/ci.yml/badge.svg?branch=developer" alt="CI"></a>
  <img src="https://img.shields.io/badge/React-19-006F81?style=flat-square&logo=react&logoColor=white&labelColor=02222D" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-8-006F81?style=flat-square&logo=vite&logoColor=white&labelColor=02222D" alt="Vite 8">
  <img src="https://img.shields.io/badge/TypeScript-6-006F81?style=flat-square&logo=typescript&logoColor=white&labelColor=02222D" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Three.js-r186-006F81?style=flat-square&logo=threedotjs&logoColor=white&labelColor=02222D" alt="Three.js r186">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-006F81?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=02222D" alt="Tailwind CSS 4">
</p>

<p align="center">
  <a href="https://loadmastervn.online">Bản chạy thật</a> ·
  <b>Web</b> ·
  <a href="https://github.com/SEP490-GFA26SE68/LoadMaster_BE">Backend</a> ·
  <a href="https://github.com/SEP490-GFA26SE68/LoadMaster_Mobile">Mobile</a>
</p>

<p align="center">
  <img src=".github/assets/web-planner.jpg" alt="Planner 3D: phương án xếp 132 kiện, bốn vùng điểm giao trên sàn thùng" width="900">
  <br>
  <sub>Planner 3D: 132 kiện của bốn điểm giao, mỗi điểm một vùng trên sàn thùng, phát lại theo thứ tự xếp.</sub>
</p>

## LoadMaster là gì

LoadMaster là hệ thống lập kế hoạch và tối ưu chất xếp hàng hoá 3D cho doanh nghiệp vận tải vừa và nhỏ tại Việt Nam.
Điều phối viên đưa yêu cầu giao vào chuyến, chốt thứ tự điểm giao (giữ nguyên, tự sắp lại hoặc tối ưu tuyến), chạy tối ưu xếp hàng
ra ba phương án và duyệt một phương án.
Nhân viên kho soạn và xếp từng kiện theo phương án đó. Tài xế dỡ đúng hàng ở từng điểm giao. Quản lý công ty theo dõi số liệu và
tính lương. Giao diện tiếng Việt, chuyển sang tiếng Anh ngay trong phiên.

## Hệ thống gồm ba repo

| Repo | Dành cho | Công nghệ |
|---|---|---|
| **[LoadMaster_FE](https://github.com/SEP490-GFA26SE68/LoadMaster_FE) (repo này)** | **Web cho 8 vai trò, trang công khai** | **React 19 · Vite · Three.js** |
| [LoadMaster_BE](https://github.com/SEP490-GFA26SE68/LoadMaster_BE) | API nghiệp vụ và bộ tối ưu xếp hàng 3D | Spring Boot 4 · FastAPI |
| [LoadMaster_Mobile](https://github.com/SEP490-GFA26SE68/LoadMaster_Mobile) | App tài xế, nhân viên kho, điều phối, quản lý | Expo · React Native |

```mermaid
flowchart LR
    web["Web<br/>LoadMaster_FE"]
    mobile["App di động<br/>LoadMaster_Mobile"]
    lms["LoadMasterService<br/>Spring Boot · Java 21"]
    opt["OptimizeService<br/>FastAPI · Python 3.12"]
    kc["Keycloak<br/>realm loadmaster"]
    pg[("PostgreSQL")]
    redis[("Redis")]
    kafka[["Kafka<br/>tối ưu tuyến chạy nền"]]
    goong["Goong<br/>địa chỉ, chỉ đường"]
    brevo["Brevo<br/>email"]
    vnpay["VNPay<br/>thanh toán"]
    expo["Expo Push<br/>thông báo đẩy"]
    ai["Mô hình AI<br/>của trợ lý Lumo"]

    web -- "đăng nhập" --> kc
    mobile -- "đăng nhập" --> kc
    web -- "REST + token" --> lms
    mobile -- "REST + token" --> lms
    lms -- "job tối ưu xếp hàng" --> opt
    opt -- "trừ, hoàn credit" --> lms
    lms -. "kiểm token, quản lý tài khoản" .-> kc
    opt -. "kiểm token" .-> kc
    lms --> pg
    opt --> pg
    lms --> redis
    lms <--> kafka
    lms --> goong
    lms --> brevo
    lms --> vnpay
    lms --> expo
    lms --> ai

    classDef repo fill:#E7FCFD,stroke:#006F81,stroke-width:2px
    class web repo
```

## Làm được gì

<table>
  <tr>
    <td width="50%"><img src=".github/assets/web-compare.jpg" alt="So sánh ba phương án A, B, C của một lần chạy"></td>
    <td width="50%"><img src=".github/assets/web-trips.jpg" alt="Danh sách chuyến nhóm theo ngày chạy"></td>
  </tr>
  <tr>
    <td><sub>Một lần chạy ra ba phương án: tối đa thể tích, cân bằng tải trục, ít dỡ-xếp lại.</sub></td>
    <td><sub>Danh sách chuyến theo ngày chạy, trạng thái và việc cần xử lý.</sub></td>
  </tr>
</table>

| Vai trò | Thiết bị | Việc chính |
|---|---|---|
| Điều phối viên | Máy tính | Lập yêu cầu giao, tạo chuyến, chốt thứ tự điểm giao (tự sắp hoặc tối ưu tuyến), chạy tối ưu xếp hàng (ba phương án A · B · C), chỉnh tay trong Planner 3D, duyệt; giám sát xe đang chạy, xử lý sự cố, đổi thứ tự điểm; duyệt xác nhận tay của kho và tài xế; in nhãn QR |
| Nhân viên kho | Máy tính bảng | Quản lý kho kiện (thêm, nhập file `.xlsx`), loại kiện, khách gửi hàng; soạn hàng, xếp từng kiện theo phương án kèm khung 3D vị trí, báo thiếu, báo kiện hỏng; xe đang ở kho |
| Tài xế | Điện thoại | Chuyến của tôi, xuất phát, đã đến, dỡ bằng quét QR / gõ mã / xác nhận tay, báo sự cố, giờ đến dự kiến so hạn giao (app mobile là bản chính) |
| Quản lý công ty | Máy tính | Bảng điều khiển theo kỳ, biểu đồ, xuất báo cáo; kho bãi; bảng lương tài xế, điều phối, kho; xem chuyến và phương án chỉ đọc; gia hạn giao khi sự cố được chuyển lên |
| Quản trị công ty | Máy tính | Người dùng của công ty, nhật ký, gói cước và credit, thanh toán, thông tin công ty |
| Quản trị hệ thống | Máy tính | Công ty, người dùng mọi công ty, nhật ký, ma trận quyền, liên hệ của khách, đơn dùng thử, số liệu và nội dung học của trợ lý Lumo |
| Quản lý nền tảng | Máy tính | Danh mục gói cước, lịch sử gói, công ty, đơn dùng thử |
| Hỗ trợ khách hàng | Máy tính | Yêu cầu hỗ trợ của mọi công ty, liên hệ của khách, duyệt câu trả lời của Lumo |

Thêm vào đó:

- **Trang công khai** cho khách chưa có tài khoản: giới thiệu (`/gioi-thieu`, khung 3D chuyến mẫu tính ngay trên trình duyệt, "Thử với
  hàng của bạn"), bảng giá, phương án mẫu 3D, chính sách bảo mật, điều khoản sử dụng, form liên hệ. Đăng ký dùng thử và tự đăng ký trả
  phí khi nối máy chủ.
- **Trợ lý AI Lumo** trong ứng dụng và trên trang công khai khi nối máy chủ: trả lời theo màn đang mở, mở màn giúp người dùng, soạn thẻ
  đề xuất (đưa yêu cầu vào chuyến, tối ưu tuyến, chạy tối ưu, duyệt) mà người dùng bấm xác nhận mới chạy. Ở kho mẫu, Lumo trả lời bằng bộ
  câu soạn sẵn.
- **Planner 3D** (Three.js, InstancedMesh): 1.000 kiện dưới 100 draw call, bốn kiểu thân xe tải và bốn dáng van, dải vùng điểm giao, trọng
  tâm hàng, tải trục trước / sau, chỉnh tay có kiểm ràng buộc ngay khi thả kiện, phát lại theo thời gian thật ước tính.

<p align="center">
  <img src=".github/assets/web-landing.jpg" alt="Trang giới thiệu với khung 3D chuyến mẫu" width="900">
  <br>
  <sub>Trang giới thiệu: bộ tối ưu mô phỏng xếp chuyến mẫu 366 kiện ngay trên trình duyệt.</sub>
</p>

## Kiến trúc của repo

```text
src/domain                 logic nghiệp vụ thuần theo Build Spec: hình học (cm, kg), 6 hướng đặt, ràng buộc trả mã lỗi, tải trục, vùng điểm giao
src/services/optimization  interface OptimizationService; bộ tối ưu mô phỏng tất định chạy trong Web Worker
src/lib/mock-db            kho dữ liệu mẫu trong bộ nhớ, cách ly theo công ty như backend, đồng bộ giữa các tab
src/lib/api-client.ts      nơi duy nhất gọi fetch tới backend: token, phong bì lỗi, ApiError có mã
src/features/<màn>         <màn>-api.ts (biết nguồn dữ liệu) → hook TanStack Query → component
src/features/viewer3d      toàn bộ Three.js; một SceneCanvas dùng chung cho Planner, kho, tài xế, trang giới thiệu
src/lib/i18n               từ điển vi / en tự viết; thiếu key là lỗi TypeScript
```

Mỗi nhóm chức năng nối backend riêng: `-api.ts` hỏi `usesBackend('<nhóm>')` rồi gọi máy chủ hoặc kho mẫu; hook và component không đổi.
Nhờ vậy dev, CI và E2E chạy trọn bộ mà không cần backend.

## Chạy trên máy

Cần Node ≥ 22 và pnpm ≥ 11.

```bash
pnpm install --frozen-lockfile
pnpm dev                 # http://localhost:5173, kho mẫu
```

Ở kho mẫu, màn đăng nhập có danh sách tài khoản dùng thử chia theo nền tảng và từng công ty (mật khẩu chung `loadmaster`):

| Vai trò | Email | Màn chính |
|---|---|---|
| Quản trị hệ thống | `quantri@loadmaster.vn` | `/nen-tang/cong-ty` |
| Quản lý nền tảng | `nentang@loadmaster.vn` | `/nen-tang/goi` |
| Hỗ trợ khách hàng | `hotro@loadmaster.vn` | `/ho-tro` |
| Quản trị công ty | `qtcongty@loadmaster.vn` | `/nguoi-dung` |
| Quản lý công ty | `quanly@loadmaster.vn` | `/tong-quan` |
| Điều phối viên | `dieuphoi@loadmaster.vn` | `/chuyen` |
| Nhân viên kho | `kho@loadmaster.vn` | `/kho` |
| Tài xế | `taixe@loadmaster.vn` | `/tai-xe` |

Các tài khoản công ty ở trên thuộc Công ty TNHH Vận tải Long Bình. Công ty thứ hai, Giao nhận Phương Nam, có đủ năm vai trò công ty với
đuôi `@phuongnam.vn`. Thêm `?lang=en` để xem bản tiếng Anh, `?toc-do=60` để đồng hồ của kho mẫu chạy nhanh 60 lần khi demo giám sát.

### Chạy với backend

1. Chạy backend theo hướng dẫn của [LoadMaster_BE](https://github.com/SEP490-GFA26SE68/LoadMaster_BE) (API `http://localhost:8080`,
   Keycloak `http://localhost:8180`).
2. Ở Keycloak, client `loadmaster-web` của realm `loadmaster` bật **Direct Access Grants** để form đăng nhập của app lấy token ngay. Chưa
   bật thì app tự chuyển sang trang đăng nhập của Keycloak (PKCE) rồi quay về.
3. Chép `.env.example` thành `.env.local`, đặt `VITE_AUTH_SOURCE=keycloak`.
4. `pnpm dev` rồi mở đúng `http://localhost:5173` (origin backend cho phép).

## Cấu hình

| Biến | Nghĩa | Mặc định |
|---|---|---|
| `VITE_AUTH_SOURCE` | `mock` (kho mẫu) hoặc `keycloak` (đăng nhập bằng máy chủ) | `mock` |
| `VITE_API_URL` | Địa chỉ LoadMasterService | `http://localhost:8080` |
| `VITE_API_FEATURES` | Nhóm nối máy chủ khi đăng nhập Keycloak: `all`, `none` hoặc danh sách (`trips`, `packages`, `warehouse`, `driver`, `monitoring`, `billing`, `assistant`, `payroll`…) | `all` |
| `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID` | Keycloak của backend | `localhost:8180` · `loadmaster` · `loadmaster-web` |
| `VITE_GOONG_MAPTILES_KEY` | Khoá map tiles Goong cho bản đồ. Trống: bản đồ vẽ sơ đồ tuyến, không nền | trống |
| `VITE_SITE_URL` | Tên miền công khai, bật `canonical`, ảnh chia sẻ tuyệt đối và `sitemap.xml` | trống |

Mẫu đầy đủ ở [`.env.example`](.env.example). Khoá chỉ đặt trong `.env.local` (đã nằm trong `.gitignore`).

## Kiểm thử

```bash
pnpm lint          # oxlint
pnpm build         # tsc -b + vite build
pnpm test          # Vitest: unit (node) + DOM (jsdom)
pnpm test:e2e      # Playwright trên desktop / tablet / phone
pnpm test:bench    # cổng ngân sách hiệu năng của bộ kiểm ràng buộc
```

CI gần nhất trên `developer` (08/12/2026, commit `340865f`): lint, kiểm kiểu, build xanh; Vitest **5.800 test** trong 653 file;
Playwright **225 test** chia 8 máy chạy song song.

## Triển khai

- Đẩy lên `main` thì workflow [CD](.github/workflows/cd.yml) vào máy chủ production qua SSH, kéo `main`, build lại container Nginx phục vụ
  bản build tĩnh và khởi động lại. Bản chạy thật: <https://loadmastervn.online>.
- `pnpm build:embed` dựng riêng bản nhúng khung 3D cho app mobile (WebView), ra `dist-embed/`.

## Làm việc trên repo

| Nhánh | Dùng làm gì |
|---|---|
| `main` | Bản đã nghiệm thu, tự deploy production; vào bằng pull request |
| `developer` | Nhánh phát triển hằng ngày |
| `feat/**`, `fix/**` | Một việc một nhánh, gộp về `developer` |

- CI chạy lint, kiểm kiểu, build, unit và E2E cho cả bốn kiểu nhánh. Commit theo Conventional Commits.
- Luật của repo (design token, luật thành phần, quy ước 3D, nối backend, cách viết test) nằm ở [AGENTS.md](AGENTS.md). Hai trang tài liệu
  giao diện chạy trong app: `/kieu-dang` và `/thanh-phan`.

<p align="center"><sub>LoadMaster · SEP490 · GFA26SE68</sub></p>
