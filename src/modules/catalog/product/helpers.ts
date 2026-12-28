import type { ProductSku } from './types'

const PRODUCT_GENDER_LABELS: Record<string, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  UNISEX: 'Unisex',
}

export function productGenderLabel(gender?: string | null) {
  if (!gender) return ''
  return PRODUCT_GENDER_LABELS[gender.toUpperCase()] || gender
}

// Biến thể/SKU chỉ được bán khi đang ACTIVE (API có thể trả cả bản ghi đã ẩn).
export function isSellableStatus(status?: string | null) {
  return !status || status.toUpperCase() === 'ACTIVE'
}

// Giá thực trả của một SKU: salePrice chỉ có hiệu lực khi > 0 và nhỏ hơn giá gốc.
export function skuEffectivePrice(sku: Pick<ProductSku, 'price' | 'salePrice'>) {
  const price = Number(sku.price || 0)
  const salePrice = Number(sku.salePrice)
  return sku.salePrice !== null && sku.salePrice !== undefined && salePrice > 0 && salePrice < price
    ? salePrice
    : price
}

export function isDefaultSize(sku: Pick<ProductSku, 'size'>) {
  return !sku.size || /^default$/i.test(sku.size.trim())
}

export function skuSizeLabel(sku: Pick<ProductSku, 'size'>) {
  return isDefaultSize(sku) ? 'Mặc định' : sku.size.trim()
}

const NUMERIC_SIZE = /^(\d+)(?:\.(\d+))?$/

// Thứ tự size trên trang sản phẩm, giống `localeCompare(..., 'vi', { numeric: true })`. Size dạng
// số ("38", "38.5") được so trực tiếp: lần gọi localeCompare đầu tiên trong một isolate của Workers
// tốn vài ms CPU để khởi tạo ICU. Nhãn khác vẫn đi qua localeCompare.
export function compareSizeLabels(left: string, right: string) {
  const a = NUMERIC_SIZE.exec(left)
  const b = NUMERIC_SIZE.exec(right)
  if (!a || !b) return left.localeCompare(right, 'vi', { numeric: true })
  return Number(a[1]) - Number(b[1]) || Number(a[2] ?? -1) - Number(b[2] ?? -1)
}
