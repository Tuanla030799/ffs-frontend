import type { Status } from '@/modules/shared/types'

// Nơi hiện sản phẩm liên kết: trang chủ, cuối trang sản phẩm, cuối bài viết.
export type ExternalProductPlacement = 'HOME' | 'PRODUCT' | 'BLOG'

// Sản phẩm bán ở nơi khác (Shopee, TikTok Shop...) mà shop giới thiệu bằng link tiếp thị liên kết.
export interface ExternalProduct {
  id: string
  name: string
  description?: string | null
  url: string
  // Tên sàn hoặc nơi bán, ví dụ "Shopee".
  merchant?: string | null
  // Giá tham khảo do admin nhập, không tự cập nhật theo nơi bán.
  price?: number | null
  fileId: string
  imageUrl?: string | null
  placements: ExternalProductPlacement[]
  sortOrder: number
  status: Status
}

// Phần storefront cần để vẽ thẻ; các trường quản trị không được chép vào payload của HTML.
export type ExternalProductCard = Pick<
  ExternalProduct,
  'id' | 'name' | 'description' | 'url' | 'merchant' | 'price' | 'imageUrl'
>

export interface ExternalProductListQuery {
  status?: string
  placement?: string
  page?: number
  limit?: number
}

export interface ExternalProductPayload {
  name: string
  description: string | null
  url: string
  merchant: string | null
  price: number | null
  fileId: string
  placements: ExternalProductPlacement[]
  // Bỏ trống: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên. Đổi thứ tự qua
  // `externalProductApi.move`.
  sortOrder?: number
  status: Status
}
