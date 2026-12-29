import { httpClient } from '@/lib/http/httpClient'
import { isNotFoundError } from '@/composables/useNotFoundStatus'
import { unwrapList, type Paginated } from '@/modules/shared/types'
import type { PositionAnchor, PositionResult } from '@/lib/ordering'
import type { ApiEnvelope } from '@/types/http'
import type {
  ExternalProduct,
  ExternalProductCard,
  ExternalProductListQuery,
  ExternalProductPayload,
  ExternalProductPlacement,
} from './types'

// Đường dẫn cố ý không có chữ "affiliate": trình chặn quảng cáo chặn các URL chứa chữ đó.
const ADMIN_PATH = '/admin/external-products'
const PUBLIC_LIMIT = 8

export const externalProductApi = {
  // Sản phẩm đang bật ở một vị trí của storefront.
  async publicList(placement: ExternalProductPlacement): Promise<ExternalProductCard[]> {
    try {
      const res = await httpClient.get<ApiEnvelope<unknown>>('/external-products', {
        params: { placement, page: 1, limit: PUBLIC_LIMIT },
      })
      return unwrapList<ExternalProduct>(res.data.data).items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        url: item.url,
        merchant: item.merchant,
        price: item.price,
        imageUrl: item.imageUrl,
      }))
    } catch (error) {
      // BE bản cũ chưa có API này: coi như chưa có sản phẩm nào, không phải lỗi tải dữ liệu.
      if (isNotFoundError(error)) return []
      throw error
    }
  },
  async adminList(params?: ExternalProductListQuery) {
    const res = await httpClient.get<ApiEnvelope<unknown>>(ADMIN_PATH, { params })
    return unwrapList<ExternalProduct>(
      res.data.data,
      params?.page,
      params?.limit,
    ) as Paginated<ExternalProduct>
  },
  async create(payload: ExternalProductPayload) {
    const res = await httpClient.post<ApiEnvelope<{ id: string }>>(ADMIN_PATH, payload)
    return res.data.data
  },
  async update(id: string, payload: ExternalProductPayload) {
    await httpClient.put(`${ADMIN_PATH}/${id}`, payload)
  },
  // Đổi vị trí một dòng: đứng ngay trước `beforeId` hoặc ngay sau `afterId`.
  async move(id: string, anchor: PositionAnchor) {
    const res = await httpClient.put<ApiEnvelope<PositionResult>>(
      `${ADMIN_PATH}/${id}/position`,
      anchor,
    )
    return res.data.data
  },
  async remove(id: string) {
    await httpClient.delete(`${ADMIN_PATH}/${id}`)
  },
}
