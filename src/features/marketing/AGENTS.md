# Luật: trang công khai (`src/features/marketing/`)

Đọc khi sửa code trong `src/features/marketing/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Trang công khai** `/gioi-thieu` (giới thiệu + form liên hệ), `/bang-gia`, `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung` và `/phuong-an-mau` (`features/marketing`,
  hằng `PUBLIC_HOME`, `PUBLIC_PRICING`, `PUBLIC_PRIVACY`, `PUBLIC_TERMS`, `PUBLIC_SAMPLE_PLAN` ở `auth/landing.ts`) nằm **ngoài** `RequireAuth`, không đòi quyền nào; người đã đăng nhập vẫn mở được (nút "Vào ứng dụng" thay "Đăng nhập"). Gốc
  `/` (`RootLandingPage`): khách sang `/gioi-thieu` (giữ query và neo), người đã đăng nhập sang màn chính của vai trò, lúc đang mở lại phiên Keycloak chưa quyết gì; mở trang khác khi chưa đăng
  nhập vẫn về `/dang-nhap` (nhớ trang đó). **Hai trang pháp lý** dùng chung khung `marketing/legal/` (`LegalPage`: dải trời có bộ chuyển hai
  tài liệu, ngày "Cập nhật lần cuối" và nút in; tóm tắt; mục lục dính từ 1.024 px với `aria-current`, hẹp hơn là `<details>` thu gọn; mục đánh
  số có neo, chữ 16 px, dòng khoảng 75 ký tự; hai thẻ cuối "Đọc cùng" — trang kia — và "Còn câu hỏi?" — form liên hệ; không nút chính; bản in
  bỏ đầu trang, chân trang, trợ lý, mục lục). **Chính sách bảo mật** `/chinh-sach-bao-mat` (`marketing/privacy/`, nhánh từ điển `privacy`):
  mười hai mục, **Điều khoản sử dụng** `/dieu-khoan-su-dung` (`marketing/terms/`, nhánh `terms`): mười một mục. Mỗi câu nói đúng điều mã hôm
  nay làm và chọn theo nguồn đang chạy (máy chủ hay bản demo: `usesBackend(…)`, `REGISTRATION_CAPABILITIES`, `backendConfig.authSource`) —
  người đọc yêu cầu liên hệ theo `CONTACT_READER_ROLES` (`contacts/contact-readers.ts`: máy chủ cho thêm quản lý nền tảng), máy chủ trả lời
  qua email (Brevo), email của máy chủ khi đăng ký, VNPay khi thanh toán thật, Goong khi tìm địa chỉ và tính tuyến, nhà cung cấp mô hình AI của trợ lý — không nêu tên, chủ dự án chốt 28/11 — khi trợ lý AI nối máy chủ (nhóm `assistant`: câu hỏi cho Lumo và mô tả hàng của bản thử; câu hỏi đó có thể được đội hỗ trợ xem lại ở màn Lumo học, email và số điện thoại đã che — một câu riêng của mục "Bản thử trên trang giới thiệu và trợ lý"), Expo cùng dịch vụ thông báo của Google / Apple khi máy chủ bật thông báo đẩy của app điện thoại, bằng chứng giao hàng và bản chép offline của app điện thoại (nhóm `driver`); dấu tích đồng ý chỉ để
  form cho gửi, không gửi đi. Mọi số là tham số từ hằng của code (credit, kỳ gói, ngưỡng sắp hết credit từ `BILLING_CONSTANTS`; hạn ký thoả
  thuận dùng thử, ngày xoá và ngày cập nhật ở `legal/legal-facts.ts`). Hạn lưu trữ chỉ nói thứ code có (dùng thử: khoá sau 72 giờ, xoá 30 ngày
  sau khi hết hạn); dữ liệu khác trên máy chủ ghi "chưa ấn định". Không pháp nhân, địa chỉ, mã số thuế, email hay cam kết tuân thủ nào chưa
  có — hỏi về dữ liệu đi qua form liên hệ; thông tin liên hệ chỉ hiện khi `SITE_INFO` có giá trị. Sửa luật thu hay lưu dữ liệu (ô của form,
  nơi lưu phiên, bản đồ, GPS), giá credit hay luật gói thì sửa trang tương ứng và `LEGAL_UPDATED_AT` cùng lúc.
- **Đầu trang công khai** (`PublicHeader`, dải trời dính trên cùng): mục của trang thành hàng từ 1.024 px với chuột, từ 1.366 px trên máy cảm
  ứng (điều khiển 56 px: ở 1.024–1.365 px hàng mục đè lên nút ngôn ngữ khi có nút đăng ký) — nơi bốn mục vừa cả hai ngôn ngữ —, hẹp hơn thì gom
  vào nút menu `PublicNavMenu` (40 px, 56 px trên máy cảm ứng, mỗi mục 56 px; chọn một mục thì focus tới tiêu đề của phần đó, không về nút menu).
  Hàng mục nằm trong khay kính `.glass-nav` có chỉ báo trượt `.glass-follow` (`components/useGlassFollow`): chỉ báo đứng ở trang đang mở,
  và trên `/gioi-thieu` ở phần đang đọc (`useHeaderScroll`, `data-active` — chỉ là hình, không `aria-current`). Qua khỏi khối mở đầu thì
  đầu trang đặc lại (`data-scrolled`, `public-header.css`); trang giới thiệu có vạch tiến độ cuộn 2 px (`PublicPage progress`,
  `.landing-progress`), trang khác không. Để đủ chỗ cho nút đăng ký: lề mục 8 px tới dưới 1.536 px, khe giữa các nhóm 12 px và khe giữa các
  nút 8 px tới dưới 1.280 px. `e2e/public-header.spec.ts` đo đầu trang của khách **có nút đăng ký** ở 360 → 1.440 px, vi / en, chuột / cảm
  ứng (không điều khiển nào tràn khỏi hàng, chồng nhau hay xuống dòng; trang không cuộn ngang) — spec trả lời thay dev server cho module
  `registration-capabilities.ts`, nên dời hay đổi tên module đó thì sửa spec. Đổi mốc, nhãn hay lề ở đầu trang thì chạy lại spec này. Ngôn ngữ là `LanguageSwitch` từ 640 px, hẹp hơn là `LanguageMenu`; logo có vùng bấm 48 px (56 px cảm ứng). Trang có liên kết "Bỏ
  qua tới nội dung chính" (chỉ hiện khi nhận focus; đưa focus vào `<main>` mà không đổi neo). Tới một phần qua neo thì tiêu đề `<h2>` của phần
  nhận focus (`useHashScroll`; neo mã hoá hỏng như `#%` coi như không có neo). Điều khiển trên dải trời của các trang công khai và màn đăng nhập
  (nút chính, nút kính, nút về, "Đăng nhập") ghép `SKY_FOCUS` (`components/sky-focus.ts`): vòng focus `--cyan-300` thay `--primary` ngay ở
  `className`, không đổi biến thể của `Button`, nên màn trong khung ứng dụng giữ nguyên. Điều khiển của khung 3D trang giới thiệu cũng ghép
  `SKY_FOCUS`, 44 px (56 px cảm ứng). Chip và nhãn nhỏ của trang giới thiệu và Bảng giá ghép `PUBLIC_TOUCH_TAG` (`public-chrome.ts`): chữ 16 px, xuống
  dòng được trên máy cảm ứng.
