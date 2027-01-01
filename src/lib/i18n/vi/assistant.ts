/**
 * Trợ lý "Hỏi Lumo" của hai trang công khai `/gioi-thieu`, `/bang-gia` (`features/marketing/assistant`). Lumo trả lời từ bộ câu trả lời
 * soạn sẵn (`assistant-kb.ts`), không phải AI và không phải nhân viên — dòng nhỏ dưới ô gõ (`disclaimer`) nói rõ điều đó. Khi nhóm
 * `assistant` nối máy chủ, câu gõ do mô hình trả lời: dòng đó thành `disclaimerAi` / `disclaimerAiApp` (Lumo là trợ lý AI, tư vấn cả chuyện vận chuyển, có thể nhầm). Tên Lumo là tên riêng, không vào từ
 * điển: câu nói về Lumo nhận tham số `{name}`. Mỗi câu trả lời tối đa ba câu ngắn; số (credit, số luật, số mục tiêu) đi qua tham số từ
 * hằng của code, giá gói đọc từ danh mục gói.
 */
export const assistant = {
  launcher: {
    label: 'Hỏi {name}',
    /** Tên nút trong ứng dụng (nhóm `assistant` nối máy chủ). */
    labelApp: 'Trợ lý AI',
  },
  panel: {
    subtitle: 'Hỏi đáp về LoadMaster',
    /** Trang công khai khi nối máy chủ. */
    subtitleAi: 'Vận chuyển và LoadMaster',
    close: 'Đóng trợ lý',
    restart: 'Bắt đầu lại',
    expand: 'Phóng to khung chat',
    shrink: 'Thu nhỏ khung chat',
    /** Tay nắm ở đầu khung chat (từ 768 px): kéo, hay mũi tên / Shift + mũi tên / Home. */
    move: 'Di chuyển khung chat',
    moveHint: 'Kéo để di chuyển, hoặc dùng phím mũi tên; Home về chỗ mặc định',
    resetPosition: 'Về chỗ mặc định',
    /** Câu cho trình đọc màn hình sau khi dời khung bằng phím. */
    moved: 'Khung chat cách mép {x} {dx} px, mép {y} {dy} px.',
    positionReset: 'Khung chat đã về chỗ mặc định.',
    edges: { left: 'trái', right: 'phải', top: 'trên', bottom: 'dưới' },
    log: 'Cuộc trò chuyện với {name}',
    /** Dòng nhỏ dưới ô gõ, cũng là mô tả của khung chat cho trình đọc màn hình. */
    disclaimer: '{name} trả lời từ tài liệu của LoadMaster — không phải nhân viên tư vấn.',
    /** Hai câu thay `disclaimer` khi nhóm `assistant` nối máy chủ: Lumo là trợ lý AI và có thể nhầm. */
    disclaimerAi: '{name} là trợ lý AI, tư vấn vận chuyển và LoadMaster. {name} có thể nhầm; giá cước chỉ để tham khảo.',
    disclaimerAiApp: '{name} là trợ lý AI, trả lời từ tài liệu và dữ liệu bạn được xem, và có thể nhầm — kiểm lại trước khi làm việc quan trọng.',
    introHintApp: 'Hỏi mình về màn đang mở hay dữ liệu bạn được xem trong LoadMaster.',
    /** Câu hỏi gợi ý của màn chào trong ứng dụng (`app-starters.ts`): mỗi vai trò chỉ thấy câu máy chủ trả lời được cho họ. */
    appStarters: {
      page: 'Màn này dùng để làm gì?',
      trips: 'Có chuyến nào đang vận chuyển?',
      myTrips: 'Hôm nay tôi chạy chuyến nào, điểm giao kế tiếp ở đâu?',
      warehouseTasks: 'Hôm nay kho có chuyến nào chờ soạn, chờ xếp?',
      packageLookup: 'Tra giúp tôi một kiện theo mã',
      credit: 'Công ty còn bao nhiêu credit?',
      payroll: 'Phiếu lương tháng này của tôi thế nào?',
      tickets: 'Yêu cầu hỗ trợ của tôi tới đâu rồi?',
      plans: 'Các gói cước khác nhau thế nào?',
    },
    /** Màn chào khi chưa hỏi gì. */
    greeting: 'Chào bạn, mình là {name}.',
    introHint: 'Hỏi mình về gói cước, credit, cách LoadMaster xếp hàng hay cách dùng thử.',
    /** Trang công khai khi nối máy chủ: Lumo tư vấn cả chuyện vận chuyển, không riêng sản phẩm. */
    introHintAi: 'Hỏi mình về vận chuyển hàng hoá, chọn xe, đóng gói, hay về gói cước và cách dùng LoadMaster.',
    starters: 'Câu hỏi gợi ý',
    followUps: 'Hỏi tiếp',
    typing: '{name} đang trả lời…',
    /** Dòng nhỏ trên chữ nạp lại sau khi tải trang (trong ứng dụng). */
    previous: 'Cuộc trò chuyện trước',
    you: 'Bạn hỏi',
    says: '{name} trả lời',
    error: 'Chưa trả lời được câu này. Bạn thử gửi lại nhé.',
    inputLabel: 'Câu hỏi của bạn',
    placeholder: 'Gõ câu hỏi…',
    send: 'Gửi câu hỏi',
  },
  /** Mỗi chủ đề: `chip` là câu hỏi ngắn trên nút gợi ý, `answer` là câu trả lời (không tham số). */
  topics: {
    plans: {
      chip: 'Giá các gói?',
      answer: 'Mỗi gói tính theo tháng và kèm credit để chạy tối ưu xếp hàng 3D. Đây là các gói đang bán:',
    },
    credit: {
      chip: 'Một lần tối ưu tốn bao nhiêu credit?',
      answer: 'Tối ưu thứ tự điểm giao không tốn credit. Credit còn thừa cuối kỳ không cộng dồn sang kỳ sau.',
    },
    advisor: {
      chip: 'Gói nào hợp với công ty tôi?',
      answer: 'Mỗi tháng công ty bạn chạy tối ưu xếp hàng khoảng bao nhiêu lần? Chọn một mức hoặc nhập số để tính credit cần và gói rẻ nhất đủ dùng.',
    },
    start: {
      chip: 'Dùng thử thế nào?',
      answer: 'Bạn gửi yêu cầu dùng thử qua form liên hệ. Đội LoadMaster tạo tài khoản công ty cho bạn sau khi nhận yêu cầu.',
      answerSelf:
        'Bạn tự đăng ký dùng thử gói Basic: nhập thông tin công ty, xác nhận mã gửi qua email, rồi đội LoadMaster duyệt yêu cầu. Muốn dùng ngay thì đăng ký gói trả phí. Tài khoản dùng thử cần ký thoả thuận dịch vụ trong 72 giờ.',
    },
    howItWorks: {
      chip: 'LoadMaster hoạt động thế nào?',
      answer: 'Một chuyến hàng đi qua năm chặng:',
    },
    roles: {
      chip: 'Ai trong công ty dùng LoadMaster?',
      answer: 'Mỗi người dùng LoadMaster theo vai trò của mình, trên thiết bị hợp với việc đó:',
    },
    devices: {
      chip: 'Có dùng được trên điện thoại không?',
      answer:
        'Có. Nhân viên kho dùng trên máy tính bảng, tài xế dùng trên điện thoại, ngay trong trình duyệt: nút lớn, chữ lớn, mỗi màn một việc. Tài xế còn xem được vị trí từng kiện trên xe bằng hình 3D.',
    },
    packages: {
      chip: 'Nhập kiện hàng thế nào?',
      answer:
        'Nhân viên kho nhập kiện từ file Excel theo mẫu hoặc thêm từng kiện. Trước khi lưu, LoadMaster cho xem trước và chỉ ra dòng nào sai. Mỗi kiện có mã QR riêng để in nhãn dán lên kiện.',
    },
    verify: {
      chip: 'Làm sao biết đúng kiện khi xếp và giao?',
      answer:
        'Ở kho và lúc giao, mỗi kiện được đối chiếu bằng cách quét mã QR hoặc gõ mã in trên nhãn. Nhãn hỏng thì xác nhận tay kèm lý do, và điều phối viên duyệt xác nhận đó.',
    },
    loading3d: {
      chip: 'Phương án xếp hàng 3D gồm gì?',
      answer: 'Bạn xoay xem từng kiện trong thùng xe, tô theo màu điểm giao, rồi chỉnh tay trước khi duyệt.',
    },
    axle: {
      chip: 'Có kiểm tải trục không?',
      answer:
        'Có, khi xe đã khai vị trí và giới hạn của các trục. LoadMaster ước lượng tải trục trước và sau của phương án và báo rõ khi vượt giới hạn. Xe chưa khai trục thì không có số tải trục.',
    },
    routes: {
      chip: 'Có tối ưu tuyến đường không?',
      answer:
        'Có, và đây là việc tuỳ chọn: điều phối viên giữ thứ tự đã nhập, tự sắp lại các điểm giao, hoặc nhờ tối ưu tuyến đề xuất. Khi tính được giờ đến dự kiến, mỗi điểm được so với hạn giao. Khi xe chạy, màn giám sát hiện vị trí xe trên bản đồ, tính lại giờ đến và cảnh báo điểm có nguy cơ trễ hạn.',
    },
    tenancy: {
      chip: 'Dữ liệu công ty tôi có tách riêng không?',
      answer:
        'Có. Tài khoản của một công ty chỉ thấy xe, kiện, chuyến, người dùng của công ty mình; quản trị công ty tạo tài khoản và giao vai trò cho nhân viên. Đội LoadMaster không mở được xe, kiện, chuyến của công ty — đội chỉ thấy tài khoản, gói, credit và yêu cầu hỗ trợ để hỗ trợ bạn.',
    },
    support: {
      chip: 'Cần hỗ trợ khi đang dùng thì sao?',
      answer: 'Người dùng của công ty mở mục "Yêu cầu hỗ trợ" trong menu tài khoản và trao đổi với đội hỗ trợ ngay trong ứng dụng.',
    },
    human: {
      chip: 'Tôi muốn hỏi người của LoadMaster',
      answer: 'Bạn gửi câu hỏi qua form liên hệ; đội LoadMaster đọc và trả lời qua email hoặc số điện thoại bạn để lại.',
    },
    about: {
      chip: 'Bạn là ai?',
      answer:
        'Mình là linh vật của LoadMaster, trả lời từ tài liệu của sản phẩm — không phải nhân viên tư vấn. Mình không ghi nhớ gì sau khi bạn tải lại trang. Câu nào chưa rõ, bạn gửi cho đội LoadMaster.',
      /** Nối máy chủ: khớp với dòng dưới ô gõ (`panel.disclaimerAi`). */
      answerAi:
        'Mình là trợ lý AI của LoadMaster, tư vấn vận chuyển hàng hoá và cách dùng LoadMaster — không phải nhân viên tư vấn. Mình có thể nhầm và giá cước mình nói chỉ để tham khảo. Việc quan trọng, bạn gửi câu hỏi cho đội LoadMaster.',
    },
  },
  /** Phần trả lời dựng từ dữ liệu: danh mục gói, hằng của code. */
  facts: {
    loadingPlans: 'Đang tải danh mục gói…',
    planLine: '{name}: {price} mỗi tháng, {credits}',
    unlimited: 'không giới hạn credit',
    objectives: {
      one: 'Mỗi lần chạy tối ưu cho ra tối đa {count} phương án để so sánh:',
      other: 'Mỗi lần chạy tối ưu cho ra tối đa {count} phương án để so sánh:',
    },
    restRule: 'Giờ đến dự kiến đã gồm nghỉ bắt buộc {rest} phút sau mỗi {drive} giờ lái liên tục.',
    roleLine: '{role}: {device}',
    devices: {
      desktop: 'máy tính',
      desktopTablet: 'máy tính hoặc máy tính bảng',
      tablet: 'máy tính bảng tại kho',
      phone: 'điện thoại',
    },
  },
  /** Tính gói theo số lần chạy tối ưu mỗi tháng. */
  advisor: {
    quickLabel: 'Chọn nhanh số lần chạy mỗi tháng',
    quick: { one: '{count} lần mỗi tháng', other: '{count} lần mỗi tháng' },
    runsLabel: 'Số lần chạy mỗi tháng',
    submit: 'Tính gói',
    invalid: 'Nhập số nguyên từ 1 đến {max}.',
    math: {
      one: '{count} lần × {cost} credit mỗi lần = {credits} credit mỗi tháng.',
      other: '{count} lần × {cost} credit mỗi lần = {credits} credit mỗi tháng.',
    },
    pick: 'Rẻ nhất mà đủ dùng: {name} — {price} mỗi tháng, {credits}.',
    credits: '{count} credit mỗi tháng',
    caveat: 'Đây chỉ là ước tính theo số lần chạy bạn nhập.',
    none: 'Chưa có gói đang bán nào đủ {credits} credit mỗi tháng.',
  },
  /** Liên kết dưới câu trả lời. */
  actions: {
    label: 'Xem thêm',
    plans: 'Xem các gói',
    pricing: 'Mở bảng giá',
    how: 'Xem cách hoạt động',
    trial: 'Đăng ký trải nghiệm',
    registerNow: 'Đăng ký dùng ngay',
    requestTrial: 'Gửi yêu cầu dùng thử',
  },
  /** Câu trả lời của mô hình khi nhóm `assistant` nối máy chủ (`AssistantAiAnswer`). */
  ai: {
    links: 'Mở màn liên quan',
    /** Thay liên kết tới đúng màn đang mở: chữ thường, không phải liên kết. */
    linkHere: 'Bạn đang ở màn {label}',
    handoffQuestion: 'Chuyển câu hỏi cho đội hỗ trợ?',
    handoffYes: 'Có, chuyển cho đội hỗ trợ',
    handoffNo: 'Không cần',
    /** Câu gửi đi khi bấm hai nút trên — trợ lý đọc như người dùng tự gõ. */
    handoffYesMessage: 'Có, chuyển cho đội hỗ trợ.',
    handoffNoMessage: 'Không cần chuyển.',
    ticket: 'Đã tạo yêu cầu hỗ trợ {code}. Đội hỗ trợ trả lời ở mục “Yêu cầu hỗ trợ” của menu tài khoản.',
  },
  /**
   * Hai nút đánh giá dưới câu trả lời của mô hình (`AssistantFeedback`): `up` / `down` là tên (và chú thích) của nút icon; chọn `down` thì hiện hàng lý do (`reasonLabel`, `reasons`).
   * `failed` là một dòng ngắn khi lời đánh giá chưa gửi được (nút đã về như trước, không toast). Máy chủ chưa bật tính năng này thì nút ẩn, không có câu nào.
   */
  feedback: {
    label: 'Đánh giá câu trả lời',
    up: 'Câu trả lời hữu ích',
    down: 'Câu trả lời chưa tốt',
    reasonLabel: 'Vì sao chưa tốt?',
    reasons: { WRONG: 'Sai', MISSING: 'Thiếu thông tin', UNCLEAR: 'Khó hiểu', OTHER: 'Khác' },
    failed: 'Chưa gửi được đánh giá',
  },
  /**
   * Thẻ đề xuất "đưa yêu cầu giao vào chuyến" (`AssistantProposalCard`): máy chủ chỉ soạn thẻ, **không ghi gì**; việc ghi bắt đầu khi người dùng
   * bấm Xác nhận (`useConfirmProposal`). `title` và `done` đổi theo số yêu cầu (`count`: số yêu cầu trên thẻ). Lỗi của từng yêu cầu nói bằng câu của
   * `apiErrors` (riêng yêu cầu không còn chờ xếp chuyến, `INVALID_DELIVERY_REQUIREMENT_TRANSITION`, có câu `notWaiting`), ghép sau tên khách bằng `lineFailed`; yêu cầu chưa tới lượt gửi vì việc chạy bị dừng giữa chừng (đăng xuất, đổi người) nói bằng
   * `lineUnsent`. Tên một dòng ở hai chỗ đó là khách, kèm điểm đến khi có (`lineName`). `backToDraft` (chuyến đang Đã lập kế hoạch) và `mayBackToDraft`
   * (chưa chắc) là câu cảnh báo luôn có khi thẻ còn mở; `preparedAt` là giờ câu trả lời mang thẻ về tới app (dưới tiêu đề, khi thẻ còn mở hay đang chạy);
   * `editsPending` là lý do không gửi khi khung 3D đang ở chế độ Chỉnh sửa (có thể chưa có bản chỉnh nào) hay còn bản chỉnh chưa duyệt (kể cả sau khi bấm Xem).
   */
  proposal: {
    title: { one: 'Đưa {count} yêu cầu giao vào chuyến {trip}', other: 'Đưa {count} yêu cầu giao vào chuyến {trip}' },
    backToDraft: 'Chuyến đang ở Đã lập kế hoạch. Thêm yêu cầu sẽ bỏ thứ tự điểm giao đã chốt và tuyến đang có, làm phương án xếp hàng thành lỗi thời (phải chốt lại thứ tự, tối ưu và duyệt lại) và đưa chuyến về Nháp.',
    mayBackToDraft: 'Nếu chuyến đã chốt thứ tự điểm giao hay có phương án xếp hàng, thêm yêu cầu sẽ bỏ thứ tự đã chốt và tuyến, làm phương án lỗi thời và đưa chuyến về Nháp.',
    preparedAt: 'Soạn lúc {time}',
    editsPending: 'Khung 3D đang ở chế độ Chỉnh sửa hoặc có bản chỉnh chưa duyệt. Duyệt hoặc hoàn tác bản chỉnh, bấm Xem, rồi bấm lại.',
    lineName: '{customer} ({destination})',
    deadline: 'Hạn {time} {date}',
    noDeadline: 'Không có hạn',
    confirm: 'Xác nhận đưa vào chuyến',
    dismiss: 'Bỏ qua',
    open: 'Mở chuyến',
    running: 'Đang đưa vào chuyến…',
    done: { one: 'Đã đưa {done}/{total} yêu cầu vào chuyến {trip}.', other: 'Đã đưa {done}/{total} yêu cầu vào chuyến {trip}.' },
    notWaiting: 'Yêu cầu này không còn chờ xếp chuyến, có thể đã được đưa vào một chuyến (kể cả chuyến này).',
    lineFailed: '{customer}: {message}',
    lineUnsent: '{customer}: chưa gửi.',
    dismissed: 'Đã bỏ qua đề xuất này.',
  },
  /**
   * Thẻ một việc của Lumo (`AssistantActionCard`, `cards/`): tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế (và, khi có, tối ưu xếp hàng). Máy chủ chỉ soạn thẻ, **không ghi gì**; việc ghi
   * bắt đầu khi người dùng bấm Xác nhận (`useConfirmCard`). Nút Bỏ qua, dòng "Soạn lúc", lý do bị chặn khi Planner đang sửa, "Đã bỏ qua" và "Mở chuyến" dùng chung với thẻ đưa yêu cầu vào chuyến (`proposal`).
   * Mọi mục theo loại thẻ (`title`, `confirm`, `running`, `done`, `steps`) có đủ các loại. `details` là nhãn các dòng chi tiết theo mã của máy chủ, `objectives` mục tiêu của phương án tuyến (giá trị lạ thì
   * dòng không hiện), `warnings` điều cần biết trước khi bấm. `failed` là lý do bằng câu của `apiErrors`; `unknown` thay cho nó khi mất mạng hay hết giờ chờ — lời gọi có thể đã tới máy chủ.
   */
  card: {
    title: {
      OPTIMIZE_ROUTE: 'Tối ưu tuyến đường cho chuyến {trip}',
      APPROVE_ROUTE: 'Duyệt tuyến cho chuyến {trip}',
      RUN_OPTIMIZATION: 'Tối ưu xếp hàng cho chuyến {trip}',
      APPROVE_PLAN: 'Duyệt phương án xếp hàng cho chuyến {trip}',
      APPROVE_CLAIM: 'Duyệt tài xế nhận chuyến {trip}',
    },
    confirm: {
      OPTIMIZE_ROUTE: 'Xác nhận tối ưu tuyến',
      APPROVE_ROUTE: 'Xác nhận duyệt tuyến',
      RUN_OPTIMIZATION: 'Chạy tối ưu',
      APPROVE_PLAN: 'Xác nhận duyệt phương án',
      APPROVE_CLAIM: 'Xác nhận duyệt tài xế',
    },
    running: {
      OPTIMIZE_ROUTE: 'Đang tối ưu tuyến…',
      APPROVE_ROUTE: 'Đang duyệt tuyến…',
      RUN_OPTIMIZATION: 'Đang tối ưu xếp hàng…',
      APPROVE_PLAN: 'Đang duyệt phương án…',
      APPROVE_CLAIM: 'Đang duyệt tài xế…',
    },
    done: {
      OPTIMIZE_ROUTE: 'Đã tối ưu tuyến cho chuyến {trip}.',
      APPROVE_ROUTE: 'Đã duyệt tuyến cho chuyến {trip}.',
      RUN_OPTIMIZATION: 'Đã tối ưu xếp hàng cho chuyến {trip}.',
      APPROVE_PLAN: 'Đã duyệt phương án xếp hàng cho chuyến {trip}.',
      APPROVE_CLAIM: 'Đã duyệt tài xế cho chuyến {trip}.',
    },
    failed: 'Chưa thực hiện được: {message}',
    unknown: 'Mất kết nối hoặc máy chủ phản hồi quá lâu, nên app chưa biết lệnh đã được thực hiện hay chưa. Kiểm tra chuyến trước khi bấm lại.',
    noPermission: 'Tài khoản của bạn không có quyền thực hiện việc này, nên thẻ chỉ để xem.',
    nextSteps: 'Bước tiếp: {steps}.',
    steps: {
      ASSIGN_REQUIREMENTS: 'Đưa yêu cầu giao vào chuyến',
      OPTIMIZE_ROUTE: 'Tối ưu tuyến',
      APPROVE_ROUTE: 'Duyệt tuyến',
      RUN_OPTIMIZATION: 'Tối ưu xếp hàng',
      APPROVE_PLAN: 'Duyệt phương án xếp hàng',
      APPROVE_CLAIM: 'Duyệt tài xế',
    },
    warnings: {
      STALES_PLANS: 'Duyệt tuyến sẽ làm các phương án xếp hàng của chuyến thành lỗi thời: bạn phải tối ưu xếp hàng và duyệt lại.',
      BACK_TO_DRAFT: 'Việc này sẽ đưa chuyến về Nháp.',
      NO_UNDO: 'Duyệt xong không hoàn tác được.',
      USES_CREDIT: 'Việc này dùng credit của công ty.',
    },
    credit: { one: 'Lần chạy này dùng {count} credit.', other: 'Lần chạy này dùng {count} credit.' },
    /** Thẻ chạy tối ưu 3D: nút kèm số credit của lần chạy (máy chủ không nói số credit thì nút chỉ có `confirm.RUN_OPTIMIZATION`), dòng số dư, và nút mở màn Thiết lập tối ưu. */
    runCredit: { one: 'Chạy tối ưu · {count} credit', other: 'Chạy tối ưu · {count} credit' },
    balance: { one: 'Số dư: {count} credit', other: 'Số dư: {count} credit' },
    /** Thẻ duyệt tuyến: chưa biết tuyến có đổi thứ tự điểm giao không. Đọc được rồi thì dùng câu của `stopOrder.dialog`. */
    order: {
      reading: 'Đang đọc thứ tự điểm giao của chuyến…',
      unread: 'Chưa đọc được thứ tự điểm giao của tuyến này. Tuyến có thể đổi thứ tự giao: xem ở Chi tiết chuyến trước khi xác nhận.',
    },
    viewProgress: 'Xem tiến độ',
    /**
     * Thẻ chạy tối ưu 3D: việc chạy đang ở đâu hay vì sao nó kết thúc mà chưa biết kết quả (`RunProgress`). `attached`: thẻ theo một lần chạy đã có, không tạo lần mới nên không tính thêm credit;
     * `long`: quá 5 phút, hay app không đọc được trạng thái; `pending`: chuyến có lần chạy chưa rõ job nên thẻ nhường màn Thiết lập tối ưu; `storage`: trình duyệt chặn lưu khoá chống tính credit hai lần;
     * `busy`: một thẻ tối ưu khác của chuyến này đang chạy; `onSetup`: màn Thiết lập tối ưu của chính chuyến này đang mở — thẻ không có nút Xác nhận, nút của màn đó mới là nơi chạy (tránh tính credit hai lần).
     */
    run: {
      attached: 'Chuyến này đang có một lần tối ưu chưa xong. Thẻ theo dõi lần đó, không tạo lần mới và không tính thêm credit.',
      long: 'Lần tối ưu vẫn đang chạy, hoặc app chưa đọc được trạng thái của nó. Xem tiến độ ở màn Thiết lập tối ưu; thẻ này không chạy lại.',
      pending: 'Chuyến này có một lần tối ưu chưa rõ kết quả, nên thẻ không tạo lần mới. Mở màn Thiết lập tối ưu để xem tiếp.',
      storage: 'Trình duyệt không cho lưu trạng thái lần chạy, nên thẻ không chạy để tránh tính credit hai lần. Chạy ở màn Thiết lập tối ưu.',
      busy: 'Một thẻ tối ưu khác của chuyến này đang chạy. Chờ nó xong rồi bấm lại.',
      onSetup: 'Dùng nút Chạy tối ưu ở màn này.',
    },
    details: {
      OPTION: 'Phương án',
      OBJECTIVE: 'Mục tiêu',
      DISTANCE_KM: 'Quãng đường',
      DURATION_MIN: 'Thời gian',
      LATE_STOPS: 'Điểm trễ hạn',
      STOPS: 'Điểm giao',
      PACKAGES: 'Kiện',
      VEHICLE: 'Xe',
      VOLUME_PERCENT: 'Thể tích dùng',
      PLACED: 'Kiện đã xếp',
      UNPLACED: 'Kiện chưa xếp',
      DRIVER: 'Tài xế',
      DEPARTURE: 'Xuất phát',
    },
    objectives: { SHORTEST: 'Quãng đường ngắn nhất', AVOID_CONGESTION: 'Tránh tắc đường', DEADLINE_FIRST: 'Ưu tiên hạn giao' },
    units: { km: '{value} km', minutes: '{value} phút', dateTime: '{time} {date}' },
  },
  /**
   * Chuỗi bước (`assistant-chain.ts`): sau khi một thẻ xong mà còn bước tiếp, app tự gửi lượt `continue` (cũng là chữ hiện trong cuộc trò chuyện, như tin của người dùng) và đánh dấu nó bằng dòng nhỏ `auto`.
   * Chữ gửi đi là chữ của ngôn ngữ đang chọn.
   */
  chain: {
    continue: 'Tiếp tục các bước còn lại',
    auto: 'Lumo tự tiếp tục',
  },
  /**
   * Bản tin "Tóm tắt hôm nay" của điều phối viên và quản lý công ty (`AssistantBriefing`, GET /api/assistant/briefing): số do máy chủ đếm,
   * mô hình chỉ viết câu. Lỗi nói bằng câu của `apiErrors`.
   */
  briefing: {
    button: 'Tóm tắt hôm nay',
    generatedAt: 'Số liệu lúc {time}.',
  },
  fallback: 'Mình chưa có câu trả lời cho câu này trong tài liệu của LoadMaster. Bạn chọn một câu hỏi bên dưới, hoặc gửi câu hỏi cho đội LoadMaster.',
  /**
   * Nối máy chủ, mô hình chưa trả lời được và không câu soạn sẵn nào đúng chủ đề: nói thật, không hứa thời gian, không mã lỗi. `LIMIT` là khách
   * đã hỏi quá trần lượt trong một giờ. `app` không nhắc đội LoadMaster vì khung chat trong ứng dụng không có lối sang form liên hệ.
   */
  unavailable: {
    public: {
      DOWN: 'Mình chưa trả lời được câu này lúc này. Bạn thử lại giúp mình, hoặc để lại câu hỏi cho đội LoadMaster.',
      LIMIT: 'Bạn đã hỏi mình nhiều câu trong giờ qua nên mình tạm chưa trả lời được. Bạn thử lại sau, hoặc để lại câu hỏi cho đội LoadMaster.',
    },
    app: {
      DOWN: 'Mình chưa trả lời được câu này lúc này. Bạn thử lại giúp mình nhé.',
      LIMIT: 'Bạn đã hỏi mình nhiều câu trong giờ qua nên mình tạm chưa trả lời được. Bạn thử lại sau nhé.',
    },
    retry: 'Thử lại',
  },
  /** Câu xã giao (bộ định tuyến `assistant-route.ts`): chào, cảm ơn, tạm biệt, "ok" — trả ngay, không gọi mô hình. */
  smallTalk: {
    GREETING: 'Chào bạn! Mình là {name}. Bạn cần hỏi gì về LoadMaster cứ nhắn nhé.',
    THANKS: 'Không có gì! Bạn còn thắc mắc gì cứ hỏi mình nhé.',
    BYE: 'Chào bạn, hẹn gặp lại! Khi cần, bạn cứ mở {name} để hỏi tiếp.',
    ACK: 'Vâng! Bạn muốn tìm hiểu thêm điều gì nữa không?',
  },
  /** Dưới câu soạn sẵn khi trợ lý nối máy chủ: gửi lại đúng câu đó cho {name} trả lời chi tiết. */
  escalate: 'Chưa đúng ý? Hỏi {name} chi tiết',
  handoff: {
    ask: 'Gửi câu hỏi cho đội LoadMaster',
    notRight: 'Chưa đúng ý? Hỏi đội LoadMaster',
    /** Dòng đầu của nội dung form liên hệ khi khách chuyển câu hỏi từ trợ lý. */
    intro: 'Câu hỏi tôi đã hỏi trợ lý {name}:',
  },
} as const
