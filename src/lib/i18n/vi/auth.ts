/** Màn đăng nhập và đặt mật khẩu mới, tài khoản dùng thử của kho mẫu. */
export const auth = {
  login: {
    title: 'Đăng nhập',
    subtitle: 'Mở lại các chuyến hàng của bạn.',
    email: 'Email',
    emailPlaceholder: 'ten@loadmaster.vn',
    password: 'Mật khẩu',
    submit: 'Đăng nhập',
    /** Chữ trên nút trong lúc chờ máy chủ trả lời. */
    submitting: 'Đang đăng nhập',
    emailRequired: 'Nhập email',
    emailInvalid: 'Email không đúng định dạng',
    passwordRequired: 'Nhập mật khẩu',
    invalidCredentials: 'Email hoặc mật khẩu không đúng',
    /** Một câu cho cả hai loại tài khoản (FE-0-08): nhân sự công ty do quản trị công ty mở khoá, tài khoản nền tảng do quản trị hệ thống. */
    accountSuspended: 'Tài khoản đã bị khoá. Liên hệ quản trị viên của bạn để mở khoá.',
    serverUnreachable: 'Không kết nối được máy chủ. Thử lại sau.',
    /** Phiên vẫn còn, chỉ lần đọc hồ sơ hỏng tạm thời: đọc lại mà không phải nhập mật khẩu. */
    retrySession: 'Thử lại',
    roleUnknown: 'Tài khoản mang vai trò mà ứng dụng chưa hỗ trợ. Liên hệ quản trị viên của bạn.',
    // Bốn câu sau chỉ có khi đăng nhập bằng máy chủ (`VITE_AUTH_SOURCE=keycloak`)
    /** Mật khẩu đúng nhưng là mật khẩu tạm (tài khoản mới, hoặc quản trị viên vừa đặt lại). */
    passwordChangeRequired: 'Tài khoản đang dùng mật khẩu tạm. Đặt mật khẩu mới trước khi đăng nhập.',
    setNewPassword: 'Đặt mật khẩu mới',
    /** Client của realm Keycloak chưa bật đăng nhập bằng mật khẩu — lỗi cấu hình máy chủ. */
    loginNotEnabled: 'Chưa đăng nhập được ở màn này. Báo quản trị viên hệ thống.',
    /** Keycloak nhận tài khoản nhưng máy chủ không có người dùng nào gắn với nó. */
    accountNotLinked: 'Tài khoản đăng nhập được nhưng chưa gắn với người dùng nào. Liên hệ quản trị viên của bạn.',
    /** Máy chủ không nhận token: máy chủ và app không dùng cùng một Keycloak. */
    sessionRejected: 'Phiên đăng nhập này không được chấp nhận. Báo quản trị viên hệ thống.',
    forgotPassword: 'Quên mật khẩu?',
    /** Liên kết về trang giới thiệu công khai `/gioi-thieu`. */
    backToLanding: 'Về trang giới thiệu',
    privacy: 'Bảo mật',
    terms: 'Điều khoản',
    /** Lối vào hai luồng đăng ký công khai dưới form (chỉ khi nhóm `registration` nối backend). */
    noAccount: 'Công ty bạn chưa có tài khoản?',
    signUp: {
      // 14 ngày là thời hạn dùng thử mặc định khi nền tảng duyệt đơn
      trialTitle: 'Dùng thử miễn phí 14 ngày',
      trialNote: 'Gói Cơ bản, chờ LoadMaster duyệt',
      nowTitle: 'Đăng ký dùng ngay',
      nowNote: 'Thanh toán xong là có tài khoản',
    },
    /** Chế độ đăng nhập bằng máy chủ (`VITE_AUTH_SOURCE=keycloak`). */
    sso: {
      sampleData: 'Tài khoản là thật. Chuyến, xe và kiện hàng trên màn vẫn là dữ liệu mẫu.',
    },
  },
  /** Đặt mật khẩu mới bằng mã gửi qua email `/quen-mat-khau` (chỉ khi đăng nhập bằng máy chủ). */
  reset: {
    backToLogin: 'Về đăng nhập',
    backToProfile: 'Về hồ sơ',
    email: {
      title: 'Nhập email của bạn',
      intro: 'Chúng tôi gửi một mã gồm 6 chữ số tới email của tài khoản để xác nhận đó là bạn.',
      submit: 'Gửi mã',
    },
    code: {
      title: 'Nhập mã xác nhận',
      sent: 'Nếu {email} có trong hệ thống, mã gồm 6 chữ số đã được gửi tới hộp thư này. Mã dùng được trong 3 phút.',
      label: 'Mã xác nhận',
      required: 'Nhập đủ 6 chữ số của mã',
      submit: 'Xác nhận mã',
      resend: 'Gửi lại mã',
      resent: 'Đã gửi mã mới.',
      changeEmail: 'Đổi email',
    },
    password: {
      title: 'Đặt mật khẩu mới',
      intro: 'Mật khẩu mới cho {email}, ít nhất {min} ký tự.',
      label: 'Mật khẩu mới',
      confirm: 'Nhập lại mật khẩu mới',
      tooShort: 'Mật khẩu cần ít nhất 8 ký tự',
      mismatch: 'Hai mật khẩu chưa khớp',
      submit: 'Lưu mật khẩu mới',
    },
    done: {
      title: 'Đã đặt mật khẩu mới',
      body: 'Đăng nhập bằng mật khẩu vừa đặt.',
      bodySignedIn: 'Lần đăng nhập sau dùng mật khẩu vừa đặt.',
    },
    /** Máy chủ từ chối mỗi bước bằng cùng một lỗi không mã: câu nói lý do theo bước. */
    errors: {
      tooManyRequests: 'Bạn vừa yêu cầu mã. Chờ một phút rồi thử lại; mỗi 15 phút gửi được tối đa 3 lần.',
      codeInvalid: 'Mã không đúng hoặc đã hết hạn. Kiểm tra lại, hoặc gửi mã mới.',
      cooldown: 'Mã vừa được gửi. Chờ một phút rồi gửi lại.',
      requestLimit: 'Bạn đã yêu cầu mã 3 lần trong 15 phút. Thử lại sau.',
      codeExpired: 'Mã đã hết hạn (mỗi mã dùng được 3 phút). Gửi mã mới.',
      codeIncorrect: 'Mã không đúng. Kiểm tra lại email rồi nhập lại.',
      attemptsExceeded: 'Bạn đã nhập sai 5 lần nên mã bị huỷ. Gửi mã mới.',
      expired: 'Phiên đặt mật khẩu đã hết hạn. Gửi mã mới để làm lại.',
      failed: 'Không kết nối được máy chủ. Thử lại sau.',
    },
  },
  /** Nút dừng / chạy tiếp cảnh kho cạnh form (`YardScene`). */
  yard: {
    pause: 'Tạm dừng cảnh kho',
    resume: 'Cho cảnh kho chạy tiếp',
  },
  /** Nút hiện / ẩn mật khẩu trong ô nhập (`PasswordInput`): tên nút nói việc sẽ xảy ra khi bấm. */
  passwordToggle: {
    show: 'Hiện mật khẩu',
    hide: 'Ẩn mật khẩu',
    /** Chữ ngắn hiện trên nút ở màn đăng nhập. */
    showShort: 'Hiện',
    hideShort: 'Ẩn',
  },
  demo: {
    title: 'Tài khoản dùng thử',
    password: 'Mật khẩu chung: {password}',
    /** Nhóm tài khoản không thuộc công ty nào; các nhóm còn lại mang tên công ty trong dữ liệu (FE-0-03). */
    platform: 'Nền tảng',
  },
} as const
