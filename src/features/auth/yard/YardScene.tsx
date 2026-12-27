import { Pause, Play } from 'lucide-react'
import yardMp4 from '@/assets/auth/kho.mp4'
import yardWebm from '@/assets/auth/kho.webm'
import yardStill from '@/assets/auth/kho.webp'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useYardVideo } from './useYardVideo'

/** Khung cắt giữ xe và băng tải trong hình: màn rộng nhìn giữa thùng xe, dải hẹp của điện thoại nhìn thấp hơn. */
const FRAME = 'absolute inset-0 size-full object-cover object-[40%_62%] lg:object-[46%_50%]'

/**
 * Cảnh kho bên cạnh form đăng nhập: xe tải LoadMaster đang được xếp hàng, dựng 3D sẵn thành video 8 giây lặp (`src/assets/auth/`), không
 * tải Three.js. Chỉ để nhìn: hình `aria-hidden`, không chữ. Nút góc dưới phải dừng và chạy tiếp cảnh; ảnh tĩnh (kể cả khi video tải lỗi) thì không có nút.
 */
export function YardScene({ className }: { className?: string }) {
  const t = useT()
  const { videoRef, showVideo, wanted, onLoadFailed, toggle } = useYardVideo()
  const Icon = wanted ? Pause : Play
  const label = wanted ? t('auth.yard.pause') : t('auth.yard.resume')

  return (
    <div className={cn('relative overflow-hidden bg-canvas-1', className)}>
      {showVideo ? (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          poster={yardStill}
          aria-hidden
          tabIndex={-1}
          className={FRAME}
          // React đưa cả lỗi của <source> lên đây: tệp đầu hỏng thì trình duyệt còn thử tệp sau, chưa phải hỏng hẳn
          onError={(event) => event.target === event.currentTarget && onLoadFailed()}
        >
          {/* MP4 trước: nhẹ hơn bản WebM và trình duyệt nào cũng mở được */}
          <source src={yardMp4} type="video/mp4" />
          {/* Trình duyệt báo hết tệp để thử ở thẻ cuối, không ở <video>; <video> chỉ báo lỗi giải mã giữa chừng */}
          <source src={yardWebm} type="video/webm" onError={onLoadFailed} />
        </video>
      ) : (
        <img src={yardStill} alt="" aria-hidden className={FRAME} />
      )}
      {/* Logo và nút ngôn ngữ nằm đè lên mép trên của dải cảnh ở màn hẹp: nền tối dần để đọc được */}
      <div aria-hidden className="auth-scene-shade absolute inset-0 lg:hidden" />
      {showVideo ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={label}
          title={label}
          className="absolute right-3 bottom-3 grid size-12 place-items-center rounded-lg border border-border-dark bg-panel-dark text-sky-text transition-colors duration-(--dur-fast) hover:border-cyan-300 hover:bg-cyan-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 lg:right-6 lg:bottom-6 lg:size-11 pointer-coarse:size-14"
        >
          <Icon aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      ) : null}
    </div>
  )
}
