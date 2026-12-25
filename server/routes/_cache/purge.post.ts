import { apiBaseUrl } from '../../utils/apiBase'

// Xoá toàn bộ HTML trong Workers Cache. Trang admin gọi sau mỗi lần lưu thành công
// (src/lib/edgeCachePurge.ts) và khi bấm nút "Xoá cache", để khách thấy dữ liệu mới ngay thay vì
// chờ hết TTL. Không dùng secret riêng: người gọi phải gửi access token admin còn hiệu lực, được
// kiểm tra bằng một request đọc tới backend.
type WorkersCache = {
  purge(options: { purgeEverything: true }): Promise<{ success: boolean; errors?: unknown[] }>
}
type CloudflareContext = { context?: { cache?: WorkersCache } }

const TOKEN_CHECK_TIMEOUT_MS = 5000

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')

  // Build Node/Docker hoặc Worker chưa bật Workers Cache: không có gì để xoá.
  const cache = (event.context.cloudflare as CloudflareContext | undefined)?.context?.cache
  if (typeof cache?.purge !== 'function') return { success: true, purged: false }

  const authorization = getRequestHeader(event, 'authorization') || ''
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(authorization)) {
    setResponseStatus(event, 401)
    return { success: false, purged: false }
  }

  try {
    // Backend chưa có endpoint "me": dùng một request đọc nhẹ, chỉ admin đã đăng nhập gọi được.
    await $fetch(`${apiBaseUrl(event)}/admin/sizes`, {
      query: { page: 1, limit: 1 },
      headers: { authorization, accept: 'application/json' },
      timeout: TOKEN_CHECK_TIMEOUT_MS,
    })
  } catch (error) {
    const status = Number((error as { response?: { status?: number } }).response?.status || 0)
    setResponseStatus(event, status === 401 || status === 403 ? 401 : 502)
    return { success: false, purged: false }
  }

  const result = await cache.purge({ purgeEverything: true }).catch(() => undefined)
  if (!result?.success) {
    setResponseStatus(event, 502)
    return { success: false, purged: false }
  }
  return { success: true, purged: true }
})
