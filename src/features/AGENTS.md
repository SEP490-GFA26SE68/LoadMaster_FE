# Luật: mọi feature (`src/features/`)

Đọc khi sửa code trong `src/features/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Quy ước code

- Hộp thoại có `<form>` riêng không đặt trong `<form>` khác của cây React — portal không chặn sự kiện submit lan theo cây React (LM-089).

## Mục 9 · Nối backend

- Nối một feature: viết thân hàm trong `-api.ts` của nó bằng `api()` và đổi DTO của backend sang kiểu của app ngay tại đó; kiểu DTO
  không đi ra khỏi `-api.ts` (hoặc file `*-dto.ts` chỉ `-api.ts` import). Đọc controller và DTO thật ở repo backend trước, không đoán. Mỗi
  hàm nối có test với `fetch` giả: `vi.mock('@/lib/backend-config', …)` bật đúng nhóm, `fetch` giả qua `src/test/fake-backend.ts`
  (`stubBackend`, `envelope`, `page`); test màn ở chế độ backend đặt tên `*.backend.dom.test.tsx`.

## Mục 9 · Lớp dữ liệu

Không màn nào giữ dữ liệu nghiệp vụ ở `useState`: mọi màn đọc/ghi kho mock qua Query (ví dụ trạng thái xe đọc `useVehicleStatesQuery`,
`['vehicles', 'states']`, `staleTime: 0` vì pha chuyến đổi ở màn khác; ghi bảo dưỡng vô hiệu hoá `['vehicles']`). Nhịp đọc lại
(`refetchInterval`) luôn bọc `pollInterval` (`lib/polling.ts`): lỗi liên tiếp thì nhịp giãn gấp đôi, năm lần thì dừng tới lần đọc được kế tiếp.

Tên hàm trong `-api.ts` theo hành động của endpoint ở issue backend (FE-0-09). Mỗi hàm export có một dòng comment ghi endpoint ngay trên nó
(`// POST /api/trips/{id}/optimize-route`), đầu file có bảng hàm → endpoint. Endpoint backend chưa có ghi "chưa có ở BE", kèm mã câu hỏi mở
(`(Q-07)`) khi PRD v2 có; hàm có sẵn lệch tên ghi "tên sẽ đổi khi nối BE: …" ở đầu file. Comment chỉ gồm phương thức + đường dẫn và các nhãn
ngắn đó — repo công khai, không chép luật nghiệp vụ hay nội dung tài liệu nội bộ. Nối backend chỉ thay thân hàm.

**Khoá Query:** mỗi feature một file hook `use*Query.ts` cạnh `-api.ts` của nó (ví dụ `['package-types']`, `['package-pool', …]`,
`['requirements', …]`, `['vehicle-types', …]` — không đặt dưới `['vehicles', id]` để khỏi va mã xe). Danh sách yêu cầu giao chỉ có một
khoá `['requirements', 'list']` (`REQUIREMENTS_LIST_KEY` của bản máy chủ): màn Yêu cầu giao, hộp đưa yêu cầu vào chuyến, form kiện và nhập
file kiện đọc qua cùng hook, không tự đặt khoá khác. Dữ liệu gắn một chuyến (sẵn sàng tối
ưu, yêu cầu giao đã vào chuyến `['trips', tripId, 'requirements']`, báo cáo, lần chạy, so sánh các phương án của một lần chạy
`['trips', tripId, 'run-comparison', runId]`) nằm dưới `['trips', tripId, …]` để mọi ghi của chuyến làm mới chúng; phần thêm cho chuyến ở file
riêng (`trips/trip-extras-api.ts` + `useTripExtrasQuery.ts`) để không đụng `trips-api.ts`. Khoá **không cần mang người dùng hay công ty**:
`AuthProvider` xoá cả cache Query lúc đăng xuất và lúc đăng nhập (`AuthProvider.dom.test.tsx`); chỉ thêm người xem vào khoá khi kết quả tính
theo người xem ngay ở client (`['notifications', id, vai trò]`). Hai ngoại lệ ngoài khoá chuyến, vì mutation chờ mọi truy vấn khớp khoá bị
vô hiệu làm mới xong: **người đã duyệt ở Planner** `['plan-approval', revisionId]` (`viewer-api.ts` → `usePlanApprovalQuery`; dưới khoá chuyến thì
bấm Duyệt chờ nó, Planner dựng lại trên revision mới và mất toast lẫn điều hướng; revision bất biến nên không cần làm mới) và **nhãn QR** của
kho / tài xế `['warehouse-labels', id]`, `['driver', 'labels', id]` (mỗi lần ghi bước xếp, dỡ phải chờ tải lại nhãn).
