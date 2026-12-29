import {
  isDefaultSize,
  isSellableStatus,
  skuEffectivePrice,
  skuSizeLabel,
} from '@/modules/catalog/product/helpers'
import type { FeatureEventName } from '@/modules/analytics/events'
import type { Product, ProductFeatured, ProductSku } from '@/modules/catalog/product/types'

// Google Analytics 4 (gtag.js). src/nuxt-plugins/analytics.client.ts chỉ tạo `window.gtag` khi có
// NUXT_PUBLIC_GA_MEASUREMENT_ID; chưa cấu hình thì mọi hàm ở đây là no-op (kể cả trên server).
// Không gửi thông tin cá nhân của khách (tên, số điện thoại, email, địa chỉ) trong bất kỳ sự kiện nào.

export type AnalyticsParams = Record<string, unknown>

export type AnalyticsItem = {
  item_id: string
  item_name: string
  item_brand?: string
  item_category?: string
  item_variant?: string
  price: number
  quantity: number
}

type AnalyticsProduct = Product | ProductFeatured

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

const CURRENCY = 'VND'
// GA4 cắt bỏ phần vượt quá 100 ký tự của giá trị tham số.
const MAX_PARAM_LENGTH = 100

// Trạng thái chỉ thay đổi trên trình duyệt (mỗi tab một khách). Trên server các hàm bên dưới
// thoát ngay nên không có gì bị dùng chung giữa các request.
let holding = false
let heldEvents: Array<[string, AnalyticsParams]> = []

export function isAdminPath(path: string) {
  return path === '/admin' || path.startsWith('/admin/')
}

// Bật khi plugin đã tạo gtag và trang hiện tại không thuộc admin.
export function isAnalyticsEnabled() {
  return (
    typeof window !== 'undefined' &&
    typeof window.gtag === 'function' &&
    !isAdminPath(window.location.pathname)
  )
}

function dispatch(name: string, params: AnalyticsParams) {
  if (!isAnalyticsEnabled()) return
  try {
    window.gtag?.('event', name, params)
  } catch {
    // Analytics không được làm hỏng thao tác của khách.
  }
}

export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (!isAnalyticsEnabled()) return
  if (holding) {
    heldEvents.push([name, params])
    return
  }
  dispatch(name, params)
}

// Plugin giữ sự kiện từ lúc đổi trang tới khi gửi xong page_view của trang mới, để view_item đi
// sau page_view và mang đúng tiêu đề trang (head chỉ cập nhật sau page:finish).
export function holdAnalyticsEvents() {
  holding = true
}

export function releaseAnalyticsEvents() {
  holding = false
  const events = heldEvents
  heldEvents = []
  events.forEach(([name, params]) => dispatch(name, params))
}

// Chỉ plugin gọi: page_view đi thẳng, không qua hàng đợi ở trên.
export function trackPageView(params: AnalyticsParams) {
  dispatch('page_view', params)
}

function compact<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== ''),
  ) as T
}

function toAmount(value: unknown) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

// Chưa chọn size: lấy giá thấp nhất đang bán (giá "Từ" hiển thị cho khách).
function productFromPrice(product: AnalyticsProduct) {
  const prices = ('skus' in product ? product.skus || [] : [])
    .filter((sku) => isSellableStatus(sku.status))
    .map(skuEffectivePrice)
  if (prices.length) return Math.min(...prices)
  return toAmount(product.minSalePrice || product.minPrice)
}

// Màu và size của SKU, ví dụ "Đen / 42"; SKU size DEFAULT chỉ còn màu.
function skuVariantLabel(product: AnalyticsProduct, sku: ProductSku) {
  const variants = 'variants' in product ? product.variants || [] : []
  const variant = variants.find((item) => item.id && item.id === sku.variantId)
  const size = isDefaultSize(sku) ? '' : skuSizeLabel(sku)
  return [variant?.colorName || variant?.name, size].filter(Boolean).join(' / ')
}

// item_id là id sản phẩm (không phải SKU) để mỗi sản phẩm là một dòng trong báo cáo; màu/size nằm
// ở item_variant.
export function analyticsItem(
  product: AnalyticsProduct,
  sku?: ProductSku | null,
  quantity = 1,
): AnalyticsItem {
  return compact({
    item_id: product.id || product.slug,
    item_name: product.name,
    item_brand: product.brandName,
    item_category: product.categoryName,
    item_variant: sku ? skuVariantLabel(product, sku) : undefined,
    price: sku ? skuEffectivePrice(sku) : productFromPrice(product),
    quantity,
  })
}

function itemsValue(items: AnalyticsItem[]) {
  return items.reduce((total, item) => total + item.price * item.quantity, 0)
}

export function trackViewItem(product: AnalyticsProduct, sku?: ProductSku | null) {
  if (!isAnalyticsEnabled()) return
  const items = [analyticsItem(product, sku)]
  trackEvent('view_item', { currency: CURRENCY, value: itemsValue(items), items })
}

function clip(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_PARAM_LENGTH) : value
}

// Khách dùng một tính năng của storefront. Tham số rỗng bị bỏ, chuỗi dài bị cắt theo giới hạn GA4.
export function trackFeature(name: FeatureEventName, params: AnalyticsParams = {}) {
  if (!isAnalyticsEnabled()) return
  trackEvent(
    name,
    compact(Object.fromEntries(Object.entries(params).map(([key, value]) => [key, clip(value)]))),
  )
}

// Thao tác trên trang một sản phẩm (chọn màu, chọn size, xem bảng size...): kèm sản phẩm để GA
// biết thao tác diễn ra ở sản phẩm nào. `variant` ghi đè nhãn màu/size khi chưa chọn SKU.
export function trackProductFeature(
  name: FeatureEventName,
  product: AnalyticsProduct,
  sku?: ProductSku | null,
  variant?: string,
) {
  if (!isAnalyticsEnabled()) return
  const item = analyticsItem(product, sku)
  trackFeature(name, {
    item_id: item.item_id,
    item_name: item.item_name,
    item_brand: item.item_brand,
    item_variant: variant || item.item_variant,
  })
}

// `add_to_cart` và `remove_from_cart` theo định dạng thương mại điện tử của GA4.
export function trackCartFeature(name: 'add_to_cart' | 'remove_from_cart', items: AnalyticsItem[]) {
  trackFeature(name, { currency: CURRENCY, value: itemsValue(items), items })
}

// Đơn đặt thành công. `transaction_id` là mã đơn để GA4 không đếm trùng một đơn.
export function trackPurchase(order: {
  transactionId: string
  value: number
  coupon?: string
  items: AnalyticsItem[]
}) {
  trackFeature('purchase', {
    transaction_id: order.transactionId,
    currency: CURRENCY,
    value: toAmount(order.value),
    coupon: order.coupon,
    items: order.items,
  })
}

export function useAnalytics() {
  return { trackEvent, trackViewItem, trackFeature }
}
