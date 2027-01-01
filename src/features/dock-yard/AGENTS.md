# Luật: Sân kho (`src/features/dock-yard/`)

Đọc khi sửa code trong `src/features/dock-yard/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1. Sản phẩm

**Sân kho** `/san-kho` (`trips.view`: điều phối viên, quản lý công ty) chỉ đọc và dẫn đường: không lệnh ghi nào.

- Mỗi chuyến chưa huỷ của ngày đang xem là một cửa; xem hôm nay thì chuyến đang xếp, đang vận chuyển của ngày khác vẫn có cửa. URL:
  `?ngay=YYYY-MM-DD` (vắng là hôm nay, giờ Việt Nam), `?chuyen=<mã chuyến>` mở một cửa.
- Chuyến là nguồn bắt buộc; kho và giám sát là nguồn phụ, lỗi thì sân vẫn hiện kèm một dòng nói phần nào chưa đọc được. Giám sát chỉ đọc khi có
  chuyến đang chạy.
- Sân không có nút chính; mở một cửa thì có đúng một nút chính theo trạng thái và quyền (`nextStep`).
- Lớp hình chỉ nằm trong `scene/`, chỉ nhận props của `DockScene`, không gọi mạng. Bỏ cảnh đi thì bản chữ vẫn đủ nghĩa: sửa cảnh không được làm mất
  điều gì bản chữ đang nói. Nút của mọi cửa luôn có cho bàn phím; hình thì chỉ dựng cửa trong khung nhìn và mỗi bên thêm một (`doorsInView`).

**Không vẽ thứ không có nguồn:** `cargo` là `null` thì thùng không có hàng, `road.position.located` là `false` thì không có biểu tượng xe trên thanh
giờ; không đánh số cửa, không hiện quãng đường còn lại hay số kiện theo giờ. Thanh giờ của chuyến đang chạy tách hai dấu: kim đồng hồ là giờ đang xem,
biểu tượng xe là chỗ xe thật sự đang ở. Giờ của điểm chưa tới là giờ dự kiến của giám sát kèm chữ "Dự kiến", không lấy giờ kế hoạch thay.

`e2e/dock-yard.spec.ts` canh: mở cửa và về sân, bàn phím, nút dừng, chỉ tải một bộ ánh sáng, giảm chuyển động, ảnh hỏng, quyền, không cuộn ngang,
điều khiển 56 px trên điện thoại.

## Mục 3. Cấu trúc thư mục

```
src/features/dock-yard/
  dock-model.ts         luật thuần: chuyến thành cửa, mức hàng, việc cần để ý
  dock-next-step.ts     nút chính của cửa đang mở (thuần)
  dock-url.ts           `?ngay=`, `?chuyen=`
  dock-yard-api.ts      lớp mạng → `useDockYardQuery.ts`
  dock-plans.ts         ba phương án của cửa Đã lập kế hoạch (`useDockPlansQuery.ts`: cùng hook và khoá với Chi tiết chuyến)
  DockBoard, DockFocus  bản chữ của sân và của cửa đang mở
  scene/                lớp hình `DockScene` (tải lười)
    yard/               sân và các cửa
    inspect/            soi thùng xe của một cửa
    road/               xe trên đường
```

## Mục 7. Quy tắc riêng cho 3D

Sân kho không dùng Three.js: sân và đường là các lớp ảnh webp dựng sẵn ghép bằng CSS 3D, thùng xe ở cảnh soi vẽ bằng canvas 2D từ chỗ xếp của phương
án (một lần mỗi phương án; vạch quét chỉ đổi biến CSS). Màu vẽ canvas đọc từ token lúc chạy (`inspect/palette.ts`). Ảnh ở `src/assets/dock-yard`, tổng
không quá 1,5 MB; cảnh đường chỉ tải bộ ánh sáng của giờ đang xem.

## Mục 8. Chuyển động

Cửa khép và xe rời chỉ diễn khi trạng thái của chuyến đổi trong lúc đang xem; mở trang là thấy ngay trạng thái hiện tại. Băng chuyền, xe và cảnh trên
đường tự chạy lâu hơn 5 giây nên luôn có nút dừng nhìn thấy được, và dừng khi tab ẩn hoặc hình ra khỏi khung nhìn. Giảm chuyển động: không lượt mở màn,
không máy quay, trạng thái cuối ngay. Ảnh hỏng hoặc quá 20 giây chưa về: bỏ hình, còn bản chữ. Thời lượng ở bảng của `app/design-system/AGENTS.md`.

## Mục 9. Quy ước code

Khoá Query: đọc dưới `['trips', 'dock-yard', …]` và `['warehouse', 'dock-yard']` để lệnh ghi của chuyến và kho làm mới nó; bảng giám sát dùng chung
khoá `['trips', 'monitoring-board']`. Kho chỉ hỏi khi cùng nguồn với chuyến (`WAREHOUSE_READABLE`).
