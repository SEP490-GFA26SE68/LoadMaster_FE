/** Lưới năm ô số; màn thật và khung chờ dùng chung. */
export const KPI_GRID = 'grid flex-none gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'

/** Lưới V2: cột phân tích rộng bên trái, cột hẹp bên phải (đội xe, theo xe). Dưới 1.280 px xếp một cột. */
export const INSIGHTS_GRID = 'grid flex-none gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'

/** Chiều cao hai hàng biểu đồ đo trên màn thật từ 1.280 px: trạng thái chuyến cạnh đội xe, rồi lấp đầy cạnh khối lượng theo xe. */
export const CHART_HEIGHT = { top: 'min-h-73', bottom: 'min-h-106' }