- **Trang giới thiệu** `/gioi-thieu`: khối mở đầu tối `.landing-cinema` (tiêu đề, nút chính "Nhận tư vấn" tới `#lien-he` — khi nối backend
  cho khách chưa đăng nhập là "Đăng ký trải nghiệm", mục "Đăng ký công khai" ở trên —, nút kính "Thử với hàng của bạn" tới `#thu-ngay`,
  khung 3D chuyến mẫu,
  dải "Ba chuyện quen thuộc của một chuyến hàng" `LandingProblems` — ba chuyện, mỗi chuyện kèm việc ứng dụng làm thật, không số —, dải "Vì sao
  xếp tay không xuể" (mục dưới)) · "Một chuyến hàng trên LoadMaster" `#cach-hoat-dong` (mục dưới) · "Một chuyến, bốn màn" `#vai-tro` (mục
  dưới) · "Thử với hàng của bạn" `#thu-ngay` (mục dưới) · Gói cước `#goi-cuoc` (cùng truy vấn
  với Bảng giá; gói mang cờ tạm được nói bằng **một câu** dưới tiêu đề kèm tên các gói đó — `landing.plans.provisional` —, không nhãn trên
  từng thẻ, Bảng giá cũng vậy — câu nằm dưới lưới thẻ) · Hỏi đáp `#hoi-dap` (`marketing/faq/`: sáu chủ đề của trợ lý Lumo `FAQ_TOPICS` — câu hỏi là `chip`, câu trả lời và liên kết
  là `TopicAnswer` với cùng `useAssistantContext`, không chữ riêng; mỗi câu một `<details>` gốc, dòng câu hỏi 44 px, 56 px trên máy cảm
  ứng, mũi tên xoay bằng CSS và không quay khi giảm chuyển động) · dải liên hệ tối `.landing-closing` `#lien-he` · chân trang. Menu đầu
  trang bốn mục (`PUBLIC_LINKS`: Cách hoạt động, Thử ngay — tới `#thu-ngay`, neo ở module thuần `try/try-anchor.ts` —, Bảng giá, Liên hệ) —
  Hỏi đáp mở từ chân trang. Cả trang nằm trong
  `RevealProvider`: chữ và thẻ hiện ra **một lần** khi cuộn tới (`features/marketing/reveal`, mục 8). Trên điện thoại cảm ứng 390 px cả trang
  không quá 14 màn hình (đo 20/11/2026: 13,7 tiếng Việt, 14 tiếng Anh): dưới 640 px các phần sáng và dải liên hệ có lề trên dưới 32 px, câu mô
  tả dưới tiêu đề phần 16 px (`SectionHeading`), thẻ gói lề 16 px, hai nút mở đầu cách nhau 8 px để cùng một hàng.
