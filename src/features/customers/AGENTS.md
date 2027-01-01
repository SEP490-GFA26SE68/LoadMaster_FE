# Luật: khách hàng của công ty (`src/features/customers/`)

Đọc khi sửa code trong `src/features/customers/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Khách hàng Manager:** `/khach-hang` dùng `customers.manage`, API Customer hiện có (chỉ khi nhóm `trips` nối máy chủ; kho mẫu không có mục điều hướng và mở thẳng là về màn chính); danh sách phân trang, tìm tên/điện thoại/địa chỉ, thêm/sửa, không xoá. Dispatcher giữ luồng thêm khách trong yêu cầu giao; hai nơi dùng chung form `NewCustomerFields` (`customer-form.ts`, zod): lỗi nhập nằm dưới ô, không toast.
