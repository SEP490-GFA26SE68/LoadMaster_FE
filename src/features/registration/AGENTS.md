# Luật: đăng ký công khai (`src/features/registration/`)

Đọc khi sửa code trong `src/features/registration/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Đăng ký công khai** — ba route ngoài `RequireAuth`, **chỉ khi nối backend** (nhóm `registration`, `REGISTRATION_CAPABILITIES`; hằng
  `TRIAL_REGISTRATION`, `GUEST_REGISTRATION`, `REGISTRATION_SUCCESS` ở `auth/landing.ts`): `/dang-ky-trai-nghiem` đăng ký dùng thử gói Basic
  (thông tin công ty, mã OTP qua email, máy chủ kiểm sơ bộ rồi nền tảng duyệt ở `/nen-tang/yeu-cau-dung-thu`); `/dang-ky` tự đăng ký trả phí
  (thông tin, OTP, điều khoản, chọn gói, thanh toán — máy chủ tạo tài khoản); `/dang-ky-thanh-cong` báo đã tạo tài khoản — máy chủ gửi
  `paymentStatus=failed` thì nói thanh toán chưa hoàn tất, chưa có tài khoản, nút chính "Đăng ký lại"; `success` có dấu "Đã thanh toán"; không gửi
  (máy chủ cũ) thì không nói đã trả tiền hay chưa. Lối vào cho khách
  chưa đăng nhập, dễ thấy nhất trước: **nút chính** của khối mở đầu `/gioi-thieu` là "Đăng ký trải nghiệm" ("Nhận tư vấn" lùi thành nút kính
  cạnh nó); đầu trang có nút kính "Đăng ký trải nghiệm" từ 768 px và "Đăng ký dùng ngay" từ 1.280 px (hẹp hơn hai mục nằm trong nút menu); màn
  đăng nhập có hai thẻ dưới form (`LoginSignUp`) khác hẳn nhau ở nền và hình: "Dùng thử miễn phí 14 ngày" nền cyan nhạt, tờ lịch; "Đăng ký dùng
  ngay" nền tối `--signup-now`, xe đang chạy — cả hai là liên kết, nút chính của màn vẫn chỉ là "Đăng nhập"; thẻ gói có nút phụ ("Đăng ký trải nghiệm" chỉ ở gói Basic). Người đã đăng nhập không thấy
  lối vào nào (đầu trang, khối mở đầu, thẻ gói, chân trang). Câu dưới bảng gói và bước cuối của dải liên hệ (ba bước "Sau khi bạn gửi", chỉ từ 640 px)
  nói đúng theo nguồn: khách tự đăng ký được thì là `signUpNoteSelf`, kho mẫu thì "tài khoản do đội LoadMaster tạo". Kho mẫu (D-20) ẩn mọi lối vào, ba route chuyển về form liên hệ
  của `/gioi-thieu` (dùng thử / báo giá, giữ gói) hoặc trang giới thiệu, và tài khoản công ty do đội LoadMaster mở sau yêu cầu liên hệ. Tài khoản
  dùng thử phải ký thoả thuận dịch vụ trong 72 giờ; quá hạn thì bị gắn cờ (màn khoá `TrialAccountLockedView`, gửi yêu cầu mở khoá) và bị xoá hẳn
  30 ngày sau khi hết hạn dùng thử. Chỉ quản trị công ty đọc và ký thoả thuận (`GET /api/agreements/my-agreement`, máy chủ chỉ cho vai trò
  đó): `useMyAgreementQuery` không gọi máy chủ với vai trò khác, nên banner, hộp ký và phần ký của màn khoá chỉ có ở quản trị công ty.
  **Khung đăng ký** (`registration/RegistrationShell`, dùng chung cho cả ba route): dải trời là con đường có các mốc (`<ol>`, mốc đang đứng mang
  `aria-current="step"`), xe của `FooterTruck` chạy tới mốc hiện tại; dưới là thẻ của bước (`StepCard`: `<h1>` nói việc phải làm, nhận focus khi
  sang bước) và **phiếu đăng ký** bên phải (`RegistrationSlip`; hẹp hơn 1.024 px thì dưới thẻ): công ty, người quản trị, gói và số tiền điền dần
  theo form, không nút chính; "Đổi gói" có ở mọi bước trước bước trả tiền. Đang gửi thì khoá ô bằng `fieldset`, nút giữ nguyên chỗ và có xe chạy —
  không lớp phủ. Sang bước mới không toast, vì màn đã cho thấy. Số tiền trả theo năm là 12 lần giá tháng, đúng số máy chủ thu: không viết "bớt n %"
  khi máy chủ không giảm giá.

## Mục 3 · Cấu trúc thư mục

```
    registration/       đăng ký dùng ngay `/dang-ky`, `/dang-ky-thanh-cong`: khung con đường `RegistrationShell`, thẻ bước `StepCard`, phiếu
                        `RegistrationSlip` / `GuestSlip`, ô công ty `CompanyFields`, luật form thuần `company-info-form.ts`, `payment-form.ts`
    trial-registration/ đăng ký dùng thử `/dang-ky-trai-nghiem`, dùng lại khung, ô công ty và phiếu của `registration/`
```
