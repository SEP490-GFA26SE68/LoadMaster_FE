# Luật: từ điển vi / en (`src/lib/i18n/`)

Đọc khi sửa code trong `src/lib/i18n/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 6 · Ngôn ngữ giao diện

### i18n vi/en (D-07, D-08)

- Từ điển TypeScript tự viết trong `src/lib/i18n/`. *(LM-080)* Mỗi nhánh cấp 1 một file ở `vi/<nhánh>.ts` và `en/<nhánh>.ts`;
  `vi.ts`/`en.ts` chỉ ghép — màn mới thêm nhánh bằng file mới, không sửa nhánh của màn khác. `vi` là nguồn chuẩn; `en` khai báo sao cho
  **thiếu hoặc thừa key là lỗi TypeScript** lúc build. `vi` nằm sẵn trong bundle; `en` là chunk tải lười (`loadLocale`): `main.tsx`
  tải ngôn ngữ đầu trước khi vẽ app, `I18nProvider` tải xong mới đổi ngôn ngữ, Vitest tải sẵn ở `src/test/setup-i18n.ts`. Hàm thuần cần
  chữ của cả hai ngôn ngữ (dòng tiêu đề file nhập kiện) `await` `loadLocale` trước — `createTranslator` của ngôn ngữ chưa tải dịch theo `vi`.
- Ngôn ngữ đọc theo thứ tự `?lang` → `sessionStorage` → `vi`. Không dùng `localStorage`.
  Đổi ngôn ngữ không tải lại trang, không mất dữ liệu đang nhập.
- Tham số sự kiện nhật ký (LM-091) là dữ liệu: số format theo locale, mã (tên trường, loại sự cố, vai trò) dịch qua `audit.log.*`; chữ
  người dùng nhập (lý do huỷ, ghi chú) giữ nguyên. Thêm tham số mới vào `ctx.log` của kho thì thêm nhãn `audit.log.params.<tên>`.
- Nhãn một mã nghiệp vụ dùng ở nhiều màn (loại sự cố giao: `common.deliveryIssueKinds`; mức hạn của điểm giao:
  `common.deadlineStatuses` — chi tiết chuyến và Planner, FE-5b-07; giờ đến thật so với hạn: `common.arrivalStatuses` — báo cáo chuyến và
  màn điểm giao của tài xế) khai một lần, không chép vào nhánh của từng màn.
- Câu số nhiều tiếng Việt: hai dạng `one`/`other` phải giống hệt nhau (tiếng Việt luôn dùng dạng `other`, LM-087).
- Câu cho mã ràng buộc nằm ở nhánh `issues` của từ điển, key trùng tên mã, và chỉ gọi qua
  `formatIssue(issue, t, format)` của `@/lib/i18n` (LM-028). Thêm mã vào `CONSTRAINT_CODES` mà
  chưa có câu thì `tsc -b` báo lỗi. Bản en giữ đúng từng chữ câu mẫu Spec mục 13 (`src/test/spec-13.ts`).
