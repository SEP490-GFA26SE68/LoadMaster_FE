import type { ReactNode } from 'react'
import yardPhoto from '@/assets/auth/kho.webp'
import './company-sign.css'

/**
 * Sân kho mang tên công ty: tên là tấm biển đèn treo từ trần kho, trước chiếc xe đang chất hàng. Ảnh (của màn đăng nhập) chỉ để nhìn;
 * biển là bề mặt tối đặc nên chữ trắng đọc được trên mọi phần ảnh. `key` theo tên: lưu tên mới thì biển bật đèn lại một lần.
 */
export function CompanySign({ name, status }: { name: string; status?: ReactNode }) {
  return (
    <div className="relative isolate h-68 overflow-hidden bg-cyan-950 sm:h-80 lg:h-[clamp(20rem,calc(100dvh-28rem),30rem)]">
      <img aria-hidden src={yardPhoto} alt="" width={1440} height={1080} className="absolute inset-0 -z-10 size-full object-cover object-bottom sm:object-[50%_34%]" />
      <div className="flex justify-center px-5">
        <div key={name} className="company-sign flex max-w-130 min-w-[min(100%,20rem)] flex-col">
          <span aria-hidden className="mx-[14%] flex h-4 justify-between sm:h-11">
            <span className="w-0.5 bg-cyan-200/70" />
            <span className="w-0.5 bg-cyan-200/70" />
          </span>
          <div className="company-sign-board flex flex-col items-center gap-2 rounded-lg px-5 pt-3 pb-3 text-center sm:gap-3 sm:px-9 sm:pt-4 sm:pb-5">
            <span aria-hidden className="company-sign-lamp h-1 w-[72%]" />
            <h2 className="company-sign-name font-display text-h2 leading-7 font-bold text-balance wrap-break-word text-white font-stretch-112% sm:text-h1 sm:leading-8">
              {name}
            </h2>
            {status}
          </div>
        </div>
      </div>
    </div>
  )
}