- **"Vì sao xếp tay không xuể"** (`marketing/why/`, `LandingWhy`, cuối `.landing-cinema`): khách chọn số điểm giao (thanh kéo gốc, 1–8) và
  số kiện (nhóm radio, mốc cuối là 366 kiện của chuyến mẫu); trang đếm tại chỗ số thứ tự đi qua các điểm (n!) và số cách chọn hướng đặt (6^k)
  — phép đếm thuần `why-count.ts`, có test, không phải số đo; số lớn viết "≈ a × 10^b" kèm số chữ số, trình đọc màn hình đọc thành lời. Không
  nút chính. Cao tối đa 520 px ở 390 px.
- **"Tính thế nào?"** (`components/HowComputed` — nút `aria-expanded` mở danh sách nhãn + câu, chữ nút ở `common.howComputed`; `marketing/how/`: `PlanHow` + `how-entries.ts` dựng câu từ số của **chính lần chạy**, nhánh từ điển `landingHow`): dưới số của khung 3D mở đầu, thẻ phương án và tab Tải trục của bản thử, và trang
  `/phuong-an-mau`. Câu nói công thức bằng lời thường kèm số đã tính; số nào phương án không có (xe không trục, một điểm giao) thì bỏ dòng.
  Không tên thuật toán. Giả định của bản thử cũng nằm ở đây thay cho đoạn văn.
