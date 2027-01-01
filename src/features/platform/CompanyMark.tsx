/** Hai chữ cái đầu của hai từ cuối trong tên: "Công ty TNHH Vận tải Long Bình" thành "LB". Dấu tiếng Việt giữ nguyên. */
function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(-2).map((word) => [...word][0] ?? '').join('').toLocaleUpperCase('vi')
}

/**
 * Ô chữ của công ty ở đầu dòng bảng, như ô chữ của nhân viên: mắt bám được từng công ty khi lướt danh sách. Tên đầy đủ ở ngay cạnh
 * nên hai chữ cái vẽ bằng `::before`, không thêm chữ nào vào nội dung ô (chép bảng, tìm trong trang vẫn chỉ thấy tên).
 */
export function CompanyMark({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      data-initials={initialsOf(name)}
      className="grid size-9 flex-none place-items-center rounded-md bg-cyan-100 font-display text-small font-bold text-cyan-800 before:content-[attr(data-initials)]"
    />
  )
}
