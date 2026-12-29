import { useAsyncData, useRequestEvent } from '#imports'
import { externalProductApi } from '@/modules/content/external-product/api'
import type { ExternalProductPlacement } from '@/modules/content/external-product/types'

// Sản phẩm liên kết ở cuối trang. Gọi trước `await` đầu tiên trong setup và không `await`: API này
// chạy song song với API chính của trang, và SSR vẫn chờ nó xong mới trả HTML.
export function useExternalProducts(placement: ExternalProductPlacement) {
  const event = import.meta.server ? useRequestEvent() : undefined
  const { data } = useAsyncData(
    `external-products-${placement}`,
    async () => {
      try {
        return await externalProductApi.publicList(placement)
      } catch {
        // Phần phụ của trang: lỗi thì ẩn khối này, không được làm hỏng cả trang. Chỉ không lưu HTML
        // thiếu vào cache edge.
        if (event) event.context.skipEdgeCache = true
        return []
      }
    },
    { lazy: true, deep: false, default: () => [] },
  )
  return data
}
