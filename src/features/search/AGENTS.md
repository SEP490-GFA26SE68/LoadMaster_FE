# Luật: tìm nhanh (`src/features/search/`)

Đọc khi sửa code trong `src/features/search/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Điều hướng

- **Tìm nhanh theo vai trò** (FE-0-04): quản trị hệ thống, quản trị công ty tìm người dùng; quản lý công ty tìm chuyến, kiện, yêu cầu giao
  (`requirements.view`), kho kiện (`packages.view`), xe; điều phối viên như quản lý công ty; nhân viên kho tìm kho kiện và loại kiện
  (`packages.manage`); tài xế, quản lý nền tảng, hỗ trợ khách hàng không có nhóm nào nên không có nút và không bắt Ctrl+K. `search-api.ts` chỉ
  gọi hàm kho mà nhóm của vai trò cần; kho kiện, loại kiện và đội xe có ở cả hai nguồn nên chỉ theo quyền (`quickSearchGroups`); chuyến nối
  backend thì nhóm chuyến đọc máy chủ, nhóm kiện của chuyến bỏ.

## Mục 10 · Khả năng truy cập

- Hộp thoại chọn kết quả (tìm nhanh) theo mẫu combobox + listbox (`aria-activedescendant`), con trỏ ở ô nhập; mở bằng phím tắt thì đóng
  xong trả con trỏ về chỗ cũ (LM-099).