- **Khung 3D chuyến mẫu** (`LandingStage`; Three.js chỉ ở `viewer3d/LandingStageViewer` và `viewer3d/landing/`, tải lười): bộ tối ưu mô phỏng tính
  chuyến mẫu 366 kiện, bốn điểm giao ngay trên trình duyệt (Web Worker khi có), không backend, không credit: **một lần chạy ba phương án**
  (`optimizeCandidates`, `landing-plans.ts`). **Các trang công khai không hiện nhãn MOCK RESULT** (quyết định của chủ sản phẩm 19/11/2026): câu mô
  tả khung và câu nguồn dưới bảng ba phương án nói số do bộ tối ưu mô phỏng tính. Dưới khung là bộ chọn **"Một lần chạy, ba phương án"**
  (`StagePlans`): ba nút 56 px (`aria-pressed`, tên "Phương án A — Gọn nhất"), dưới nút là số của phương án đang chọn (`FIGURE_ORDER`: chiều dài
  dùng, chồng lấn điểm giao, chiều cao trọng lượng, xếp được — `usePlanFigures`); chưa tính xong thì cùng bố cục, chỉ nhãn và vạch giữ chỗ. Bảng so các phương án nằm ở
  chặng đầu của "Một chuyến hàng". Giá trị tốt nhất đánh dấu trung tính như màn So sánh
  (`lib/plan-metric-rows.ts`: in đậm + nhãn xám "Tốt nhất"; số bằng nhau hay thiếu ở một phương án thì không đánh dấu).
  Mặc định là B, Gom theo điểm giao (`DEFAULT_PLAN`); chọn phương án khác thì xe xếp lại theo nó từ pha xếp (`replayFrom(LOADING_AT)`), giảm chuyển động thì đổi ngay sang thùng đầy.
  Mọi số trên bộ chọn là của lần chạy. Cảnh là một sân kho thu nhỏ — xe, sàn
  dock, bốn làn chờ theo màu điểm giao, nhà kho — chỉ để minh hoạ, không chữ, không số. Mỗi kiện của lần chạy là **đúng một hộp**: chờ ở làn của điểm
  giao mình tới bước xếp của nó thì rời làn và hiện trong thùng (`laneSlots`); kiện chưa xếp được ở lại làn. Chuyện chạy **một lần**, khoảng 24 giây
  (`STORY_MS`, kịch bản thuần ở `viewer3d/landing/story-timeline.ts`), theo đồng hồ `story-clock` (mỗi nhịp tiến tối đa 250 ms): nhập kiện 0–2 s →
  tối ưu 2–4 s → xếp 4–9 s (`fillStep`, `LANDING_FILL_MS`) → xếp xong, chờ xuất phát → xuất phát 11–15 s: cửa thùng
  đóng, khói ở ống xả, xe lăn bánh 1,3 m (`DEPART_M`) về phía đầu xe, nhún một nhịp → tới điểm 1 15–19 s: khung tối dần, thẻ "Tới điểm 1 ·
  <tên>" giữa khung (`StageArrival`, DOM, `aria-hidden` — thẻ chuyến đã nói điều đó), sáng lại, xe lùi vào chỗ dỡ, cửa mở → dỡ 19–23 s: chỉ kiện
  của điểm 1 rời thùng theo `unloadingOrder` của phương án, thành chồng ở làn của điểm 1; khung 3D dùng `deriveSceneSemantics` kiểu `unloading`
  (kiện đã dỡ ẩn, điểm khác mờ — không thêm draw call) → đã giao điểm 1 (23–24 s). Số của điểm 1 (số kiện của điểm, số kiện phải dời để lấy ra
  theo `checkStopReorder`, đoạn thùng hàng của điểm đó chiếm — `firstStopFacts`, trên phương án B) nằm ở chặng "Tại điểm giao". "Xếp lại" đưa xe về chỗ cũ và chạy lại từ đầu.
  Bắt đầu khi khung đã vẽ, phương án đã tính, khung lộ ít nhất 40 % và trang đã mở 1,2 giây; giữ lại khi
  khung lộ dưới 20 %, khi tab ẩn, hoặc khi người xem bấm. Giữ lại chỉ dừng khung 3D: câu Lumo đang gõ vẫn gõ xong; chỉ nút tạm dừng làm chữ đứng
  lại. Một nút ba trạng thái "Tạm dừng" / "Tiếp tục" / "Xếp lại" (một phần tử, focus giữ nguyên, bề
  rộng giữ chỗ cho cả ba chữ). Ba góc nhìn: Toàn cảnh, Thùng xe (mặc định dưới 768 px), Nhìn từ trên; camera không tự đổi khi chuyện
  chạy. Thẻ chuyến: hai chip đầu chỉ có ở trang giới thiệu, xám trung tính: "Đang tính phương án mẫu…" (chấm quay), rồi "Đã tính phương án"
  (vòng rỗng: chờ kho; không trùng chip trạng thái nào của ứng dụng). Sau đó là đúng chip của ứng dụng: `StatusBadge` Đang xếp hàng kèm
  `TripSubStatusTag` "Đang xếp n / 366" và "Xếp xong — chờ xuất phát"; xe rời kho thì `StatusBadge` Đang vận chuyển kèm nhãn "Đã rời kho" →
  "Tới điểm 1" → "Đang dỡ n / tổng ở điểm 1" → "Đã giao điểm 1" (`landingStage.*`, chỉ trang giới thiệu dùng); không có chip Đã lập kế hoạch vì chuyến mẫu không có tuyến. Giảm chuyển
  động: dừng ngay ở xếp xong (`READY_AT`) — xe đứng chỗ cũ, cửa mở, không lăn bánh, không khói, không dỡ, không nút. Sân kho tốn tối đa ba
  draw call; khung nghỉ ≤ 40 ở mọi tier (`e2e/landing-story.spec.ts`). Lúc tải: hình `DioramaPoster` (SVG, cùng góc nhìn, không số). Không WebGL, không tạo được ngữ cảnh, bật tiết kiệm dữ liệu, lỗi tải, mất ngữ cảnh,
  hoặc tab đang hiện 15 giây mà chưa có khung hình đầu (tab ẩn không tính giờ): `CargoArtwork` kèm Lumo `point` nói một câu, không số nào; `useStageGate` biết trước thì không tải Three.js, không chạy bộ tối ưu. Cổng chỉ mở khi khung cách khung nhìn không quá 250 px
  **và** trình duyệt rảnh: điện thoại (khung nằm dưới chữ) hay khách mở thẳng một neo bên dưới thì chưa tải Three.js.
  `useStageGate` còn chờ khung vào gần khung nhìn (IntersectionObserver, lề 250 px) rồi mới thử WebGL, tải Three.js và chạy bộ tối ưu; tiêu đề và
  câu mô tả vẽ ngay, không chờ phần 3D. Câu mô tả khung
  (`landing.stage.caption`) là `sr-only`, nối bằng `aria-describedby`; canvas `aria-hidden`.
- **Số trên trang giới thiệu** đều có nguồn, mỗi số kèm câu nguồn: số dưới bộ chọn của khung 3D, bảng ba phương án và số của điểm 1 ở "Một
  chuyến hàng" — đều của lần chạy mẫu vừa tính; hai số cố định cạnh bảng — credit một lần chạy (`BILLING_CONSTANTS.optimizationCost`) và cổng
  bench 1.000 kiện, đủ ba phương án, dưới 1 giây (chép từ `services/optimization/mock-optimization.bench.ts`; đổi cổng thì sửa `JourneyPlans`
  cùng lúc); giá và credit từ danh mục gói. Không lời khen, logo khách hay thống kê sử dụng.

