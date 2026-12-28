import type { H3Event } from 'h3'
import {
  NOT_FOUND_TTL_SECONDS,
  classifyQuery,
  isCacheablePath,
  isJunkPath,
  isPrivatePath,
  workersCacheTtl,
} from '../utils/edgeCacheRules'

// Giảm số lần Worker phải render HTML (CPU) trên gói Free. Có hai lớp cache, cả hai chỉ chạy
// trên Workers (có event.context.cloudflare); build Node/Docker chỉ dùng phần 404 sớm và mã 503
// khi BE lỗi bên dưới.
//
// 1. Workers Cache (`cache.enabled` trong wrangler.jsonc): Cloudflare trả HTML đã cache trước
//    khi gọi Worker. Plugin đặt header cho từng response. Khoá cache gồm cả query string nên
//    link quảng cáo (utm_*, fbclid...) luôn tới Worker; Worker lấy HTML của URL sạch bằng cách
//    tự gọi lại mình qua `ctx.exports` (lời gọi đó đi qua Workers Cache), nên mọi link quảng cáo
//    dùng chung bản cache của URL sạch.
// 2. Cache API (caches.default, theo từng data center): giữ bản HTML để trả khi API lỗi, và
//    phục vụ link quảng cáo trong 5 phút sau mỗi lần render (không cần gọi vòng; nếu lời gọi
//    vòng không qua được Workers Cache thì vẫn còn mức cache này). Khi Workers Cache tắt, lớp
//    này phục vụ cả URL sạch. Cache API không hoạt động trên *.workers.dev.
//
// Khi API lỗi lúc render (stale-if-error): bản HTML ở lớp 2 được giữ thêm vài ngày để trả thay
// cho trang lỗi. Không có bản nào và BE đang lỗi thì trang trả 503 (ở mọi build): Workers Cache
// tự trả bản đã hết hạn của nó (nếu chưa bị xoá), không nơi nào lưu trang lỗi và công cụ tìm
// kiếm không lập chỉ mục nó.
const LAYER2_FRESH_SECONDS = 300
const LAYER2_KEEP_SECONDS = 3 * 24 * 60 * 60
// Bản cũ trả khi API lỗi được Workers Cache giữ ngắn, để không phải render lại (và chờ API hết
// timeout) cho từng khách trong lúc BE đang hỏng.
const STALE_SHARED_TTL_SECONDS = 60
const RENDERED_AT_HEADER = 'x-rendered-at'
// Đánh dấu lời gọi vòng để nó không gọi vòng tiếp.
const LOOPBACK_HEADER = 'x-edge-loopback'

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

type CloudflareContext = {
  request?: Request
  env?: Record<string, unknown>
  context?: {
    waitUntil(promise: Promise<unknown>): void
    // Service binding trỏ về chính Worker này (có từ compatibility date 2025-11-17).
    exports?: { default?: { fetch(request: Request): Promise<Response> } }
  }
}

type CacheStatus = 'HIT' | 'MISS' | 'STALE'

type EdgePlan = {
  pathname: string
  workersCache: boolean
  // HTML của request này giống nhau cho mọi khách (GET, trang public, không có bộ lọc).
  cacheable: boolean
  // Query chỉ gồm tham số đo lường: trang được render và lưu theo URL sạch.
  tracking: boolean
  // URL không có query và nằm ngoài khu vực riêng: trang 404 của nó được cache ngắn.
  notFoundCacheable: boolean
  // Khoá Cache API của bản HTML sạch.
  key?: Request
  hit: boolean
  // Link quảng cáo đã lấy HTML của URL sạch qua Workers Cache: trạng thái của bản đó.
  loopback?: CacheStatus
}

function isFresh(cached: Response) {
  const renderedAt = Number(cached.headers.get(RENDERED_AT_HEADER))
  return renderedAt > 0 && Date.now() - renderedAt < LAYER2_FRESH_SECONDS * 1000
}

