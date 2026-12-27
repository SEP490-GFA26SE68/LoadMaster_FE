/**
 * Giám sát chuyến Đang vận chuyển: vị trí xe và giờ đến tính từ vị trí (FE-6-08, FE-6-09 — card sơ đồ tuyến của Chi tiết chuyến,
 * `features/monitoring/LiveLocationBar.tsx`), màn Giám sát `/giam-sat` (FE-6-10), sự cố cấp chuyến và tuyến thay thế (FE-6-11), tab
 * "Sự cố cần xử lý" và gia hạn của quản lý công ty (FE-6-12). Nhãn loại sự cố nằm ở `common.tripExceptionTypes`.
 */
export const monitoring = {
  location: {
    title: 'Vị trí xe',
    /** Nguồn của vị trí (`LocationSource` của kho): nhãn luôn đi kèm mọi chỗ hiện vị trí. */
    sources: { SIMULATED: 'Mô phỏng', GPS: 'GPS' },
    /** Tên mốc xe trên bản đồ cho trình đọc màn hình: tên xe kèm nguồn vị trí. */
    vehicle: '{name} ({source})',
    moving: 'Lúc {time} · đang chạy {speed} km/h',
    standing: 'Lúc {time} · đang dừng',
    basis: 'Giờ đến ước tính theo vị trí xe hiện tại.',
  },
  title: 'Giám sát',
  /** Dòng số dưới tiêu đề: đếm chuyến Đang vận chuyển của kho. */
  count: { one: '{count} chuyến đang vận chuyển', other: '{count} chuyến đang vận chuyển' },
  loading: 'Đang tải giám sát…',
  /** Giờ kèm ngày của một mốc. */
  moment: '{time} {date}',
  tabs: { label: 'Phần của màn Giám sát', trips: 'Chuyến đang chạy', escalations: 'Sự cố cần xử lý' },
  empty: {
    title: 'Chưa có chuyến nào đang vận chuyển',
    description: 'Chuyến hiện ở đây từ lúc tài xế bấm xuất phát tới khi giao xong điểm cuối.',
  },
  map: {
    title: 'Bản đồ xe đang chạy',
    label: 'Bản đồ các xe đang vận chuyển',
    /** Nhãn ngắn dưới mốc xe: mã chuyến và nguồn vị trí. */
    tag: '{trip} · {source}',
    /** Tên mốc xe của một chuyến cho trình đọc màn hình. */
    vehicle: 'chuyến {trip}, {name} ({source})',
    note: 'Bản đồ chỉ hiện tuyến, điểm giao và vị trí xe của chuyến đang chọn.',
    noPosition: 'Chuyến {id} còn điểm giao chưa có toạ độ nên chưa có vị trí xe.',
    pathFailed: 'Không đọc được tuyến của chuyến {id} từ máy chủ — bản đồ nối thẳng các điểm.',
  },
  list: {
    title: 'Chuyến đang vận chuyển',
    filters: { label: 'Lọc chuyến', late: 'Có nguy cơ trễ', incidents: 'Có sự cố' },
    noMatch: 'Không có chuyến khớp bộ lọc.',
    clear: 'Bỏ lọc',
    driver: 'Tài xế {name}',
    noDriver: 'Chưa gán tài xế',
    nextStop: 'Điểm tiếp: điểm {number} · {name}',
    atStop: 'Đang ở điểm {number} · {name}',
    noStop: 'Chưa có giờ đến: xe chưa có vị trí',
    eta: 'Dự kiến đến {time}',
    arrived: 'Đã đến {time}',
    /** Điểm chưa có toạ độ: máy chủ liệt kê điểm nhưng không tính được giờ đến. */
    noEta: 'Chưa có giờ đến dự kiến',
    noDeadline: 'Không có hạn',
    /** Có hạn mà chưa có giờ đến để so: không nói "Không có hạn", cũng không nói "Kịp hạn". */
    deadlineUnknown: 'Chưa biết có kịp hạn',
    incidents: { one: '{count} sự cố', other: '{count} sự cố' },
    pagination: 'Trang danh sách chuyến',
  },
  panel: {
    label: 'Giám sát chuyến {id}',
    openTrip: 'Mở chuyến',
    stops: {
      title: 'Giờ đến từng điểm',
      columns: { stop: 'Điểm giao', eta: 'Giờ đến dự kiến', deadline: 'Hạn giao', status: 'Mức hạn' },
      arrived: 'Đã đến lúc {time}',
      completed: 'Đã giao xong lúc {time}',
      noDeadline: 'Không có hạn',
    },
    history: {
      title: 'Lịch sử vị trí',
      count: { one: '{count} điểm vị trí', other: '{count} điểm vị trí' },
      latest: 'Các điểm gần nhất, mới nhất trước.',
      columns: { time: 'Giờ', state: 'Tình trạng xe', position: 'Toạ độ', source: 'Nguồn' },
      speed: '{speed} km/h',
      standing: 'Đang dừng',
      /** Nhiều điểm liền nhau ở cùng một chỗ gộp một dòng. */
      standingSince: 'Dừng từ {time}',
      empty: 'Chưa có điểm vị trí nào.',
      pagination: 'Trang lịch sử vị trí',
    },
  },
  exceptions: {
    title: 'Sự cố của chuyến',
    pagination: 'Trang sự cố của chuyến',
    report: 'Báo sự cố',
    none: 'Chuyến chưa có sự cố nào.',
    statuses: { OPEN: 'Chưa xử lý', ESCALATED: 'Đã chuyển quản lý', RESOLVED: 'Đã xử lý' },
    delay: { one: 'Dự kiến chậm {count} phút', other: 'Dự kiến chậm {count} phút' },
    reported: 'Báo lúc {time} bởi {name}',
    atStop: 'Xe đang tới điểm {number}',
    /** Người làm không còn trong kho, hoặc sự kiện của hệ thống. */
    unknownUser: 'tài khoản đã xoá',
    escalations: {
      NO_ROUTE: 'Chuyển quản lý lúc {time}: không có tuyến khả thi',
      TIMEOUT: 'Tự chuyển quản lý lúc {time}: quá {minutes} phút chưa xử lý',
    },
    contacted: 'Quản lý đã liên hệ khách lúc {time}: {note}',
    newDeadline: 'Hạn mới của {requirementId}: {deadline} (trước là {previous})',
    resolved: 'Đã xử lý lúc {time} bởi {name}',
    actions: { reroute: 'Tìm tuyến khác', escalate: 'Không có tuyến khả thi — chuyển quản lý', resolve: 'Đã xử lý' },
    done: {
      reported: 'Đã báo sự cố {id}',
      escalated: 'Đã chuyển sự cố {id} cho quản lý công ty',
      resolved: 'Đã đánh dấu sự cố {id} là đã xử lý',
    },
    readOnly: 'Điều phối viên xử lý sự cố của chuyến; bạn chỉ xem.',
  },
  /** Hộp "Báo sự cố" — điều phối viên ở màn Giám sát, tài xế ở màn điểm giao. */
  reportDialog: {
    /** Nút mở hộp ở màn tài xế: khác "Báo sự cố" của từng kiện. */
    driverOpen: 'Sự cố trên đường',
    title: 'Báo sự cố chuyến {id}',
    description: 'Xe mô phỏng dừng thêm đúng số phút dự kiến chậm; giờ đến các điểm tính lại theo vị trí xe.',
    type: 'Loại sự cố',
    details: 'Mô tả',
    detailsHint: 'Chuyện gì xảy ra, ở đâu.',
    delay: 'Số phút dự kiến chậm',
    delayHint: 'Số nguyên từ 0 đến {max}.',
    minutes: 'phút',
    errors: {
      typeRequired: 'Chọn loại sự cố.',
      detailsRequired: 'Nhập mô tả sự cố.',
      detailsTooLong: 'Mô tả tối đa {max} ký tự.',
      delayInvalid: 'Nhập số phút nguyên từ 0 đến {max}.',
    },
    cancel: 'Huỷ',
    submit: 'Báo sự cố',
  },
  /** Hộp "Đổi thứ tự điểm giao" khi xe đang chạy (FE-BL-03, D-87). */
  reorder: {
    open: 'Đổi thứ tự điểm',
    unavailable: 'Cần ít nhất hai điểm chưa giao và xe chưa tới để đổi thứ tự.',
    title: 'Đổi thứ tự điểm giao của chuyến {id}',
    description: 'Dời các điểm chưa giao bằng nút lên, xuống. Kho kiểm lại kiện còn trên xe có dỡ được theo thứ tự mới không trước khi áp dụng.',
    list: 'Thứ tự các điểm',
    up: 'Dời {name} lên',
    down: 'Dời {name} xuống',
    completed: 'Đã giao xong',
    arrived: 'Xe đã tới',
    note: 'Điểm đã giao xong và điểm xe đã tới đứng nguyên. Giờ đến và mức hạn tính lại; phương án xếp hàng không đổi.',
    apply: 'Áp dụng thứ tự mới',
    close: 'Đóng',
    done: 'Đã đổi thứ tự điểm giao của chuyến {id}.',
    partial: { one: '{count} kiện bị che một phần lối dỡ theo thứ tự mới.', other: '{count} kiện bị che một phần lối dỡ theo thứ tự mới.' },
    blocked: {
      title: 'Không đổi được: các kiện sau bị kiện giao sau che kín lối dỡ',
      list: 'Kiện bị chắn',
      item: 'điểm {number} · {name}',
      unchanged: 'Thứ tự điểm giữ nguyên.',
    },
    missingCoordinates: {
      title: 'Không đổi được: các điểm sau chưa có toạ độ',
      list: 'Điểm chưa có toạ độ',
    },
  },
  /** Hộp "Tìm tuyến khác": đường Goong từ vị trí xe tới điểm chưa giao; chọn xong máy chủ vẽ lại chặng này và các điểm sau. */
  reroute: {
    title: 'Tìm tuyến khác cho chuyến {id}',
    description: 'Đường khác tới điểm {number} · {name}, tính từ vị trí xe lúc {time}.',
    note: 'Thứ tự điểm giao không đổi. Các lựa chọn là đường Goong từ vị trí xe tới điểm chưa giao; chọn xong máy chủ vẽ lại chặng này và các điểm sau trên bản đồ Giám sát.',
    loading: 'Đang tìm tuyến…',
    options: 'Tuyến thay thế',
    routes: { BYPASS: 'Đường tránh gần', RING_ROAD: 'Đường vành đai', HIGHWAY: 'Cao tốc' },
    measure: '{km} km · {minutes} phút',
    eta: 'Đến điểm {number} lúc {time}',
    close: 'Đóng',
    confirm: 'Chọn tuyến này',
    done: 'Chuyến {id} đi {route}',
    missingCoordinates: {
      title: 'Chưa tìm được tuyến khác: điểm kế tiếp chưa có toạ độ',
      note: 'Bổ sung toạ độ cho điểm này rồi tìm lại.',
    },
    current: 'Tuyến đã chọn lúc {time}: {route} · {km} km · {minutes} phút tới điểm {number}',
  },
  /** Tab "Sự cố cần xử lý" của quản lý công ty: sự cố đã chuyển lên. */
  escalations: {
    label: 'Sự cố cần xử lý',
    empty: {
      title: 'Không có sự cố nào cần xử lý',
      description: 'Sự cố điều phối viên chuyển lên, hoặc quá {minutes} phút chưa xử lý, hiện ở đây.',
    },
    trip: 'Chuyến {id}',
    stop: 'Điểm {number} · {name}',
    noStop: 'Chuyến không còn điểm nào chưa giao',
    eta: 'Dự kiến đến {time}',
    deadline: 'Hạn giao {time}',
    renegotiate: 'Nhập hạn mới',
    waiting: 'Đã nhập hạn mới — chờ điều phối viên xử lý tiếp.',
  },
  /** Hộp "Liên hệ khách và nhập hạn mới" của quản lý công ty. */
  renegotiate: {
    title: 'Liên hệ khách và nhập hạn mới',
    description: 'Sự cố {id} của chuyến {tripId}. Hạn mới phải sau giờ hiện tại của đồng hồ; hạn của điểm giao và mức hạn tính lại ngay.',
    requirement: 'Yêu cầu giao',
    requirementPlaceholder: 'Chọn yêu cầu giao',
    requirementOption: '{id} · {destination} · điểm {number}',
    current: 'Hạn hiện tại: {deadline}',
    currentEta: 'Hạn hiện tại: {deadline} · dự kiến đến: {eta}',
    contactNote: 'Đã liên hệ khách',
    contactHint: 'Ai nhận tin, thoả thuận thế nào.',
    date: 'Ngày của hạn mới',
    time: 'Giờ của hạn mới',
    errors: {
      requirementRequired: 'Chọn yêu cầu giao cần gia hạn.',
      noteRequired: 'Ghi lại việc đã liên hệ khách.',
      noteTooLong: 'Ghi chú tối đa {max} ký tự.',
      deadlineInvalid: 'Nhập ngày và giờ của hạn mới.',
    },
    noRequirements: 'Chuyến này không có yêu cầu giao nào đang giao để gia hạn.',
    cancel: 'Huỷ',
    submit: 'Lưu hạn mới',
    done: 'Đã nhập hạn mới cho {requirementId}',
  },
  /** Màn Giám sát khi nhóm `monitoring` đọc backend: giờ đến và hạn do máy chủ tính. */
  backend: {
    basis: 'Giờ đến ước tính theo vị trí xe hiện tại, chưa cộng thời gian dừng ở mỗi điểm.',
    noPosition: 'Máy chủ chưa nhận vị trí nào của chuyến {id}.',
    deadlineNote: 'Hạn là giờ đến theo kế hoạch của tuyến; chuyến không có tuyến thì là hạn giao của khách. Điểm chưa có toạ độ thì chưa có giờ đến dự kiến.',
    completed: 'Đã giao xong',
    reportDescription: 'Máy chủ ghi lại sự cố kèm số phút dự kiến chậm.',
    /** Hộp "Sự cố trên đường" của tài xế khi nhóm `driver` nối backend. */
    driverReportDescription: 'Máy chủ ghi lại sự cố kèm số phút dự kiến chậm; điều phối viên thấy sự cố ở màn Giám sát.',
  },
} as const
