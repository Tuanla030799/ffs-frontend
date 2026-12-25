// Đánh dấu request có lỗi khi lấy dữ liệu SSR (useAsyncData) để server/plugins/edge-cache.ts
// không lưu trang lỗi tạm thời vào cache edge. `ssrDataError` báo thêm rằng lỗi là do BE (để trả
// 503); lỗi từng phần mà trang tự xử lý thì trang đó tự đặt `skipEdgeCache`.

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

    ssrContext.event.context.skipEdgeCache = true
    if (asyncDataErrors.some(isBackendFailure)) ssrContext.event.context.ssrDataError = true
  })
})