## Mục 3 · Cấu trúc thư mục

```
    marketing/          bốn trang công khai ngoài `RequireAuth`: giới thiệu `/gioi-thieu` (kèm form liên hệ của khách `ContactForm`), bảng giá
                        `/bang-gia`, chính sách bảo mật `privacy/` (`PrivacyPage`, `/chinh-sach-bao-mat`) và điều khoản sử dụng `terms/`
                        (`TermsPage`, `/dieu-khoan-su-dung`) trên khung pháp lý chung `legal/` (`LegalPage`, `LegalHeader`, `LegalToc`,
                        `LegalFooterCards`, `useActiveSection`, số dùng chung `legal-facts.ts`); Hỏi đáp `faq/` (`LandingFaq`,
                        chủ đề `faq-topics.ts`, JSON-LD `FaqStructuredData`); khung chung `PublicPage` (đầu trang `PublicHeader`, chân trang `PublicFooter` + `footer/`, cuộn tới neo
                        `useHashScroll`); khung 3D chuyến mẫu `LandingStage` (cổng `useStageGate`, phần 3D ở `viewer3d/LandingStageViewer`);
                        "Ba chuyện quen thuộc" `LandingProblems`; "Một chuyến hàng" `journey/` (`LandingJourney`, thùng xe `JourneyTruck`,
                        hình học + tiến độ thuần `journey-model.ts`, `useJourneyProgress`, `useJourneySample`); "Vì sao xếp tay không
                        xuể" `why/` (`LandingWhy`, phép đếm `why-count.ts`); "Một chuyến, bốn màn" `roles/` (`LandingRoles`, khung
                        `DeviceFrame`, bốn màn thu nhỏ, số mẫu `roles-model.ts`); "Thử với hàng của bạn"
                        `try/` (`LandingTry`, luật form `try-form.ts`, request `try-request.ts`, số của các phương án `try-outcome.ts`,
                        `try-api.ts` → `useTryRun`; ô mô tả bằng lời `TryDescribe`, `try-extract-api.ts` → `useTryExtract`, giá trị
                        điền form `try-extract-values.ts`);
                        chữ và khối hiện một lần `reveal/` (`RevealProvider` — một IntersectionObserver —, `Reveal`, `RevealWords`,
                        `FlowHeading`, `LineRise`, `TextRibbon`, `Odometer`, `LumoSays`, `split-text.ts` thuần, `reveal.css`); trợ lý "Hỏi Lumo"
                        `assistant/` (nút mở `AssistantLauncher`, khung chat lười `AssistantPanel`, bộ câu trả lời `assistant-kb.ts` + khớp
                        `assistant-match.ts` + định tuyến `assistant-route.ts` + tính gói `assistant-advisor.ts` thuần, `assistant-api.ts`, `assistant-session.ts`; nút của Planner
                        `PlannerAssistant` + cầu nối thuần `viewer-bridge.ts`; nút trên thanh màn cảm ứng kho, tài xế `TouchAssistant`)
```

## Mục 8 · Chuyển động

**Trang giới thiệu** (`features/marketing/reveal`; token `--dur-reveal`, `--dur-reveal-long`, `--dur-odometer`, `--dur-pose`,
`--reveal-rise`, `--stagger-word`, `--stagger-item` ở `index.css`): chuyển động chỉ bật khi có `IntersectionObserver`, `matchMedia` và
người xem không chọn giảm chuyển động (`data-motion="on"`; `/bang-gia` cũng bọc `RevealProvider`); tắt, hay nằm ngoài `RevealProvider`, thì mọi thứ ở trạng
thái cuối ngay từ đầu và DOM là chữ thường — **không bao giờ có nội dung ẩn chờ chuyển động**. Mỗi cổng mở một lần khi khối vào khung
nhìn (ba ngưỡng 0, 0,07, 0,15; khối cao hơn khung nhìn dùng `Reveal at={0.07}`), cuộn ngược không chạy lại; phần tử nhận focus và trang in
hiện ngay trạng thái cuối. Chữ tách để chuyển động (`split-text.ts`) giữ tên truy cập: một bản `sr-only` và một bản `aria-hidden` — test
vẫn đọc tiêu đề bằng `exact: true`. Đoạn văn dài nhô lên cả khối (`RevealWords mode="ink"`), không tô từng từ; hiệu ứng mới trên chữ chỉ
dùng opacity / transform. Mỗi chuyển động tự chạy xong trong 1,5 giây; chuyển động theo cuộn không tự chạy.

