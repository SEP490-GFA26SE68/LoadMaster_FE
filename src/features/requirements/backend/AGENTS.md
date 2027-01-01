# Luật: yêu cầu giao bản máy chủ (`src/features/requirements/backend/`)

Đọc khi sửa code trong `src/features/requirements/backend/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Nối backend

- **Yêu cầu giao** (theo nhóm `trips`; `requirements/backend/requirements-api.ts`): đọc `GET /api/delivery-requirements`; "Đưa vào chuyến" chỉ
  chọn chuyến Nháp (`GET /api/trips?status=DRAFT`) rồi `POST /api/trips/{tripId}/delivery-requirements/{requirementId}` bằng mã số của máy chủ —
  máy chủ tự sinh / gộp điểm giao, hộp thoại không nói trước điểm nào; thêm toạ độ còn thiếu `PATCH …/coordinates`. CREATE dùng capability
  `REQUIREMENT_SERVER_SUPPORT.create`, role Dispatcher và `requirements.edit`; backend POST kiểm `DELIVERY_DEMAND_MANAGE` rồi lấy company/người tạo từ phiên.
  `manage=false` vẫn khóa sửa/xoá/gia hạn/lịch; `unassign=false` vẫn khóa gỡ khỏi chuyến. CREATE không bật các thao tác này.
  Phân chuyến: số kiện ở list/dialog là số liên kết, không tự bảo đảm eligibility. Backend kiểm package state/company/flag/trip và số kiện;
  `REQUIREMENT_PACKAGES_INCOMPLETE` trả counts qua `errors`, FE dịch VI/EN và giữ dialog/selection khi thất bại. Không suy mọi 400/409/403 là thiếu kiện. Tìm nhanh đọc yêu cầu giao và người dùng (`fetchUsers`) cùng
  máy chủ tự sinh / gộp điểm giao, hộp thoại không nói trước điểm nào; thêm toạ độ còn thiếu `PATCH …/coordinates`. Điều phối viên tạo, sửa,
  xoá, gia hạn (`DELIVERY_DEMAND_MANAGE`; `requirement-writes-api.ts`) và gỡ khỏi chuyến (`DELETE /api/trips/{tripId}/delivery-requirements/{id}`;
  chuyến đã sang pha vận hành là `TRIP_NOT_EDITABLE`) — `REQUIREMENT_SERVER_SUPPORT` bật cả hai. Form chọn kiện từ kho kiện của máy chủ
  (`requirement-pool-api.ts`: kiện còn chờ, không cờ, chưa thuộc yêu cầu khác; để trống được), sửa chỉ gửi tập kiện khi tập đổi; máy chủ kiểm lại
  (`PACKAGE_FLAGGED`, `PACKAGE_NOT_AVAILABLE`, `PACKAGE_IN_OTHER_REQUIREMENT`). Xoá chỉ yêu cầu còn chờ và chưa giữ kiện nào (mục Xoá mờ kèm
  lý do). Tìm nhanh đọc yêu cầu giao và người dùng (`fetchUsers`) cùng
  nguồn với màn. Trang in nhãn của máy chủ chỉ xem trước và tải file PDF máy chủ dựng, không dựng tờ nhãn từ kho mẫu. Yêu cầu còn trong chuyến mà
  kho đã bỏ kiện của nó (máy chủ trả `shortDelivered`, `droppedPackageCount`) đọc là "Giao thiếu" (`PARTIAL`, suy lúc đọc như D-92); bỏ kiện
  cuối cùng thì máy chủ gỡ yêu cầu khỏi chuyến (về `PENDING`, điểm giao không còn kiện bị xoá). Máy chủ chưa có trạng thái hoàn trả của kiện.
  **Bản nháp từ tin nhắn của khách** (nhóm `assistant`, chỉ form tạo; `RequirementDraftPanel`, `requirement-draft-api.ts`): điều phối viên dán
  tin nhắn / email (tối đa 4.000 ký tự), `POST /api/assistant/requirement-draft` (`{ text }`, quyền `DELIVERY_DEMAND_MANAGE`, máy chủ không tạo
  gì, không lưu nội dung) trả bản nháp; panel điền bằng `setValue` tên điểm đến + địa chỉ, hạn (giờ Việt Nam của máy chủ qua `isoFromBackend` →
  `deadlineParts`), ưu tiên, số kiện dự kiến, ghi chú (`draftToFormValues`, thuần) — trường máy chủ để trống không đụng tới. **Không bao giờ tự
  lưu** và không chạm khách hàng, kiện, toạ độ: tên bên gửi và danh sách hàng chỉ hiện để đối chiếu, "Cần bạn bổ sung" luôn có ô Khách hàng.
  Dòng dưới ô dán nói Lumo Assistant — trợ lý AI của LoadMaster — đọc nội dung dán để soạn bản nháp (không nêu nhà cung cấp mô hình); trang Chính sách bảo mật có câu `privacy.company.requirementDraft`. Lỗi
  `ASSISTANT_*` có câu riêng ở `requirements.draft.errors`.
