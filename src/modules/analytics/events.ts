// Các sự kiện GA4 mà storefront gửi khi khách dùng một tính năng (bấm nút, chọn, gửi form). Trang
// Tổng quan của admin xếp hạng đúng các sự kiện này theo số lần được dùng.
//
// Mỗi tính năng là một tên sự kiện riêng: GA4 chỉ cho thống kê theo tham số khi tham số đó đã được
// đăng ký làm custom dimension, còn tên sự kiện thì đọc được ngay. Tên theo quy ước của GA4 (chữ
// thường, số, gạch dưới, tối đa 40 ký tự); sự kiện nào GA4 có sẵn tên chuẩn thì dùng tên chuẩn
// (`search`, `add_to_cart`, `remove_from_cart`, `purchase`) để báo cáo thương mại của GA nhận ra.
//
// Thêm tính năng mới: thêm tên vào đây và nhãn tiếng Việt vào `eventLabels.ts` (typecheck báo lỗi
// nếu thiếu nhãn), rồi gọi `trackFeature` tại chỗ khách thao tác.
export type FeatureEventName =
  // Tìm và lọc sản phẩm
  | 'search'
  | 'filter_category'
  | 'filter_brand'
  | 'filter_gender'
  | 'filter_size'
  | 'filter_color'
  | 'filter_price'
  | 'sort_products'
  // Trang chi tiết sản phẩm
  | 'select_color'
  | 'select_size'
  | 'view_product_image'
  | 'view_size_guide'
  | 'view_shipping_info'
  | 'add_to_cart'
  // Giỏ hàng và đặt hàng
  | 'open_cart'
  | 'remove_from_cart'
  | 'apply_coupon'
  | 'purchase'
  // Trang chủ và phần chung
  | 'click_banner_buy'
  | 'click_banner_pdf'
  | 'click_facebook'
  | 'click_instagram'
  | 'click_tiktok'
  | 'open_menu'
  | 'open_faq'
  | 'click_external_product'