**Bảng giá** (`pricing.css`): chuyển động chính là lượt xếp kiện — lần đầu khu thẻ vào khung nhìn (cổng `RevealProvider` trên lưới,
`useTruckPhase` của `PricingPage`), ba thùng lần lượt nhận kiện rơi từ trên vào theo thứ tự xếp; sau đó kéo thanh thì kiện mới hiện trong
220 ms, kiện cũ không chạy lại (mỗi kiện chốt cách hiện lúc dựng, `PlanTruck`). Không còn `Reveal` rải rác trên thẻ hay khối "Gói nào cũng
có". Chip hạng Toàn diện AI có ánh lấp lánh quét một lần (1,1 s) khi khu thẻ hiện ra và mỗi lần rê chuột lên thẻ. **Viền gradient AI xoay và
WCAG 2.2.2** (chủ sản phẩm muốn viền xoay liên tục, 05/12/2026): viền là hoạ tiết trang trí mảnh (3 px), không mang thông tin; nó chỉ xoay
(9 s một vòng, chậm, đều) khi **thẻ ở trong khung nhìn** (`data-in-view`, ra khỏi khung nhìn là dừng) **và** người xem không chọn giảm chuyển
động; **rê chuột hay focus vào trong thẻ thì đứng yên** (đang đọc giá, đang bấm nút thì không có gì chạy cạnh chữ); tab ẩn thì trình duyệt tự
dừng. Đây là lựa chọn có chủ ý: theo đúng chữ của 2.2.2, chuyển động tự chạy quá 5 giây cần một cách dừng bền (nút); ở đây cách dừng là giảm
chuyển động của hệ điều hành, rê chuột / focus, hoặc cuộn thẻ khỏi khung nhìn — chưa có nút dừng riêng. Có phản hồi về khả năng truy cập thì
thêm nút "Dừng hiệu ứng" hoặc đổi về quay một vòng.

