# Luật: token, font, chuyển động (`src/app/design-system/`)

Đọc khi sửa code trong `src/app/design-system/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 4 · Design tokens

Tailwind v4 nối token qua khối `@theme inline`, nên `bg-surface`, `text-text-2`,
`rounded-md`… trỏ thẳng vào `var()` chứ không sao chép giá trị. Sửa token chỉ ở một chỗ.

### V2.3 "Cyan kính"

Bản thiết kế đã chốt nằm ở `design/v2.3/` (`README.md` thứ tự làm, `SCREENS.md` màn → route, `CHANGES.md` việc cần làm). Token **giữ tên cũ**,
giá trị cyan, thêm thang `--cyan-*`, `--n-*`, `--amber/azure/green/red-*`, `--sky`, `--card-shadow`, `--glass-dark*`, `--primary-fill-*`,
`--on-primary`, `--font-display`. Khối dưới đây là trạng thái hiện tại; chỗ nào luật cũ ở mục 4–5 khác V2.3 thì theo V2.3.
`design/v2.3/tokens/v3.css` chỉ để tham chiếu, không import vào `src/`.

- `@theme` xoá thang mặc định `cyan/amber/green/red` của Tailwind rồi khai lại bằng token (cùng `violet`/`purple` để không lọt màu tím): `bg-cyan-600`, `text-red-700`… là màu
  của bảng này, không có bậc nào ngoài bảng (`bg-red-300` không sinh class).
- `font-display` là họ chữ trong `cn()` (`THEME_FONT_FAMILIES` của `lib/utils.ts`); thêm họ chữ mới vào `@theme` thì thêm tên vào đó.
- Token riêng của dải trời và thành phần: `--sky-end`, `--sky-h`, `--sky-dots`, `--sky-overlap`, `--sky-text*`, `--sky-glass*`, `--sky-solid*`,
  `--nav-on*`, `--avatar-fill`, `--logo-*` (ba màu logo), `--scrim`, `--danger-shadow`, `--meter-fill`, `--focus-ring`, `--error-ring`,
  `--table-head`, `--spring` (chuyển động của chỉ báo trượt). Lớp dùng chung trong `index.css`: `.sky`, `.glass-nav`, `.glass-dark`,
  `.glass-follow` (chỉ báo điều hướng, mục 1), utility `sky-overlap`.

```css
:root {
  /* thang gốc: --cyan-50 … --cyan-950 (#E7FCFD → #02222D), --n-0 … --n-900 xám ánh cyan (#FFFFFF → #0E1C21),
     --{amber|azure|green|red}-{50|200|500|700} — giá trị đầy đủ ở src/index.css */

  /* nền và chữ */
  --bg: #FFFFFF;
  --surface: var(--n-25);        /* #F8FCFD */
  --app: var(--n-50);            /* #F2F8F9 — nền vùng làm việc dưới dải trời */
  --border: var(--n-200);        /* #D9E4E7 */
  --line-soft: var(--n-100);     /* #E7EFF1 — đường chia trong card, dòng bảng */
  --line-strong: #8398A0;        /* viền ô nhập, 3,0:1 trên trắng */
  --text: var(--n-900);          /* #0E1C21 */
  --text-2: var(--n-700);        /* #394D54 */
  --text-3: var(--n-600);        /* #52676F */
  --text-disabled: var(--n-400); /* #9BADB3 — chữ trên nền vô hiệu hoá */

  /* thương hiệu: --primary cho chữ và đường (link, focus, ô đã chọn, biểu đồ); nút chính dùng --primary-fill-* */
  --primary: var(--cyan-700);    /* #006F81 */
  --primary-hover: var(--cyan-800);
  --primary-bg: var(--cyan-50);
  --primary-fill-from: #2ED6E4;  --primary-fill-to: var(--cyan-400);  --primary-fill-border: #00B5C6;
  --primary-fill-hover-from: var(--cyan-400);  --primary-fill-hover-to: var(--cyan-500);
  --primary-fill-shadow: inset 0 1px 0 rgba(255,255,255,.45), 0 8px 22px -10px rgba(0,195,212,.9);
  --on-primary: var(--cyan-950); /* #02222D — chữ trên nút chính */

  /* ngữ nghĩa */
  --success: var(--green-700);   /* #156F41 */
  --warning: var(--amber-700);   /* #9D580C */
  --danger: var(--red-700);      /* #B02A2D */
  --danger-hover: #8E2224;
  --info: var(--cyan-700);

  /* điều khiển */
  --switch-off: var(--n-500);    /* #70848B — rãnh switch khi tắt */
  --highlight: #F7CF40;          /* kiện "Hiện tại" trên nền 3D */

  /* vùng 3D, luôn tối (theme dầu) */
  --canvas-1: #031F29;
  --canvas-2: #021C25;
  --panel-dark: var(--cyan-950);
  --border-dark: #1F4A55;
  --glass-dark: linear-gradient(180deg, rgba(10,44,55,.62), rgba(4,30,39,.55));
  --glass-dark-border: rgba(155,237,242,.16);
  --glass-dark-text: #E7FCFD;  --glass-dark-muted: rgba(203,247,249,.7);

  /* vật cản trong thùng trên canvas tối (LM-033), không trùng màu điểm giao */
  --obstacle: #64748B;          /* không chịu tải */
  --obstacle-bearing: #A3B1C2;  /* chịu tải */
  --restraint-mark: var(--red-200);  /* viền kiện dễ đổ, dễ trượt lúc "Chạy giả định", chỉ trên canvas tối; --red-500 lẫn vào cam và xanh lá
                                        của điểm giao với người mù màu — khoảng cách tới tám màu có test canh (viewer-restraint-mark) */

  /* màu định danh điểm giao, an toàn cho người mù màu (Okabe–Ito) */
  --stop-1: #E69F00;  --stop-2: #56B4E9;  --stop-3: #009E73;  --stop-4: #F0E442;
  --stop-5: #0072B2;  --stop-6: #D55E00;  --stop-7: #CC79A7;  --stop-8: #555555;

  /* 7 tông badge, mỗi tông 3 biến bg/fg/border:
     --badge-{neutral|info|cyan|success|warning|danger|azure}-{bg|fg|border}
     azure (V2.3, xanh lam #1D4FAE trên #ECF3FF, 6,8:1) = đang chạy / đang tối ưu / đã xếp xong */

  /* thang mực bốn cấp (V2): tiêu đề và số quan trọng → dữ liệu vận hành → thông tin phụ → chú thích */
  --ink-strong: var(--n-900);  --ink-1: var(--n-800);  --ink-2: var(--n-700);  --ink-3: var(--n-600);
  /* --ink-3 #52676F: 5,9:1 trên trắng, 5,5:1 trên --app (đo 26/09/2026). Đổi token này thì đo lại cả hai nền. */

  /* năm cặp tint cho nền icon và chip. Nghĩa cố định, không mượn sang mục đích khác:
     blue = vận hành (V2.3: sắc cyan, giữ tên) · green = sẵn sàng/xong · amber = cần chú ý
     azure = phân tích phụ · slate = ngữ cảnh (không phải số đo) */
  --tint-blue: var(--cyan-50);     --tint-blue-fg: var(--cyan-800);
  --tint-green: var(--green-50);   --tint-green-fg: var(--green-700);
  --tint-amber: var(--amber-50);   --tint-amber-fg: var(--amber-700);
  --tint-azure: var(--azure-50);  --tint-azure-fg: var(--azure-700);
  --tint-slate: var(--n-100);      --tint-slate-fg: var(--n-700);

  /* dải trời đầu trang (thanh điều hướng + tiêu đề + tab), hai vệt cyan trên nền #02222D → #053341 */
  --sky: radial-gradient(…), radial-gradient(…), linear-gradient(180deg, #02222D 0%, #053341 100%);
  --field: linear-gradient(var(--n-50), var(--n-50));  /* V2.3: nền trang phẳng */

  /* bề rộng tối đa vùng làm việc. Màn 2K trở lên không kéo giãn nội dung:
     điều phối cần thêm dòng, không cần thêm chiều ngang */
  --shell-max: 1680px;

  /* bo góc V2.3 */
  --r-sm: 6px;   /* tag, mốc điểm giao */
  --r-md: 10px;  /* nút, ô nhập, chip */
  --r-lg: 14px;  /* card, toast */
  --r-xl: 18px;  /* hộp thoại, bề mặt kính lớn */

  /* đổ bóng: card chỉ --card-shadow rất nhẹ; e1–e3 cho lớp nổi */
  --card-shadow: 0 1px 2px rgba(2,34,45,.05), 0 10px 28px -14px rgba(2,34,45,.18);
  --e1: 0 1px 2px rgba(2,34,45,.06);
  --e2: 0 18px 40px -16px rgba(2,34,45,.35), 0 0 0 1px rgba(2,34,45,.07);
  --e3: 0 30px 80px -24px rgba(2,34,45,.6), 0 0 0 1px rgba(2,34,45,.06);

  /* chữ */
  --font-display: 'Archivo Variable', 'Archivo', 'Be Vietnam Pro', sans-serif;
  --font-text: 'Be Vietnam Pro', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* chuyển động */
  --dur-fast: 120ms;  --dur-md: 250ms;  --dur-slow: 500ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-decelerate: cubic-bezier(0.05, 0.7, 0.1, 1);
  --ease-accelerate: cubic-bezier(0.3, 0, 0.8, 0.15);
}
```

Tám màu `--stop-*` là màu định danh điểm giao; ngoại lệ trang trí duy nhất là kiện của thùng xe minh hoạ ở Bảng giá (mục 5 "Cấm tuyệt đối").

Ba file Archivo (tiếng Việt, latin mở rộng, latin) chép vào `src/assets/fonts/`, khai `@font-face` đầu `src/index.css` để Vite đóng
gói cùng app; Be Vietnam Pro và JetBrains Mono vẫn nạp từ Google Fonts ở `index.html`.

## Mục 4 · Type scale

**Nguồn quét class của Tailwind** (LM-005): `src/index.css` khai báo
`@import 'tailwindcss' source('.')` — chỉ quét `src/`. Không bỏ `source('.')`: mặc định Tailwind v4 quét
cả gốc repo (`AGENTS.md`, `docs/` và các thư mục tạm) và **tải lại toàn trang** dev server
mỗi khi một file ngoài app đổi, làm mất state và làm E2E đỏ ngẫu nhiên. Class chỉ được sinh từ code
trong `src/`; muốn dùng class từ nơi khác thì thêm `@source` tường minh.

## Mục 6 · Không bịa số (LM-052, D-20)

- Trang tài liệu `/thanh-phan` được dùng số mẫu để trình bày component, nhưng lấy từ dữ liệu seed
  thật (132 kiện của chuyến mẫu), không phải số nghĩ ra.

## Mục 8 · Chuyển động

| Tình huống | Thời lượng | Easing |
|---|---|---|
| Hover, nhấn nút | 120ms | standard |
| Toast vào / ra | 200 / 150ms | decelerate / accelerate |
| Panel chi tiết trượt | 280ms | decelerate |
| Modal mở | 220ms | standard |
| Kéo thả sắp xếp | 200ms | standard |
| Chuyển góc camera 3D | 500ms | decelerate |
| Thùng đổi cỡ khi đổi xe | 500ms | decelerate |
| Mở Planner: camera lia từ xa vào góc nhìn (chỉ tier high) | ~1,1 s, một lần | tắt dần |
| Cửa sau mở (hai cánh so le 18 %, bửng, cửa nâng) | 800ms | nhanh rồi hãm, quá đà ≤ 3 % |
| Kiện rời thùng khi dỡ | 700ms | nhấc, tăng tốc, hãm, mờ dần ở cuối |
| Xoay camera một vòng (Planner) | 9 s, tốc độ đều | — |
| Một bước phát lại xếp hàng | 400–700ms | decelerate |
| Kiện vào thùng khi Planner đang phát | ~0,9 khoảng chờ tới bước sau, 400–4.000 ms | giảm tốc theo đường cong |
| Nhịp sáng khi chọn kiện (viền 3D) | 480ms, một lần | nở rồi về |
| Kiện thả sai chỗ trượt về chỗ cũ (chỉnh tay) | 180ms | decelerate |
| Viền đỏ của kiện đang vướng khi thả sai | 480ms, một lần | sáng rồi tắt |
| Nhịp sáng mọi kiện của điểm giao vừa xếp xong | 480ms, một lần | sáng rồi tắt |
| Máy quay lùi khi phát xong lượt xếp | 500ms, một lần mỗi phiên | decelerate |
| Cửa sau khi Duyệt: đóng · đứng đóng · mở | 800 · 1.200 · 800ms, một lần | như cửa mở lúc vào cảnh |
| Chạy giả định (Planner): một chặng đường / dỡ một điểm | 5,8 s / tối đa 3,6 s | kịch bản `drive-timeline.ts` |
| Cảnh kho màn đăng nhập (video lặp, có nút dừng) | 8 s, liên tục khi trong khung nhìn | — |
| Đường đăng ký: xe chạy tới mốc mới, vạch đã đi dài ra | 900ms, một lần mỗi bước | nhanh dần rồi hãm |
| Đăng ký: thẻ của bước hiện ra · dấu "Đã thanh toán" | 350 · 300ms, một lần | decelerate |
| Thẻ đăng ký ở màn đăng nhập khi rê / focus: tờ lịch lật · đường và bánh xe chạy | 350ms một lần · chỉ trong lúc rê | decelerate · đều |
| Pha "đang tính" của bản thử (đọc 450 ms, mỗi phương án 750 ms, so sánh 300 ms) | 3 s | — |
| Dựng phương án của bản thử (một thẻ: kiện rơi 1 s + 300 ms; ba thẻ so le 350 ms) | ~2,7 s cả lượt | decelerate |
| Hộp chạy tối ưu: khối mẫu rơi vào thùng (mỗi khối 380 ms) | ≤ 900 ms cả lượt | decelerate |
| Hộp chạy tối ưu: khối co theo chiều dài mới / kiện thật sang chỗ mới | 500 / 400 ms | standard |
| Hộp chạy tối ưu: vệt sáng qua thùng mỗi lần số lượt tìm tăng | 900ms, một lần | tốc độ đều |
| Hộp chạy tối ưu: số đếm lên / đoạn mới của đường kết quả / dấu tích của bước | 500 / 300 / 200 ms | decelerate |
| Hộp chạy tối ưu: cảnh kết (thẻ phương án so le 250 ms) rồi mở So sánh | ≤ 1,75 s | decelerate |
| Bảng giá: xếp kiện vào ba thùng lần đầu (kiện rơi 380 ms, một thùng ~0,8 s, so le 300 ms) | ~1,5 s cả lượt | decelerate |
| Bảng giá: kiện thêm khi kéo thanh | 220ms | decelerate |
| Bảng giá: viền gradient AI của thẻ hạng AI | 9 s một vòng, liên tục khi trong khung nhìn | tốc độ đều |
| Số ở ô số liệu lăn, thanh mức của số liệu tĩnh (`ProgressBar grow`) | 500ms, một lần | decelerate |
| Phần gập mở / đóng (`FoldMotion`) | 250ms | standard |
| Thân bảng khi tập dòng đổi (`useRowsFade`: lọc, đổi trang) | 150ms, chỉ độ mờ | standard |
| Tờ trượt từ đáy mở / đóng | 320 / 200ms | decelerate / accelerate |
| Biểu đồ bảng điều khiển | 500ms, một lần | ease-out |
| Dấu xong việc (duyệt phương án, xếp xong, giao xong; `DoneMark`) | 500ms, một lần: đĩa rồi nét tích | decelerate |
| Biển tên `/cong-ty`, thẻ nhân viên `/ho-so` đung đưa (`lm-sway`; thẻ nhân viên từ 1.024 px) | 1,3 s, một lần | standard |
| Hàng chờ `/ho-tro`: mỗi tin bật tới, so le 130 ms | 460ms, một lần | decelerate |
| Sân kho: bật đèn lúc vào trang | 620 ms mỗi cửa, so le 105 ms, cả lượt < 2 s, một lần | tốc độ đều |
| Sân kho: máy quay tới cửa / về sân | 950 ms | tăng rồi giảm tốc |
| Sân kho: khép cửa thùng khi kho xếp xong | 950 ms | tăng rồi giảm tốc |
| Sân kho: xe rời cửa khi tài xế xuất phát | 3,9 s, một lần | tăng tốc |
| Sân kho: vạch quét ba phương án | 2,4 s, một lần | tăng rồi giảm tốc |
