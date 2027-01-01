# Luật: yêu cầu giao (`src/features/requirements/`)

Đọc khi sửa code trong `src/features/requirements/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — mô hình yêu cầu giao: `src/lib/mock-db/`.

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Màn Yêu cầu giao** (`features/requirements`, FE-4b-02): `requirements-api.ts` → `useRequirementsQuery.ts`; ghi yêu cầu làm mới `['requirements']`, `['package-pool']`, và — khi sửa, đưa vào hay gỡ khỏi chuyến — `['trips']`, `['dashboard']`, `['warehouse']`. Bảng
(`RequirementsPage`, hàm thuần `requirement-list.ts`): mặc định sắp theo hạn gần nhất trước; lọc `trang-thai`, `uu-tien`, khoảng hạn
`han-tu` / `han-den` (ngày theo giờ Việt Nam) là slug trên URL; bấm mã yêu cầu mở `RequirementDetailDialog`. Mã chuyến là dòng thứ hai của cột
Trạng thái, không có cột riêng; dưới hạn có "Còn …" (hổ phách) hay "Quá hạn …" (đỏ) chỉ khi yêu cầu chưa giao và còn dưới 24 giờ hoặc đã quá
(`deadline-note.ts`, thuần; bản máy chủ chỉ nói tới lúc xe xuất phát vì yêu cầu giao xong vẫn ở `IN_TRIP`). Form (`RequirementFormDialog`,
luật thuần ở `requirement-form.ts`, schema zod chỉ gắn câu lỗi vào ô): hạn nhập bằng ô ngày + ô giờ theo giờ của máy; ô chọn kiện có ô lọc
theo điểm đến ghi trong file; hai **cảnh báo không chặn lưu** (`packageWarnings`) — kiện khác loại hàng, điểm đến trong file khác điểm đến của
yêu cầu; yêu cầu đã vào chuyến thì chỉ ô hạn và ưu tiên còn sửa. Ô theo dõi giá trị đang gõ (`useWatch`) đặt trong component con để thân form
và ô chọn kiện hàng trăm dòng không vẽ lại theo từng phím. Toạ độ là **ô riêng của form** (`CoordinatePicker`): để trống cả hai ô là bỏ toạ độ;
đổi địa chỉ không tự bỏ toạ độ. Điều phối viên chỉ xem và "Đưa vào chuyến" (`RequirementAssignDialog`, FE-4b-04: chỉ chọn chuyến Nháp / Đã lập
kế hoạch — **không chọn điểm giao**, hộp thoại nói trước yêu cầu gộp vào điểm nào hay chuyến thêm điểm mới, `stopOfRequirement`); Chi tiết chuyến
có thẻ "Yêu cầu giao của chuyến" (`TripRequirementsCard`: theo thứ tự điểm giao, kèm hạn và ưu tiên).