## Mục 9 · Dữ liệu dùng chung và tối ưu

  Không vào chuông: số yêu cầu Mới nằm ở dòng số đếm của màn. **Email** của khách theo một luật cho form và kho (`isContactEmail`, định dạng email
  của zod): `?`, `&`, `=`, `%` không qua được, nên email không chèn được người nhận hay tiêu đề vào liên kết `mailto:` của khung xử lý (liên kết
  còn mã hoá phần trước và sau `@`, `mailtoHref`). `CONTACT_INVALID` nói tên mục bằng lời người dùng (`contacts.fields`). **Trang công khai**
  (`features/marketing`, lối vào ở mục 1): bảng giá đọc gói đang bán (`listPublicPlans`, khoá `['billing', 'plans', 'public']` — sửa danh mục gói
  làm mới cả nó), số cột theo số gói (tối đa ba, mỗi hạng một gói đang bán) để không hàng nào lẻ một thẻ. **Tên gói trên mọi chỗ công khai**
  (Bảng giá, Gói cước của trang giới thiệu, ô "Gói quan tâm" của form liên hệ, câu của trợ lý) là tên theo hạng ở từ điển (`publicPlanName`,
  `pricing.planNames`: "Gói Cơ bản" / "Gói Chuyên nghiệp" / "Gói Toàn diện AI" · "Basic" / "Pro" / "Ultimate AI"; hạng lạ giữ tên của danh mục) —
  tên của máy chủ là chữ tiếng Việt cố định; nhãn hạng cạnh tên chỉ khi tên chưa nói hạng (`publicTierTag`). Màn trong ứng dụng vẫn dùng tên của
  danh mục. **`features` của gói không hiện ở đâu trên trang công khai** (máy chủ trả câu tiếng Việt tự do, có lời hứa web không viết). **Mỗi gói là một thùng xe**
  (04–05/12/2026). Dải trời đầu trang: tiêu đề, câu mô tả, "Nhận tư vấn", và thanh kéo "Bạn chạy tối ưu bao nhiêu lần mỗi tháng?"
  (`PricingRunsSlider`: cùng thang 15 mức `RUN_STOPS` với `PlanAdvisorSlider` của trang giới thiệu nhưng **đứng sẵn ở 1.000 lần**,
  `PRICING_DEFAULT_STOP` — ba thùng của danh mục mẫu đầy 67 % / 20 % / 7 %; trang giới thiệu vẫn 300; kiểu riêng cho nền tối `.pricing-range`,
  có `-moz-`; số lớn "1.000 lần mỗi tháng", dòng "1.000 × 2 credit = 2.000 credit mỗi tháng", câu gói gợi ý `aria-live`; chỉ hiện khi danh mục
  đã tải và có gói). Thẻ gói (`PlanCard`, nằm hẳn dưới dải trời — không `sky-overlap`) là `div role="group"` trong lưới `.plan-grid`: từ 768 px
  **subgrid năm hàng** (tên + nhãn · thùng xe · số + giá · ô hạng thuật toán · nút) nên các hàng thẳng nhau giữa ba thẻ. Thùng xe (`PlanTruck`
  ở `components/plan/`, dùng chung với `/goi-cuoc`; SVG đẳng cự dựng bằng `lib/isometric.ts`; hình học thuần `truck-geometry.ts`: cabin, khung gầm, bánh, thùng hở nóc, 54 ô kiện theo thứ tự xếp
  vách trước → cửa, tầng dưới trước; màu ở class của `pricing.css`) lấp kiện theo **tỷ lệ credit cần (số lần × credit một lần chạy) ÷ credit
  tháng của gói** (`plan-load.ts`, thuần: `planLoad` — đủ / vượt / không giới hạn, % nguyên, dưới 1 % là "dưới 1%"; `truckFill` — số kiện làm
  tròn lên, vượt thì thùng đầy và 1–5 kiện tràn ra sau cửa); hình `aria-hidden`, chữ dưới thùng nói cùng con số: "Dùng 67% credit" · "Không đủ —
  cần 4.000 credit" (tông cảnh báo, kèm icon) · "Không giới hạn credit", bên phải "3.000 credit / tháng". Con số lớn "≈ N lần tối ưu 3D mỗi
  tháng" (N = credit tháng ÷ credit một lần chạy, làm tròn xuống; gói không giới hạn là "Không giới hạn lần tối ưu"), giá tháng kèm "≈ X ₫ mỗi
  lần tối ưu" (giá ÷ N, làm tròn 10 đ) — hàm thuần `plan-figures.ts`, credit một lần chạy là `BILLING_CONSTANTS.optimizationCost` vì
  `GET /api/credits/pricing` cần đăng nhập; dòng "M lần chạy lại" chỉ khi nguồn có giá chạy lại (trang công khai chưa có nên không hiện); một câu
  nguồn `pricing.figuresNote`. Ô "Hạng thuật toán · Tiêu chuẩn / Nâng cao / AI (Lumo Ultimate)" kèm một câu tối đa hai dòng có tên thuật toán
  (đây là chỗ khách so gói). **Nhãn hạng ba cấp** cạnh tên (`PlanTierBadge` → `TierChip` ở `components/plan/`): Cơ bản là nhãn tint cyan; Chuyên nghiệp là chip gradient
  `--cyan-700` → `--azure-700` chữ trắng kèm `Zap`; Toàn diện AI là chip gradient `--genai-*` pha tối về `--cyan-950` (chữ trắng ≥ 5,5:1) kèm
  `Sparkles` và ánh lấp lánh quét qua một lần (mục 8); chữ là hạng (`publicTierTag`), khi tên đã nói hạng (bản tiếng Anh) thì là hạng thuật toán
  ngắn (`pricing.tierShort`). **Thẻ hạng AI là thẻ tối** (`.plan-card-dark`: nền `--landing-cinema`, chữ `--sky-text*`, quầng màu AI sau
  thùng) có viền gradient AI 3 px nhiều điểm màu và quầng mờ cùng gradient phía sau (`.plan-card-ai`; lưới `isolation: isolate` để quầng nằm
  dưới thẻ), xoay chậm khi thẻ ở trong khung nhìn (`useInViewAttr`, mục 8). Nút: thẻ rẻ nhất đủ dùng có viền + vòng `--primary` kèm nhãn theo hạng của
  gói (như phần Gói cước của trang giới thiệu: "Rẻ nhất đủ dùng" / "Phù hợp nhu cầu" / "Tối đa hiệu năng", câu dưới thanh kéo cùng luật) và nút đầu của thẻ đó ("Đăng ký dùng ngay" khi khách tự đăng ký được, không thì "Liên hệ tư vấn") là **nút chính duy nhất** — có thẻ đó
  thì "Nhận tư vấn" ở dải trời lùi thành nút kính, chưa có (đang tải, lỗi, không gói nào đủ) thì nó là nút chính; thẻ khác nút phụ có viền
  (`--e1`), trên thẻ tối là `skySolid`. Khách tự đăng ký được: "Đăng ký dùng ngay" rộng hết thẻ, rồi gói Basic có "Dùng thử" và "Tư vấn" mỗi nút
  nửa bề ngang, gói khác "Liên hệ tư vấn"; nút tư vấn kèm icon `MessageCircle`. Dưới lưới là khối "Gói nào cũng có" (`PlanEssentials`: card nền
  đặc, icon + chữ ba cột, chỉ điều app đang làm; dòng trợ lý AI trong ứng dụng chỉ khi nhóm `assistant` nối máy chủ), rồi ghi chú. Câu "Bản demo
  hiện tối ưu ở hạng Tiêu chuẩn cho mọi gói." chỉ ở kho mẫu (nhóm `trips` chưa nối). Không nhãn "Phổ biến nhất" (không có số liệu), không nâng thẻ
  khi rê chuột. Trang bọc `RevealProvider`: chuyển động chính là lượt xếp kiện vào ba thùng (mục 8), số lớn lăn một lần (`Odometer`). Mỗi gói có nút "Liên hệ tư vấn" (tên gói chỉ cho trình đọc màn
  hình, nên tên truy cập "Liên hệ tư vấn Gói Chuyên nghiệp" bắt đầu bằng đúng chữ hiện ra) mở `/gioi-thieu?goi=<mã gói>&loai=bao-gia#lien-he` — form đọc `goi`,
  `loai` (slug ở `lib/contact-slugs.ts`, dùng chung với bộ lọc của màn) để chọn sẵn; gói lạ hoặc đã ngừng bán thì không chọn, loại lạ là "Hỏi
  thông tin". **Ô đồng ý với chính sách bảo mật** (Checkbox Radix, bắt buộc — zod `consentRequired`; nhãn có liên kết tới `/chinh-sach-bao-mat?lang=…`
  mở ở thẻ mới) chỉ mở được nút gửi, **không gửi đi** (`toNewContact` không có nó). **Chặn chương trình gửi tự động** (`looksAutomated`,
  `contact-form.ts`): ô bẫy `name="website"` ngoài react-hook-form (đẩy ra ngoài khung nhìn, không `display: none`; `aria-hidden`, `tabIndex -1`,
  `autoComplete="off"`) có chữ, hoặc gửi khi form hiện ra chưa đủ `MIN_FILL_MS` (3 giây, tính từ lúc form mount — không từ phím đầu tiên, vì trình
  duyệt tự điền thì người thật không gõ phím nào; "Gửi yêu cầu khác" dựng lại form nên đếm lại) — thì không gọi kho hay máy chủ, không báo thành
  công giả (D-20), chỉ banner `danger` ngay trên nút gửi; dữ liệu đang nhập giữ nguyên, ô bẫy được xoá để người thật bấm gửi lại là đi. Test DOM
  giả `Date` (`vi.useFakeTimers({ toFake: ['Date'] })`) rồi tua 3 giây; E2E chờ 3 giây trước khi gửi. Kho từ chối thì banner `danger` ngay trên
  nút gửi, dữ liệu đang nhập giữ nguyên. Gửi xong form nhường chỗ cho vùng
  `role="status"` "Đã ghi nhận yêu cầu LH-…" (tiêu đề nhận focus); "Gửi yêu cầu khác" đưa con trỏ về ô Họ tên. Nút chính của trang giới thiệu nằm
  ở phần mở đầu ("Nhận tư vấn", hay "Đăng ký trải nghiệm" khi nối backend), nên nút gửi của form là nút phụ. **`/lien-he-khach`** (`features/contacts`, `contacts.handle`): bảng mọi yêu cầu, mới nhất
  trước (lọc `trang-thai`, `loai`, tìm theo tên / email / điện thoại / công ty / mã — trên URL); bấm tên mở khung xử lý ở cột phải
  (`?lien-he=<mã>`: chi tiết, ô trạng thái, người nhận việc, ghi chú, "Lưu thay đổi" là nút chính duy nhất, mờ kèm lý do khi chưa đổi gì) và bảng
  bỏ ba cột khung đã có. **Khung chỉ gửi ô người dùng đã sửa** (`contactPatch` theo `dirtyFields`): người khác vừa lưu thì kho trả bản mới, ô chưa
  sửa theo kho, ô đang sửa giữ chữ đang nhập (`reset(…, { keepDirtyValues: true })`) — lưu không ghi đè việc của người khác. Mở khung và lưu xong thì
  tiêu đề của khung nhận focus; đóng khung thì focus về liên kết tên của dòng đó. Người đang nhận việc mà tài khoản đã khoá vẫn hiện tên trong ô
  (mục mờ, không chọn lại được); danh sách người nhận việc tải lỗi thì ô có gợi ý tải lại; tên gói không đọc được thì hiện mã gói. Danh sách người
  nhận việc (`listContactHandlers`, chỉ người đang hoạt động) nối backend đọc `GET /api/contact-guests/handlers`. Khoá `['contacts', …]`, `staleTime: 0`; gửi và sửa làm
  mới `['contacts']`, `['audit']`. Máy chủ nối dòng `[Phản hồi email lúc <Instant>]: …` vào ghi chú nội bộ mỗi lần gửi email cho khách: khung
  hiện mốc đó thành ngày giờ như giờ gửi của yêu cầu hỗ trợ (`readableNote`, "19/11/2026 20:59"), chỉ đổi cách hiện — chưa sửa gì thì không có gì
  để lưu. Yêu cầu đăng ký dùng thử đã nhận việc kết thúc bằng "Đã giải quyết" như mọi loại, không chuyển sang đơn dùng thử của quản lý nền tảng.
