# Luật: trợ lý "Hỏi Lumo" (`src/features/marketing/assistant/`)

Đọc khi sửa code trong `src/features/marketing/assistant/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — thẻ đề xuất: `cards/`.

## Mục 1 · Sản phẩm

- **Trợ lý "Hỏi Lumo"** (`marketing/assistant/`, gắn ở `PublicPage` nên có ở trang giới thiệu, Bảng giá và hai trang pháp lý; `/phuong-an-mau` không có): trợ lý **thụ động** — không tự mở, không
  lời mời bật lên. **Hai chế độ theo nhóm `assistant`** (`ASSISTANT_USES_AI` ở `assistant-api.ts`). Kho mẫu: trả lời từ **bộ câu trả lời soạn
  sẵn** (`assistant-kb.ts`, 16 chủ đề; câu ở nhánh `assistant` của từ điển), **không phải AI** và không bao giờ nói mình là AI; dòng nhỏ dưới ô
  gõ — cũng là mô tả của hộp thoại — nói Lumo trả lời từ tài liệu của LoadMaster, không phải nhân viên tư vấn. Khớp câu hỏi bằng từ khoá vi +
  en không dấu (`assistant-match.ts`, dưới ngưỡng thì nói thẳng là chưa có câu trả lời). **Nối máy chủ**: Lumo là **trợ lý AI** và
  dòng dưới ô gõ nói vậy, kèm "có thể nhầm" (`panel.disclaimerAi`: tư vấn cả chuyện vận chuyển hàng hoá lẫn LoadMaster, giá cước chỉ để tham
  khảo — chủ dự án chốt 28/12/2026; trong ứng dụng `disclaimerAiApp`). Câu cần mô hình đi tới mô hình qua
  `askAssistant` (`assistant-api.ts`, giới hạn 45 giây): khách `POST /api/assistant/public/messages` kèm `guestKey` — mã ngẫu nhiên 32 ký tự giữ
  ở `sessionStorage` `loadmaster.tro-ly-lumo` —, người đã đăng nhập `POST /api/assistant/messages` kèm đường dẫn và tiêu đề của màn đang mở; cả hai yêu cầu kèm `supports: ['open_page', 'proposal', 'proposal_v2']` (một hằng `ASSISTANT_SUPPORTS` ở `assistant-dto.ts`: bản web này mở được màn Lumo bảo mở, vẽ được thẻ đưa yêu cầu vào chuyến (`proposal`) và các thẻ một việc có chi tiết, cảnh báo, bước tiếp (`proposal_v2`) — máy chủ chỉ đưa công cụ `open_page` và các công cụ soạn thẻ cho mô hình khi yêu cầu nói vậy, nên Mobile và bản web cũ không nhận `navigate` hay `proposal`; máy chủ cũ bỏ qua trường lạ);
  lượt sau gửi `conversationId` máy chủ trả về, "Bắt đầu lại" mở hội thoại mới. **Trong ứng dụng, cuộc trò chuyện sống qua tải lại trang**: mã hội thoại của bề mặt `app` lưu ở
  `sessionStorage` `loadmaster.lumo.hoi-thoai` (`{ person, id }` — `person` là `signedInKey`, khoá của `AssistantSignedIn` và chủ cuộc trò chuyện), chỉ đúng người đó đọc lại; khung chat dựng
  lên (`useRestoredConversation`, một lần mỗi lần tải trang) gọi `GET /api/assistant/conversations/{mã}` và đặt chữ cũ **lên đầu** cuộc trò chuyện dưới một dòng nhỏ "Cuộc trò chuyện trước"
  (`assistant.panel.previous`): **chỉ chữ** — vẽ bằng cùng `AnswerText` với câu trả lời thường, không liên kết, thẻ, lệnh mở màn hay đánh giá. Chữ về muộn (người dùng đã gõ trước) đứng trên các dòng đã
  có, không đè và không đảo chỗ dòng mới; bị bỏ nếu "Bắt đầu lại" hay đổi người xảy trước. Chữ về sau khi một lượt đã xong (GET kẹt lâu) thì bỏ **đuôi** trùng lượt đang hiện: cặp `user` + `ai` liền nhau đang hiện mà hai dòng cuối của chữ cũ là cùng cặp (chữ cắt khoảng trắng hai đầu) thì không vẽ hai lần (`withoutTurnsOnScreen`; chỉ ở đuôi — câu hỏi gợi ý lặp ở giữa thì giữ). 404 → cuộc mới, không báo lỗi; lỗi khác (mất mạng, 5xx) → chưa có chữ cũ nhưng vẫn nói tiếp bằng mã đó. Khoá mất khi "Bắt đầu lại",
  đăng xuất, đổi người, đi sang trang công khai (bề mặt khác). Trang công khai không đổi: mã hội thoại chỉ trong bộ nhớ, mã khách `guestKey` ở `sessionStorage`. **Ba mức trả lời** — bộ định tuyến thuần `routeQuestion` (`assistant-route.ts`,
  trả `{ route, topicId?, reason }`, `reason` là mã): `SMALL_TALK` (chào, cảm ơn, tạm biệt, "ok" → câu ngắn của nhánh `assistant.smallTalk`
  kèm câu hỏi gợi ý ở trang công khai; không gọi mô hình ở mọi bề mặt, kể cả khi đang nói tiếp với mô hình và ở kho mẫu) · `PREPARED` (câu
  soạn sẵn của một chủ đề) · `MODEL`. **Chất lượng trước**: thà gọi mô hình còn hơn trả câu soạn sẵn qua loa hay sai chủ đề — `PREPARED` chỉ
  khi không đang nói tiếp với mô hình, khớp đúng một chủ đề (chủ đề thứ hai dưới `MIN_SCORE`), câu ngắn (`MAX_PREPARED_WORDS`) một ý, không
  có tín hiệu sâu (bực / báo lỗi / gấp, cố lừa, hỏi tiếp lượt trước, nhiều ý, có số, so sánh, điều kiện, kể về công ty mình, chuyện chở hàng
  đời thường như đóng gói, xếp vào thùng (`HAULAGE`), "tại sao", "tính thế nào", "là gì") và mọi chữ đều là chữ chức năng hoặc chữ câu soạn sẵn của chủ đề đã nói tới (`assistant-route-words.ts`). Chữ viết tắt
  kiểu nhắn tin ("ko", "dc", "bn", "thx") mở ở bước chuẩn hoá chung `chatText` (`assistant-chat-text.ts`) của cả bộ khớp và bộ định
  tuyến. Cổng: `assistant-route-corpus.ts` (222 câu khách gõ đã gắn nhãn) — không câu sâu nào bị trả sẵn, không câu soạn sẵn nào sai chủ
  đề, và tỷ lệ câu cơ bản trả sẵn không rớt dưới mức đã chốt; sửa luật thì chạy `assistant-route.test.ts`, không sửa nhãn cho dễ qua. Nối
  máy chủ, trang công khai: câu gõ đi qua bộ định tuyến; câu gợi ý (chủ đề) là câu soạn sẵn; dưới câu soạn sẵn (khi mô hình dùng được) có nút
  phụ "Chưa đúng ý? Hỏi Lumo chi tiết" gửi lại **đúng câu đó** cho mô hình, bỏ qua bộ định tuyến (`escalate`), focus vào vùng trò chuyện như
  nút gợi ý; cạnh nó lối sang form liên hệ đổi chữ thành "Gửi câu hỏi cho đội LoadMaster". Từ lúc có hội thoại với mô hình, câu sau (trừ xã
  giao) nói tiếp với mô hình. Mỗi lượt trang công khai không gọi mô hình (`SMALL_TALK`, `PREPARED`) và mỗi lần bấm "Hỏi Lumo chi tiết"
  (`ESCALATED`) gửi một lượt đếm `POST /api/assistant/public/route-events` `{ route, topicId, locale }` (`recordRoute`): client không
  token, gửi rồi quên, lỗi bỏ qua, không bao giờ có chữ khách gõ hay mã khách; kho mẫu không gửi. Số đếm đó đọc ở màn
  `/nen-tang/tro-ly-lumo` (mục 9 "Nối backend", ý "Số đếm xu hướng của trợ lý Lumo"). Trong ứng dụng chỉ câu xã giao không gọi
  mô hình. Trang Chính sách bảo mật nói đúng điều này. Máy chủ bận, hết
  ngân sách (`ASSISTANT_*`) hay không tới được thì **Lumo nói thật khi không khớp** (chủ dự án chốt 28/12/2026, thay quyết định 28/11; `assistant-unavailable.ts`, cả hai
  bề mặt): câu soạn sẵn chỉ hiện khi câu hỏi kèm sẵn chủ đề hoặc bộ định tuyến, xét riêng câu đó, chọn `PREPARED`; không thì một câu "Mình chưa trả
  lời được câu này lúc này…" (`assistant.unavailable`; quá trần lượt là câu riêng) — không hứa thời gian, không mã lỗi hay thông điệp thô. Dòng
  cuối có nút phụ "Thử lại" gửi lại đúng câu đó thẳng tới mô hình (`retry`, không ghi lượt đếm) và, chỉ ở trang công khai, "Gửi câu hỏi cho đội LoadMaster".
  Câu trả lời của mô hình vẽ bằng phần tử thường (`assistant-text.ts`: đoạn, gạch đầu dòng, bước — bỏ dấu Markdown, không bao giờ đưa HTML vào
  trang); liên kết máy chủ gợi ý chỉ giữ đường dẫn trong app mà người xem mở được (`openableLinks` + `canOpenRoute` của `app/route-access.ts`,
  tối đa ba). **Lumo tự mở màn** (chỉ khi người dùng vừa bảo mở — "mở trang đội xe giúp tôi" — hay vừa bấm Xác nhận ở thẻ đề xuất (bên dưới); không bao giờ tự mở khung chat hay tự đưa người dùng đi nơi họ không
  nhờ): câu trả lời mang thêm `navigate` (một liên kết, cùng đích với liên kết dưới câu trả lời — liên kết đó vẫn còn, là liên kết hoặc là dòng "Bạn đang ở màn …"; máy chủ chưa đưa nó vào danh sách thì `replyOf` thêm vào đầu, để màn bị chốt chặn vẫn có đường mở bằng tay, vẫn tối đa ba liên kết) và màn mở **đúng một lần**, lúc câu trả lời vừa về (`useAskAssistantMutation` gọi `onNavigate`; mở lại khung chat hay dựng lại lịch sử không mở lại), qua `pageToOpen`
  (`assistant-navigate.ts`, thuần). Chỉ mở khi mọi chốt cùng qua: đường dẫn trong app mà vai trò mở được (`openableLinks` + `canOpenRoute`); người dùng vẫn
  ở màn lúc hỏi (`askedAt`; đã đi sang màn khác trong lúc chờ thì không kéo về); khung chat còn dựng, còn mở và không bị hộp thoại modal khác che (người dùng vừa bấm một liên kết của thanh điều hướng trên trang có dữ liệu chưa lưu và hộp "Rời trang" đang hỏi:
  Radix đặt `pointer-events: none` lên khung — `panelCovered` của `useAssistantChat`; không dùng `aria-hidden` vì khung có vùng `aria-live` nên Radix không ẩn nó); Planner không đang Chỉnh sửa và không còn bản chỉnh chưa Duyệt
  (`viewerEditing`: `ViewerHandle.mode` là Chỉnh sửa **hoặc** `hasEdits` — bấm "Xem" xong bản chỉnh vẫn còn, rời màn là mất mà không hỏi); đích không rời khung ứng dụng (`leavesApp` = `isPublicRoute` của `app/route-access.ts`: route
  ngoài `RequireAuth` của bảng route, ví dụ Bảng giá — nút trợ lý ở đó là nút công khai, bề mặt khác, `assistantSession.bind` sẽ đóng cuộc trò chuyện vừa có câu trả lời; liên kết vẫn còn để bấm tay); chưa ở đúng màn đó (so đường dẫn **và query**:
  `/kho?chuyen=42` — phiên đang tải — không phải `/kho`; còn "vẫn ở màn lúc hỏi" chỉ so đường dẫn). Nơi gọi biết thêm một cách gọi khác của cùng màn đó thì truyền `isThere` (thẻ đề xuất: `/chuyen/14` và `/chuyen/TRIP-…` là cùng một chuyến). Một chốt không qua thì không mở gì và không toast — liên kết dưới câu trả lời là đường mở bằng tay. Mở thì
  `navigate(to)`: trang đang có dữ liệu chưa lưu vẫn hiện hộp "Rời trang" của nó (`useBlocker`); khung chat từ 768 px vẫn mở, dưới 768 px (tờ phủ cả
  màn) đóng trước, không trả focus về nút mở. **Liên kết tới màn đang mở** (`AnswerLinks`, dùng chung cho câu trả lời và bản tin "Tóm tắt hôm nay"):
  so `link.to` với đường dẫn **cộng query** của `useLocation()` (`pathname + search`); bằng nhau thì không vẽ chip bấm — bấm cũng không đi đâu — mà vẽ dòng chữ "Bạn đang ở màn {label}"
  (`assistant.ai.linkHere`, biểu tượng `MapPin` `aria-hidden`, `aria-current="page"`, cùng chiều cao chip, không viền / bóng), và quay lại thành liên kết khi người dùng đi
  màn khác; liên kết có `#` luôn là liên kết thường, liên kết có `?` chỉ là dòng chữ khi đúng bằng cả đường dẫn lẫn query hiện tại (ở `/kho?chuyen=42` thì liên kết `/kho` vẫn là liên kết thường). Chip ↔ dòng chữ đổi chỗ trong `role="log"`: chỉ câu trả lời cuối được đọc lên (`isLast`; nhóm liên kết của câu cũ `aria-live="off"`). Bấm liên kết khi khung còn mở thì focus chuyển vào vùng trò chuyện (chip bị bấm biến mất; `AssistantLog.navigated`) để Esc vẫn đóng khung; dưới 768 px khung đóng nên trang đích tự đặt focus. Trong ứng dụng, trợ lý tự mời chuyển câu hỏi cho đội hỗ trợ: hai nút "Có, chuyển cho đội hỗ trợ" / "Không cần" gửi đi như một
  lượt trả lời, máy chủ tạo yêu cầu hỗ trợ và màn nêu mã; lối "Hỏi đội LoadMaster" sang form liên hệ chỉ có ở trang công khai.
  **Thẻ đề xuất** (câu trả lời mang thêm `proposal`: "Đưa N yêu cầu giao vào chuyến X" — một nhóm có nhãn nằm giữa chữ và liên kết, ngay dưới tiêu đề một dòng
  nhỏ tên chuyến khi máy chủ gửi `tripName` (máy chủ cũ không gửi, hay tên trống: không có tên; tiêu đề vẫn dùng mã chuyến), cùng dòng đó "Soạn lúc {giờ}" — lúc câu
  trả lời về tới app (`preparedAt` của mục trong phiên), chỉ khi thẻ còn mở hay đang chạy —, mỗi yêu cầu một dòng
  khách / điểm đến / hạn / số kiện; **luôn có một dòng cảnh báo** khi thẻ còn mở hay đang chạy: chuyến đang Đã lập kế hoạch thì nói chắc (`backToDraft`, kèm biểu
  tượng cảnh báo vàng): thêm yêu cầu sẽ bỏ thứ tự điểm giao đã chốt và tuyến đang có, làm phương án xếp hàng thành lỗi thời (phải tối ưu và duyệt lại) và đưa chuyến về Nháp; không thì nói "nếu"
  (`mayBackToDraft`, chữ nhỏ xám, không biểu tượng: thẻ soạn lúc chuyến còn Nháp vẫn có thể được bấm sau khi chuyến đã Đã lập kế hoạch).
  **Máy chủ chỉ soạn thẻ; không có gì được ghi cho tới khi người dùng bấm "Xác nhận đưa vào chuyến"**. Chỉ trong ứng dụng: máy chủ chỉ soạn thẻ khi
  yêu cầu có `proposal` trong `supports`, và `replyOf` bỏ `proposal` ở bề mặt khách nên trang công khai không bao giờ có thẻ. Nút Xác nhận chỉ có khi người
  dùng có quyền `trips.edit` (như nút "Thêm yêu cầu giao" ở màn chuyến; không có quyền thì thẻ chỉ có "Bỏ qua"). **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt** (`viewerEditing`, đọc lúc bấm) thì bấm Xác nhận **không gửi gì**
  (thêm yêu cầu làm phương án của chuyến lỗi thời, bản chỉnh mất công): thẻ giữ nguyên, nút còn đó, vùng `status` nói `editsPending` ("Khung 3D đang ở chế độ Chỉnh sửa hoặc
  có bản chỉnh chưa duyệt. Duyệt hoặc hoàn tác bản chỉnh, bấm Xem, rồi bấm lại." — đúng cho cả hai ca: chế độ Chỉnh sửa chưa có bản chỉnh nào, và đã bấm Xem mà bản chỉnh còn đó)
  và nói **lại ở mỗi lần bấm** (`editsBlocked` đếm lần bấm bị chặn, là `key` của dòng lý do: phần tử mới ở mỗi lần bấm để vùng `status` có thay đổi cho trình đọc màn hình; chưa thử với trình đọc thật);
  hết bản chỉnh và về chế độ Xem rồi bấm lại thì gửi bình thường. Bấm (khi gửi được) thì app gọi **đúng API của màn chuyến**
  (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`, `useAssignBackendRequirementMutation`) bằng token của chính người đó, **từng yêu cầu một, mỗi yêu
  cầu đúng một lần trong một thẻ** (mất mạng thì lời gọi vẫn đi và báo `NETWORK_ERROR` ngay — `networkMode: 'always'`, dùng chung với hộp "Thêm yêu cầu giao" của màn
  chuyến, không treo ở "đang chờ có mạng"; một yêu cầu có trên hai thẻ thì mỗi thẻ gửi riêng và thẻ sau nhận lời từ chối của máy chủ thành một dòng lỗi): `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, và việc chạy nằm trong phiên (`assistantSession`) chứ không ở state của
  thành phần — bấm đúp, đóng rồi mở lại khung chat không gửi lại gì. **Thẻ không chờ màn tải lại giữa các yêu cầu**: lời gọi của thẻ tắt việc làm mới của nó
  (`useAssignBackendRequirementMutation(tripId, { refresh: false })`), và sau yêu cầu cuối danh sách yêu cầu giao cùng các truy vấn của chuyến được làm mới **một lần**
  (`refreshAfterAssign`, không `await`, chạy sau khi thẻ đã báo xong và đánh dấu cũ trước khi mở màn chuyến; lỗi văng ngay của nó bị bỏ qua, thẻ không kẹt ở "Đang đưa vào chuyến…") — kể cả khi việc chạy bị dừng giữa chừng hay mọi dòng đều lỗi, miễn đã có ít nhất một yêu cầu được gửi
  (vào được hay lỗi: lỗi mất mạng / hết giờ chờ có thể đã tới máy chủ, lỗi "không còn chờ xếp chuyến" nghĩa là danh sách trên màn đã cũ); chưa gửi yêu cầu nào thì không làm mới. Hộp "Thêm yêu cầu giao" giữ cách cũ (làm mới rồi chờ tải xong). Một dòng lỗi không dừng các dòng còn lại — **trừ mất mạng
  hay hết giờ chờ** (`NETWORK_ERROR`, `TIMEOUT`; `stopsRun`): các dòng sau cũng sẽ hỏng nên không gửi, chúng là "chưa gửi" và không tự gửi lại khi có mạng; lý do là câu của app (`dataErrorMessage`; riêng `INVALID_DELIVERY_REQUIREMENT_TRANSITION` — yêu cầu không còn chờ xếp chuyến — thẻ nói câu riêng `notWaiting`: "Yêu cầu này không còn chờ xếp chuyến, có thể đã được đưa vào một chuyến (kể cả chuyến này).", vì máy chủ trả mã đó cả khi yêu cầu đã nằm trong chính chuyến này; câu chung ở `apiErrors` không đổi), không
  bao giờ chữ thô của máy chủ; tên một dòng ở chỗ báo lỗi / "chưa gửi" là khách kèm điểm đến khi có (`lineName`: "An Phát (Bình Dương)"), để hai yêu cầu của một khách
  phân biệt được. **Việc chạy dừng hẳn** (các dòng còn lại không bao giờ được gửi, đăng nhập lại cũng không chạy tiếp) khi: một yêu cầu báo mất mạng hay hết giờ chờ; "Bắt đầu lại"; đăng xuất; người khác
  đăng nhập; đi sang trang công khai có nút trợ lý (bề mặt khác nên `assistantSession.bind` đóng cuộc trò chuyện); tải lại trang (thẻ và việc chạy chỉ nằm trong bộ nhớ: chữ cũ của cuộc trò chuyện được nạp lại nhưng không kèm thẻ; yêu cầu đã
  vào chuyến vẫn ở đó, các dòng chưa gửi không ai gửi nữa). Dòng nào chưa tới lượt thì thẻ ghi "chưa gửi" (không có nút chạy tiếp) — **chỉ khi chính người đó còn,
  hay đã đăng nhập lại, trong cuộc trò chuyện**; "Bắt đầu lại", người khác, trang công khai và tải lại thì thẻ mất — cùng cuộc trò chuyện, trừ tải lại: chữ cũ về, không kèm thẻ —, không còn gì để ghi. Người đăng nhập do
  `AssistantSignedIn` báo, một thành phần đặt một lần trong `Providers`, không do các nút mở trợ lý (khung ứng dụng và màn toàn màn hình mỗi nơi một nút, có lúc không nút nào đang dựng). Mọi dòng đã vào thì app mở
  màn chuyến qua `useOpenAssistantPage` — cùng các chốt như Lumo tự mở màn (chỗ chung của hai việc; `askedAt` là màn lúc bấm). Có dòng lỗi hay chưa gửi, hoặc
  một chốt không qua, thì không tự đi đâu và thẻ có nút "Mở chuyến" (liên kết qua cùng bước kiểm vai trò và route; vùng bọc `aria-live="off"` như nhóm liên kết của câu cũ,
  vì vùng `log` đã đọc dòng kết quả). **Đang ở màn chuyến rồi thì không có nút và Lumo không tự đi**: `/chuyen/{mã số}` hay `/chuyen/{mã chuyến}` (bỏ `/` cuối và query;
  `proposalOnTripScreen`, nhận mã chuyến đã giải mã; mã chuyến không phân biệt hoa thường như màn chuyến đọc nó — `/chuyen/trip-2026-1101` cũng là chuyến `TRIP-2026-1101`) là cùng một màn chuyến, nên `useOpenAssistantPage` nhận thêm `isThere`; màn con như `/chuyen/14/toi-uu` là màn khác, vẫn có nút. **Báo kết cục về máy chủ** (`reportOutcome` ở `assistant-api.ts`, `POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome`; thẻ có mã
  `proposal.id` — máy chủ cũ không gửi thì `null`: thẻ vẫn chạy và bỏ qua được, chỉ không báo gì): khi mọi yêu cầu xong (`outcomeOf`: `DONE` / `PARTIAL` / `FAILED`, `okCount` tối đa 50, tối đa 10 dòng lỗi
  `{ itemIndex, code }` — `itemIndex` là vị trí của dòng trong `proposal.items`, `code` là `ApiError.code` khớp `^[A-Z0-9_]{1,64}$`, còn lại `OTHER`; dòng chưa gửi không tính; kể cả khi việc chạy dừng vì mất mạng) và
  khi bấm Bỏ qua (`DISMISSED`), tới hội thoại **ghi trên mục `ai` của thẻ** (`assistantSession.cardConversationId`: hội thoại lúc câu kèm thẻ về tới app — không phải hội thoại hiện tại của phiên, có thể đã khác); việc chạy bị dừng vì đăng xuất, đổi người hay "Bắt đầu lại" thì **không báo**. **Gửi rồi quên**: sau khi thẻ đã báo xong, màn không chờ và không bao giờ hiện lỗi
  của nó; mất mạng thì thử lại một lần sau 1,5 giây — **chỉ khi người đăng nhập vẫn là người đã bấm**: `useConfirmProposal` nhớ `assistantSession.signedIn()` lúc bấm và đưa `reportOutcome` một câu hỏi `stillSender` (đối số thứ tư, hỏi trước **mỗi** lần gửi, kể cả lần thử lại — `api()` lấy token lúc gửi, nên đăng xuất hay đổi người trong lúc chờ mà không hỏi thì lời báo đi không token hay mang token người khác; `assistant-api.ts` không import phiên); không bao giờ ném (kể cả mã có nửa cặp thay thế lẻ làm `encodeURIComponent` ném); hàm trả `Promise<boolean>` (`true`: máy chủ nhận) cho nơi cần chờ; chỗ chung của cả hai loại thẻ là `cardReporter` (`cards/card-report.ts`).

  Thẻ đưa yêu cầu vào chuyến cũng mang `nextSteps` (`proposalOf`, mặc định rỗng). Bản dịch mục tiêu tuyến (`SHORTEST` · `AVOID_CONGESTION` · `DEADLINE_FIRST`) lấy từ `RouteOptimizationService` của backend. Code: `cards/card-types.ts` (kiểu, hằng, quyền, `wireOutcome` — thuần), `cards/card-executors.ts`, `cards/card-outcome.ts` (`DONE_OUTCOME`, `failedOutcome`), `cards/card-actions-api.ts`,
  `cards/run-optimization.ts` (việc của thẻ chạy tối ưu 3D), `cards/run-timing.ts` (nhịp đọc job và giới hạn), `cards/setup-screen.ts` (`onSetupScreen`, `setupPath`), `assistant-chain.ts` (chuỗi bước), `cards/card-report.ts`, `cards/useConfirmCard.ts`, `cards/CardFrame.tsx`, `cards/CardDetails.tsx`, `AssistantActionCard.tsx`. **Đánh giá câu trả lời** (`AssistantFeedback`, cuối bong bóng của mỗi câu `ai` **có `replyId`** — mã của chính câu trả lời,
  máy chủ mới gửi: vào `AssistantReply.replyId` và mục `ai`, kèm `conversationId` **lúc câu về tới app**; máy chủ cũ không gửi thì `null` và không có nút): hai nút icon (`ThumbsUp` / `ThumbsDown`, `aria-pressed`, tên `assistant.feedback.up` / `down`,
  32 px, 48 px trên máy cảm ứng, 56 px ở bản cảm ứng). Bấm là gửi ngay `sendFeedback` (`assistant-api.ts`): `POST /api/assistant/feedback` (token của người dùng) hay `POST /api/assistant/public/feedback` kèm `guestKey` (trang công khai; client **không
  token** như `recordRoute`, kể cả khi đang đăng nhập), thân `{ conversationId, replyId, rating: 'UP' | 'DOWN', reason? }` — chỉ enum, không có ô ghi chú (máy chủ nhận `note` tối đa 300 ký tự, bản web không dùng). "Chưa tốt" gửi `DOWN` rồi mở hàng chip lý do
  (`assistant.feedback.reasons`: Sai · Thiếu thông tin · Khó hiểu · Khác, chọn một; chọn thì gửi lại kèm `reason`); đổi ý được, bấm lại nút đang chọn không đổi gì. **Mỗi lúc một lời gọi cho một câu, theo thứ tự**: lựa chọn ghi vào `rating` của mục
  (`choice` người dùng chọn, `saved` máy chủ đang giữ, `sending`, `failed` — `chooseRating` / `nextRating` / `savedRating` / `failRating` của `assistantSession`), vòng gửi (`useReplyFeedback.ts`) lấy lựa chọn **mới nhất** sau mỗi lời gọi nên bấm đúp hay đổi
  liên tiếp kết thúc ở lựa chọn cuối (lựa chọn giữa chừng bị thay thì không gửi), và sống ngoài thành phần (đóng khung chat không làm mất hay gửi lại); "Bắt đầu lại" hay đổi người thì không gửi tiếp, và người đăng nhập đổi giữa lúc đang gửi thì lựa chọn còn
  lại không gửi bằng token của người mới. Lỗi: nút về điều máy chủ đang giữ kèm một dòng `assistant.feedback.failed` ở vùng `status` — không toast. 503 `ASSISTANT_LEARNING_UNAVAILABLE` (`isLearningUnavailable`) thì `feedbackOff` của phiên: ẩn mọi nút tới khi tải lại
  trang, không câu nào (focus về vùng trò chuyện nếu nút đang có focus bị ẩn). Câu soạn sẵn, xã giao, bản tin, câu lỗi, chữ nạp lại (`restored`) và câu không có `replyId` không có nút. Code:
  `assistant-proposal.ts` (kiểu và `proposalOf`, `resultsOf`, `outcomeOf`, `stopsRun`, `notWaiting` — thuần), `useConfirmProposal.ts` (vòng gửi), `AssistantProposalCard.tsx` (thẻ),
  `assistant-feedback.ts` (kiểu đánh giá, `NO_RATING` — thuần), `useReplyFeedback.ts` (vòng gửi đánh giá), `AssistantFeedback.tsx` (hai nút và hàng lý do),
  `useOpenAssistantPage.ts` (mở màn), `useRestoredConversation.ts` (nạp lại chữ cũ sau khi tải trang), `AssistantSignedIn.tsx`. Lớp mạng
  → `useAskAssistantMutation`. **Trong ứng dụng** (`AppAssistant`): nút "Trợ lý AI" 36 px trên **thanh điều hướng**, ngay sau Tìm
  nhanh (ảnh Lumo `wink` trong vòng gradient, tên ở `aria-label` / `title`) — không nổi đè lên bảng như nút góc dưới phải —, **chỉ khi nhóm
  `assistant` nối máy chủ**, người dùng không bị gắn cờ và công ty còn gói hiệu lực (vai trò nền tảng không bị khoá; `appAssistantShown`, thanh
  cũng hỏi hàm này để chừa chỗ). Khung chat neo **góc dưới phải khung nhìn**, cách mép 24 px, cao 560 px (màn thấp hơn thì tới dưới thanh 60 px
  cộng khe 8 px) — không theo chỗ nút, không theo cột `--shell-max` (`data-surface="app"`; trước đây neo theo cột nên màn 2K đẩy khung vào giữa trang). **Màn cảm ứng tài xế**
  (không có thanh điều hướng) có nút "Trợ lý AI" 56 px trên thanh dải trời `TouchTopBar` (`TouchAssistant`, prop `assistant`; điều khiển đặc
  `--sky-solid` như các nút của thanh, cùng điều kiện `appAssistantShown` — kho mẫu không có nút): `/tai-xe`, điểm giao, tổng kết,
  màn thông báo (gồm "đã giao xong" của bản máy chủ). Màn kho (`/kho` và các màn con) nằm dưới thanh điều hướng nên chỉ có nút của thanh, không thêm nút thứ hai. Khung chat bản cảm ứng (`data-dock="touch"`, lớp
  `assistant-touch`: chữ 16 px, nút 56 px qua biến thể `in-[.assistant-touch]:`): dưới 768 px phủ cả màn (`100dvh`, modal), từ 768 px neo
  góc phải ngay dưới thanh — nút đo đáy thanh và ghi `--assistant-touch-top` lên `<html>`. Cùng cuộc trò chuyện, câu hỏi gửi kèm màn đang
  mở (chỉ đường dẫn, không kèm query như `?chuyen=`). **Planner bản máy chủ** (`BackendPlannerSession`) có nút "Trợ lý AI" riêng ở hàng góc dưới phải khung 3D
  (`PlannerAssistant`, mục 7 "Operations"; khung chat `data-dock="planner"` đứng trên hàng nút đó), cùng cuộc trò chuyện. Ở đó câu hỏi gửi kèm
  `viewer` (mã chuyến, mã số phương án, mã kiện đang chọn) và câu trả lời mang `uiActions` — `selectPackage`, `setCameraPreset`, `setStep`,
  `setColorMode`, `openTab` — qua cầu nối thuần `viewer-bridge.ts` (`registerViewer` / `viewerContext` / `dispatchUiActions`, không Three.js):
  kiểm lại từng lệnh (lệnh lạ, tham số sai, mã kiện phương án không có thì bỏ im lặng, không toast), tối đa 5 lệnh mỗi lượt, chỉ chạy lệnh của
  câu trả lời **vừa về** (không chạy lại khi mở lại khung chat), bỏ hết khi đang Chỉnh sửa, khi không có Planner hay Planner đã sang phương án
  khác. Không có lệnh dời, xoay, ghim hay duyệt. Đang chạy giả định (mục 7 "Operations") thì mọi lệnh giao diện cũng bị bỏ. Màn chào trong ứng dụng gợi ý câu theo vai trò (`app-starters.ts`: màn đang mở, chuyến — tài xế: chuyến của mình và điểm kế tiếp —, việc của kho và tra kiện (nhân viên kho), credit, phiếu
  lương (tài xế, nhân viên kho), yêu cầu hỗ trợ, gói cước — chỉ câu máy chủ có công cụ trả lời cho vai trò đó), gửi cho mô hình như câu gõ. Điều phối viên và quản lý
  công ty có thêm nút phụ **"Tóm tắt hôm nay"** ở màn chào (`briefingAvailable`, `briefing-api.ts` → `useBriefingQuery`: `enabled: false`,
  chỉ gọi `GET /api/assistant/briefing` khi bấm): máy chủ đếm số theo công ty và đệm bản tin 2 giờ, mô hình chỉ viết câu; bản tin vào cuộc
  trò chuyện như câu trả lời của Lumo (gạch đầu dòng, "Số liệu lúc HH:mm", liên kết qua `AnswerLinks`), không toast; lỗi nói đúng lý do bằng
  `apiErrors` (`ASSISTANT_*`, quyền, mạng) — không có câu soạn sẵn thay thế. Cuộc trò chuyện gắn với
  bề mặt và người xem (`assistantSession.bind`): đổi người đăng nhập hay đi từ trang công khai vào app thì cuộc trò chuyện cũ đóng và mất. Người xem nhận ra bằng
  `signedInKey` (mã người dùng **và** email, `signed-in-key.ts`), không bằng mã một mình: ở chế độ Keycloak `User.id` là mã của tài khoản mẫu cùng vai trò
  (`userFromBackend`), nên hai người thật cùng vai trò dùng chung mã — cùng một khoá cho chủ cuộc trò chuyện và cho người đăng nhập mà `AssistantSignedIn` báo.
  Ngoài khung chat, trợ lý còn đọc tin nhắn đặt giao của khách thành bản nháp ở form tạo yêu cầu giao (mục 9 "Yêu cầu giao"). Trên
  các trang công khai có trợ lý, nút mở góc
  dưới phải (chữ từ 640 px, 48 px / 56 px cảm ứng, chừa vùng an toàn) có **viền gradient quay** kiểu nút trợ lý AI của AWS (`animated gradient border`: `conic-gradient` theo gradient AI của AWS Cloudscape —
  token `--genai-1…5` ở `index.css`, xanh nhạt → xanh dương → chàm → tím, ngoại lệ duy nhất của luật không tím, quyết định của chủ sản phẩm
  19/11/2026 —, viền 2 px thay viền xám + quầng màu ngoài nút; đứng yên lúc nghỉ, quay khi rê chuột / focus và khi Lumo đang trả lời
  `data-thinking`; khi trang mở quay hai vòng ~4,8 s — dưới mốc 5 s của WCAG 2.2.2; giảm chuyển động thì đứng yên); khung chat có vạch
  gradient 2 px chạy ngang dưới đầu khung chỉ trong lúc đang trả lời (`assistant-thinking-bar`). Khung chat: chưa hỏi gì thì là màn chào
  (`AssistantWelcome`: Lumo `idea` chào một câu, bốn câu hỏi gợi ý thành lưới 2 × 2 có icon); câu trả lời có ảnh Lumo nhỏ bên trái; ảnh ở
  đầu khung có vòng gradient 2 px, quay khi đang trả lời (`assistant-avatar-ring`); chữ "Lumo đang trả lời…" có dải gradient chạy ngang
  (`assistant-shimmer`, phần lớn chữ vẫn `--ink-3`; giảm chuyển động thì chữ xám đứng yên). **Nhịp trả lời**: câu trả lời — soạn sẵn, xã giao
  hay của mô hình — hiện sau 2–6 giây tính từ lúc gửi, theo độ dài câu hỏi và câu sẽ hiện (`thinkingDelayMs` ở `assistant-pace.ts`, đặt một
  chỗ ở `useAskAssistantMutation`; câu về muộn hơn đích thì hiện ngay, lỗi báo ngay), hiệu ứng đang trả lời chạy trong lúc đó; giảm chuyển
  động thì hiệu ứng đứng yên nhưng nhịp chờ vẫn vậy; phép tính gói trả lời ngay; test DOM đặt nhịp 0 ở `src/test/setup-dom.ts`. Ô gõ là một khung bo góc chứa ô gõ tự cao tới
  bốn dòng (Enter gửi, Shift + Enter xuống dòng, xuống dòng gửi đi thành dấu cách) và nút gửi — nút chính của khung chat, mờ khi ô trống;
  focus là viền khung đổi cyan và dày thêm 1 px. Bấm một nút gợi ý (nút biến mất cùng lượt cũ) thì focus vào vùng trò chuyện, không về ô
  gõ (khỏi bật bàn phím ảo). Khung đang mở thì nút mở thành nút thu gọn (mũi tên xuống); tên truy cập vẫn là "Hỏi Lumo", trạng thái nằm ở
  `aria-expanded`. Nút nâng lên khi chạm phần tử mang `data-assistant-avoid` (nút chính của
  phần mở đầu, nút "Tạm dừng / Tiếp tục / Xếp lại" của khung 3D, bộ chọn phương án dưới khung, "Lên đầu trang" —
  `useLauncherLift`; nâng lên chạm phần tử khác thì nâng tiếp qua nó); khung chat là chunk lười: từ 768 px thẻ trắng không modal cạnh nút, hẹp hơn tờ phủ
  cả màn modal. Từ 768 px đầu khung có nút "Phóng to khung chat" / "Thu nhỏ khung chat" (nhãn đổi theo trạng thái): khung rộng 720 px, cao
  tới dưới đầu trang (đỉnh khung cách mép trên 5 rem, không che nút nào của đầu trang); trạng thái `expanded` nằm trong phiên trò chuyện —
  giữ khi đóng mở lại và qua "Bắt đầu lại". **Kéo thả khung chat** (từ 768 px, mọi khung không modal — trang công khai, ứng dụng, Planner,
  màn cảm ứng; `usePanelPlacement`, hàm thuần `panel-position.ts` có test): kéo bằng **đầu khung** (dải trời; nút trong đầu khung vẫn là nút),
  con trỏ `grab` / `grabbing`, `touch-action: none`, pointer capture, vị trí ghi thẳng vào `style` trong lúc kéo (không state React mỗi lần
  di chuột); lúc đang kéo bóng `--e3`. Khung luôn trọn trong khung nhìn — cách mép trái, phải, dưới ít nhất 8 px, đỉnh không lên trên thanh điều
  hướng / đầu trang / thanh dải trời —, kẹp lại khi thả, khi đổi cỡ cửa sổ và khi phóng to / thu nhỏ; thả cách một mép không quá 24 px thì hút
  vào lề 24 px của mép đó (không có chuyển động). **Bàn phím** (WCAG 2.5.7): tay nắm `GripVertical` đầu khung là nút "Di chuyển khung chat"
  (`aria-keyshortcuts`) — mũi tên dời 16 px, Shift + mũi tên 64 px, Home về chỗ mặc định; vùng `sr-only` `aria-live="polite"` nói vị trí mới.
  Nút "Về chỗ mặc định" (`LocateFixed`) chỉ hiện khi khung đã bị dời. Chỗ đã chọn (`placement`, lưu theo mép gần nhất nên đổi cỡ cửa sổ vẫn
  bám góc đã chọn) nằm trong phiên trò chuyện như `expanded`: giữ khi đóng mở lại và qua "Bắt đầu lại", tải lại trang là về mặc định, không
  `localStorage`. Dưới 768 px (tờ phủ cả màn) không có tay nắm, không kéo. `e2e/assistant-drag.spec.ts` đo ở 1.366 × 768. Mỗi câu trả lời tối đa ba câu kèm liên kết tới phần của trang hay Bảng giá; lối đăng ký chỉ khi khách tự đăng ký được. Tính
  gói: số lần chạy × `BILLING_CONSTANTS.optimizationCost` → gói đang bán rẻ nhất đủ credit (`assistant-advisor.ts`), không nói tiết kiệm.
  Phần Gói cước của trang giới thiệu dùng cùng phép tính cho thanh kéo "số lần chạy mỗi tháng" (`PlanAdvisorSlider`: thanh kéo gốc của
  trình duyệt, 15 mức từ 50 tới 10.000, đứng sẵn ở 300); thẻ gói rẻ nhất đủ dùng có viền `--primary` kèm nhãn chữ theo hạng của chính gói đó (`adviceVoice`, `plan-names.ts`: Basic "Rẻ nhất đủ dùng", Pro "Phù hợp nhu cầu", Ultimate "Tối đa hiệu năng"; hạng lạ dùng chữ của Basic) — câu gợi ý dưới thanh kéo đổi theo cùng luật ("Phù hợp nhu cầu của bạn: …", "Tối đa hiệu năng: …"); luật chọn gói không đổi. Bảng
  giá có cùng thanh kéo, đặt trên lưới thẻ (mục 9 "Liên hệ của khách").
  "Hỏi đội LoadMaster" mở form liên hệ (Hỏi thông tin) và điền sẵn câu hỏi qua `state` của điều hướng (không lên URL;
  `ContactSection` đọc một lần mỗi lần điều hướng) — không hứa thời gian trả lời. Cuộc trò chuyện chỉ trong bộ nhớ
  (`assistant-session.ts`): giữ qua hai trang, tải lại là mất (riêng bề mặt `app` giữ mã hội thoại ở `sessionStorage` để nạp lại chữ cũ — xem "Trong ứng dụng, cuộc trò chuyện sống qua tải lại trang"); không `localStorage` (nối máy chủ thì máy chủ lưu hội thoại — Chính sách bảo
  mật nói vậy và nêu nhà cung cấp mô hình AI của trợ lý là bên nhận dữ liệu, không nêu tên). Thêm điều sản phẩm làm được thì thêm chủ đề; câu
  soạn sẵn chỉ nói điều đang đúng của sản phẩm (tư vấn vận chuyển nói chung là việc của mô hình); điều theo nguồn dữ liệu đi qua `AssistantContext` (luật nghỉ bắt buộc chỉ khi giờ đến là của mock).
