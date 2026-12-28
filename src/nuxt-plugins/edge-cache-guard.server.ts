// Đánh dấu request có lỗi khi lấy dữ liệu SSR (useAsyncData) để server/plugins/edge-cache.ts
// không lưu trang lỗi tạm thời vào cache edge. `ssrDataError` báo thêm rằng lỗi là do BE (để trả
// 503); `ssrNotFound` báo rằng mọi lỗi đều là 404 của BE (slug không tồn tại), tức trang 404 thật
// và được cache ngắn. Lỗi từng phần mà trang tự xử lý thì trang đó tự đặt `skipEdgeCache`.
import { isNotFoundError } from '@/composables/useNotFoundStatus'

// Lỗi phía BE: 5xx, timeout hay mất kết nối (không có mã HTTP nên Nuxt gán 500). Lỗi 4xx là do
// request (tham số sai...) nên không tính.
function isBackendFailure(error: unknown) {
  const row = error as { statusCode?: number; status?: number }
  return (Number(row.statusCode ?? row.status) || 500) >= 500
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:rendered', ({ ssrContext }) => {
    const asyncDataErrors = Object.values(nuxtApp.payload._errors || {}).filter(Boolean)
    if (!ssrContext || !(nuxtApp.payload.error || asyncDataErrors.length)) return

    const { context } = ssrContext.event
    context.skipEdgeCache = true
    if (asyncDataErrors.some(isBackendFailure)) context.ssrDataError = true
    const errors: unknown[] = nuxtApp.payload.error
      ? [nuxtApp.payload.error, ...asyncDataErrors]
      : asyncDataErrors
    if (errors.every(isNotFoundError)) context.ssrNotFound = true
  })
})
