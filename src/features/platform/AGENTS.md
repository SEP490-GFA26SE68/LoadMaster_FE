# Luật: màn của nền tảng (`src/features/platform/`)

Đọc khi sửa code trong `src/features/platform/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Tài khoản, công ty, phạm vi

- **Màn công ty** `/nen-tang/cong-ty` (`companies.manage`, màn chính của quản trị hệ thống, FE-8-06): danh sách công ty (tên, gói, trạng thái gói,
  số người dùng), tạo công ty **kèm Quản trị công ty đầu tiên** (mật khẩu tạm hiện một lần, như màn Người dùng), sửa thông tin và kho xuất phát;
  công ty mới chưa có gói — khi nối máy chủ, nhân viên của nó bị khoá tới khi quản trị công ty đăng ký gói ("Khoá theo gói cước" ở trên).
  Chi tiết ở mục 9.

## Mục 3 · Cấu trúc thư mục

```
    platform/           màn của nền tảng: danh mục gói cước `/nen-tang/goi`, Công ty `/nen-tang/cong-ty`, số đếm xu hướng của trợ lý
                        Lumo `assistant-stats/` (`/nen-tang/tro-ly-lumo`, luật thuần `assistant-stats.ts`), màn duyệt câu Lumo trả lời yếu
                        `assistant-learning/` (`/nen-tang/lumo-hoc`, luật thuần `assistant-learning.ts`)
```

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Danh mục gói cước `/nen-tang/goi`** (FE-8-02; `features/platform`, `subscriptionPlans.manage`, màn chính của quản lý nền tảng): bảng gói (hạng, giá
  `format.currency`, credit tháng hoặc "Không giới hạn", tên thuật toán của hạng, số công ty gắn với gói, công tắc đang bán, menu Sửa / Xoá), gói
  chưa được chốt giá được nêu tên ở một banner trên bảng (`platform.provisional`) tới khi được sửa, không nhãn trên từng dòng. Kho có `createSubscriptionPlan` (hạng chọn bộ
  thuật toán và tính năng: `TIER_ALGORITHM`, `TIER_FEATURES`), `setSubscriptionPlanActive`, `deleteSubscriptionPlan`, `countPlanCompanies`, cùng
  luật vai trò với `updateSubscriptionPlan` (`ROLE_NOT_ALLOWED`): **mỗi hạng một gói đang bán** (`PLAN_TIER_TAKEN` khi tạo gói đang bán hoặc bật bán
  gói thứ hai cùng hạng), gói còn công ty gắn — kể cả công ty đã hết hạn, vì dòng đăng ký của họ vẫn trỏ tới gói — không xoá được (`PLAN_IN_USE`;
  mục Xoá mờ kèm lý do, ngừng bán thay vì xoá). Gói ngừng bán thì công ty đang dùng vẫn giữ và gia hạn. Form (`plan-form.ts`, zod, message là key
  từ điển): giá nguyên đồng ≥ 0, credit tháng nguyên > 0 hoặc "không giới hạn" (kho lưu `null`), hạng chỉ chọn lúc thêm (mở sẵn hạng chưa có gói
  đang bán), và luôn ghi rõ giá, credit mới áp dụng từ kỳ gia hạn kế tiếp của từng công ty. Lớp API `subscription-plans-api.ts` →
  `useSubscriptionPlansQuery.ts`, khoá `['billing', 'plans']`; mọi lần ghi làm mới cả `['billing']`.
- **Công ty `/nen-tang/cong-ty`** (FE-8-06, D-65; `features/platform`, `companies.manage`, màn chính và mục đầu của quản trị hệ thống): bảng công ty
  (tên + mã, gói + hạng, trạng thái gói — nhãn của `billing.plan.status`, "Chưa có gói" khi chưa từng đăng ký —, số người dùng, nút sửa), **một nút
  chính "Tạo công ty"**. Kho (`db-companies.ts`) chỉ cho quản trị hệ thống (`ROLE_NOT_ALLOWED`, xét sau công ty như mọi hàm ghi):
  `listCompanyOverview` (công ty + gói hiện tại + `planStatus` **tính theo đồng hồ, không ghi** — `effectiveSubscriptionStatus`: gói quá hạn mà
  công ty chưa chạm tới vẫn hiện Đã hết hạn — + số người dùng), `createCompany` (mã `LOG-NNN`, **chưa có gói**, kèm Quản trị công ty đầu tiên đang
  hoạt động có `depot` là tên kho xuất phát; mật khẩu tạm 10 ký tự trả đúng một lần — ngoại lệ duy nhất của luật "phiên nền tảng chỉ tạo vai trò
  nền tảng" của `createUser`; ghi `company.created` — không thuộc công ty nào — rồi `user.created` — thuộc công ty mới) và `updateCompany` (tên,
  địa chỉ, số điện thoại, kho xuất phát; ghi `company.updated` với `fields`, không đổi gì thì không ghi). Thiếu hoặc sai dữ liệu: `COMPANY_INVALID`
  kèm trường (`admin.email`, `depot.coordinates`…); email trùng (không phân biệt hoa thường): `EMAIL_TAKEN`. Đọc gói, số dư của mọi công ty đi qua
  `ctx.scope.platform*` (`tenancy.ts`): phiên nền tảng và kho không phiên đọc được, phiên của một công ty bị `ROLE_NOT_ALLOWED` —
  `getCurrentSubscription`… vẫn chỉ của công ty của phiên. Form (`company-form.ts`, zod, message là key từ điển) dùng `CoordinatePicker` cho kho;
  ba ô của quản trị đầu tiên chỉ có ở form tạo. Tạo xong mở `TemporaryPasswordDialog` (dùng chung với màn Người dùng); kho từ chối thì câu lỗi hiện
  trong hộp thoại, dữ liệu đang nhập giữ nguyên. Lớp API `companies-api.ts` → `useCompaniesQuery.ts`, khoá `['companies', 'overview']` (dưới
  `['companies']` — khoá tên công ty của Người dùng và Nhật ký, `staleTime: Infinity`), mọi lần ghi làm mới `['companies']`, `['users']`, `['audit']`.