function edgeCache(): EdgeCache | undefined {
  return (globalThis as { caches?: { default?: EdgeCache } }).caches?.default
}

function cloudflareContext(event: H3Event) {
  return event.context.cloudflare as CloudflareContext | undefined
}

// Phải khớp với `cache.enabled` trong wrangler.jsonc (Worker không tự biết cấu hình đó).
function workersCacheEnabled(event: H3Event) {
  return cloudflareContext(event)?.env?.WORKERS_CACHE_ENABLED === 'true'
}

function planRequest(event: H3Event): EdgePlan | undefined {
  const request = cloudflareContext(event)?.request
  if (!request) return undefined

  const url = new URL(request.url)
  const plan: EdgePlan = {
    pathname: url.pathname,
    workersCache: workersCacheEnabled(event),
    cacheable: false,
    tracking: false,
    notFoundCacheable: false,
    hit: false,
  }
  if (request.method !== 'GET' || request.headers.has('authorization')) return plan
  if (isPrivatePath(url.pathname)) return plan

  const query = classifyQuery(url.search)
  plan.notFoundCacheable = !query.tracking && !query.other
  // Query khác tham số đo lường (bộ lọc, phân trang...) không cache để không phình cache.
  if (!isCacheablePath(url.pathname) || query.other) return plan

  plan.cacheable = true
  plan.tracking = query.tracking
  if (edgeCache()) {
    // Gắn build ID vào khoá: sau mỗi lần deploy, HTML cũ (trỏ tới chunk JS của bản trước) không
    // còn được trả về nữa.
    const keyUrl = new URL(url.pathname, url.origin)
    const buildId = String(useRuntimeConfig(event).app?.buildId || '')
    if (buildId) keyUrl.searchParams.set('__build', buildId)
    plan.key = new Request(keyUrl.toString(), { method: 'GET' })
  }
  return plan
}

function loopbackStatus(response: Response): CacheStatus {
  const status = (response.headers.get('cf-cache-status') || '').toUpperCase()
  if (status === 'STALE' || response.headers.get('x-edge-cache') === 'STALE') return 'STALE'
  if (status === 'HIT' || status === 'UPDATING' || status === 'REVALIDATED') return 'HIT'
  return !status && response.headers.has('age') ? 'HIT' : 'MISS'
}

