# Luật: hồ sơ cá nhân (`src/features/profile/`)

Đọc khi sửa code trong `src/features/profile/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 5 · V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

- **Hồ sơ** `/ho-so` (`features/profile`): từ 1.536 px ba cột, 1.024–1.535 px hai cột (thẻ Công ty, Tuỳ chọn xuống dưới form ở cột rộng, thẻ Quyền dưới thẻ nhận diện), hẹp hơn một
  cột; nằm dưới dải trời. Cột trái thẻ nhận diện dựng như thẻ nhân viên đeo dây (`ProfileIdentity`: cảnh theo vai trò `RoleScene` — năm vai trò công ty là năm góc của ảnh `kho.webp`, ba vai trò nền tảng là nền cyan tối mang icon vai trò —, dải tên vai trò, ảnh chữ cái, họ tên, email; trạng thái chỉ khi không hoạt động; máy chủ thêm tên đăng nhập và nhãn tài khoản dùng thử, kho mẫu thêm kho trực thuộc; số điện thoại chỉ ở form, không lặp); cột giữa *Công
  việc của bạn* → *Thông tin cá nhân* ("Lưu" là nút chính duy nhất) → *Đổi mật khẩu*; cột phải *Công ty* (vai trò công ty) → *Tuỳ chọn* (ngôn ngữ) →
  *Quyền của bạn* (đọc `permissionsOf`; quá tám quyền thì hiện các khu vực đầu kèm nút mở hết).
  **Công việc của bạn** (`ProfileWorkCard`, dòng ở `profile/work/`): mỗi vai trò vài dòng, mỗi dòng một truy
  vấn sẵn có của màn đích và là liên kết tới màn đó (phiếu lương tài xế không có màn web nên chỉ là chữ; "Yêu cầu hỗ trợ" mở hộp thoại); dòng tải
  lỗi ghi "—" kèm lý do, dòng khác không bị ảnh hưởng; nguồn không có dữ liệu thì không có dòng (`PROFILE_WORK_SOURCES`), không còn dòng nào thì
  không có thẻ. Dòng có việc đang chờ (`todo` lớn hơn 0) có nền hổ phách và số lớn đầu dòng; dòng cần chú ý mà không phải số đếm (`alert`: gói hết
  hạn, chưa có gói) có nền hổ phách và icon lớn đầu dòng; dòng chỉ để biết giữ kiểu thường (`WorkRow`). Chuyến của máy chủ chỉ đọc `totalElements` (`size=1`). Không đọc giám sát ở đây: mỗi lần đọc gọi dịch vụ chỉ đường.
