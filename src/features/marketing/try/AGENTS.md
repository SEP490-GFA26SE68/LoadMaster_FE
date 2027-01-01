# Luật: "Thử với hàng của bạn" (`src/features/marketing/try/`)

Đọc khi sửa code trong `src/features/marketing/try/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **"Thử với hàng của bạn"** (`marketing/try/`, `LandingTry`, `#thu-ngay`, ngay sau "Một chuyến, bốn màn"): hai tab — "Xếp thử xe của bạn"
  (dưới) và "Tải trục" (`TryAxleTab`: xe mẫu 3,5 tấn có hai trục, hai thanh kéo khối lượng hàng và trọng tâm, số là `axleLoadsOf` của ứng
  dụng, vượt có chữ "Vượt"). Tab xếp thử: khách nhập lòng thùng (cm) và tải
  trọng (kg), một tới bốn loại kiện (cm, kg, số kiện, điểm giao 1–4; tổng tối đa 1.000 kiện — cổng hiệu năng của bộ tối ưu mô phỏng), form
  react-hook-form + zod, lỗi là mã (`try-form.ts`); mở ra với xe 3,5 tấn 520 × 200 × 200 cm và hai loại thùng cho hai điểm giao (84 thùng 60 × 40 × 40 cm,
  20 thùng 80 × 60 × 50 cm — 104 kiện, 1.860 kg) để chạy được ngay và lần chạy đầu đã có màu hai điểm giao, ba phương án khác nhau. Giả định của
  bản thử (cửa bằng lòng thùng, không vật cản, không trục; luật kiện mặc định) nằm trong "Tính thế nào?" cuối form, không thành đoạn văn. Nhóm nghìn của ô số
  không bắt đầu bằng 0 ("0,500" là lỗi, không phải 500); đổi một ô số kiện thì các ô số kiện khác được kiểm lại (`deps`), để lỗi quá trần
  tổng tự hết. Form cao hơn một màn hình nên từ 1.280 px (màn cao từ 768 px) cột kết quả dính dưới đầu trang, và tính xong thì cột được cuộn
  vào khung nhìn nếu đang bị cắt (`try/try-scroll.ts`; nhảy thẳng khi giảm chuyển động; cột cao hơn màn hình thì không cuộn).
  **Mô tả hàng bằng lời** (`TryDescribe`, đầu cột form, **chỉ khi nhóm `assistant` nối máy chủ** — kho mẫu, CI, E2E không có ô này): khách
  gõ mô tả (tối đa 1.000 ký tự, có bộ đếm; một dòng nói Lumo Assistant — trợ lý AI của LoadMaster — hỗ trợ điền form, nhắc kiểm lại số; không nêu nhà cung cấp mô hình), bấm "Điền giúp
  tôi" (nút phụ, luôn bấm được: ô trống thì không gửi, ô báo cần gõ mô tả kèm câu ví dụ và nhận focus) → `try-extract-api.ts` (`POST /api/assistant/public/try-extract`, không token, `{ text, locale, guestKey }` —
  cùng mã khách với trợ lý) → `useTryExtract` (mutation; ô và lượt điền giữ ở `LandingTry` qua `useTryDescribe`, đổi tab vẫn còn). Kết quả
  thành chữ của form (`try-extract-values.ts`: không nhóm nghìn, dấu thập phân theo ngôn ngữ, `null` là ô trống; xe `null` giữ thùng xe đang
  có; một tới bốn loại kiện thay loại cũ; điểm giao không đọc được tạm để điểm 1) rồi `form.reset` và chỉ kiểm các ô còn thiếu — `missing` của
  máy chủ cộng ô trống, quá bốn loại, quá 1.000 kiện mà FE tự thấy. **Bộ tối ưu không chạy**: khách kiểm lại rồi tự bấm "Tính phương án";
  đã có kết quả thì câu báo kết quả cũ hiện như khi sửa tay. Dưới ô: vùng `status` nói đã điền gì (không toast), "Lumo đã giả định" (chữ của
  máy chủ, giữ nguyên) và "Cần bạn nhập thêm" (nhãn ô của form, `try-extract-text.ts`). Không nhận ra kiện nào, hay máy chủ lỗi (`ASSISTANT_*`,
  `INVALID_INPUT`, lỗi mạng): form giữ nguyên, một dòng nói chưa điền được. Chính sách bảo mật nói mô tả đi qua máy chủ tới nhà cung cấp mô hình AI của trợ lý (không nêu tên); dòng
  riêng tư cuối form khi có ô này là `form.privacyWithDescribe` (số trong form ở lại trình duyệt, chỉ mô tả được gửi khi bấm "Điền giúp tôi").
  Chỉ chạy khi bấm "Tính phương án" — **nút phụ**, nút chính của trang ở phần mở đầu —: `try-api.ts` → `useTryRun` (mutation; bấm lại
  thì huỷ lần cũ) gọi `optimizeCandidates` của chính bộ tối ưu mô phỏng (Web Worker khi có, luồng gọi khi không), một lần chạy ra một
  tới ba phương án; không tài khoản, kho mẫu, credit hay máy chủ. Xe của bản thử: cửa sau bằng lòng thùng, không vật cản, **không trục**; kiện theo
  mặc định của kiện thêm lẻ (`cargoFromPackage`). Mỗi thẻ phương án: chữ cái + mục tiêu, hình SVG `PlanThumbnail` (không
  Three.js), bốn chỉ số `TRY_METRICS` — xếp được / tổng, chiều dài dùng, chồng lấn điểm giao (**chỉ khi** hàng có từ hai điểm giao; một điểm thì
  bỏ hàng, kèm câu), chiều cao trọng lượng —, kiện chưa xếp theo loại kèm lý do (`viewer.unplacedReasons`; riêng `DOOR_TOO_SMALL` là "Cao hoặc rộng hơn lòng thùng" — cửa của bản thử bằng lòng thùng,
  nên không nói "lọt cửa"). Bản thử không hỏi trục nên một câu dưới kết quả nói không kiểm tải trục; mục tiêu nào chọn trùng cách xếp thì lần
  chạy ra ít phương án hơn và một câu nói vậy (`landingTry.results.fewer`; `try-outcome.ts`).
  "Tốt nhất" trung tính như màn So sánh. **Pha "đang tính" và nhịp dựng** (`try/try-build.ts`, `try/try.css`; chỉ khi chuyển động của
  trang bật, `useRevealMotion` — giảm chuyển động, jsdom: kết quả về ngay, thẻ là hình cuối ngay). **Pha "đang tính"** (chủ dự án yêu cầu
  29/11/2026: bộ tối ưu mô phỏng xong trong vài trăm mili giây, hiện tức thì trông như giả): `useTryRun({ minMs })` giữ kết quả ít nhất
  `TRY_THINK_MS` (3 giây; lỗi vẫn báo ngay, bấm lại thì huỷ và bắt đầu lại); cột kết quả có danh sách bước `StepList` "Các bước của lần
  tính" — đọc thùng xe và n kiện, xếp phương án A, B, C (kèm mục tiêu), so sánh các phương án — đổi theo hẹn giờ (`TRY_STEP_STARTS`); thẻ giữ
  chỗ đang được xếp có viền azure và dải sáng (`Skeleton`), thẻ đã xếp có dấu kiểm. **Nhịp dựng**: tính xong, số có đủ ngay (vùng `status`
  đọc "đã tính xong" không chờ) và các thẻ **phát lại chỗ xếp thật** lần lượt A → B → C, so le 350 ms — kiện rơi vào chỗ theo thứ tự xếp
  (vách trước → cửa sau, sàn → nóc: `loadingRanks`, qua `build` của `PlanThumbnail`) trong 1 giây, vạch mảnh dưới hình chạy theo, số lăn tới
  số thật (`Odometer`: trình đọc màn hình chỉ nhận số cuối), nhãn "Tốt nhất" bật lên cùng lúc khi số của thẻ cuối lăn xong (~2,7 giây; mỗi
  phần dưới 5 giây của WCAG 2.2.2). Không nhãn MOCK RESULT: câu nguồn nói số do bộ tối ưu mô phỏng chạy trên trình duyệt tính. Form đổi
  sau lần tính thì có câu báo kết quả cũ. Dưới kết quả: "Đăng ký trải nghiệm" khi khách tự đăng ký được, không thì "Nhận tư vấn"; cạnh tiêu
  đề kết quả là liên kết "Xem phương án mẫu ở dạng 3D" (`/phuong-an-mau`). Từ 1.280 px
  form trái, kết quả phải (ba thẻ cạnh nhau từ 640 px); `e2e/landing-try.spec.ts` đo cột kết quả gọn trong một màn hình ở 1.440 × 900 và
  1.280 × 768, cả phần không quá 1.335 px (1.440) / 1.900 px (390, trước lần chạy).