// Link quảng cáo: Worker tự gọi lại mình bằng URL sạch. Lời gọi qua `ctx.exports` đi qua Workers
// Cache như request của trình duyệt, nên mọi fbclid/utm dùng chung bản cache của URL sạch (cùng
// TTL, cùng bị xoá khi admin lưu) và Worker chỉ render khi bản đó chưa có.
async function fetchCleanPage(event: H3Event, plan: EdgePlan) {
  const cloudflare = cloudflareContext(event)
  const request = cloudflare?.request
  const self = cloudflare?.context?.exports?.default
  if (!request || typeof self?.fetch !== 'function') return undefined
  // URL sạch không bao giờ rơi vào đây; kiểm tra thêm để lời gọi vòng không thể lặp.
  if (request.headers.has(LOOPBACK_HEADER)) return undefined

  try {
    const response = await self.fetch(
      new Request(new URL(plan.pathname, request.url), {
        method: 'GET',
        headers: { accept: 'text/html', [LOOPBACK_HEADER]: '1' },
        redirect: 'manual',
      }),
    )
    // Lỗi ở lời gọi vòng: để request này tự render. Riêng 503 do plugin này trả khi BE hỏng (có
    // header x-edge-cache) thì chuyển tiếp, render lại cũng chỉ chờ API thêm một lần nữa.
    const ownUnavailable = response.status === 503 && response.headers.has('x-edge-cache')
    if (response.status >= 500 && !ownUnavailable) return undefined

    const headers: Record<string, string> = {
      'content-type': response.headers.get('content-type') || 'text/html;charset=utf-8',
    }
    const location = response.headers.get('location')
    if (location) headers.location = location
    const body = await response.text()
    plan.loopback = loopbackStatus(response)
    return { body, statusCode: response.status, headers }
  } catch {
    return undefined
  }
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:before', async (ctx) => {
    const { event } = ctx
    const pathname = event.path.split('?')[0] || '/'

    // Bot dò lỗ hổng và file không tồn tại: trả 404 dạng text ngay, không dựng trang 404 của
    // Nuxt (đỡ CPU). 404 của /_nuxt không được cache: URL đó có thể tồn tại lại sau khi rollback.
    if (isJunkPath(pathname)) {
      ctx.response = {
        body: 'Not Found',
        statusCode: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': pathname.startsWith('/_nuxt/') ? 'no-store' : 'public, max-age=3600',
        },
      }
      return
    }

    const plan = planRequest(event)
    if (!plan) return
    event.context.edgePlan = plan
    if (!plan.cacheable) return

    // Bản ở lớp 2 chỉ dùng cho link quảng cáo, hoặc cho mọi trang khi Workers Cache tắt. URL sạch
    // tới được Worker lúc Workers Cache bật nghĩa là cache vừa hết hạn hoặc vừa bị xoá: phải
    // render mới, vì bản ở lớp 2 có thể là HTML cũ và sẽ bị Workers Cache giữ tiếp cả ngày.
    if (plan.key && (plan.tracking || !plan.workersCache)) {
      const cached = await edgeCache()!.match(plan.key)
      if (cached && isFresh(cached)) {
        plan.hit = true
        ctx.response = {
          body: await cached.text(),
          statusCode: 200,
          headers: {
            'content-type': cached.headers.get('content-type') || 'text/html;charset=utf-8',
          },
        }
        return
      }
    }
    if (!plan.tracking) return

    if (plan.workersCache) {
      const shared = await fetchCleanPage(event, plan)
      if (shared) {
        ctx.response = shared
        return
      }
    }
    // Không gọi vòng được: render từ URL sạch. Bản HTML dùng chung cho mọi link quảng cáo nên
    // không được chứa query của riêng một khách (Nuxt ghi URL lúc render vào payload.path và
    // client sẽ dùng lại nó thay cho query thật trên thanh địa chỉ).
    event._path = plan.pathname
    event.node.req.url = plan.pathname
  })

  nitroApp.hooks.hook('render:response', async (response, { event }) => {
    const plan = event.context.edgePlan as EdgePlan | undefined
    const statusCode = response.statusCode ?? getResponseStatus(event)
    const renderedHeaders = new Headers(response.headers as Record<string, string>)

    // API lỗi lúc render: trang vẫn trả 200 kèm thông báo lỗi hoặc thiếu nội dung. 404 không
    // tính: sản phẩm, bài viết đã xoá không được hiện lại từ bản cũ.
    const reused = Boolean(plan?.hit || plan?.loopback)
    const failed = statusCode === 200 && Boolean(event.context.skipEdgeCache) && !reused
    let stale = false
    if (failed && plan?.cacheable && plan.key) {
      const copy = await edgeCache()!
        .match(plan.key)
        .catch(() => undefined)
      if (copy) {
        stale = true
        response.body = await copy.text()
      }
    }
    // Không có bản cũ và BE đang lỗi (5xx, timeout): trả 503 thay cho 200, ở cả build Node, nơi
    // cache `swr` của Nitro giữ trang 200 trong 5 phút nhưng bỏ qua mã lỗi.
    const unavailable = failed && !stale && Boolean(event.context.ssrDataError)
    if (unavailable) {
      response.statusCode = 503
      response.statusMessage = 'Service Unavailable'
      response.headers = { ...response.headers, 'cache-control': 'no-store' }
    }
    if (!plan) return

    // Không cache trang lỗi, trang thiếu dữ liệu (skipEdgeCache) hay response có cookie.
    const storable =
      plan.cacheable &&
      statusCode === 200 &&
      typeof response.body === 'string' &&
      !event.context.skipEdgeCache &&
      !renderedHeaders.has('set-cookie')

    // 404 thật: đường dẫn không khớp trang nào, hoặc BE báo slug không tồn tại (`ssrNotFound`).
    // Lỗi tạm thời của API không bao giờ ra mã 404 (xem useNotFoundStatus).
    const notFound =
      statusCode === 404 &&
      plan.notFoundCacheable &&
      (!event.context.skipEdgeCache || Boolean(event.context.ssrNotFound)) &&
      !event.context.ssrDataError &&
      !renderedHeaders.has('set-cookie')

    const headers: Record<string, string> = {}
    // `x-edge-cache-layer` cho biết bản HTML dùng lại lấy từ đâu: Workers Cache (gọi vòng) hay
    // Cache API.
    if (plan.loopback) {
      headers['x-edge-cache'] = plan.loopback
      headers['x-edge-cache-layer'] = 'workers-cache'
    } else if (plan.key) {
      headers['x-edge-cache'] = stale ? 'STALE' : plan.hit ? 'HIT' : 'MISS'
      if (stale || plan.hit) headers['x-edge-cache-layer'] = 'cache-api'
    }
    if (plan.workersCache) {
      // Mọi response HTML phải nói rõ có cache hay không: thiếu Cache-Control thì Workers Cache
      // tự giữ 200 trong 2 giờ. `Cloudflare-CDN-Cache-Control` chỉ dành cho edge và được ưu tiên
      // hơn Cache-Control; trình duyệt luôn hỏi lại edge để thấy nội dung ngay sau khi xoá cache.
      // Admin, checkout, trang có bộ lọc và trang lỗi không bao giờ vào lớp này; response của link
      // quảng cáo cũng không (mỗi fbclid là một khoá), nó chỉ dùng lại bản của URL sạch.
      const shared = (storable || stale) && !plan.tracking
      // `stale-if-error`: Worker lỗi (ném lỗi, 5xx) lúc làm mới thì Cloudflare trả tiếp bản đã hết
      // hạn, tối đa bằng thời gian giữ bản ở lớp 2.
      const sharedTtl = stale ? STALE_SHARED_TTL_SECONDS : workersCacheTtl(plan.pathname)
      headers['cache-control'] = shared || notFound ? 'public, max-age=0' : 'private, no-cache'
      headers['cloudflare-cdn-cache-control'] = shared
        ? `public, max-age=${sharedTtl}, stale-if-error=${LAYER2_KEEP_SECONDS}`
        : notFound
          ? `public, max-age=${NOT_FOUND_TTL_SECONDS}`
          : 'no-store'
    }
    if (unavailable || statusCode === 503) headers['cache-control'] = 'no-store'
    response.headers = { ...response.headers, ...headers }

    if (!storable || !plan.key || reused) return

    const put = edgeCache()!.put(
      plan.key,
      new Response(response.body as string, {
        status: 200,
        headers: {
          'content-type': renderedHeaders.get('content-type') || 'text/html;charset=utf-8',
          'cache-control': `public, max-age=${LAYER2_KEEP_SECONDS}`,
          [RENDERED_AT_HEADER]: String(Date.now()),
        },
      }),
    )
    cloudflareContext(event)?.context?.waitUntil(put.catch(() => undefined))
  })

  // Lưới an toàn khi bật Workers Cache: server route quên đặt Cache-Control và trang lỗi không
  // được rơi vào TTL mặc định của Cloudflare (200: 2 giờ, 404: 3 phút).
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (workersCacheEnabled(event) && !getResponseHeader(event, 'cache-control')) {
      setResponseHeader(event, 'cache-control', 'no-store')
    }
  })
  nitroApp.hooks.hook('error', (_error, context) => {
    const event = context.event
    if (event && !event.handled && workersCacheEnabled(event)) {
      setResponseHeader(event, 'cache-control', 'no-store')
    }
  })
})
