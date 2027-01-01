# Luật: chỉnh tay ở Planner (`src/features/viewer3d/editor/`)

Đọc khi sửa code trong `src/features/viewer3d/editor/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 7 · Quy tắc riêng cho 3D

### Manual editor

- Planner có chế độ Xem/Chỉnh sửa. Giao diện và tay kéo của Chỉnh sửa là gói tải lười (`editor/editor-kit.ts` là cửa duy nhất; phần trong gói Planner chỉ vẽ qua `EditorSlots`, `EditorSceneSlot`): tải sẵn lúc rảnh khi phương án chỉnh được, bấm sớm hơn thì chờ gói về rồi mới đổi chế độ (`useEditorMode`). Chỉ kiện đang chọn dùng một proxy mesh; instance tương ứng được ẩn theo ID. Lưới sàn và chỉ dẫn trục có số draw call cố định.
- Kéo dùng pointer capture, ref và cập nhật Three imperative; chỉ commit một lệnh khi thả hợp lệ. Mỗi khung hình chỉ lần di chuyển mới nhất
  được hút, kiểm và vẽ (`requestAnimationFrame` trong `EditorProxy`); thả tay xử lý ngay lần còn chờ rồi mới commit. Trong gesture tạm ngưng camera và raycast instances, khôi phục khi thả/hủy/unmount; camera còn đang lướt (vừa đổi góc nhìn) thì đứng lại ngay tại chỗ lúc nắm (`holdCamera`) — `controls.enabled = false` chỉ chặn tay người dùng, không dừng quãng lướt. Vào Chỉnh sửa thì quãng lướt đang chạy (canh khung lúc mở màn, đổi góc nhìn) tới đích ngay (`EditorCameraSettle`), để kiện và ba mũi tên không trôi dưới con trỏ. Không đưa pointer position qua React mỗi frame.
- Snapping dùng cm trong `viewer3d/editor`: lưới 5 cm, ngưỡng hút 2 cm, hút cả mặt vật cản chịu tải (không hút vật cản không chịu tải), so qua `eq/lt/gt`, vị trí commit qua `roundCm`. Nút nudge đi đúng 1/5/10 cm (mặc định 1); snapping dùng khi kéo hoặc bấm Căn vị trí. Xoay chỉ vòng qua `effectiveOrientations` của kiện (6 mã Spec `LWH … HWL`, tôn trọng `keepUpright`), không xoay quaternion tự do.
- Tính hợp lệ (LM-035) khi kéo/thả/xoay/nudge/căn/khôi phục do constraint engine của domain quyết định (`editor/editor-engine.ts`, dựng một lần mỗi snapshot, `sync` theo placement hiệu lực trước mỗi lần kiểm nên undo/redo/reset không lệch): issue `error` dính tới kiện (chủ thể hoặc `relatedIds`) chặn commit, `warning` vẫn commit; câu qua `formatIssue`. Issue toàn phương án (trọng tâm, tải trục `AXLE_OVERLOAD`) là cảnh báo: không chặn thao tác, cũng không chặn Duyệt.
- **Phím tắt** ở chế độ Chỉnh sửa (`editor/shortcuts.ts`, thuần, `editorShortcut`; cùng một bộ cho Planner kho mẫu và Planner máy chủ): mũi
  tên dời X/Y, Page Up/Down dời Z theo bước đang chọn, giữ Shift là bước lớn `LARGE_NUDGE_CM` (10 cm); R xoay sang hướng được phép kế tiếp,
  Shift + R hướng trước (`previousOrientation`); P ghim / bỏ ghim; Ctrl/Cmd + Z hoàn tác, Ctrl/Cmd + Y hoặc Ctrl/Cmd + Shift + Z làm lại; Esc
  huỷ cú kéo đang dở, không thì thoát tập trung, rồi bỏ chọn kiện. Không bắt phím khi con trỏ ở ô nhập, hộp thoại, menu, listbox. HUD góc khung
  (từ 1.280 px) liệt kê đủ các phím, hẹp hơn là câu `viewer.editor.keyboard` trong panel; nút Hoàn tác / Làm lại / Ghim mang
  `aria-keyshortcuts`. Lý do không đặt được (câu đầu của constraint engine) hiện ngay trên nhãn neo của kiện lúc kéo, ghi thẳng vào DOM;
  khung nét đứt "Vị trí gốc" (`EditorSpatialFeedback`) chỉ chỗ cũ của kiện khi đã dời. Con trỏ chạy trong cùng một ô hút thì không kiểm lại.
- **Thả vào chỗ không đặt được** (`editor/drop-rejected.ts` thuần, `useReturnSlide`, `RejectFlash`): kiện trượt về chỗ cũ trong 180 ms và các kiện
  đang vướng (chủ thể hay `relatedIds` của lỗi — `blockerIds`, tối đa 8) loé viền đỏ một nhịp; bấm dời, xoay, khôi phục bị từ chối cũng loé. Vướng
  vách hay vật cản thì không có kiện nào để loé. Cả nhịp ghi thẳng vào Three.js, một lượt vẽ, dùng chung shader nét (`LINE_PROGRAM`), hết là gỡ.
  Độ đậm của `Line` phải ghi vào **vật liệu**: `animated(Line)` chỉ ghi lên vật thể nên mắt không thấy gì đổi.
  Giảm chuyển động: kiện về thẳng chỗ cũ, viền đỏ vẫn hiện.
- Lịch sử giữ patch trước/sau theo ID, tối đa 200 lệnh, không snapshot placements mỗi lần di chuột. Ghim khóa move/rotate cho đến khi bỏ ghim; ghim **lưu cùng phương án** (FE-BL-02) qua Duyệt (`PackagePlacement.pinned`, mục 9) — ghim hay bỏ ghim kiện là chỉnh sửa cần "Duyệt bản chỉnh" dù không dời kiện nào, nhưng không phải "chỉnh tay" (`manuallyEdited`, nhãn "Đã chỉnh tay" chỉ theo dời / xoay). Reset mọi chỉnh sửa cần dialog; reset riêng bị chặn nếu vị trí gốc đang bị kiện khác chiếm.
- Không tạo placement từ UnplacedPackage, không lưu draft qua phiên/trang và không coi kiểm tra frontend là kết quả tối ưu authoritative.
- **Tay kéo theo trục** (LM-108): ba mũi tên X/Y/Z trên kiện đang chọn (`EditorAxisHandles`, số mesh cố định, vùng nắm
  không vẽ, luôn vẽ đè); nắm mũi tên thì kiện chỉ chạy theo trục đó và chỉ hút mặt trên trục đó; kéo thân kiện vẫn theo mặt phẳng kéo. Kéo
  một trục về trong 6 cm quanh vị trí trong phương án thì hút đúng vị trí gốc (`homeSnapCm`, thắng các mặt khác).
- **Trọng lực khi chỉnh tay** (LM-108; `editor/gravity.ts`): dời một
  kiện hợp lệ thì các kiện đang tựa lên nó mà mất chỗ đỡ rơi thẳng xuống mặt đỡ cao nhất bên dưới (kiện khác, nóc vật cản, sàn), rơi dây
  chuyền lên trên; chỉ đổi `z`, không trượt ngang; kiện đã ghim đứng yên. Kiện dời + các kiện rơi là **một** lệnh lịch sử
  (`GRAVITY_MOVE`, hoàn tác một lần). Hoạt ảnh rơi trong `useCargoMatrices` là **rơi tự do** z = z₀ − ½gt² (`freeFallDropM` của
  `@/domain/handling`, g = 9,81 m/s², ghi ma trận ngoài React, mỗi khung `invalidate`), dừng đúng ở mặt đỡ, không nảy; bỏ qua kiện đang kéo
  và lần đổi phương án; reduced motion đặt thẳng. Dung sai chạm mặt 0,5 cm.
