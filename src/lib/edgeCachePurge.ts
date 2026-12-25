import { useToast } from '@/composables/useToast'
import { useAppStore } from '@/stores/app'

// HTML của trang public được cache ở edge (Workers Cache, xem server/plugins/edge-cache.ts).
// Sau khi admin lưu thành công, báo Worker xoá cache để khách thấy dữ liệu mới ngay thay vì chờ
// hết TTL. Chỉ chạy phía client.
export type EdgeCachePurgeResult = 'purged' | 'unsupported' | 'unauthorized' | 'failed'

const PURGE_URL = '/_cache/purge'
// Một lần lưu thường gồm nhiều request (sản phẩm, biến thể, SKU): chờ loạt request kết thúc để
// xoá một lần, sau request cuối cùng.
const DEBOUNCE_MS = 4000
const MIN_INTERVAL_MS = 15000
const RETRY_DELAY_MS = 10000
const MAX_RETRIES = 2

// Thay đổi ở các mục này không xuất hiện trong HTML public nên không cần xoá cache. Đơn hàng
// đổi trạng thái nhiều lần mỗi ngày; tồn kho ở trang sản phẩm được tải lại phía client.
const UNRELATED_ADMIN_PATHS = [
  '/admin/auth/',
  '/admin/files',
  '/admin/logs',
  '/admin/backups',
  '/admin/orders',
  '/admin/customers',
  '/admin/users',
  '/admin/coupons',
]

let timer: ReturnType<typeof setTimeout> | undefined
let lastPurgeAt = 0
let retries = 0
// Build Node/Docker không có cache edge: sau lần hỏi đầu tiên thì thôi không gọi nữa.
let unsupported = false
let listeningForPageHide = false

export function affectsPublicPages(url = '') {
  const path = url.split('?')[0] || ''
  return path.startsWith('/admin/') && !UNRELATED_ADMIN_PATHS.some((item) => path.startsWith(item))
}

export async function purgeEdgeCacheNow(): Promise<EdgeCachePurgeResult> {
  if (!import.meta.client) return 'unsupported'
  const token = useAppStore().accessToken
  if (!token) return 'unauthorized'

  try {
    const response = await fetch(PURGE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      // Vẫn gửi xong khi admin rời trang ngay sau khi lưu.
      keepalive: true,
    })
    if (response.status === 401) return 'unauthorized'
    if (!response.ok) return 'failed'
    const body = (await response.json()) as { purged?: boolean }
    return body.purged ? 'purged' : 'unsupported'
  } catch {
    return 'failed'
  }
}

async function runScheduledPurge() {
  timer = undefined
  lastPurgeAt = Date.now()
  const result = await purgeEdgeCacheNow()
  if (result === 'purged') return
  if (result === 'unsupported') {
    unsupported = true
    return
  }
  // Có lần lưu mới trong lúc chờ: lần xoá đã hẹn sau đó sẽ thay cho lần này.
  if (timer) return
  if (retries < MAX_RETRIES) {
    retries += 1
    arm(RETRY_DELAY_MS)
    return
  }
  useToast().push(
    'Khách có thể còn thấy nội dung cũ. Bấm "Xoá cache" ở góc trên để thử lại.',
    'warning',
    'Chưa xoá được cache trang',
  )
}

function arm(delayMs: number) {
  if (timer) clearTimeout(timer)
  const wait = Math.max(delayMs, lastPurgeAt + MIN_INTERVAL_MS - Date.now())
  timer = setTimeout(() => void runScheduledPurge(), wait)
}

export function scheduleEdgeCachePurge() {
  if (!import.meta.client || unsupported) return
  if (!listeningForPageHide) {
    listeningForPageHide = true
    // Đóng tab hoặc tải lại trang khi còn lần xoá đang chờ: gửi ngay, không để mất.
    window.addEventListener('pagehide', () => {
      if (!timer) return
      clearTimeout(timer)
      void runScheduledPurge()
    })
  }
  retries = 0
  arm(DEBOUNCE_MS)
}
