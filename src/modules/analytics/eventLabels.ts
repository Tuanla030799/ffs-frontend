import type { FeatureEventName } from './events'
import type { TrafficEvent, TrafficRankItem } from './types'

// Tên hiển thị trên trang Tổng quan cho từng sự kiện tính năng. Chỉ admin dùng file này, nên nhãn
// không nằm trong bundle của storefront.
export const FEATURE_EVENT_LABELS: Record<FeatureEventName, string> = {
  search: 'Tìm kiếm sản phẩm',
  filter_category: 'Lọc theo danh mục',
  filter_brand: 'Lọc theo thương hiệu',
  filter_gender: 'Lọc theo giới tính',
  filter_size: 'Lọc theo size',
  filter_color: 'Lọc theo màu',
  filter_price: 'Lọc theo khoảng giá',
  sort_products: 'Đổi cách sắp xếp sản phẩm',
  select_color: 'Chọn màu sản phẩm',
  select_size: 'Chọn size sản phẩm',
  view_product_image: 'Xem thêm ảnh sản phẩm',
  view_size_guide: 'Mở hướng dẫn chọn size',
  view_shipping_info: 'Xem cách mua hàng và vận chuyển',
  add_to_cart: 'Thêm vào giỏ hàng',
  open_cart: 'Mở giỏ hàng',
  remove_from_cart: 'Xoá sản phẩm khỏi giỏ',
  apply_coupon: 'Nhập mã giảm giá',
  purchase: 'Đặt hàng thành công',
  click_banner_buy: 'Bấm "Buy now" trên banner',
  click_banner_pdf: 'Bấm "Download a PDF" trên banner',
  click_facebook: 'Mở trang Facebook của shop',
  click_instagram: 'Mở trang Instagram của shop',
  click_tiktok: 'Mở trang TikTok của shop',
  open_menu: 'Mở menu trên điện thoại',
  open_faq: 'Mở một câu hỏi thường gặp',
  click_external_product: 'Bấm sản phẩm liên kết',
}

function isFeatureEvent(name: string): name is FeatureEventName {
  return Object.hasOwn(FEATURE_EVENT_LABELS, name)
}

// BE trả mọi sự kiện GA4 ghi nhận (kể cả `page_view`, `session_start`, ...): chỉ giữ các sự kiện
// tính năng, nhiều lượt nhất đứng trước.
export function rankFeatureEvents(events: TrafficEvent[]): TrafficRankItem[] {
  return events
    .flatMap((event) =>
      isFeatureEvent(event.name) && event.count > 0
        ? [
            {
              key: event.name,
              label: FEATURE_EVENT_LABELS[event.name],
              count: event.count,
              secondary: event.visitors,
            },
          ]
        : [],
    )
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
}
