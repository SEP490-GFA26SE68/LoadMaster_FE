import type { PackagingKind } from '@/types/packaging-kind'

/**
 * Bao bì đã khai của các dòng hàng trong chuyến mẫu, theo **tên dòng hàng** của seed — khai tay như người nhập kiện, không phải đoán
 * theo tên lúc chạy. Để ở bảng riêng vì dòng kiện của chuyến (`CargoPackage`) đi vào request tối ưu: bao bì không được nằm ở đó, nếu
 * không mã job và kết quả của mọi lần chạy mẫu đổi theo. Dòng không có tên ở đây là chưa khai bao bì (nhựa hạt, sọt trái cây).
 */
export const SEED_LINE_PACKAGING: Readonly<Record<string, PackagingKind>> = {
  'Thùng sữa tươi tiệt trùng 48 hộp': 'CARTON_3PLY',
  'Thùng ly thuỷ tinh': 'CARTON_5PLY',
  'Thùng trứng gà 100 quả': 'CARTON_3PLY',
  'Kiện thuốc và vật tư y tế': 'WOOD_CRATE',
  'Thùng nước suối 24 chai': 'CARTON_3PLY',
  'Thùng mì ăn liền 30 gói': 'CARTON_3PLY',
  'Kiện nước giặt 4 can': 'CARTON_3PLY',
  'Thùng sữa hộp 48 hộp': 'CARTON_3PLY',
  'Thùng bánh quy': 'CARTON_3PLY',
  'Thùng dầu ăn 12 chai': 'CARTON_5PLY',
  'Kiện văn phòng phẩm': 'CARTON_5PLY',
  'Thùng sách giáo khoa': 'CARTON_5PLY',
  'Kiện quạt điện': 'CARTON_5PLY',
  'Thùng nồi cơm điện': 'CARTON_5PLY',
  'Thùng linh kiện điện tử': 'CARTON_5PLY',
  'Bao gạo 25 kg': 'SOFT_BAG',
  'Bao cà phê hạt 20 kg': 'SOFT_BAG',
  'Kiện vải cuộn': 'SOFT_BAG',
  'Thùng thịt đông lạnh': 'FOAM_BOX',
  'Thùng hải sản đông lạnh': 'FOAM_BOX',
  'Thùng gạch ốp tường': 'PALLET',
}
